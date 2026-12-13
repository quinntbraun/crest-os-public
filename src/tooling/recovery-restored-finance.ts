import {isVolumeEdition} from '../export/volume-edition.ts';
// Isolated destination verification only. No source/scheduler privileges are
// expanded; no login, grant, repair, posting, replay or application is created.
import pg from 'pg';
import { fingerprintPostedEvents, verifyPostedEvents } from './recovery-event-state.ts';
import { isDeepStrictEqual } from 'node:util';
import { verifiedRecoveryDatabaseComparison } from './recovery-restored-database.ts';
import { recoveryDatabaseEndpoint } from './recovery-database-endpoint.ts';
import { withRecoveryBackupLease } from './recovery-backup-lease.ts';
import { captureRecoveryRoutineCatalog } from './recovery-routine-catalog.ts';
import { recoveryCanonicalSourceProfile } from './recovery-source-profile.ts';
import { captureRecoverySchemaCatalog } from './recovery-schema-catalog.ts';

const verifiedPostings = new WeakMap<object, unknown>();
export function recoveryFinanceProofMatches(value: unknown, comparison: unknown): boolean {
  return !!value && typeof value === 'object' && verifiedPostings.get(value) === comparison;
}
type Stage =
  | 'comparison'
  | 'identity'
  | 'snapshot'
  | 'endpoint'
  | 'migrations'
  | 'roles'
  | 'catalog'
  | 'schema'
  | 'event_state'
  | 'postings';
export class RecoveryRestoredFinanceError extends Error {
  readonly stage: Stage;
  constructor(stage: Stage) {
    super('RECOVERY_RESTORED_FINANCE_REVIEW_REQUIRED');
    this.name = 'RecoveryRestoredFinanceError';
    this.stage = stage;
  }
}
function require(value: unknown): asserts value {
  if (!value) throw Error('REVIEW_REQUIRED');
}
export async function verifyRecoveryRestoredFinance(
  input: Readonly<{ comparison: unknown; client: pg.Client }>,
  external: AbortSignal,
) {
  let stage: Stage = 'comparison';
  const client = input.client;
  try {
    external.throwIfAborted();
    require(client instanceof pg.Client);
    const comparison = verifiedRecoveryDatabaseComparison(input.comparison),
      sourceProfile = recoveryCanonicalSourceProfile(
        comparison.sourceSchemaVersion,
        comparison.migrationRegistrySha256,
      ),
      baseline = sourceProfile.routines;
    require(
      comparison.sourceSchemaVersion === baseline.sourceSchemaVersion &&
        comparison.migrationRegistrySha256 === baseline.migrationRegistrySha256,
    );
    const signal = AbortSignal.any([
      external,
      AbortSignal.timeout(isVolumeEdition(comparison.sourceSchemaVersion) ? 90 * 60000 : 900000),
    ]);
    stage = 'identity';
    await client.query("SET default_transaction_read_only='on'");
    await client.query("SET statement_timeout='5s'");
    const identity = (
      await client.query(`SELECT current_user=session_user
   AND EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname=session_user AND r.rolcanlogin AND NOT(r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls))
   AND EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname='crest_finance_integrity_owner' AND NOT(r.rolcanlogin OR r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls))
   AND (SELECT count(*) FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=session_user))=1
   AND EXISTS(SELECT 1 FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=session_user) AND roleid='crest_finance_integrity_owner'::regrole AND NOT admin_option AND NOT inherit_option AND set_option)
   AND NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member='crest_finance_integrity_owner'::regrole)
   AND NOT EXISTS(SELECT 1 FROM pg_namespace n WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema' AND has_schema_privilege(session_user,n.oid,'CREATE'))
   AND NOT EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname !~ '^pg_' AND n.nspname<>'information_schema' AND c.relkind IN('r','p') AND has_table_privilege(session_user,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER'))
   AS allowed`)
    ).rows[0];
    require(identity?.allowed === true);
    return await withRecoveryBackupLease(
      client,
      comparison.businessId,
      signal,
      async (lease) => {
        stage = 'snapshot';
        const captured = await lease.capture(async (snapshot) => {
          stage = 'endpoint';
          require(
            (await recoveryDatabaseEndpoint(client, (sql) => snapshot.query(sql))) === comparison.endpoint,
          );
          stage = 'migrations';
          require(
            isDeepStrictEqual(
              (
                await snapshot.query(
                  'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version',
                )
              ).rows,
              comparison.migrations,
            ),
          );
          stage = 'roles';
          require(
            isDeepStrictEqual(
              (
                await snapshot.query(
                  "SELECT rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls,rolconnlimit,rolconfig FROM pg_roles WHERE rolname ~ '^crest_[a-z_]+$' AND NOT rolcanlogin ORDER BY oid",
                )
              ).rows,
              comparison.roles,
            ),
          );
          stage = 'catalog';
          const catalog = await captureRecoveryRoutineCatalog(snapshot, lease.signal);
          require(
            catalog.profile === baseline.profile &&
              catalog.routineCount === baseline.routineCount &&
              catalog.sha256 === baseline.sha256,
          );
          stage = 'schema';
          const schema = await captureRecoverySchemaCatalog(snapshot, lease.signal),
            schemaBaseline = sourceProfile.schema;
          require(
            comparison.sourceSchemaVersion === schemaBaseline.sourceSchemaVersion &&
              comparison.migrationRegistrySha256 === schemaBaseline.migrationRegistrySha256 &&
              schema.profile === schemaBaseline.profile &&
              schema.objectCount === schemaBaseline.objectCount &&
              schema.sha256 === schemaBaseline.sha256,
          );
          await snapshot.query('SET LOCAL ROLE crest_finance_integrity_owner');
          stage = 'event_state';
          require(
            isDeepStrictEqual(
              await fingerprintPostedEvents(snapshot, lease.signal),
              comparison.eventFingerprint,
            ),
          );
          stage = 'postings';
          const checked = await verifyPostedEvents(snapshot, lease.signal);
          stage = 'event_state';
          require(
            String(checked) === comparison.eventFingerprint.rowCount &&
              isDeepStrictEqual(
                await fingerprintPostedEvents(snapshot, lease.signal),
                comparison.eventFingerprint,
              ),
          );
          return checked;
        });
        await lease.assertHeld();
        const evidence = Object.freeze({
          profile: 'crest.restored-financial-postings.v1' as const,
          pointId: comparison.pointId,
          businessId: comparison.businessId,
          destinationDatabase: comparison.destinationDatabase,
          snapshotId: captured.snapshot.id,
          checkedEventCount: captured.value,
          canonicalRoutineCatalogVerified: true as const,
          canonicalSchemaCatalogVerified: true as const,
          canonicalPostingRulesVerified: true as const,
          exactEventStateMatchesComparison: true as const,
          atomicWithDataComparison: false as const,
          fullBusinessReconciliationVerified: false as const,
          securityAndIncidentAcceptance: false as const,
          runtimeActivated: false as const,
          completeBackup: false as const,
        });
        const result = Object.freeze({
          forRecoveryTools: () => evidence,
          toJSON(): never {
            throw new RecoveryRestoredFinanceError('postings');
          },
        });
        verifiedPostings.set(result, input.comparison);
        return result;
      },
      comparison.sourceSchemaVersion,
    );
  } catch {
    throw new RecoveryRestoredFinanceError(stage);
  } finally {
    if (client instanceof pg.Client) await client.end().catch(() => {});
  }
}
