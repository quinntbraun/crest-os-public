// Offline operator preparation only. Pinned input hashes are review inputs,
// never CI acceptance, database authority or permission to execute this script.
import { createHash } from 'node:crypto';
import { readRecoveryReleaseManifest } from './recovery-release-distribution.ts';
import { managedInstallEdition } from './managed-install-edition.ts';
import { managedInstallArchiveSelection } from './managed-install-script.ts';
import type { ManagedInstallScriptInput } from './managed-install-script.ts';
import { verifyManagedInstall176EmptyData } from './managed-install-empty-data.ts';

export class ManagedInstallPreparationError extends Error {
  constructor() {
    super('MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED');
    this.name = 'ManagedInstallPreparationError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new ManagedInstallPreparationError();
}
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const sha = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  require(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).sort().join(',') === [...keys].sort().join(','),
  );
}
function parsed(bytes: Uint8Array, expected: string) {
  require(
    bytes instanceof Uint8Array &&
      bytes.byteLength > 0 &&
      bytes.byteLength <= 1048576 &&
      sha(expected) &&
      hash(bytes) === expected,
  );
  const text = Buffer.from(bytes).toString('utf8');
  require(Buffer.from(text).equals(Buffer.from(bytes)));
  return JSON.parse(text) as unknown;
}

// Authentic CLI history dumps contain only this schema, table, data and PK.
// Refuse provider objects, functions, ACLs and additional history relations.
export function managedInstallHistoryArchiveSelection(listing: string) {
  try {
    require(typeof listing === 'string' && Buffer.byteLength(listing) <= 1048576 && !listing.includes('\0'));
    const entries = listing.split('\n').filter((line) => line.trim() && !line.startsWith(';'));
    const forms = [
      /^\d+; \d+ \d+ SCHEMA - supabase_migrations [a-z_][a-z0-9_]*$/,
      /^\d+; \d+ \d+ TABLE supabase_migrations schema_migrations [a-z_][a-z0-9_]*$/,
      /^\d+; \d+ \d+ TABLE DATA supabase_migrations schema_migrations [a-z_][a-z0-9_]*$/,
      /^\d+; \d+ \d+ CONSTRAINT supabase_migrations schema_migrations schema_migrations_pkey [a-z_][a-z0-9_]*$/,
    ];
    require(
      entries.length === forms.length &&
        forms.every((form) => entries.filter((line) => form.test(line)).length === 1) &&
        new Set(entries.map((line) => line.split(';')[0])).size === entries.length,
    );
    return listing;
  } catch {
    throw new ManagedInstallPreparationError();
  }
}

export type ManagedInstallBaselineMetadata = Readonly<
  Pick<ManagedInstallScriptInput, 'roles' | 'namespaces' | 'temporaryCreates' | 'extensionUsers'>
>;
export type ManagedInstallPreparationTools = Readonly<{
  list: (archive: Uint8Array, signal: AbortSignal) => Promise<string>;
  render: (
    archive: Uint8Array,
    kind: 'application' | 'privileges' | 'history',
    selection: string,
    signal: AbortSignal,
  ) => Promise<string>;
}>;
export type ManagedInstallPreparationInput = Readonly<{
  releaseManifest: Uint8Array;
  releaseManifestSha256: string;
  baselineManifest: Uint8Array;
  baselineManifestSha256: string;
  applicationArchive: Uint8Array;
  historyArchive: Uint8Array;
  database: string;
}>;

export async function prepareManagedInstall176(
  provided: ManagedInstallPreparationInput,
  tools: ManagedInstallPreparationTools,
  signal: AbortSignal,
) {
  try {
    exact(provided, [
      'releaseManifest',
      'releaseManifestSha256',
      'baselineManifest',
      'baselineManifestSha256',
      'applicationArchive',
      'historyArchive',
      'database',
    ]);
    const input = Object.freeze({ ...provided });
    require(tools && typeof tools.list === 'function' && typeof tools.render === 'function');
    signal.throwIfAborted();
    const release = readRecoveryReleaseManifest(parsed(input.releaseManifest, input.releaseManifestSha256));
    const edition = managedInstallEdition(release.release.migrationRegistrySha256);
    require(
      release.compatibility.schemaMaximum === edition.version &&
        release.buildIdentity.sourceSchemaVersion === edition.version,
    );
    const baseline = parsed(input.baselineManifest, input.baselineManifestSha256);
    exact(baseline, [
      'profile',
      'sourceCommit',
      'sourceContentSha256',
      'releaseManifestSha256',
      'migrationRegistrySha256',
      'emptyBusinessCount',
      'applicationArchive',
      'historyArchive',
      'metadata',
    ]);
    require(
      baseline.profile === edition.baselineProfile &&
        baseline.sourceCommit === release.release.sourceCommit &&
        baseline.sourceContentSha256 === release.buildIdentity.sourceContentSha256 &&
        baseline.releaseManifestSha256 === input.releaseManifestSha256 &&
        baseline.migrationRegistrySha256 === release.release.migrationRegistrySha256 &&
        baseline.emptyBusinessCount === 0,
    );
    exact(baseline.metadata, ['roles', 'namespaces', 'temporaryCreates', 'extensionUsers']);
    for (const [bytes, expected] of [
      [input.applicationArchive, baseline.applicationArchive],
      [input.historyArchive, baseline.historyArchive],
    ] as const) {
      exact(expected, ['byteSize', 'sha256']);
      require(
        bytes instanceof Uint8Array &&
          bytes.byteLength > 5 &&
          bytes.byteLength <= 67108864 &&
          Number.isSafeInteger(expected.byteSize) &&
          expected.byteSize === bytes.byteLength &&
          sha(expected.sha256) &&
          hash(bytes) === expected.sha256 &&
          Buffer.from(bytes.subarray(0, 5)).equals(Buffer.from('PGDMP')),
      );
    }
    require(typeof input.database === 'string' && /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/.test(input.database));
    // Own copies after hash verification; callers cannot alter bytes while tools run.
    const application = Buffer.from(input.applicationArchive),
      history = Buffer.from(input.historyArchive),
      metadata = structuredClone(baseline.metadata) as ManagedInstallBaselineMetadata;
    signal.throwIfAborted();
    const applicationList = await tools.list(application, signal);
    signal.throwIfAborted();
    const applicationSelection = managedInstallArchiveSelection(applicationList, 'application',edition.version),
      privilegesSelection = managedInstallArchiveSelection(applicationList, 'privileges',edition.version);
    const historySelection = managedInstallHistoryArchiveSelection(await tools.list(history, signal));
    signal.throwIfAborted();
    const applicationSql = await tools.render(application, 'application', applicationSelection, signal);
    signal.throwIfAborted();
    require(typeof applicationSql === 'string' && Buffer.byteLength(applicationSql) <= 67108864);
    const emptyData = verifyManagedInstall176EmptyData(applicationSql, applicationList, edition.version);
    const privilegesSql = await tools.render(application, 'privileges', privilegesSelection, signal);
    signal.throwIfAborted();
    const historySql = await tools.render(history, 'history', historySelection, signal);
    signal.throwIfAborted();
    const program = edition.compile({
      database: input.database,
      ...metadata,
      applicationSql,
      privilegesSql,
      historySql,
    });
    return Object.freeze({
      ...program,
      emptyData,
      profile: edition.preparedProfile,
      sourceCommit: release.release.sourceCommit,
      sourceContentSha256: release.buildIdentity.sourceContentSha256,
      releaseManifestSha256: input.releaseManifestSha256,
      baselineManifestSha256: input.baselineManifestSha256,
      migrationRegistrySha256: release.release.migrationRegistrySha256,
      releaseAccepted: false as const,
      executionAuthorized: false as const,
    });
  } catch {
    throw new ManagedInstallPreparationError();
  }
}
