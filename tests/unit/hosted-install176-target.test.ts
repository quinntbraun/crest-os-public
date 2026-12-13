import pg from 'pg';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const seams = vi.hoisted(() => ({ baseline: vi.fn(), session: vi.fn(), routines: vi.fn(), schema: vi.fn() }));
vi.mock('../../src/tooling/hosted-install176-baseline.ts', () => ({
  verifiedHostedInstall176Baseline: seams.baseline,
}));
vi.mock('../../src/tooling/recovery-catalog-session.ts', () => ({
  withRecoveryCatalogSession: seams.session,
}));
vi.mock('../../src/tooling/recovery-routine-catalog.ts', () => ({
  captureRecoveryRoutineCatalog: seams.routines,
}));
vi.mock('../../src/tooling/recovery-schema-catalog.ts', () => ({
  captureRecoverySchemaCatalog: seams.schema,
}));
import { inspectHostedInstall176Target } from '../../src/tooling/hosted-install176-target.ts';
import { resolutionReference176RecoveryCatalog as catalog } from '../../src/tooling/resolution-reference176-catalog.ts';
const hash = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex'),
  signal = () => new AbortController().signal;
afterEach(() => vi.clearAllMocks());
function fixture(installed = true) {
  const client = new pg.Client(),
    history = (
      JSON.parse(readFileSync('tests/support/registered176-migration-checksums.json', 'utf8')) as {
        migrations: { version: string; file: string }[];
      }
    ).migrations.map((row) => ({
      version: row.version,
      name: row.file.slice(15, -4),
      statements: ['fictional immutable SQL'],
    })),
    baselineManifest = Buffer.from(
      JSON.stringify({
        profile: 'crest.managed-install-baseline176.v1',
        migrationRegistrySha256: catalog.migrationRegistrySha256,
        metadata: { roles: [{ name: 'crest_auth_reader', bypassRls: false }] },
      }),
    ),
    baseline = {
      baselineManifest,
      baselineManifestSha256: hash(baselineManifest),
      historyRowsSha256: hash(JSON.stringify(history)),
    };
  seams.baseline.mockReturnValue(baseline);
  const identity = { system_identifier: 'fictional-system', database: 'fictional-database', oid: '150' },
    input = {
      client,
      baselineProof: { fictional: true },
      targetSha256: hash(JSON.stringify(Object.values(identity))),
    },
    namespaces = installed
      ? ['crest', 'crest_commands', 'crest_private', 'supabase_migrations'].map((nspname) => ({ nspname }))
      : [],
    roles = installed
      ? [
          {
            rolname: 'crest_auth_reader',
            rolcanlogin: false,
            rolinherit: false,
            rolsuper: false,
            rolcreatedb: false,
            rolcreaterole: false,
            rolreplication: false,
            rolbypassrls: false,
            rolconfig: null,
          },
        ]
      : [],
    policies = installed
      ? ['crest_auth_reader_sessions', 'crest_native_export_factor_reader'].map((name) => ({
          schema: 'auth',
          name,
          command: 'r',
          permissive: true,
          expression: 'true',
          no_check: true,
          roles: ['crest_auth_reader'],
        }))
      : [],
    provider = {
      superuser: false,
      create_role: true,
      bypass_rls: true,
      database_create: true,
      sessions_present: true,
      factors_present: true,
    },
    usage = { broad_usage: false },
    business = { count: 0 };
  const columns = [
    ['mfa_factors', 'factor_type'],
    ['mfa_factors', 'id'],
    ['mfa_factors', 'status'],
    ['mfa_factors', 'user_id'],
    ['sessions', 'aal'],
    ['sessions', 'factor_id'],
    ['sessions', 'id'],
    ['sessions', 'not_after'],
    ['sessions', 'user_id'],
  ].map(([relation, column]) => ({ relation, column }));
  const query = vi.fn(async (sql: string) => {
    if (sql.startsWith('SELECT system_identifier')) return { rows: [identity] };
    if (sql.startsWith('SELECT nspname')) return { rows: namespaces };
    if (sql.startsWith('SELECT rolname')) return { rows: roles };
    if (sql.startsWith('SELECT r.rolsuper')) return { rows: [provider] };
    if (sql.startsWith('SELECT n.nspname AS schema')) return { rows: policies };
    if (sql.startsWith('SELECT version,name,statements')) return { rows: history };
    if (sql.startsWith('SELECT c.relname AS relation')) return { rows: columns };
    if (sql.startsWith('SELECT has_schema_privilege')) return { rows: [usage] };
    if (sql.startsWith('SELECT count(*)')) return { rows: [business] };
    throw Error('UNEXPECTED_FICTIONAL_QUERY');
  });
  seams.session.mockImplementation(async (_client, active, work) => {
    active.throwIfAborted();
    return work({ query }, active);
  });
  seams.routines.mockResolvedValue({ routineCount: catalog.routineCount, sha256: catalog.routineSha256 });
  seams.schema.mockResolvedValue({ objectCount: catalog.schemaObjectCount, sha256: catalog.schemaSha256 });
  return { input, history, baseline, namespaces, roles, policies, provider, usage, business, columns, query };
}
it('distinguishes empty from exact installed state and never issues installation authority', async () => {
  let f = fixture(false);
  expect(await inspectHostedInstall176Target(f.input, signal())).toMatchObject({
    state: 'empty',
    coreSchemaVerified: false,
    installationAuthorized: false,
    retryAuthorized: false,
  });
  expect(seams.routines).not.toHaveBeenCalled();
  f = fixture();
  expect(await inspectHostedInstall176Target(f.input, signal())).toMatchObject({
    state: 'installed_empty',
    coreSchemaVerified: true,
    exactMigrationHistoryVerified: true,
    providerSessionColumnBoundaryVerified: true,
    businessCount: 0,
    installationAuthorized: false,
    productionReady: false,
    retryAuthorized: false,
  });
});
it.each([
  'target',
  'manifest',
  'namespace',
  'roles',
  'history-name',
  'history-statements',
  'routines',
  'schema',
  'policy',
  'secret-column',
  'broad-auth-usage',
])('refuses changed %s evidence', async (kind) => {
  const f = fixture();
  if (kind === 'target') f.input.targetSha256 = 'e'.repeat(64);
  if (kind === 'manifest') f.baseline.baselineManifest[0] = f.baseline.baselineManifest[0]! ^ 1;
  if (kind === 'namespace') f.namespaces.pop();
  if (kind === 'roles') f.roles[0]!.rolcanlogin = true;
  if (kind === 'history-name') f.history[0]!.name = 'changed';
  if (kind === 'history-statements') f.history[0]!.statements = ['changed'];
  if (kind === 'routines')
    seams.routines.mockResolvedValue({ routineCount: catalog.routineCount, sha256: 'e'.repeat(64) });
  if (kind === 'schema')
    seams.schema.mockResolvedValue({ objectCount: catalog.schemaObjectCount, sha256: 'e'.repeat(64) });
  if (kind === 'policy') f.policies[0]!.expression = 'false';
  if (kind === 'secret-column') f.columns.push({ relation: 'mfa_factors', column: 'secret' });
  if (kind === 'broad-auth-usage') f.usage.broad_usage = true;
  await expect(inspectHostedInstall176Target(f.input, signal())).rejects.toThrow(
    'HOSTED_INSTALL176_TARGET_REVIEW_REQUIRED',
  );
});
it('marks an existing business for review instead of permitting another install', async () => {
  const f = fixture();
  f.business.count = 1;
  expect(await inspectHostedInstall176Target(f.input, signal())).toMatchObject({
    state: 'installed_business_present_review_required',
    installationAuthorized: false,
    retryAuthorized: false,
  });
});
it('retains missing installer privileges as a failed preflight fact', async () => {
  const f = fixture(false);
  f.provider.superuser = true;
  expect(await inspectHostedInstall176Target(f.input, signal())).toMatchObject({
    state: 'empty',
    installerPrivilegesObserved: false,
    installationAuthorized: false,
  });
});
