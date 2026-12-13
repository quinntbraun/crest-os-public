import {isVolumeEdition} from '../export/volume-edition.ts';
// Offline posted-account controls in a fenced restored database. The caller
// supplies a separate restricted account-owner identity; no grants are created.
import pg from 'pg';
import { fingerprintPostedEvents } from './recovery-event-state.ts';
import { isDeepStrictEqual } from 'node:util';
import { verifiedRecoveryDatabaseComparison } from './recovery-restored-database.ts';
import { recoveryDatabaseEndpoint } from './recovery-database-endpoint.ts';
import { withRecoveryBackupLease } from './recovery-backup-lease.ts';
import { captureRecoveryRoutineCatalog } from './recovery-routine-catalog.ts';
import { recoveryCanonicalSourceProfile } from './recovery-source-profile.ts';
import { captureRecoverySchemaCatalog } from './recovery-schema-catalog.ts';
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
  | 'postings'
  | 'controls';
export class RecoveryRestoredAccountControlsError extends Error {
  readonly stage: Stage;
  constructor(stage: Stage) {
    super('RECOVERY_RESTORED_ACCOUNT_CONTROLS_REVIEW_REQUIRED');
    this.name = 'RecoveryRestoredAccountControlsError';
    this.stage = stage;
  }
}
function require(value: unknown): asserts value {
  if (!value) throw Error('REVIEW_REQUIRED');
}
export async function verifyRecoveryRestoredAccountControls(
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
    const version = comparison.sourceSchemaVersion;
    const signal = AbortSignal.any([external, AbortSignal.timeout(isVolumeEdition(version) ? 90 * 60000 : 900000)]);
    const typedControls = version === 176 || version === 177 || isVolumeEdition(version);
    const openingMode = typedControls || (version >= 144 && version <= 173);
    const actualReturnMode = typedControls || (version >= 157 && version <= 173);
    const reportVersion = typedControls ? 16 : actualReturnMode ? 15 : openingMode ? 12 : 11;
    stage = 'identity';
    await client.query("SET default_transaction_read_only='on'");
    await client.query("SET statement_timeout='5s'");
    const identity = (
      await client.query(`SELECT current_user=session_user
   AND EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname=session_user AND r.rolcanlogin AND NOT(r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls))
   AND EXISTS(SELECT 1 FROM pg_roles r WHERE r.rolname='crest_finance_account_owner' AND NOT(r.rolcanlogin OR r.rolsuper OR r.rolinherit OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication OR r.rolbypassrls))
   AND (SELECT count(*) FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=session_user))=1
   AND EXISTS(SELECT 1 FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=session_user) AND roleid='crest_finance_account_owner'::regrole AND NOT admin_option AND NOT inherit_option AND set_option)
   AND NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member='crest_finance_account_owner'::regrole)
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
          await snapshot.query('SET LOCAL ROLE crest_finance_account_owner');
          stage = 'event_state';
          require(
            isDeepStrictEqual(
              await fingerprintPostedEvents(snapshot, lease.signal, comparison.postedBusinesses),
              comparison.eventFingerprint,
            ),
          );
          let openingIncluded = false;
          const checked = [];
          for (const business of comparison.postedBusinesses) {
            lease.signal.throwIfAborted();
            stage = 'controls';
            await snapshot.query("SELECT set_config('crest.business_id',$1,true)", [business.businessId]);
            const includesOpening =
              openingMode &&
              (
                await snapshot.query(
                  'SELECT EXISTS(SELECT 1 FROM crest.opening_cutovers WHERE business_id=$1::uuid AND cutover_on<=$2::date) AS included',
                  [business.businessId, business.throughOn],
                )
              ).rows[0]?.included === true;
            const sql = typedControls
              ? 'SELECT crest_private.unclassified_report_context176($1::uuid,$2::date,$3::text) AS report'
              : actualReturnMode
                ? 'SELECT crest_private.owner_actual_return_report_context($1::uuid,$2::date,$3::text) AS report'
                : openingMode
                  ? 'SELECT crest_private.fictional_opening_report_context($1::uuid,$2::date,$3::text) AS report'
                  : 'SELECT crest_private.fictional_posted_report_context($1::uuid,$2::date,$3::text,true) AS report';
            const row = (
                await snapshot.query(sql, [business.businessId, business.throughOn, business.timeZone])
              ).rows[0],
              report = row?.report;
            require(
              report &&
                report.schemaVersion === reportVersion &&
                report.businessId === business.businessId &&
                report.currency === 'USD' &&
                report.timeZone === business.timeZone &&
                report.throughOn === business.throughOn &&
                report.postedEventCount === business.eventCount,
            );
            require(
              report.coverage?.complete === false &&
                report.coverage.openingBalancesIncluded === includesOpening &&
                report.coverage.reconciliationVerified === false,
            );
            for (const name of [
              'ledgerBalanced',
              'receivablesTie',
              'moneyMovementsTie',
              'customerFundsTie',
              'taxPayableTie',
              'supplierPayablesTie',
            ])
              require(report.controls?.[name] === true);
            if (openingMode) require(report.controls?.openingSourcesTie === true);
            if (actualReturnMode)
              require(report.controls?.feeSourcesTie === true && report.controls?.ownerSourcesTie === true);
            if (typedControls)
              require(
                report.controls?.unclassifiedSourcesTie === true &&
                  report.controls?.capitalRecognitionSourcesTie === true,
              );
            openingIncluded ||= includesOpening;
            checked.push(
              Object.freeze({
                ...business,
                ...(openingMode ? { openingBalancesIncluded: includesOpening } : {}),
                controls: Object.freeze({
                  ledgerBalanced: true as const,
                  receivablesTie: true as const,
                  moneyMovementsTie: true as const,
                  customerFundsTie: true as const,
                  taxPayableTie: true as const,
                  supplierPayablesTie: true as const,
                  ...(openingMode ? { openingSourcesTie: true as const } : {}),
                  ...(actualReturnMode
                    ? { feeSourcesTie: true as const, ownerSourcesTie: true as const }
                    : {}),
                  ...(typedControls
                    ? { unclassifiedSourcesTie: true as const, capitalRecognitionSourcesTie: true as const }
                    : {}),
                }),
              }),
            );
          }
          stage = 'event_state';
          require(
            isDeepStrictEqual(
              await fingerprintPostedEvents(snapshot, lease.signal, comparison.postedBusinesses),
              comparison.eventFingerprint,
            ),
          );
          return Object.freeze({ businesses: Object.freeze(checked), openingIncluded });
        });
        await lease.assertHeld();
        const evidence = Object.freeze({
          profile: openingMode
            ? ('crest.restored-posted-account-controls.v2' as const)
            : ('crest.restored-posted-account-controls.v1' as const),
          pointId: comparison.pointId,
          businessId: comparison.businessId,
          destinationDatabase: comparison.destinationDatabase,
          snapshotId: captured.snapshot.id,
          checkedBusinessCount: captured.value.businesses.length,
          businesses: captured.value.businesses,
          canonicalRoutineCatalogVerified: true as const,
          canonicalSchemaCatalogVerified: true as const,
          canonicalPostedAccountControlsVerified: true as const,
          exactEventStateMatchesComparison: true as const,
          atomicWithDataComparison: false as const,
          openingBalancesIncluded: captured.value.openingIncluded,
          fullBusinessReconciliationVerified: false as const,
          securityAndIncidentAcceptance: false as const,
          runtimeActivated: false as const,
          completeBackup: false as const,
        });
        return Object.freeze({
          forRecoveryTools: () => evidence,
          toJSON(): never {
            throw new RecoveryRestoredAccountControlsError('controls');
          },
        });
      },
      version,
    );
  } catch {
    throw new RecoveryRestoredAccountControlsError(stage);
  } finally {
    if (client instanceof pg.Client) await client.end().catch(() => {});
  }
}
