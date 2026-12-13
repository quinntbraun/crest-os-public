import {volumeSourceProfile} from '../tooling/volume-history.ts';
import {isVolumeEdition} from '../export/volume-edition.ts';
import { createOperationalSourceCollector } from '../security/operational-source-collector.ts';
import type { OperationalSourceCollector } from '../security/business-source-export-worker.ts';
import { type ExecutionSourceVersion } from '../security/source-export-profile.ts';
import {
  ownerOperations177History,
  ownerOperations177SourceProfile,
} from '../tooling/owner-operations177-identity.ts';
import { createOwnerOperations177BusinessSourceCollector } from '../security/business-foundation-collector.ts';
import {
  resolutionReference176History,
  resolutionReference176SourceProfile,
} from '../tooling/resolution-reference176-identity.ts';
import {
  createCandidateReference176BusinessSourceCollector,
  createRegisteredReference176BusinessSourceCollector,
} from '../security/business-foundation-collector.ts';
import { transit149SourceProfile } from '../tooling/transit149-catalog.ts';
import {
  currentBusinessExport170History,
  currentBusinessExport170SourceProfile,
} from '../tooling/current-business-export170-identity.ts';
import { createCandidate170BusinessSourceCollector } from '../security/business-foundation-collector.ts';
import {
  createClosingBusinessSourceCollector,
  createRegisteredClosingBusinessSourceCollector,
} from '../security/business-foundation-collector.ts';
import {
  currentClosingExport173History,
  currentClosingExport173SourceProfile,
} from '../tooling/current-closing-export173-identity.ts';
import {
  currentAccounting175History,
  currentAccounting175SourceProfile,
} from '../tooling/current-accounting175-identity.ts';
import {
  createCandidateAccounting175BusinessSourceCollector,
  createRegisteredAccounting175BusinessSourceCollector,
} from '../security/business-foundation-collector.ts';
import type { UnclassifiedBusinessSourceCapture } from '../security/unclassified-business-export-components.ts';
import type { ClosingBusinessSourceCapture } from '../security/closing-business-export-components.ts';
import { openingTransfer148SourceProfile } from '../tooling/opening-transfer148-catalog.ts';
import { businessTransfer147SourceProfile } from '../tooling/business-transfer147-catalog.ts';
import {
  createBusinessTransferBusinessSourceCollector,
  createOpeningTransferBusinessSourceCollector,
  createTransit149BusinessSourceCollector,
} from '../security/business-foundation-collector.ts';
import { periodClose146SourceProfile } from '../tooling/period-close146-catalog.ts';
import { createPeriodCloseBusinessSourceCollector } from '../security/business-foundation-collector.ts';
import type { CurrentBusinessSourceCapture } from '../security/business-foundation-collector.ts';
import type { SessionDatabaseConfiguration } from '../security/session-database.ts';
import { registeredPostedOpeningBuild } from '../bookkeeping/opening-runtime-build.ts';
import 'server-only';
import { randomUUID } from 'node:crypto';
import { createR2ObjectClient } from '../files/private-object-store.ts';
import { createEncryptedExportPartStore } from '../files/export-part-store.ts';
import { createSessionSourceExportStore } from './session-source-export-store.ts';
import { createCurrentBusinessSourceCollector } from '../security/business-foundation-collector.ts';
import { createCurrentBusinessExportWorker } from '../security/business-source-export-worker.ts';
import {
  consumeSourceExportExecutionAdmission,
  createSourceExportExecutionAccess,
} from '../security/source-export-execution-access.ts';
import { createSourceExportDatabaseJournal } from '../security/source-export-database-journal.ts';
import { bindCurrentSourceExportJournalWorker } from '../security/source-export-journal-worker-port.ts';
import { sessionDatabase } from '../security/session-database.ts';
import { sessionCredentialHash } from '../security/session-credential.ts';
import { createSessionLifecycle } from '../security/session-lifecycle.ts';
import {
  parseSourceExportCommitted,
  parseSourceExportCommand,
} from '../security/source-export-job-contract.ts';
import { productionCapability } from '../security/production-capabilities.ts';
import type { ProductionCapabilities } from '../security/production-capabilities.ts';
import type { NodeConfiguration } from './node-server.ts';
import { getServerBuildIdentity, getServerMigrationIdentity } from './build-identity.ts';
import { validateFinanceExportConnection } from './production-finance-export-configuration.ts';
import { parseProductionSourceExportConfiguration } from './production-source-export-configuration.ts';
import { openingBalanceDetails143SourceProfile } from '../tooling/opening-balance-details143-catalog.ts';
import { openingDocument142SourceProfile } from '../tooling/opening-document142-catalog.ts';
import { openingSupplier141SourceProfile } from '../tooling/opening-supplier141-catalog.ts';
import type { ProductionSourceExportConfiguration } from './production-source-export-configuration.ts';

type Authentication = NonNullable<NodeConfiguration['authentication']>;
type Store = Awaited<ReturnType<typeof createEncryptedExportPartStore>>;
type SessionStore = Awaited<ReturnType<typeof createSessionSourceExportStore>>;
type RuntimeStore = Store | SessionStore;
export function openCandidate175SourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: RuntimeStore,
) {
  require(
    input.environment === 'test' &&
      input.migrationRegistrySha256 === currentAccounting175SourceProfile.migrationRegistrySha256 &&
      currentAccounting175History(input.migrationIdentity) &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = createCandidateAccounting175BusinessSourceCollector({ ...input, businessId });
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    175,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}
export function openTestVolumeSourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: RuntimeStore,
) {
  const profile=volumeSourceProfile(input.migrationIdentity);
  require(
    input.environment === 'test' && profile &&
      input.migrationRegistrySha256 === profile.migrationRegistrySha256 &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = createOperationalSourceCollector({ ...input, businessId });
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    profile.sourceSchemaVersion,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}
export function openCandidate177SourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: RuntimeStore,
) {
  require(
    input.environment === 'test' &&
      input.migrationRegistrySha256 === ownerOperations177SourceProfile.migrationRegistrySha256 &&
      ownerOperations177History(input.migrationIdentity) &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = createOwnerOperations177BusinessSourceCollector(
      { ...input, businessId },
      ownerOperations177SourceProfile.registered,
    );
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    177,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}
export function openCandidate176SourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: RuntimeStore,
) {
  require(
    input.environment === 'test' &&
      input.migrationRegistrySha256 === resolutionReference176SourceProfile.migrationRegistrySha256 &&
      resolutionReference176History(input.migrationIdentity) &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = createCandidateReference176BusinessSourceCollector({ ...input, businessId });
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    176,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}
export function openCandidate173SourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: RuntimeStore,
  registeredClosing = false,
) {
  require(
    typeof registeredClosing === 'boolean' &&
      input.environment === 'test' &&
      input.migrationRegistrySha256 === currentClosingExport173SourceProfile.migrationRegistrySha256 &&
      currentClosingExport173History(input.migrationIdentity) &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = (
      registeredClosing
        ? createRegisteredClosingBusinessSourceCollector
        : createClosingBusinessSourceCollector
    )({ ...input, businessId });
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    173,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}
export function openCandidate170SourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: RuntimeStore,
) {
  require(
    input.environment === 'test' &&
      input.migrationRegistrySha256 === currentBusinessExport170SourceProfile.migrationRegistrySha256 &&
      currentBusinessExport170History(input.migrationIdentity) &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = createCandidate170BusinessSourceCollector({
      environment: 'test',
      businessId,
      connectionString: input.connectionString,
      migrationIdentity: input.migrationIdentity,
    });
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    170,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}
type Execution = ReturnType<typeof createSourceExportExecutionAccess>;
function require(value: unknown): asserts value {
  if (!value) throw Error('PRODUCTION_SOURCE_EXPORT_CONFIGURATION_REQUIRED');
}
class GrantedSourceExportRuntime {
  readonly environment: 'production' | 'test';
  readonly appReleaseId: string;
  readonly sourceSchemaVersion: ExecutionSourceVersion;
  readonly profile = 'crest.current-business-source-bundle.v1';
  #businessId: string;
  #store: RuntimeStore;
  #execution: Execution;
  #schedule: (admission: unknown, credential: string) => void;
  #close: () => Promise<void>;
  #cancel: (jobId: string) => void;
  #closed = false;
  constructor(
    environment: 'production' | 'test',
    businessId: string,
    appReleaseId: string,
    sourceSchemaVersion: ExecutionSourceVersion,
    store: RuntimeStore,
    execution: Execution,
    schedule: (admission: unknown, credential: string) => void,
    cancel: (jobId: string) => void,
    close: () => Promise<void>,
  ) {
    this.environment = environment;
    this.#businessId = businessId;
    this.appReleaseId = appReleaseId;
    this.sourceSchemaVersion = sourceSchemaVersion;
    this.#store = store;
    this.#execution = execution;
    this.#schedule = schedule;
    this.#cancel = cancel;
    this.#close = close;
    Object.freeze(this);
  }
  belongsTo(businessId: string, appReleaseId: string) {
    return !this.#closed && this.#businessId === businessId && this.appReleaseId === appReleaseId;
  }
  forDownloads() {
    const store = this.#store;
    return 'forSession' in store
      ? Object.freeze({ readVerifiedForSession: store.readVerifiedForSession.bind(store) })
      : Object.freeze({ readVerified: store.readVerified.bind(store) });
  }
  request(...args: Parameters<Execution['request']>) {
    require(!this.#closed);
    return this.#execution.request(...args);
  }
  schedule(admission: unknown, credential: string) {
    this.#schedule(admission, credential);
  }
  cancel(jobId: string) {
    this.#cancel(jobId);
  }
  close() {
    this.#closed = true;
    return this.#close();
  }
  toJSON(): never {
    throw Error('PRODUCTION_SOURCE_EXPORT_PRIVATE');
  }
}
export type ProductionSourceExportRuntime = GrantedSourceExportRuntime;
export function sourceExportRuntimeBelongsTo(
  value: unknown,
  businessId: string,
  appReleaseId: string,
  environment: 'production' | 'test' = 'production',
) {
  return (
    value instanceof GrantedSourceExportRuntime &&
    value.environment === environment &&
    value.belongsTo(businessId, appReleaseId)
  );
}
export async function openProductionSourceExportRuntime(
  input: ProductionSourceExportConfiguration,
  businessId: string,
  authentication: Authentication,
  capabilities: ProductionCapabilities,
  financeConnection?: string,
): Promise<ProductionSourceExportRuntime> {
  let client: ReturnType<typeof createR2ObjectClient> | undefined;
  let scoped: SessionStore | undefined;
  try {
    const identity = getServerBuildIdentity(),
      migrationIdentity = getServerMigrationIdentity(),
      volume=volumeSourceProfile(migrationIdentity);
    require(
      identity &&
        (identity.sourceSchemaVersion === 138 ||
          identity.sourceSchemaVersion === 140 ||
          (identity.sourceSchemaVersion === 141 &&
            identity.migrationRegistrySha256 === openingSupplier141SourceProfile.migrationRegistrySha256) ||
          (identity.sourceSchemaVersion === 142 &&
            identity.migrationRegistrySha256 === openingDocument142SourceProfile.migrationRegistrySha256) ||
          (identity.sourceSchemaVersion === 143 &&
            identity.migrationRegistrySha256 ===
              openingBalanceDetails143SourceProfile.migrationRegistrySha256) ||
          (volume?.registered && identity.sourceSchemaVersion === volume.sourceSchemaVersion &&
            identity.migrationRegistrySha256 === volume.migrationRegistrySha256) ||
          (identity.sourceSchemaVersion === 177 &&
            ownerOperations177SourceProfile.registered &&
            ownerOperations177History(migrationIdentity) &&
            identity.migrationRegistrySha256 === ownerOperations177SourceProfile.migrationRegistrySha256) ||
          (identity.sourceSchemaVersion === 176 &&
            resolutionReference176SourceProfile.registered &&
            resolutionReference176History(migrationIdentity) &&
            identity.migrationRegistrySha256 ===
              resolutionReference176SourceProfile.migrationRegistrySha256) ||
          (identity.sourceSchemaVersion === 175 &&
            currentAccounting175SourceProfile.registered &&
            currentAccounting175History(migrationIdentity) &&
            identity.migrationRegistrySha256 === currentAccounting175SourceProfile.migrationRegistrySha256) ||
          (identity.sourceSchemaVersion === 173 &&
            currentClosingExport173SourceProfile.registered &&
            currentClosingExport173History(migrationIdentity) &&
            identity.migrationRegistrySha256 ===
              currentClosingExport173SourceProfile.migrationRegistrySha256) ||
          (identity.sourceSchemaVersion === 170 &&
            currentBusinessExport170SourceProfile.registered &&
            currentBusinessExport170History(migrationIdentity) &&
            identity.migrationRegistrySha256 ===
              currentBusinessExport170SourceProfile.migrationRegistrySha256) ||
          ((identity.sourceSchemaVersion === 144 ||
            identity.sourceSchemaVersion === 145 ||
            identity.sourceSchemaVersion === 146 ||
            identity.sourceSchemaVersion === 147 ||
            identity.sourceSchemaVersion === 148 ||
            identity.sourceSchemaVersion === 149) &&
            registeredPostedOpeningBuild(identity))) &&
        migrationIdentity &&
        migrationIdentity.length === identity.sourceSchemaVersion &&
        productionCapability(
          { environment: 'production', businessId, productionCapabilities: capabilities },
          'businessExports',
        ),
    );
    const sourceSchemaVersion = identity.sourceSchemaVersion;
    const sessionConfiguration = { ...authentication.configuration, environment: 'production' as const };
    const config = parseProductionSourceExportConfiguration(input);
    validateFinanceExportConnection(
      authentication.configuration.connectionString,
      { connectionString: config.connectionString },
      financeConnection,
    );
    const keys = config.keys.map((key) => ({ id: key.id, key: Buffer.from(key.key, 'base64url') }));
    let store: RuntimeStore, closeStore: () => void;
    try {
      if ('provider' in config.storage) {
        const { provider: storageProvider, ...storage } = config.storage;
        require(storageProvider === 'supabase-native');
        scoped = await createSessionSourceExportStore(
          { ...storage, businessId },
          createSessionLifecycle(sessionConfiguration, authentication.provider, authentication.tokens),
          config.activeKeyId,
          keys,
        );
        store = scoped;
        closeStore = () => scoped!.close();
      } else {
        client = createR2ObjectClient(config.storage);
        const owned = client;
        store = await createEncryptedExportPartStore(client, config.storage.bucket, config.activeKeyId, keys);
        closeStore = () => owned.destroy();
      }
    } finally {
      for (const key of keys) key.key.fill(0);
    }
    const sourceConfig = {
      environment: 'production' as const,
      businessId,
      connectionString: config.connectionString,
      migrationIdentity,
    };
    const verifiedRelease = { ...sourceConfig, appReleaseId: identity.appReleaseId };
    const collector =
      isVolumeEdition(sourceSchemaVersion)
        ? createOperationalSourceCollector(verifiedRelease)
        : sourceSchemaVersion === 177
          ? createOwnerOperations177BusinessSourceCollector(verifiedRelease)
          : sourceSchemaVersion === 176
            ? createRegisteredReference176BusinessSourceCollector(verifiedRelease)
            : sourceSchemaVersion === 175
              ? createRegisteredAccounting175BusinessSourceCollector(verifiedRelease)
              : sourceSchemaVersion === 173
                ? createRegisteredClosingBusinessSourceCollector(verifiedRelease)
                : createCurrentBusinessSourceCollector(sourceConfig);
    return createAuthenticatedSourceExportRuntime(
      businessId,
      identity.appReleaseId,
      sourceSchemaVersion,
      sessionConfiguration,
      authentication,
      collector,
      store,
      closeStore,
    );
  } catch {
    scoped?.close();
    client?.destroy();
    throw Error('PRODUCTION_SOURCE_EXPORT_CONFIGURATION_REQUIRED');
  }
}

// Candidate composition shares the real admission, scheduler, journal and worker.
// No production build, capability, endpoint or browser input can select this factory.
export function openCandidate146SourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: Store,
) {
  require(
    input.environment === 'test' &&
      input.migrationRegistrySha256 === periodClose146SourceProfile.migrationRegistrySha256 &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = createPeriodCloseBusinessSourceCollector({
      environment: 'test',
      businessId,
      connectionString: input.connectionString,
      migrationIdentity: input.migrationIdentity,
    });
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    146,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}
export function openCandidate147SourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: Store,
) {
  require(
    input.environment === 'test' &&
      input.migrationRegistrySha256 === businessTransfer147SourceProfile.migrationRegistrySha256 &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = createBusinessTransferBusinessSourceCollector({
      environment: 'test',
      businessId,
      connectionString: input.connectionString,
      migrationIdentity: input.migrationIdentity,
    });
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    147,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}
function createAuthenticatedSourceExportRuntime(
  businessId: string,
  appReleaseId: string,
  sourceSchemaVersion: ExecutionSourceVersion,
  sessionConfiguration: SessionDatabaseConfiguration,
  authentication: Authentication,
  collector:
    | OperationalSourceCollector
    | ((
        signal: AbortSignal,
      ) => Promise<
        CurrentBusinessSourceCapture | ClosingBusinessSourceCapture | UnclassifiedBusinessSourceCapture
      >),
  store: RuntimeStore,
  closeStore: () => void,
) {
  const database = sessionDatabase(sessionConfiguration),
    sessions = createSessionLifecycle(sessionConfiguration, authentication.provider, authentication.tokens),
    execution = createSourceExportExecutionAccess(
      sessionConfiguration,
      authentication.provider,
      authentication.tokens,
      businessId,
      appReleaseId,
      true,
      sourceSchemaVersion,
    );
  const stop = new AbortController(),
    tasks = new Map<string, AbortController>();
  let closed = false,
    pending = 0,
    tail: Promise<void> = Promise.resolve();
  async function run(
    work: ReturnType<typeof consumeSourceExportExecutionAdmission>,
    credential: string,
    local: AbortSignal,
  ) {
    let stage = 'claim';
    try {
      const signal = AbortSignal.any([stop.signal, local, AbortSignal.timeout(900000)]),
        command = parseSourceExportCommand({
          schemaVersion: 1,
          businessId,
          commandType: 'export.claim',
          reference: {
            operationId: randomUUID(),
            recoveryEpoch: work.job.recovery_epoch,
            exportJobId: work.job.id,
            expectedVersion: work.job.version,
            leaseId: randomUUID(),
          },
        });
      require(command.commandType === 'export.claim');
      const hash = sessionCredentialHash(credential);
      let claimed: ReturnType<typeof parseSourceExportCommitted>;
      try {
        require(!signal.aborted);
        const session = await sessions.verify(credential, signal, 'background', true),
          r = command.reference;
        const result = await database.commandTransaction(
          (query) =>
            query(
              'SELECT crest_commands.claim_source_export($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::uuid) AS result',
              [
                hash,
                session.sessionId,
                session.actorId,
                session.provider.issuer,
                session.provider.subject,
                session.provider.sessionId,
                new Date(session.provider.expiresAt),
                businessId,
                r.recoveryEpoch,
                r.operationId,
                r.exportJobId,
                r.expectedVersion,
                r.leaseId,
              ],
            ),
          signal,
        );
        claimed = parseSourceExportCommitted(result, command, session.actorId);
        require(
          claimed.receipt.job.profile === 'crest.current-business-source-bundle.v1' &&
            claimed.receipt.job.source_schema_version === sourceSchemaVersion &&
            claimed.receipt.job.app_release_id === appReleaseId &&
            !signal.aborted,
        );
      } finally {
        hash.fill(0);
      }
      stage = 'journal';
      const job = claimed.receipt.job,
        journal = createSourceExportDatabaseJournal(
          sessionConfiguration,
          authentication.provider,
          authentication.tokens,
          job,
          randomUUID(),
        ),
        jobs = bindCurrentSourceExportJournalWorker(journal, async (current) => {
          require(!closed && !current.aborted);
          return credential;
        });
      stage = 'session-store';
      const scoped = 'forSession' in store ? store.forSession(credential, job.actor_id) : undefined;
      try {
        stage = 'worker';
        const selected = 'forSession' in store ? scoped!.store : store,
          worker = createCurrentBusinessExportWorker(
            { businessId, appReleaseId: appReleaseId, sourceSchemaVersion },
            collector,
            selected,
            jobs,
          );
        await worker.run(
          {
            formatVersion: 1,
            profile: job.profile,
            businessId,
            actorId: job.actor_id,
            exportJobId: job.id,
            recoveryEpoch: job.recovery_epoch,
            leaseId: job.lease_id,
          },
          signal,
        );
      } finally {
        scoped?.close();
      }
    } catch (error) {
      if (sessionConfiguration.environment === 'test') {
        const name =
          error instanceof Error &&
          [
            'Error',
            'AssertionError',
            'BusinessFoundationCollectionError',
            'ExportObjectError',
            'SessionLifecycleError',
          ].includes(error.name)
            ? error.name
            : 'other';
        console.error(JSON.stringify({ component: 'source-export-runtime-test', stage, category: name }));
      }
      throw error;
    }
  }
  const schedule = (admission: unknown, credential: string) => {
    require(!closed && pending < 2 && typeof credential === 'string' && credential.length > 0);
    const work = consumeSourceExportExecutionAdmission(admission, stop.signal);
    require(
      work.command.businessId === businessId &&
        work.job.business_id === businessId &&
        work.job.profile === 'crest.current-business-source-bundle.v1' &&
        work.job.source_schema_version === sourceSchemaVersion &&
        work.job.app_release_id === appReleaseId &&
        work.job.state === 'Queued' &&
        !tasks.has(work.job.id),
    );
    const task = new AbortController();
    tasks.set(work.job.id, task);
    pending++;
    let retained: string | undefined = credential;
    tail = tail
      .then(async () => {
        require(!closed && retained);
        await run(work, retained, task.signal);
      })
      .catch(() => {
        if (!closed && !task.signal.aborted) console.error('SOURCE_EXPORT_RUN_REVIEW_REQUIRED');
      })
      .finally(() => {
        retained = undefined;
        if (tasks.get(work.job.id) === task) tasks.delete(work.job.id);
        pending--;
      });
  };
  return new GrantedSourceExportRuntime(
    sessionConfiguration.environment,
    businessId,
    appReleaseId,
    sourceSchemaVersion,
    store,
    execution,
    schedule,
    (jobId) => {
      tasks.get(jobId)?.abort();
    },
    async () => {
      if (closed) return;
      closed = true;
      stop.abort();
      closeStore();
      await tail;
    },
  );
}

export function openCandidate148SourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: Store,
) {
  require(
    input.environment === 'test' &&
      input.migrationRegistrySha256 === openingTransfer148SourceProfile.migrationRegistrySha256 &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = createOpeningTransferBusinessSourceCollector({
      environment: 'test',
      businessId,
      connectionString: input.connectionString,
      migrationIdentity: input.migrationIdentity,
    });
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    148,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}

export function openCandidate149SourceExportRuntime(
  input: Readonly<{
    environment: 'test';
    connectionString: string;
    migrationRegistrySha256: string;
    migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
    appReleaseId: string;
  }>,
  businessId: string,
  authentication: Authentication,
  store: Store,
) {
  require(
    input.environment === 'test' &&
      input.migrationRegistrySha256 === transit149SourceProfile.migrationRegistrySha256 &&
      /^[a-f0-9]{40}$/.test(input.appReleaseId),
  );
  const config = { ...authentication.configuration, environment: 'test' as const },
    collector = createTransit149BusinessSourceCollector({
      environment: 'test',
      businessId,
      connectionString: input.connectionString,
      migrationIdentity: input.migrationIdentity,
    });
  return createAuthenticatedSourceExportRuntime(
    businessId,
    input.appReleaseId,
    149,
    config,
    authentication,
    collector,
    store,
    () => {},
  );
}
