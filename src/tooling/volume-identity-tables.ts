import 'server-only';
import {
  currentIdentityFromEvidence,
  currentIdentityInventory,
  formatCurrentIdentitySource,
} from '../security/current-business-identity-source.ts';
import {
  currentSessionSource,
  currentSessionsFromEvidence,
  formatCurrentSessionSource,
} from '../security/current-business-session-source.ts';
import {
  currentProviderFromRows,
  formatCurrentProviderSource,
} from '../security/current-business-provider-source.ts';
import { currentProviderSourceInventory } from '../security/current-provider-source-inventory.ts';
import { readCurrentBusinessCsv } from '../security/current-business-source-csv.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import type { VolumeManifest } from '../export/volume-manifest.ts';
import { verifiedJson } from './volume-directory.ts';

type Source = CurrentBusinessRows['sources'][number];
type Metadata = Omit<Source, 'rows'> & { records: number };
const csv = (source: string) => source.replace('.', '_') + '.csv';
function check(value: unknown): asserts value {
  if (!value) throw Error('SOURCE_IDENTITY_REPLAY_REQUIRED');
}

// Evidence supplies the actor/session rows. Provider rows are decoded from
// their own exact CSV dictionary. Rebuild all supplemental files independently
// before passing the noncredential projections to the neutral importer.
export function readIdentityTables(
  files: ReadonlyMap<string, Buffer>,
  binding: VolumeManifest,
): readonly Source[] {
  function read(name: string) {
    const bytes = files.get(name);
    check(bytes);
    return bytes;
  }
  function json<T>(name: string) {
    return verifiedJson(read(name)) as T;
  }
  const identityMetadata = json<Record<string, Metadata>>('current_identity_dictionary.json');
  const evidence = read('business_identity_evidence.json').toString('utf8');
  const identity = currentIdentityFromEvidence(
    evidence,
    currentIdentityInventory.map((d) => identityMetadata[csv(d.source)]!),
    binding,
  );
  const scopes = json<{ scopes: Parameters<typeof currentSessionsFromEvidence>[0] }>(
    'application_session_evidence.json',
  ).scopes;
  const sessions = currentSessionsFromEvidence(
    scopes,
    json<Metadata>('current_session_dictionary.json'),
    identity,
    binding,
  );
  const providerMetadata = json<Record<string, Metadata>>('current_provider_dictionary.json');
  const escapeMaps = json<Record<string, Parameters<typeof readCurrentBusinessCsv>[2]>>(
    'current_provider_escape_map.json',
  );
  const providerScopes = json<{ scopes: Parameters<typeof currentProviderFromRows>[1] }>(
    'current_provider_source_manifest.json',
  ).scopes;
  const rows = currentProviderSourceInventory.map((table) => {
    const name = csv(table.source);
    const { source, columns, primaryKey, types } = providerMetadata[name]!;
    check(source === table.source);
    return {
      source,
      columns,
      primaryKey,
      types,
      rows: readCurrentBusinessCsv(read(name).toString('utf8'), columns, escapeMaps[name]!),
    };
  });
  const provider = currentProviderFromRows(rows, providerScopes, identity, binding);
  check(
    sessions.source.source === currentSessionSource.source &&
      identity.recordCount === binding.identityRecords &&
      sessions.recordCount === binding.sessionRecords &&
      provider.recordCount === binding.providerRecords,
  );
  const seen = new Set<string>();
  for (const group of [
    formatCurrentIdentitySource(identity, binding).files,
    formatCurrentSessionSource(sessions, identity, binding).files,
    formatCurrentProviderSource(provider, identity, binding).files,
  ]) {
    for (const [name, bytes] of Object.entries(group)) {
      check(!seen.has(name) && read(name).equals(bytes));
      seen.add(name);
    }
  }
  check(seen.size === files.size);
  return [...identity.sources, sessions.source, ...provider.sources];
}
