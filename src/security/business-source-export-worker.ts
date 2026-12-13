import {isVolumeEdition} from '../export/volume-edition.ts';
import {parseVolumeManifest} from '../export/volume-manifest.ts';
import type { SourceVolumeCapture } from './source-volume-capture.ts';
import { sourceHasOriginals, isCurrentSource, type CurrentSourceVersion } from './source-export-profile.ts';
import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { formatBusinessSourceBundle } from './business-source-bundle.ts';
import { verifyBusinessSourceBundle } from './business-source-verifier.ts';
import { formatBusinessSourceJournalBundle } from './business-source-journal-bundle.ts';
import { verifyBusinessSourceJournalBundle } from '../tooling/verify-business-source-journal-bundle.ts';
import { parseExportPartBinding } from './export-part-crypto.ts';
import { parseExportPartIntent } from '../files/export-part-store.ts';
import type { BusinessSourceCapture, BusinessSourceJournalCapture } from './business-foundation-collector.ts';
import type { ExportPartIntent, createEncryptedExportPartStore } from '../files/export-part-store.ts';
import type { CurrentBusinessSourceCapture } from './business-foundation-collector.ts';
import type { ClosingBusinessSourceCapture } from './closing-business-export-components.ts';
import type { UnclassifiedBusinessSourceCapture } from './unclassified-business-export-components.ts';
import { formatCurrentBusinessPortableSource } from './current-business-portable-source.ts';
import { formatCurrentSourceLogicalFiles } from './current-source-logical-files.ts';
import { formatPackedCurrentSourceLogicalFiles } from './current-source-packed-files.ts';
import { readCurrentSourceLogicalFiles } from '../client/current-source-logical-files.ts';

export type OperationalSourceCollector = Readonly<{
  capture: (exportJobId: string, signal: AbortSignal) => Promise<SourceVolumeCapture>;
}>;
type Profile =
  | 'crest.business-source-bundle.v1'
  | 'crest.business-source-journal-bundle.v1'
  | 'crest.current-business-source-bundle.v1';
export type SourceExportClaim<P extends Profile = 'crest.business-source-bundle.v1'> = Readonly<{
  formatVersion: 1;
  profile: P;
  businessId: string;
  actorId: string;
  exportJobId: string;
  recoveryEpoch: string;
  leaseId: string;
}>;
type File = Readonly<{
  partId: string;
  fileName: string;
  contentType:
    | 'text/csv; charset=utf-8'
    | 'application/json'
    | 'text/plain; charset=utf-8'
    | 'application/zip';
  bytes: number;
  sha256: string;
}>;
export type SourceExportPlan<
  P extends Profile = 'crest.business-source-bundle.v1',
  S extends 42 | 43 | CurrentSourceVersion = 42,
> = Readonly<{
  formatVersion: 1;
  claim: SourceExportClaim<P>;
  generationId: string;
  observedAt: string;
  appReleaseId: string;
  sourceSchemaVersion: S;
  manifestSha256: string;
  parts: readonly File[];
  totalBytes: number;
  originals?: import('./source-export-original-index.ts').ExportOriginalIndex;
  referenceClosureComplete: false;
  completePortableExport: false;
  completeBackup: false;
}>;
type SnapshotRequest<
  P extends Profile = 'crest.business-source-bundle.v1',
  S extends 42 | 43 | CurrentSourceVersion = 42,
> = Readonly<{ plan: SourceExportPlan<P, S>; planSha256: string }>;
export type SourceExportPartRequest<P extends Profile = 'crest.business-source-bundle.v1'> = Readonly<{
  claim: SourceExportClaim<P>;
  generationId: string;
  planSha256: string;
  partId: string;
  intent: ExportPartIntent;
}>;
export type SourceExportReadyRequest<
  P extends Profile = 'crest.business-source-bundle.v1',
  S extends 42 | 43 | CurrentSourceVersion = 42,
> = SnapshotRequest<P, S> & Readonly<{ parts: readonly SourceExportPartRequest<P>[] }>;
type Stage = 'authorize' | 'snapshot' | 'intent' | 'verified' | 'ready';
export type SourceExportAck = Readonly<{ formatVersion: 1; stage: Stage; requestSha256: string }>;
// Trusted server composition only. The fixed database composition MUST
// validate frozen job/lease/profile, fresh provider/session/owner membership,
// recovery authority and expiry on EVERY method; acknowledge committed state
// only. These callback receipts/hashes are not authentication capabilities.
export type SourceExportJobPort<
  P extends Profile = 'crest.business-source-bundle.v1',
  S extends 42 | 43 | CurrentSourceVersion = 42,
> = Readonly<{
  authorize: (request: SourceExportClaim<P>, signal: AbortSignal) => Promise<SourceExportAck>;
  snapshot: (request: SnapshotRequest<P, S>, signal: AbortSignal) => Promise<SourceExportAck>;
  intent: (request: SourceExportPartRequest<P>, signal: AbortSignal) => Promise<SourceExportAck>;
  verified: (request: SourceExportPartRequest<P>, signal: AbortSignal) => Promise<SourceExportAck>;
  ready: (request: SourceExportReadyRequest<P, S>, signal: AbortSignal) => Promise<SourceExportAck>;
}>;
type Store = Pick<Awaited<ReturnType<typeof createEncryptedExportPartStore>>, 'prepare' | 'writeCandidate'>;
type Configuration = Readonly<{ businessId: string; appReleaseId: string; timeoutMs?: number }>;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const claimFields = [
  'formatVersion',
  'profile',
  'businessId',
  'actorId',
  'exportJobId',
  'recoveryEpoch',
  'leaseId',
];
const sha = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');
const jsonSha = (value: unknown) => sha(JSON.stringify(value));
export class SourceExportWorkerError extends Error {
  constructor() {
    super('SOURCE_EXPORT_RUN_REVIEW_REQUIRED');
    this.name = 'SourceExportWorkerError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new SourceExportWorkerError();
}
function exact(value: unknown, fields: readonly string[]): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === fields.length &&
    fields.every((k) => Object.hasOwn(value, k))
  );
}
function claim<P extends Profile>(value: unknown, businessId: string, profile: P): SourceExportClaim<P> {
  require(
    exact(value, claimFields) &&
      value.formatVersion === 1 &&
      value.profile === profile &&
      value.businessId === businessId,
  );
  for (const field of claimFields.slice(2))
    require(typeof value[field] === 'string' && uuid.test(value[field]));
  return Object.freeze({
    formatVersion: 1,
    profile,
    businessId,
    actorId: value.actorId as string,
    exportJobId: value.exportJobId as string,
    recoveryEpoch: value.recoveryEpoch as string,
    leaseId: value.leaseId as string,
  });
}
async function bounded<T>(work: () => Promise<T>, signal: AbortSignal, deadline: number): Promise<T> {
  require(!signal.aborted && performance.now() < deadline);
  let abort = () => {};
  const stopped = new Promise<never>((_, reject) => {
    abort = () => reject(new SourceExportWorkerError());
    signal.addEventListener('abort', abort, { once: true });
  });
  try {
    require(!signal.aborted && performance.now() < deadline);
    const result = await Promise.race([work(), stopped]);
    require(!signal.aborted && performance.now() < deadline);
    return result;
  } finally {
    signal.removeEventListener('abort', abort);
  }
}

// Internal worker mechanism; no scheduler, queue implementation, route,
// browser-selected job, download capability, automatic retry or activation.
export function createBusinessSourceExportWorker(
  config: Configuration,
  collector: (signal: AbortSignal) => Promise<BusinessSourceCapture>,
  store: Store,
  jobs: SourceExportJobPort,
) {
  const fixed = Object.freeze({ ...config });
  return createWorker(
    fixed,
    collector,
    store,
    jobs,
    'crest.business-source-bundle.v1',
    42,
    async (captured) =>
      formatBusinessSourceBundle(captured, {
        businessId: fixed.businessId,
        appReleaseId: fixed.appReleaseId,
        sourceSchemaVersion: 42,
      }).forServer(),
    (root, files) =>
      verifyBusinessSourceBundle(
        { manifest: root, parts: files.map((f) => ({ name: f.fileName, bytes: f.bytes })) },
        { businessId: fixed.businessId, appReleaseId: fixed.appReleaseId },
      ).forServer(),
  );
}
export type JournalSourceExportClaim = SourceExportClaim<'crest.business-source-journal-bundle.v1'>;
export type JournalSourceExportPlan = SourceExportPlan<'crest.business-source-journal-bundle.v1', 43>;
export type JournalSourceExportJobPort = SourceExportJobPort<'crest.business-source-journal-bundle.v1', 43>;
export function createBusinessSourceJournalExportWorker(
  config: Configuration,
  collector: (signal: AbortSignal) => Promise<BusinessSourceJournalCapture>,
  store: Store,
  jobs: JournalSourceExportJobPort,
) {
  const fixed = Object.freeze({ ...config });
  require(typeof collector === 'function');
  const snapshot = async (signal: AbortSignal) => {
    const captured = await collector(signal),
      source = Object.freeze({ ...captured.forJournalServer() });
    return Object.freeze({
      forJournalServer: () => source,
      toJSON(): never {
        throw new SourceExportWorkerError();
      },
    });
  };
  const worker = createWorker(
    fixed,
    snapshot,
    store,
    jobs,
    'crest.business-source-journal-bundle.v1',
    43,
    async (captured) => {
      const s = captured.forJournalServer();
      return (
        await formatBusinessSourceJournalBundle(
          {
            forJournalServer: () => s,
            toJSON(): never {
              throw new SourceExportWorkerError();
            },
          },
          {
            businessId: fixed.businessId,
            generationId: s.generationId,
            appReleaseId: fixed.appReleaseId,
            sourceSchemaVersion: 43,
          },
        )
      ).forJournalBundle();
    },
    (root, files, captured) => {
      const source = captured.forJournalServer(),
        checked = verifyBusinessSourceJournalBundle(
          root.toString('utf8'),
          files.map((f) => ({
            name: f.fileName,
            contentType: f.contentType,
            content: f.bytes.toString('utf8'),
            bytes: f.bytes.length,
            sha256: sha(f.bytes),
          })),
          {
            businessId: fixed.businessId,
            generationId: source.generationId,
            appReleaseId: fixed.appReleaseId,
            sourceSchemaVersion: 43,
          },
        ).forJournalBundleVerification();
      require(
        checked.observedAt === source.observedAt &&
          checked.recordCount === source.recordCount &&
          (['configuration', 'identity', 'history', 'crm', 'journal'] as const).every(
            (group) => checked.originals[group] === source[group],
          ),
      );
      return checked;
    },
  );
  return Object.freeze({
    async run(input: unknown, signal: AbortSignal) {
      const result = await worker.run(input, signal);
      return Object.freeze({
        forJournalWorker: result.forServer,
        toJSON(): never {
          throw new SourceExportWorkerError();
        },
      });
    },
  });
}
type Formatted = ReturnType<ReturnType<typeof formatBusinessSourceBundle>['forServer']>;
type PhysicalFile = Readonly<{ fileName: string; contentType: File['contentType']; bytes: Buffer }>;
export type CurrentSourceExportJobPort = SourceExportJobPort<
  'crest.current-business-source-bundle.v1',
  CurrentSourceVersion
>;
export type CurrentSourceExportClaim = SourceExportClaim<'crest.current-business-source-bundle.v1'>;
export function createCurrentBusinessExportWorker(
  config: Configuration & Readonly<{ sourceSchemaVersion?: CurrentSourceVersion }>,
  collector:
    | OperationalSourceCollector
    | ((
        signal: AbortSignal,
      ) => Promise<
        CurrentBusinessSourceCapture | ClosingBusinessSourceCapture | UnclassifiedBusinessSourceCapture
      >),
  store: Store,
  jobs: CurrentSourceExportJobPort,
) {
  require(config !== null && typeof config === 'object');
  const { sourceSchemaVersion: requestedSchema, ...settings } = config;
  const schema = requestedSchema ?? 138;
  require(isCurrentSource(schema));
  const fixed = Object.freeze({ ...settings });
  let originalIndex: import('./source-export-original-index.ts').ExportOriginalIndex | undefined;
  let originals: readonly Readonly<{ name: string; bytes: Uint8Array }>[] | undefined,
    active = false;
  let observedAt: string | undefined;
  const worker = createWorker(
    fixed,
    collector,
    store,
    jobs,
    'crest.current-business-source-bundle.v1',
    schema,
    async (captured, signal) => {
      require(!isVolumeEdition(schema));
      if (schema === 175 || schema === 176 || schema === 177) {
        require('forUnclassifiedBusinessServer' in captured);
        const source = captured.forUnclassifiedBusinessServer();
        require(source.businessId === fixed.businessId && source.sourceSchemaVersion === schema);
        originalIndex = source.originalIndex;
        observedAt = source.observedAt.replace(/Z$/, '+00:00');
        originals = Object.entries({
          ...source.files,
          'current_business_source_manifest.json': Buffer.from(source.manifest),
        }).map(([name, bytes]) => ({ name, bytes }));
        return formatPackedCurrentSourceLogicalFiles(
          originals,
          {
            businessId: fixed.businessId,
            generationId: randomUUID(),
            appReleaseId: fixed.appReleaseId,
            sourceSchemaVersion: schema,
          },
          observedAt,
          signal,
        );
      }
      if (schema === 173) {
        require('forClosingBusinessServer' in captured);
        const source = captured.forClosingBusinessServer();
        require(source.businessId === fixed.businessId);
        originalIndex = source.originalIndex;
        observedAt = source.observedAt.replace(/Z$/, '+00:00');
        originals = Object.entries({
          ...source.files,
          'current_business_source_manifest.json': Buffer.from(source.manifest),
        }).map(([name, bytes]) => ({ name, bytes }));
        return formatPackedCurrentSourceLogicalFiles(
          originals,
          {
            businessId: fixed.businessId,
            generationId: randomUUID(),
            appReleaseId: fixed.appReleaseId,
            sourceSchemaVersion: 173,
          },
          observedAt,
          signal,
        );
      }
      require('forCurrentBusinessServer' in captured);
      const provider = captured.forCurrentBusinessProviderServer?.();
      require(schema === 134 || provider);
      const source = captured.forCurrentBusinessServer(),
        formatted = formatCurrentBusinessPortableSource(
          source,
          { appReleaseId: fixed.appReleaseId, sourceSchemaVersion: schema },
          captured.forCurrentBusinessIdentityServer(),
          captured.forCurrentBusinessSessionServer(),
          schema >= 135 ? provider : undefined,
        );
      originalIndex = formatted.originalIndex;
      observedAt = source.observedAt.replace(/Z$/, '+00:00');
      originals = Object.entries({
        ...formatted.files,
        'current_business_source_manifest.json': Buffer.from(formatted.manifest),
      }).map(([name, bytes]) => ({ name, bytes }));
      return formatCurrentSourceLogicalFiles(
        originals,
        {
          businessId: fixed.businessId,
          generationId: randomUUID(),
          appReleaseId: fixed.appReleaseId,
          sourceSchemaVersion: schema,
        },
        source.observedAt.replace(/Z$/, '+00:00'),
        signal,
      );
    },
    async (root, files, captured, signal) => {
      const header: unknown = JSON.parse(root.toString('utf8'));
      require(
        header !== null &&
          typeof header === 'object' &&
          'generationId' in header &&
          typeof header.generationId === 'string',
      );
      const binding = {
        businessId: fixed.businessId,
        generationId: header.generationId,
        appReleaseId: fixed.appReleaseId,
        sourceSchemaVersion: schema,
      };
      const decoded = await readCurrentSourceLogicalFiles(
        root.toString('utf8'),
        files.map((file) => ({ name: file.fileName, bytes: file.bytes })),
        binding,
        signal,
      );
      try {
        require(
          originals &&
            decoded.length === originals.length &&
            decoded.every(
              (file, index) =>
                file.name === originals![index]!.name &&
                Buffer.from(file.bytes).equals(originals![index]!.bytes),
            ),
        );
      } finally {
        for (const file of decoded) file.bytes.fill(0);
      }
      require(observedAt);
      return { generationId: binding.generationId, observedAt };
    },
    () => {
      require(originalIndex);
      return originalIndex;
    },
  );
  return Object.freeze({
    async run(input: unknown, signal: AbortSignal) {
      require(!active);
      active = true;
      try {
        return await worker.run(input, signal);
      } finally {
        for (const file of originals ?? []) file.bytes.fill(0);
        originals = undefined;
        originalIndex = undefined;
        observedAt = undefined;
        active = false;
      }
    },
  });
}
function createWorker<C, P extends Profile, S extends 42 | 43 | CurrentSourceVersion>(
  config: Configuration,
  collector: OperationalSourceCollector | ((signal: AbortSignal) => Promise<C>),
  store: Store,
  jobs: SourceExportJobPort<P, S>,
  profile: P,
  schema: S,
  format: (captured: C, signal: AbortSignal) => Promise<Formatted>,
  verify: (
    root: Buffer,
    files: readonly PhysicalFile[],
    captured: C,
    signal: AbortSignal,
  ) =>
    | Readonly<{ generationId: string; observedAt: unknown }>
    | Promise<Readonly<{ generationId: string; observedAt: unknown }>>,
  originalIndex?: () => import('./source-export-original-index.ts').ExportOriginalIndex,
) {
  require(
    config !== null &&
      typeof config === 'object' &&
      store !== null &&
      typeof store === 'object' &&
      jobs !== null &&
      typeof jobs === 'object',
  );
  require(
    exact(
      config,
      config.timeoutMs === undefined
        ? ['businessId', 'appReleaseId']
        : ['businessId', 'appReleaseId', 'timeoutMs'],
    ) &&
      typeof config.businessId === 'string' &&
      uuid.test(config.businessId) &&
      typeof config.appReleaseId === 'string' &&
      /^[a-f0-9]{40}$/.test(config.appReleaseId),
  );
  const { businessId, appReleaseId } = config,
    timeoutMs = config.timeoutMs ?? 900000;
  require(
    Number.isSafeInteger(timeoutMs) &&
      timeoutMs >= 1 &&
      timeoutMs <= 900000 &&
      (isVolumeEdition(schema)
        ? typeof collector === 'object' && collector !== null && typeof collector.capture === 'function'
        : typeof collector === 'function'),
  );
  const stages = ['authorize', 'snapshot', 'intent', 'verified', 'ready'] as const;
  for (const stage of stages) require(typeof jobs[stage] === 'function');
  require(typeof store.prepare === 'function' && typeof store.writeCandidate === 'function');
  const port = Object.freeze(
    Object.fromEntries(stages.map((stage) => [stage, jobs[stage].bind(jobs)])),
  ) as SourceExportJobPort<P, S>;
  const prepare = store.prepare.bind(store),
    write = store.writeCandidate.bind(store);
  let running = false;
  async function acknowledge<
    T extends
      | SourceExportClaim<P>
      | SnapshotRequest<P, S>
      | SourceExportPartRequest<P>
      | SourceExportReadyRequest<P, S>,
  >(stage: Stage, request: T, work: () => Promise<SourceExportAck>, signal: AbortSignal, deadline: number) {
    const expected = jsonSha(request),
      ack = await bounded(work, signal, deadline);
    require(
      exact(ack, ['formatVersion', 'stage', 'requestSha256']) &&
        ack.formatVersion === 1 &&
        ack.stage === stage &&
        ack.requestSha256 === expected,
    );
  }
  return Object.freeze({
    async run(input: unknown, external: AbortSignal) {
      require(!running);
      running = true;
      const plaintext: Buffer[] = [];
      let volumeCapture: SourceVolumeCapture | undefined;
      try {
        const current = claim(input, businessId, profile),
          signal = AbortSignal.any([external, AbortSignal.timeout(timeoutMs)]),
          deadline = performance.now() + timeoutMs;
        await acknowledge('authorize', current, () => port.authorize(current, signal), signal, deadline);
        let checked: { generationId: string; observedAt: unknown },
          parts: readonly File[],
          manifestSha256: string;
        let getBytes: (index: number) => Promise<Buffer>;
        if (typeof collector === 'function') {
          const captured = await bounded(() => collector(signal), signal, deadline),
            value = await bounded(() => format(captured, signal), signal, deadline);
          require(!signal.aborted);
          const root = Buffer.from(value.manifest),
            files = [...value.parts]
              .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
              .map((p) => ({ fileName: p.name, contentType: p.contentType, bytes: Buffer.from(p.content) }));
          plaintext.push(root, ...files.map((p) => p.bytes));
          files.push({ fileName: 'source_manifest.json', contentType: 'application/json', bytes: root });
          // Independent decode/source comparison succeeds before any ledger snapshot
          // publication, key preparation or object write. All outputs share capture.
          checked = await bounded(
            () => Promise.resolve(verify(root, files.slice(0, -1), captured, signal)),
            signal,
            deadline,
          );
          require(
            !signal.aborted &&
              typeof checked.observedAt === 'string' &&
              files.length <= 1024 &&
              files.reduce((n, f) => n + f.bytes.length, 0) <= 67108864,
          );
          parts = Object.freeze(
            files.map((file) =>
              Object.freeze({
                partId: randomUUID(),
                fileName: file.fileName,
                contentType: file.contentType,
                bytes: file.bytes.length,
                sha256: sha(file.bytes),
              }),
            ),
          );
          manifestSha256 = sha(root);
          getBytes = async (index) => files[index]!.bytes;
        } else {
          volumeCapture = await collector.capture(current.exportJobId, signal);
          const { generationId, observedAt, manifest, volumes, spool } = volumeCapture;
          manifestSha256 = sha(manifest);
          const header = parseVolumeManifest(manifest);
          require(
            header.businessId === businessId &&
              header.appReleaseId === appReleaseId &&
              header.exportJobId === current.exportJobId &&
              header.sourceSchemaVersion === schema &&
              header.generationId === generationId &&
              header.observedAt === observedAt &&
              JSON.stringify(header.volumes) === JSON.stringify(volumes) &&
              header.inventorySha256 === volumeCapture.originalIndex.inventorySha256,
          );
          checked = { generationId, observedAt: observedAt.replace(/Z$/, '+00:00') };
          parts = Object.freeze([
            ...volumes.map((volume) =>
              Object.freeze({
                partId: randomUUID(),
                fileName: volume.fileName,
                contentType: 'application/zip' as const,
                bytes: volume.bytes,
                sha256: volume.sha256,
              }),
            ),
            Object.freeze({
              partId: randomUUID(),
              fileName: 'source_manifest.json',
              contentType: 'application/json' as const,
              bytes: manifest.length,
              sha256: manifestSha256,
            }),
          ]);
          getBytes = async (index) =>
            index === volumes.length ? manifest : spool.load(volumes[index]!, signal);
        }
        const originals = sourceHasOriginals(schema)
          ? (volumeCapture?.originalIndex ?? originalIndex?.())
          : undefined;
        const totalBytes = parts.reduce((n, item) => n + item.bytes, 0);
        require(
          !signal.aborted &&
            typeof checked.observedAt === 'string' &&
            parts.length > 1 &&
            parts.length <= 1024 &&
            totalBytes <= (isVolumeEdition(schema) ? 8589934592 : 67108864) &&
            (!sourceHasOriginals(schema) || originals),
        );
        const plan: SourceExportPlan<P, S> = Object.freeze({
          ...(originals ? { originals } : {}),
          formatVersion: 1,
          claim: current,
          generationId: checked.generationId,
          observedAt: checked.observedAt,
          appReleaseId,
          sourceSchemaVersion: schema,
          manifestSha256,
          parts,
          totalBytes,
          referenceClosureComplete: false,
          completePortableExport: false,
          completeBackup: false,
        });
        const snapshot = Object.freeze({ plan, planSha256: jsonSha(plan) });
        await acknowledge('snapshot', snapshot, () => port.snapshot(snapshot, signal), signal, deadline);
        const receipts: SourceExportPartRequest<P>[] = [];
        for (const [index, descriptor] of parts.entries()) {
          const binding = parseExportPartBinding({
            businessId,
            actorId: current.actorId,
            exportJobId: current.exportJobId,
            generationId: plan.generationId,
            recoveryEpoch: current.recoveryEpoch,
            partId: descriptor.partId,
            fileName: descriptor.fileName,
            contentType: descriptor.contentType,
          });
          const bytes = await getBytes(index);
          let prepared;
          try {
            prepared = await bounded(() => prepare(bytes, binding, signal), signal, deadline);
          } finally {
            bytes.fill(0);
          }
          const intent = parseExportPartIntent(prepared.intentForServer(), binding);
          require(intent.plaintextBytes === descriptor.bytes && intent.plaintextSha256 === descriptor.sha256);
          const request = Object.freeze({
            claim: current,
            generationId: plan.generationId,
            planSha256: snapshot.planSha256,
            partId: descriptor.partId,
            intent,
          });
          // A missing, lost or mismatched durable intent ACK forbids a PUT. A lost
          // PUT/read/verification ACK stops the generation with original intents
          // retained; reconciliation is a separate explicit database-fenced action.
          await acknowledge('intent', request, () => port.intent(request, signal), signal, deadline);
          const written = parseExportPartIntent(
            await bounded(() => write(prepared, signal), signal, deadline),
            binding,
          );
          require(jsonSha(written) === jsonSha(intent));
          await acknowledge('verified', request, () => port.verified(request, signal), signal, deadline);
          receipts.push(request);
        }
        const ready = Object.freeze({ ...snapshot, parts: Object.freeze(receipts) });
        await acknowledge('ready', ready, () => port.ready(ready, signal), signal, deadline);
        const result = Object.freeze({
          claim: current,
          generationId: plan.generationId,
          planSha256: snapshot.planSha256,
          parts: receipts.length,
          completePortableExport: false as const,
          completeBackup: false as const,
        });
        return Object.freeze({
          forServer: () => result,
          toJSON(): never {
            throw new SourceExportWorkerError();
          },
        });
      } catch {
        throw new SourceExportWorkerError();
      } finally {
        for (const bytes of plaintext) bytes.fill(0);
        try {
          await volumeCapture?.dispose();
        } finally {
          running = false;
        }
      }
    },
  });
}
