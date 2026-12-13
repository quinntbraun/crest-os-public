import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import pg from 'pg';
import {
  digest,
  ensure,
  natural,
  recoveryCatalogId,
  requireAcceptance,
  sha,
  time,
  uuid,
} from './recovery-publication-approval.ts';
import type { PublicationAcceptance, RecoveryEdition } from './recovery-publication-approval.ts';
import { requireRecoveryPoint, retentionCounts } from './recovery-complete-catalog.ts';
import type { Anchor, RecoveryCatalog, SelectedRecoveryPoint } from './recovery-complete-catalog.ts';

// These connection factories own different, single-purpose logins. Neither
// credential is available to the web server or the database dump process.
export type AuditConnections = Readonly<{
  writer: () => pg.Client;
  reader: () => pg.Client;
}>;
type AuditStart = Readonly<{ pointId: string; startedAt: string; previousResultId?: string }>;
const terminal = new WeakMap<object, Readonly<{ runId: string; at: string }>>();
export function auditedBackupIdentity(value: unknown) {
  const result = value && typeof value === 'object' ? terminal.get(value) : undefined;
  ensure(result);
  return result;
}
async function session<T>(
  db: AuditConnections,
  mode: 'reader' | 'writer',
  signal: AbortSignal,
  command: (client: pg.Client) => Promise<T>,
) {
  signal.throwIfAborted();
  const client = db[mode]();
  ensure(client instanceof pg.Client);
  const role = 'crest_backup_audit_' + mode;
  client.on('error', () => {});
  try {
    await client.connect();
    const { rows } = await client.query(
      `SELECT current_user=$1 AND current_user<>session_user
      AND current_setting('server_version_num')::int BETWEEN 170000 AND 179999
      AND EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=current_user AND NOT
        (rolcanlogin OR rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls OR rolreplication OR rolinherit)
        AND rolconfig IS NULL)
      AND EXISTS(SELECT 1 FROM pg_catalog.pg_roles WHERE rolname=session_user AND rolcanlogin AND NOT
        (rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls OR rolreplication OR rolinherit))
      AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_auth_members WHERE member=current_user::regrole)
      AND (SELECT count(*)=1 AND bool_and(roleid=current_user::regrole AND
        NOT admin_option AND NOT inherit_option AND set_option)
        FROM pg_catalog.pg_auth_members WHERE member=session_user::regrole) AS ok`,
      [role],
    );
    ensure(rows[0]?.ok === true);
    signal.throwIfAborted();
    return await command(client);
  } finally {
    await client.end();
  }
}

export function createRecoveryAudit(connections: AuditConnections, edition: RecoveryEdition) {
  const business = edition.businessId;
  uuid(business);
  async function inspect(pointId: string, signal: AbortSignal) {
    uuid(pointId);
    return session(connections, 'reader', signal, async (client) => {
      const { rows } = await client.query(
        `SELECT b.id,b.state,b.started_at,b.finished_at FROM crest.backup_runs b
       WHERE b.business_id=$1 AND b.point_id=$2 AND b.scope=$3
       AND NOT EXISTS(SELECT FROM crest.backup_runs n WHERE n.previous_result_id=b.id)`,
        [business, pointId, edition.scope],
      );
      ensure(rows.length <= 1);
      if (!rows.length) return null;
      const row = rows[0];
      uuid(row.id);
      ensure(['failed', 'uncertain', 'success'].includes(row.state));
      return Object.freeze({
        id: row.id,
        state: String(row.state),
        startedAt: (row.started_at as Date).toISOString(),
        finishedAt: (row.finished_at as Date).toISOString(),
      });
    });
  }
  async function anchors(signal: AbortSignal): Promise<readonly Anchor[]> {
    return session(connections, 'reader', signal, async (client) => {
      const { rows } = await client.query(
        `SELECT point_id,manifest_sha256,manifest_byte_size,manifest_version_id,retain_until FROM crest.backup_runs
        WHERE business_id=$1 AND scope=$2 AND state='success' AND retain_until>clock_timestamp()
        ORDER BY snapshot_at DESC LIMIT 10001`,
        [business, edition.scope],
      );
      ensure(rows.length <= 10000);
      return rows.map((row) => {
        uuid(row.point_id);
        digest(row.manifest_sha256);
        natural(row.manifest_byte_size, 1, 65536);
        ensure(typeof row.manifest_version_id === 'string' && row.manifest_version_id.length > 0);
        return Object.freeze({
          pointId: row.point_id,
          versionId: row.manifest_version_id,
          byteSize: row.manifest_byte_size,
          sha256: row.manifest_sha256,
          retainUntil: (row.retain_until as Date).toISOString(),
        });
      });
    });
  }

  async function record(
    start: AuditStart,
    detail: Record<string, string | number | null>,
    signal: AbortSignal,
  ) {
    uuid(start.pointId);
    time(start.startedAt);
    if (start.previousResultId !== undefined) uuid(start.previousResultId);
    const row = {
      business_id: business,
      id: randomUUID(),
      point_id: start.pointId,
      previous_result_id: start.previousResultId ?? null,
      scope: edition.scope,
      started_at: start.startedAt,
      database_major: 17,
      source_schema_version: edition.sourceSchemaVersion,
      migration_registry_sha256: edition.migrationRegistrySha256,
      app_release_id: edition.appReleaseId,
      application_image_digest: edition.applicationImageDigest,
      worker_image_digest: edition.workerImageDigest,
      key_id: edition.recipientSha256,
      ...detail,
    };
    const columns = Object.keys(row);
    // INSERT deliberately has no RETURNING or ON CONFLICT. After an uncertain
    // response, reconcile the random result ID on the independent connection.
    let dispatched = false;
    try {
      await session(connections, 'writer', signal, async (client) => {
        signal.throwIfAborted();
        dispatched = true;
        const reply = await client.query(
          'INSERT INTO crest.backup_runs (' +
            columns.join(',') +
            ',finished_at) VALUES (' +
            columns.map((_, i) => '$' + (i + 1)).join(',') +
            ',statement_timestamp())',
          Object.values(row),
        );
        ensure(reply.rowCount === 1);
      });
    } catch (error) {
      if (!dispatched) throw error;
    }
    const result = await session(connections, 'reader', AbortSignal.timeout(15000), async (client) => {
      const { rows } = await client.query(
        'SELECT ' + columns.join(',') + ',finished_at FROM crest.backup_runs WHERE business_id=$1 AND id=$2',
        [business, row.id],
      );
      ensure(rows.length === 1);
      const { finished_at, ...actual } = rows[0];
      for (const key of columns) if (actual[key] instanceof Date) actual[key] = actual[key].toISOString();
      ensure(isDeepStrictEqual(actual, row));
      return Object.freeze({ id: row.id, at: (finished_at as Date).toISOString() });
    });
    return result;
  }
  return Object.freeze({
    inspect,
    anchors,
    async failure(
      start: AuditStart,
      reason:
        | 'CAPTURE_FAILED'
        | 'VAULT_FAILED'
        | 'VERIFICATION_FAILED'
        | 'CANCELLED'
        | 'DEADLINE'
        | 'OUTCOME_UNKNOWN',
      signal: AbortSignal,
    ) {
      return record(
        start,
        { state: reason === 'OUTCOME_UNKNOWN' ? 'uncertain' : 'failed', error_code: reason },
        signal,
      );
    },
    async complete(
      start: AuditStart,
      selected: SelectedRecoveryPoint,
      catalog: RecoveryCatalog,
      approval: PublicationAcceptance,
      signal: AbortSignal,
    ) {
      requireAcceptance(approval);
      const { point } = requireRecoveryPoint(selected),
        counts = retentionCounts(catalog);
      const entry = catalog.entries.find((row) => row.point === point);
      ensure(
        entry &&
          start.pointId === point.pointId &&
          isDeepStrictEqual(edition, approval.edition) &&
          point.editionSha256 === sha(JSON.stringify(edition)) &&
          point.catalogId === recoveryCatalogId(edition) &&
          point.approvalSha256 === sha(JSON.stringify(approval)) &&
          point.drillAt === approval.drillAt &&
          point.drillReportSha256 === approval.reports.completeRestore,
      );
      const { receipt } = entry;
      const result = await record(
        start,
        {
          state: 'success',
          snapshot_at: point.snapshotAt,
          snapshot_id: point.snapshotId,
          object_count: String(point.objects),
          verified_artifact_count: point.artifacts,
          manifest_key: receipt.key,
          manifest_version_id: receipt.versionId,
          manifest_byte_size: receipt.byteSize,
          manifest_sha256: receipt.sha256,
          retain_until: receipt.retainUntil,
          verification_report_sha256: point.dependencies.sha256,
          retained_daily: counts.daily,
          retained_monthly: counts.monthly,
          retained_intraday: counts.intraday,
          drill_verified_at: point.drillAt,
          drill_report_sha256: point.drillReportSha256,
        },
        signal,
      );
      const confirmation = Object.freeze({
        id: result.id,
        pointId: point.pointId,
        verifiedAt: result.at,
        completeBackup: true as const,
      });
      terminal.set(confirmation, Object.freeze({ runId: point.pointId, at: result.at }));
      return confirmation;
    },
  });
}
