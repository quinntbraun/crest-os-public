import {isVolumeEdition} from '../export/volume-edition.ts';
import { recoveryDatabaseEndpoint } from './recovery-database-endpoint.ts';
// Read-only comparison after separately authorized isolated database application.
// This does not authorize pg_restore, create credentials or approve reopening.
import pg from 'pg';
import { createHash } from 'node:crypto';
import { lstat } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { preparedRecoveryDatabase } from './recovery-run-restore.ts';
import { parseRecoveryJson } from './recovery-json.ts';
import { hashRecoveryReleaseFile } from './recovery-release-files.ts';
import { withRecoveryBackupLease } from './recovery-backup-lease.ts';
import { verifyRecoveryBackupReader } from './recovery-backup-reader.ts';
import { captureRecoveryDatabaseInventory } from './recovery-database-inventory.ts';
import { captureRecoveryOriginalInventory } from './recovery-original-inventory.ts';
import { captureRecoveryFinancialControls } from './recovery-financial-controls.ts';
type VerifiedComparison = Readonly<{
  pointId: string;
  businessId: string;
  sourceSchemaVersion: import('./recovery-source-profile.ts').RecoverySourceSchemaVersion;
  migrationRegistrySha256: string;
  destinationDatabase: string;
  endpoint: string;
  migrations: readonly Readonly<{ version: string; name: string }>[];
  roles: unknown;
  tables: readonly Readonly<{
    schema: string;
    name: string;
    kind: string;
    rowCount: string;
    rowMultisetSha256: string;
  }>[];
  postedBusinesses: readonly Readonly<{
    businessId: string;
    throughOn: string;
    timeZone: string;
    eventCount: string;
  }>[];
  eventFingerprint: Readonly<{ rowCount: string; rowMultisetSha256: string }>;
}>;
const verifiedComparisons = new WeakMap<object, VerifiedComparison>();
export function verifiedRecoveryDatabaseComparison(value: unknown): VerifiedComparison {
  const result = value && typeof value === 'object' ? verifiedComparisons.get(value) : undefined;
  if (!result) throw new RecoveryRestoredDatabaseError('preflight');
  return result;
}
type Stage = 'preflight' | 'files' | 'reader' | 'capture' | 'compare';
export class RecoveryRestoredDatabaseError extends Error {
  readonly stage: Stage;
  constructor(stage: Stage) {
    super('RECOVERY_RESTORED_DATABASE_REVIEW_REQUIRED');
    this.name = 'RecoveryRestoredDatabaseError';
    this.stage = stage;
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new RecoveryRestoredDatabaseError('preflight');
}
export async function verifyRecoveryRestoredDatabase(
  input: Readonly<{ prepared: unknown; client: pg.Client; registrySource: string }>,
  external: AbortSignal,
) {
  let stage: Stage = 'preflight';
  const client = input.client;
  try {
    external.throwIfAborted();
    require(client instanceof pg.Client);
    const source = preparedRecoveryDatabase(input.prepared),
      registrySource = input.registrySource;
    require(
      typeof registrySource === 'string' &&
        Buffer.byteLength(registrySource) <= 1048576 &&
        createHash('sha256').update(registrySource).digest('hex') === source.binding.migrationRegistrySha256,
    );
    const signal = AbortSignal.any([
      external,
      AbortSignal.timeout(isVolumeEdition(source.binding.sourceSchemaVersion) ? 90 * 60000 : 900000),
    ]);
    const registry = parseRecoveryJson(registrySource, 1048576) as Record<string, unknown>;
    require(
      registry &&
        Object.keys(registry).sort().join(',') === 'migrations,schemaVersion' &&
        registry.schemaVersion === 1 &&
        Array.isArray(registry.migrations) &&
        registry.migrations.length === source.binding.sourceSchemaVersion,
    );
    const migrations = Object.freeze(
      registry.migrations.map((value) => {
        require(value && typeof value === 'object');
        const item = value as Record<string, unknown>;
        require(
          Object.keys(item).sort().join(',') === 'file,sha256,version' &&
            typeof item.version === 'string' &&
            /^\d{14}$/.test(item.version) &&
            typeof item.file === 'string' &&
            new RegExp('^' + item.version + '_[a-z0-9_]+\\.sql$').test(item.file) &&
            typeof item.sha256 === 'string' &&
            /^[a-f0-9]{64}$/.test(item.sha256),
        );
        return Object.freeze({ version: item.version, name: item.file.slice(15, -4) });
      }),
    );
    stage = 'files';
    async function checkFiles() {
      const checked = await Promise.allSettled(
        [source.database, source.metadata].map(async (file) => {
          const info = await lstat(file.path);
          require(
            info.isFile() &&
              (process.platform !== 'linux' ||
                ((info.mode & 0o077) === 0 && (info.uid === 0 || info.uid === process.getuid!()))),
          );
          const actual = await hashRecoveryReleaseFile(file.path, signal);
          require(actual.byteSize === file.byteSize && actual.sha256 === file.sha256);
        }),
      );
      require(checked.every((result) => result.status === 'fulfilled'));
    }
    await checkFiles();
    return await withRecoveryBackupLease(
      client,
      source.binding.businessId,
      signal,
      async (lease) => {
        stage = 'reader';
        await verifyRecoveryBackupReader(client, migrations);
        stage = 'capture';
        const captured = await lease.capture(async (snapshot) => ({
            database: (await captureRecoveryDatabaseInventory(snapshot, lease.signal)).forRecoveryTools(),
            originals: (await captureRecoveryOriginalInventory(snapshot, lease.signal)).forRecoveryTools(),
            financial: (await captureRecoveryFinancialControls(snapshot, lease.signal)).forRecoveryTools(),
            postedBusinesses: (
              await snapshot.query(
                `WITH counts AS (SELECT business_id,count(*)::text AS event_count FROM crest.financial_events GROUP BY business_id), latest AS (SELECT DISTINCT ON(business_id) business_id,effective_on,time_zone FROM crest.financial_events ORDER BY business_id,effective_on DESC,posted_at DESC,id DESC) SELECT c.business_id::text,to_char(effective_on,'YYYY-MM-DD') AS through_on,time_zone,event_count FROM counts c JOIN latest l ON l.business_id=c.business_id ORDER BY c.business_id LIMIT 10001`,
              )
            ).rows,
            endpoint: await recoveryDatabaseEndpoint(client, (sql) => snapshot.query(sql)),
          })),
          current = captured.value;
        stage = 'compare';
        require(
          (source.binding.sourceSchemaVersion !== 165 && source.binding.sourceSchemaVersion !== 166) ||
            current.financial.ownerIntervalReviewSourceConsistency !== undefined,
        );
        for (const key of [
          'tables',
          'roles',
          'roleCreationOrder',
          'extensions',
          'rowCount',
          'fingerprint',
          'sequenceValuesTransactional',
        ] as const)
          require(isDeepStrictEqual(current.database[key], source.inventory[key]));
        for (const key of ['objects', 'stagingReservations', 'pendingCount', 'scope'] as const)
          require(isDeepStrictEqual(current.originals[key], source.originals[key]));
        for (const key of [
          'centTotals',
          'entries',
          'trialBalance',
          'journalDebitCents',
          'journalCreditCents',
          'journalBalanced',
          'fullBusinessReconciliationVerified',
          'ownerIntervalReviewSourceConsistency',
        ] as const)
          require(isDeepStrictEqual(current.financial[key], source.financial[key]));
        await checkFiles();
        await lease.assertHeld();
        const evidence = Object.freeze({
          profile: 'crest.restored-database-comparison.v1' as const,
          pointId: source.binding.pointId,
          businessId: source.binding.businessId,
          sourceSnapshotId: source.snapshotId,
          destinationSnapshotId: captured.snapshot.id,
          sourceSchemaVersion: source.binding.sourceSchemaVersion,
          destinationDatabase: captured.snapshot.database,
          sourceServerVersion: source.inventory.serverVersion,
          destinationServerVersion: current.database.serverVersion,
          tableCount: current.database.tables.length,
          rowCount: current.database.rowCount,
          roleCount: current.database.roles.length,
          exactTableContentsVerified: true as const,
          exactFinancialComparisonsVerified: true as const,
          originalInventoryVerified: true as const,
          migrationNamesVerified: true as const,
          destinationIsolationVerified: false as const,
          securityAndIncidentAcceptance: false as const,
          fullBusinessReconciliationVerified: false as const,
          runtimeActivated: false as const,
          completeBackup: false as const,
        });
        const result = Object.freeze({
          forRecoveryTools: () => evidence,
          toJSON(): never {
            throw new RecoveryRestoredDatabaseError('compare');
          },
        });
        const events = current.database.tables.find(
          (table) => table.schema === 'crest' && table.name === 'financial_events',
        );
        require(events);
        require(current.postedBusinesses.length <= 10000);
        const postedBusinesses = Object.freeze(
          current.postedBusinesses.map((row) => {
            require(
              typeof row.business_id === 'string' &&
                /^[a-f0-9-]{36}$/.test(row.business_id) &&
                typeof row.through_on === 'string' &&
                /^\d{4}-\d{2}-\d{2}$/.test(row.through_on) &&
                typeof row.time_zone === 'string' &&
                row.time_zone.length > 0 &&
                row.time_zone.length <= 128 &&
                typeof row.event_count === 'string' &&
                /^[1-9][0-9]{0,5}$/.test(row.event_count),
            );
            return Object.freeze({
              businessId: row.business_id as string,
              throughOn: row.through_on as string,
              timeZone: row.time_zone as string,
              eventCount: row.event_count as string,
            });
          }),
        );
        require(
          postedBusinesses.reduce((sum, row) => sum + BigInt(row.eventCount), 0n) === BigInt(events.rowCount),
        );
        verifiedComparisons.set(
          result,
          Object.freeze({
            pointId: source.binding.pointId,
            businessId: source.binding.businessId,
            sourceSchemaVersion: source.binding.sourceSchemaVersion,
            migrationRegistrySha256: source.binding.migrationRegistrySha256,
            destinationDatabase: captured.snapshot.database,
            endpoint: current.endpoint,
            migrations,
            roles: source.inventory.roles,
            tables: current.database.tables,
            postedBusinesses,
            eventFingerprint: Object.freeze({
              rowCount: events.rowCount,
              rowMultisetSha256: events.rowMultisetSha256,
            }),
          }),
        );
        return result;
      },
      source.binding.sourceSchemaVersion,
    );
  } catch {
    throw new RecoveryRestoredDatabaseError(stage);
  } finally {
    if (client instanceof pg.Client) await client.end().catch(() => {});
  }
}
