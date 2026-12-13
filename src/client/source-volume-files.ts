import { parseVolumeManifest } from '../export/volume-manifest.ts';
import type { VolumeManifest } from '../export/volume-manifest.ts';
import type { SourceExportDownloadInventory } from './source-export-download-inventory.ts';

function check(value: unknown): asserts value {
  if (!value) throw Error('SOURCE_VOLUME_REVIEW_REQUIRED');
}
function mime(name: string) {
  if (name.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (name.endsWith('.csv')) return 'text/csv; charset=utf-8';
  return name.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8';
}
export function describeVolumes(text: string, inventory: SourceExportDownloadInventory) {
  const root = parseVolumeManifest(new TextEncoder().encode(text));
  const header = inventory.header;
  check(
    header.sourceSchemaVersion === root.sourceSchemaVersion &&
      root.businessId === header.businessId &&
      root.appReleaseId === header.appReleaseId &&
      root.generationId === header.generationId &&
      root.exportJobId === header.exportJobId &&
      root.volumes.length + 1 === inventory.files.length,
  );
  const files = root.volumes.flatMap((volume, index) => {
    const actual = inventory.files[index];
    check(
      actual &&
        actual.fileName === volume.fileName &&
        actual.bytes === volume.bytes &&
        actual.sha256 === volume.sha256,
    );
    const parts = Object.freeze([
      Object.freeze({ name: volume.fileName, bytes: volume.bytes, sha256: volume.sha256 }),
    ]);
    return volume.members
      .filter((item) => /\.(csv|json|xlsx|txt)$/.test(item.name))
      .map((item) => Object.freeze({ ...item, contentType: mime(item.name), parts }));
  });
  return Object.freeze({ root, files: Object.freeze(files) });
}

export async function extractVolumeFile(
  root: VolumeManifest,
  name: string,
  part: { name: string; bytes: Uint8Array },
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const volume = root.volumes.find((v) => v.fileName === part.name);
  const expected = volume?.members.find((item) => item.name === name);
  check(volume && expected && volume.bytes === part.bytes.length);
  const { unzipSync } = await import('fflate');
  signal.throwIfAborted();
  let index = 0;
  const result = unzipSync(part.bytes, {
    filter: (file) => {
      const member = volume.members[index++];
      check(
        member &&
          file.name === member.name &&
          file.compression === 8 &&
          file.originalSize === member.bytes &&
          file.size > 0 &&
          file.size < part.bytes.length,
      );
      return file.name === name;
    },
  });
  const bytes = result[name];
  check(
    index === volume.members.length &&
      Object.keys(result).length === 1 &&
      bytes &&
      bytes.length === expected.bytes,
  );
  try {
    const hash = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))),
      (b) => b.toString(16).padStart(2, '0'),
    ).join('');
    check(expected.sha256 === hash);
    signal.throwIfAborted();
    return Object.freeze([{ name, contentType: mime(name), bytes }]);
  } catch (e) {
    bytes.fill(0);
    throw e;
  }
}
