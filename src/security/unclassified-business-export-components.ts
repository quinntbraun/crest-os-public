import {
  ownerOperations177History,
  ownerOperations177SourceProfile,
} from '../tooling/owner-operations177-identity.ts';
import { verifyBusinessHistory } from '../bookkeeping/business-history.ts';
import {
  resolutionReference176History,
  resolutionReference176SourceProfile,
} from '../tooling/resolution-reference176-identity.ts';
import 'server-only';
import { createHash } from 'node:crypto';
import { customerUuid } from '../customer/customer-contract.ts';
import { unclassified174History, unclassified174SourceProfile } from '../tooling/unclassified174-identity.ts';
import {
  currentAccounting175History,
  currentAccounting175SourceProfile,
} from '../tooling/current-accounting175-identity.ts';
import {
  captureHeldOwnerCandidateSource,
  formatHeldOwnerCandidateSource,
} from '../bookkeeping/held-owner-source.ts';
import { periodClosingSource } from '../bookkeeping/period-closing-source-columns.ts';
import {
  captureCurrentIdentitySource,
  formatCurrentIdentitySource,
} from './current-business-identity-source.ts';
import {
  captureCurrentSessionSource,
  formatCurrentSessionSource,
} from './current-business-session-source.ts';
import {
  captureCurrentProviderSource,
  formatCurrentProviderSource,
} from './current-business-provider-source.ts';
import { formatCurrentAttachmentInventory } from './current-attachment-inventory.ts';
import { createExportOriginalIndex } from './source-export-original-index.ts';

type Query = (sql: string, args: unknown[]) => Promise<unknown[]>;
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
function require(value: unknown): asserts value {
  if (!value) throw Error('UNCLASSIFIED_BUSINESS_EXPORT_COMPONENTS_REQUIRED');
}

// The caller owns one restricted, read-only repeatable-read connection. This
// composes existing readers and retains every financial row; it grants nothing.
export function captureUnclassifiedBusinessExportComponents(
  businessId: string,
  appReleaseId: string,
  query: Query,
  check: () => void,
  normalRuntimeAdmission = false,
) {
  return captureComponents(businessId, appReleaseId, query, check, 174, normalRuntimeAdmission);
}
export function captureCandidateAccounting175BusinessExportComponents(
  businessId: string,
  appReleaseId: string,
  query: Query,
  check: () => void,
) {
  return captureComponents(businessId, appReleaseId, query, check, 175, false);
}
export function captureRegisteredAccounting175BusinessExportComponents(
  businessId: string,
  appReleaseId: string,
  query: Query,
  check: () => void,
) {
  return captureComponents(businessId, appReleaseId, query, check, 175, true);
}
export function captureCandidateReference176BusinessExportComponents(
  businessId: string,
  appReleaseId: string,
  query: Query,
  check: () => void,
) {
  return captureComponents(businessId, appReleaseId, query, check, 176, false);
}
export function captureRegisteredReference176BusinessExportComponents(
  businessId: string,
  appReleaseId: string,
  query: Query,
  check: () => void,
) {
  return captureComponents(businessId, appReleaseId, query, check, 176, true);
}
export function captureOwnerOperations177BusinessExportComponents(
  businessId: string,
  appReleaseId: string,
  query: Query,
  check: () => void,
  registered: boolean,
) {
  return captureComponents(businessId, appReleaseId, query, check, 177, registered);
}

const editions = {
  174: { profile: unclassified174SourceProfile, history: unclassified174History },
  175: { profile: currentAccounting175SourceProfile, history: currentAccounting175History },
  176: { profile: resolutionReference176SourceProfile, history: resolutionReference176History },
  177: { profile: ownerOperations177SourceProfile, history: ownerOperations177History },
};
async function captureComponents(
  businessId: string,
  appReleaseId: string,
  query: Query,
  check: () => void,
  version: keyof typeof editions,
  normalRuntimeAdmission: boolean,
) {
  let stage = 'input';
  try {
    require(
      customerUuid(businessId) &&
        /^[a-f0-9]{40}$/.test(appReleaseId) &&
        typeof normalRuntimeAdmission === 'boolean' &&
        (!normalRuntimeAdmission || editions[version].profile.registered),
    );
    check();
    stage = 'history';
    const history = await query(
      'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT ' +
        (version + 1),
      [],
    );
    require(editions[version].history(history as { version: string; name: string }[]));
    check();
    stage = 'business';
    const mode = version === 177 ? 'ownerOperations' : 'unclassified';
    const envelope = await captureHeldOwnerCandidateSource(mode, businessId, query, check),
      source = envelope.forRecoveryTools();
    require((source.profile === 'crest.owner-operations-business.v1') === (version === 177));
    const { legacy, proof } = await verifyBusinessHistory(source, (current) => {
      stage = current;
      check();
    });
    check();
    stage = 'identity';
    const identity = await captureCurrentIdentitySource(source, query, check);
    stage = 'sessions';
    const sessions = await captureCurrentSessionSource(identity, source, query, check);
    stage = 'provider';
    const provider = await captureCurrentProviderSource(identity, source, query, check);
    check();
    stage = 'formats';
    const business = formatHeldOwnerCandidateSource(mode, envelope, appReleaseId),
      identityFiles = formatCurrentIdentitySource(identity, source),
      sessionFiles = formatCurrentSessionSource(sessions, identity, source),
      providerFiles = formatCurrentProviderSource(provider, identity, source);
    stage = 'attachments';
    const priorSources = legacy.sources.filter((row) => row.source !== periodClosingSource.source),
      prior = {
        ...legacy,
        sources: priorSources,
        recordCount: priorSources.reduce((sum, row) => sum + row.rows.length, 0),
      },
      attachments = formatCurrentAttachmentInventory(prior);
    const files: Record<string, Uint8Array> = {};
    for (const component of [
      business.files,
      identityFiles.files,
      sessionFiles.files,
      providerFiles.files,
      attachments.files,
    ])
      for (const [rawName, bytes] of Object.entries(component)) {
        const name = rawName === 'neutral_reimport.sql' ? 'neutral_reimport.txt' : rawName;
        require(
          /^[a-z][a-z0-9_]{0,79}\.(csv|json|txt|xlsx)$/.test(name) &&
            !Object.hasOwn(files, name) &&
            bytes.byteLength > 0 &&
            bytes.byteLength <= 33554432,
        );
        files[name] = bytes;
      }
    files['unclassified_business_component_manifest.json'] = Buffer.from(business.manifest);
    const descriptors = Object.entries(files).map(([name, bytes]) => ({
      name,
      bytes: bytes.byteLength,
      sha256: sha(bytes),
    }));
    stage = 'manifest';
    const manifest =
      JSON.stringify({
        schemaVersion: 1,
        profile: 'crest.unclassified-business-export-components.v1',
        businessId,
        appReleaseId,
        snapshotToken: source.snapshotToken,
        observedAt: source.observedAt,
        businessSourceCount: source.sources.length,
        businessRecordCount: source.recordCount,
        identitySources: identity.sources.map((row) => row.source),
        identityRecordCount: identity.recordCount,
        sessionSource: sessions.source.source,
        sessionRecordCount: sessions.recordCount,
        providerSources: provider.sources.map((row) => row.source),
        providerRecordCount: provider.recordCount,
        files: descriptors,
        scope:
          'All declared unclassified and closing business sources plus business-scoped identity/session/provider records. Original bytes require separate authorized retrieval. Neutral SQL retains its original bytes in neutral_reimport.txt.',
        financialHistoryVerified: true,
        ...(version >= 175 ? { sourceSchemaVersion: version } : {}),
        normalRuntimeAdmission,
        completePortableExport: false,
        completeBackup: false,
      }) + '\n';
    require(descriptors.reduce((sum, file) => sum + file.bytes, Buffer.byteLength(manifest)) <= 67108864);
    check();
    const value = Object.freeze({
      businessId,
      sourceSchemaVersion: version,
      observedAt: source.observedAt,
      manifest,
      files: Object.freeze(files),
      originalIndex: createExportOriginalIndex(
        attachments.inventory,
        attachments.files['attachment_inventory.json'],
      ),
      proof,
    });
    return Object.freeze({
      forUnclassifiedBusinessServer: () => value,
      toJSON(): never {
        throw Error('UNCLASSIFIED_BUSINESS_EXPORT_COMPONENTS_PRIVATE');
      },
    });
  } catch {
    throw Object.assign(Error('UNCLASSIFIED_BUSINESS_EXPORT_COMPONENTS_REQUIRED'), { stage });
  }
}

export type UnclassifiedBusinessSourceCapture = Awaited<
  ReturnType<typeof captureUnclassifiedBusinessExportComponents>
>;
