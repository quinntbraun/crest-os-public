import 'server-only';
import pg from 'pg';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { verifiedHostedInstall176Baseline } from './hosted-install176-baseline.ts';
import { withRecoveryCatalogSession } from './recovery-catalog-session.ts';
import { captureRecoveryRoutineCatalog } from './recovery-routine-catalog.ts';
import { captureRecoverySchemaCatalog } from './recovery-schema-catalog.ts';
import { managedInstallEdition } from './managed-install-edition.ts';

export type HostedInstall176TargetStage =
  | 'binding'
  | 'identity'
  | 'shape'
  | 'roles'
  | 'history'
  | 'catalogs'
  | 'auth'
  | 'business';
export class HostedInstall176TargetError extends Error {
  readonly stage: HostedInstall176TargetStage;
  constructor(stage: HostedInstall176TargetStage = 'binding') {
    super('HOSTED_INSTALL176_TARGET_REVIEW_REQUIRED');
    this.name = 'HostedInstall176TargetError';
    this.stage = stage;
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new HostedInstall176TargetError();
}
const hash = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex');

// Inspection only. The caller already owns the dedicated install reservation;
// no connection, lock acquisition, mutation, retry or activation is performed.
export async function inspectHostedInstall176Target(
  input: Readonly<{ client: pg.Client; baselineProof: unknown; targetSha256: string }>,
  signal: AbortSignal,
) {
  let stage: HostedInstall176TargetStage = 'binding';
  try {
    require(
      input &&
        Object.keys(input).sort().join(',') === 'baselineProof,client,targetSha256' &&
        input.client instanceof pg.Client &&
        /^[a-f0-9]{64}$/.test(input.targetSha256),
    );
    const request = Object.freeze({ ...input }),
      baseline = verifiedHostedInstall176Baseline(request.baselineProof),
      manifestBytes = Buffer.from(baseline.baselineManifest);
    require(
      hash(manifestBytes) === baseline.baselineManifestSha256 &&
        /^[a-f0-9]{64}$/.test(baseline.historyRowsSha256),
    );
    const metadata = JSON.parse(manifestBytes.toString('utf8')) as {
      profile: string;
      migrationRegistrySha256: string;
      metadata: { roles: { name: string; bypassRls: boolean }[] };
    };
    const edition = managedInstallEdition(metadata.migrationRegistrySha256),
      { catalog, version } = edition;
    require(metadata.profile === edition.baselineProfile);
    return await withRecoveryCatalogSession(request.client, signal, async (snapshot, active) => {
      stage = 'identity';
      const identity = (
        await snapshot.query(
          'SELECT system_identifier::text,current_database() AS database,(SELECT oid::text FROM pg_database WHERE datname=current_database()) AS oid FROM pg_control_system()',
        )
      ).rows[0];
      require(
        identity &&
          hash(JSON.stringify([identity.system_identifier, identity.database, identity.oid])) ===
            request.targetSha256,
      );
      stage = 'shape';
      const namespaces = (
        await snapshot.query(
          "SELECT nspname FROM pg_namespace WHERE nspname IN('crest','crest_private','crest_commands','supabase_migrations') ORDER BY nspname",
        )
      ).rows;
      const roles = (
        await snapshot.query(
          "SELECT rolname,rolcanlogin,rolinherit,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,rolconfig FROM pg_roles WHERE rolname~'^(crest_|managed_install_)' ORDER BY rolname LIMIT 257",
        )
      ).rows;
      require(roles.length <= 256);
      const provider = (
        await snapshot.query(
          "SELECT r.rolsuper AS superuser,r.rolcreaterole AS create_role,r.rolbypassrls AS bypass_rls,has_database_privilege(current_user,current_database(),'CREATE') AS database_create,to_regclass('auth.sessions') IS NOT NULL AS sessions_present,to_regclass('auth.mfa_factors') IS NOT NULL AS factors_present FROM pg_roles r WHERE r.rolname=current_user",
        )
      ).rows[0];
      require(provider && Object.values(provider).every((value) => typeof value === 'boolean'));
      const policies = (
        await snapshot.query(
          "SELECT n.nspname AS schema,p.polname AS name,p.polcmd::text AS command,p.polpermissive AS permissive,pg_get_expr(p.polqual,p.polrelid,false) AS expression,p.polwithcheck IS NULL AS no_check,(SELECT array_agg(r.rolname::text ORDER BY r.rolname) FROM pg_roles r WHERE r.oid=ANY(p.polroles)) AS roles FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('auth','storage') AND p.polname~'^crest_' ORDER BY n.nspname,p.polname LIMIT 33",
        )
      ).rows;
      require(policies.length <= 32);
      const installerPrivilegesObserved =
        provider.superuser === false &&
        provider.create_role === true &&
        provider.bypass_rls === true &&
        provider.database_create === true &&
        provider.sessions_present === true &&
        provider.factors_present === true;
      if (namespaces.length === 0 && roles.length === 0 && policies.length === 0)
        return Object.freeze({
          profile: `crest.hosted-install-target${version}.v1` as const,
          targetSha256: request.targetSha256,
          state: 'empty' as const,
          installerPrivilegesObserved,
          coreSchemaVerified: false,
          exactMigrationHistoryVerified: false,
          installationAuthorized: false,
          productionReady: false,
          retryAuthorized: false,
        });
      require(
        isDeepStrictEqual(
          namespaces.map((row) => row.nspname),
          ['crest', 'crest_commands', 'crest_private', 'supabase_migrations'],
        ),
      );
      stage = 'roles';
      const expectedRoles = [...metadata.metadata.roles].sort((a, b) =>
        a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
      );
      require(roles.length === expectedRoles.length);
      for (let i = 0; i < roles.length; i++) {
        const row = roles[i]!,
          expected = expectedRoles[i]!;
        require(
          row.rolname === expected.name &&
            row.rolcanlogin === false &&
            row.rolinherit === false &&
            row.rolsuper === false &&
            row.rolcreatedb === false &&
            row.rolcreaterole === false &&
            row.rolreplication === false &&
            row.rolbypassrls === expected.bypassRls &&
            row.rolconfig === null,
        );
      }
      stage = 'history';
      const history = (
        await snapshot.query(
          'SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version',
        )
      ).rows;
      require(edition.history(history) && hash(JSON.stringify(history)) === baseline.historyRowsSha256);
      stage = 'catalogs';
      const routines = await captureRecoveryRoutineCatalog(snapshot, active),
        schema = await captureRecoverySchemaCatalog(snapshot, active);
      require(
        routines.routineCount === catalog.routineCount &&
          routines.sha256 === catalog.routineSha256 &&
          schema.objectCount === catalog.schemaObjectCount &&
          schema.sha256 === catalog.schemaSha256,
      );
      stage = 'auth';
      const auth = policies.filter((row) => row.schema === 'auth');
      require(
        isDeepStrictEqual(
          auth.map((row) => row.name),
          ['crest_auth_reader_sessions', 'crest_native_export_factor_reader'],
        ) &&
          auth.every(
            (row) =>
              row.command === 'r' &&
              row.permissive === true &&
              row.expression === 'true' &&
              row.no_check === true &&
              isDeepStrictEqual(row.roles, ['crest_auth_reader']),
          ),
      );
      const readable = (
        await snapshot.query(
          "SELECT c.relname AS relation,a.attname AS column FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='auth' AND c.relname IN('sessions','mfa_factors') AND a.attnum>0 AND NOT a.attisdropped AND has_column_privilege('crest_auth_reader',c.oid,a.attnum,'SELECT') ORDER BY c.relname,a.attname",
        )
      ).rows;
      require(
        isDeepStrictEqual(readable, [
          { relation: 'mfa_factors', column: 'factor_type' },
          { relation: 'mfa_factors', column: 'id' },
          { relation: 'mfa_factors', column: 'status' },
          { relation: 'mfa_factors', column: 'user_id' },
          { relation: 'sessions', column: 'aal' },
          { relation: 'sessions', column: 'factor_id' },
          { relation: 'sessions', column: 'id' },
          { relation: 'sessions', column: 'not_after' },
          { relation: 'sessions', column: 'user_id' },
        ]),
      );
      require(
        (
          await snapshot.query(
            "SELECT has_schema_privilege('crest_auth_reader','auth','USAGE') AS broad_usage",
          )
        ).rows[0]?.broad_usage === false,
      );
      stage = 'business';
      const businessCount = (await snapshot.query('SELECT count(*)::integer AS count FROM crest.businesses'))
        .rows[0]?.count;
      require(Number.isSafeInteger(businessCount) && businessCount >= 0);
      return Object.freeze({
        profile: `crest.hosted-install-target${version}.v1` as const,
        targetSha256: request.targetSha256,
        state:
          businessCount === 0
            ? ('installed_empty' as const)
            : ('installed_business_present_review_required' as const),
        installerPrivilegesObserved,
        coreSchemaVerified: true,
        exactMigrationHistoryVerified: true,
        providerSessionColumnBoundaryVerified: true,
        providerStoragePolicyCount: policies.filter((row) => row.schema === 'storage').length,
        businessCount,
        installationAuthorized: false,
        productionReady: false,
        retryAuthorized: false,
      });
    });
  } catch {
    throw new HostedInstall176TargetError(stage);
  }
}
