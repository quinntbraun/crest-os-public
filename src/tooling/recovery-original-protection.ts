import { createPublicKey, sign } from 'node:crypto';
import type { KeyObject } from 'node:crypto';
import {
  day,
  ensure,
  keyId,
  recoveryCatalogId,
  requireAcceptance,
  sha,
  time,
} from './recovery-publication-approval.ts';
import type { PublicationAcceptance } from './recovery-publication-approval.ts';
import { pointDependencies, requireCatalog } from './recovery-complete-catalog.ts';
import type { PointDependency, RecoveryCatalog } from './recovery-complete-catalog.ts';
import type { CatalogReader } from './recovery-publication-vault.ts';
import type { RecoveryPrimaryDomain, RecoveryPrimaryObject } from './recovery-primary-store.ts';
import type { RecoveryVaultArtifact } from './recovery-vault.ts';

// A prior signed immutable version may be referenced only from an admitted
// point in the same vault + business + recovery directory + recipient scope.
// Never infer content from an ETag. Published bytes require the SHA-256 in
// the new database snapshot. Quarantine is downloaded and hashed each time.
export async function prepareOriginalProtection(
  input: Readonly<{
    approval: PublicationAcceptance;
    privateKey: KeyObject;
    reader: CatalogReader;
    catalog: RecoveryCatalog;
    retainUntil: string;
  }>,
  signal: AbortSignal,
) {
  const { approval, privateKey, reader, catalog, retainUntil } = input;
  requireAcceptance(approval);
  requireCatalog(catalog);
  const { edition } = approval,
    scope = recoveryCatalogId(edition);
  ensure(privateKey.type === 'private' && keyId(createPublicKey(privateKey)) === edition.publisherKeySha256);
  ensure(time(retainUntil) >= Date.now() + 7 * day);
  const previous = catalog.last;
  const existing = new Map<string, PointDependency>();
  if (previous) {
    ensure(previous.point.catalogId === scope);
    if (
      previous.receipt.retainUntil > new Date().toISOString() &&
      previous.point.recipientSha256 === edition.recipientSha256
    ) {
      const { items } = await pointDependencies(reader, previous, signal);
      for (const item of items) if (item.tag) existing.set(item.tag, item);
    }
  }
  const used = new Map<string, PointDependency>();
  function identify(
    domain: RecoveryPrimaryDomain,
    source: RecoveryPrimaryObject,
    plaintextSha256: string,
    kind: 'original' | 'quarantine',
  ) {
    const binding = JSON.stringify([
      'crest.protected-original.v1',
      scope,
      edition.sourceStoresSha256,
      edition.recipientSha256,
      domain,
      source.key,
      source.byteSize,
      source.etag,
      source.lastModified,
      kind,
      plaintextSha256,
    ]);
    const tag = sha(sign(null, Buffer.from(binding), privateKey));
    return {
      async prior(until: string, active: AbortSignal) {
        const prior = existing.get(tag);
        ensure(time(until) >= time(retainUntil));
        if (!prior || prior.artifact.retainUntil < until) return null;
        const item = catalog.versions.get(prior.artifact.key);
        ensure(
          prior.kind === kind &&
            item?.versionId === prior.artifact.versionId &&
            item.byteSize === prior.artifact.byteSize,
        );
        await reader.protectedVersion(prior.artifact, until, active);
        return prior.artifact;
      },
      record(artifact: RecoveryVaultArtifact) {
        ensure(!used.has(tag) && artifact.retainUntil >= retainUntil);
        used.set(tag, Object.freeze({ tag, artifact, kind }));
      },
    };
  }
  return Object.freeze({ identify, entries: () => Object.freeze([...used.values()]) });
}
export type OriginalProtection = Awaited<ReturnType<typeof prepareOriginalProtection>>;
