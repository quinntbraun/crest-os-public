import assert from 'node:assert/strict';
import { parseVolumeManifest } from '../../src/export/volume-manifest.ts';
import { readVolume } from '../../src/export/portability-zip.ts';
import { describeVolumes, extractVolumeFile } from '../../src/client/source-volume-files.ts';
import { unzipSync } from 'fflate';
import { volumeCounts, isVolumeEdition } from '../../src/export/volume-edition.ts';

export async function verifyCurrentVolumes({ plan, inventory, manifest, receive, binding, signal }) {
  const root = parseVolumeManifest(manifest.bytes);
  assert.equal(root.validation, 'entry_account_and_history_replay');
  assert.equal(root.businessId, binding.businessId);
  assert.equal(root.exportJobId, plan.claim.exportJobId);
  assert.equal(root.generationId, binding.generationId);
  assert.equal(root.volumes.length + 1, plan.parts.length);
  assert.equal(root.sourceSchemaVersion, binding.sourceSchemaVersion);
  assert(isVolumeEdition(root.sourceSchemaVersion));
  assert.equal(root.sourceCount, volumeCounts[root.sourceSchemaVersion]);
  assert.equal(root.inventorySha256, plan.originals.inventorySha256);
  const listing = describeVolumes(manifest.bytes.toString(), {
    files: inventory,
    header: { ...binding, exportJobId: plan.claim.exportJobId },
  });
  assert(listing.files.some((f) => f.name === 'controls.xlsx'));
  const files = new Map();
  for (const v of root.volumes) {
    const part = await receive(inventory.find((f) => f.fileName === v.fileName));
    for (const { name, bytes } of readVolume(part.bytes, v)) files.set(name, bytes);
    const one = v.members[0];
    const [decoded] = await extractVolumeFile(root, one.name, part, signal);
    assert.deepEqual(Buffer.from(decoded.bytes), files.get(one.name));
    const tampered = Buffer.from(part.bytes);
    tampered[18] ^= 1;
    assert.throws(() => [...readVolume(tampered, v)]);
  }
  for (const name of [
    'crest_customers_000001.csv',
    'crest_backup_runs_000001.csv',
    'crest_unclassified_inflow_returns_000001.csv',
    'crest_clearing_decisions_000001.csv',
    ...(root.sourceSchemaVersion >= 181 ? ['crest_book_adjustments_000001.csv'] : []),
    ...(root.sourceSchemaVersion >= 182 ? ['crest_deposit_check_items_000001.csv'] : []),
    ...(root.sourceSchemaVersion >= 183 ? ['crest_legacy_settlements_000001.csv'] : []),
    ...(root.sourceSchemaVersion >= 184
      ? ['crest_statement_csv_batches_000001.csv', 'crest_statement_csv_entries_000001.csv']
      : []),
    'crest_private_actors.csv',
    'crest_private_app_sessions.csv',
    'attachment_inventory.json',
    'source_dictionary.json',
    'controls.xlsx',
  ])
    assert(files.has(name), name);
  const dictionary = JSON.parse(files.get('source_dictionary.json'));
  assert.equal(dictionary.tables.length, root.sourceCount);
  assert.equal(
    dictionary.tables.reduce((n, t) => n + t.records, 0),
    root.recordCount,
  );
  const book = unzipSync(files.get('controls.xlsx'));
  assert.match(Buffer.from(book['xl/workbook.xml']).toString(), /Trial balance/);
  const badManifest = { ...root, volumes: [...root.volumes, root.volumes[0]] };
  assert.throws(() => parseVolumeManifest(Buffer.from(JSON.stringify(badManifest) + '\n')));
}
