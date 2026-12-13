// Synthetic original-byte round trips through the real age capture and restore
// ports. This intentionally exercises local transport only, never a live vault.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFile, open, rm, unlink } from 'node:fs/promises';
import { resolve, dirname, basename } from 'node:path';
import { keyPair, privateWorkspace } from './recovery-drill.mjs';
import { capacityImage } from './capacity-ledger.mjs';
import { growthOriginals, growthReceipt } from './capacity-originals.mjs';
import { captureRecoveryOriginalArchive } from '../../src/tooling/recovery-original-archive.ts';
import {
  createRecoveryArtifactRestore,
  createRecoveryFileEncryption,
  RecoveryArtifactRestoreError,
} from '../../src/tooling/recovery-database-capture.ts';
import { volumeSourceProfile } from '../../src/tooling/volume-history.ts';

const age = resolve('.local/tools/recovery/age/age' + (process.platform === 'win32' ? '.exe' : ''));
function launch(tool, args, env) {
  assert.equal(tool, 'age');
  return spawn(age, args, { env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
}

async function capacityOrdinals(f, inventory) {
  const { rows } = await f.client.query(
    `
   SELECT r.receipt_id,substring(p.payload->>'description' FROM '^Sample supplies ([0-9]+)$')::int AS ordinal
   FROM crest.expense_receipt_revisions r JOIN crest.expense_revisions p ON
    (p.business_id,p.expense_id,p.revision)=(r.business_id,r.expense_id,r.expense_revision)
   WHERE r.business_id=$1 AND r.revision=2`,
    [f.business],
  );
  const ordinal = new Map(rows.map((row) => [row.receipt_id, row.ordinal]));
  assert.equal(new Set(ordinal.values()).size, 14000);
  assert.equal(ordinal.size, 14000);
  const keys = new Set(),
    variants = new Set();
  for (const object of inventory.objects) {
    const n = ordinal.get(object.attachmentId);
    assert(object.businessId === f.business && object.domain === 'expense_receipt');
    assert(
      Number.isInteger(n) &&
        ((n >= 1 && n <= 10000) || (n >= growthOriginals.first && n <= growthOriginals.last)),
    );
    keys.add(object.key);
    variants.add(n + '-' + object.variant);
  }
  assert.equal(inventory.objects.length, 28000);
  assert.equal(keys.size, 28000);
  assert.equal(variants.size, 28000);
  // Keep each pair adjacent so the source never holds all the pixels in memory.
  return ordinal;
}

async function checkRoundTrip({
  path,
  artifact,
  workspace,
  keys,
  other,
  plaintext,
  negative,
  restore,
  signal,
}) {
  async function check(fault) {
    const request = {
      kind: 'original',
      workspace,
      identityFile: fault === 'wrong_key' ? other.path : keys.path,
      artifact,
      plaintext,
    };
    const vault = {
      async retrieveEncryptedFile(pinned, destination) {
        assert.deepEqual(pinned, artifact);
        if (fault === 'missing') throw Error('SYNTHETIC_MISSING_OBJECT');
        await copyFile(path, destination, 1);
        if (fault === 'corrupt') {
          const cipher = await open(destination, 'r+');
          try {
            const byte = Buffer.alloc(1);
            const pos = artifact.byteSize - 1;
            assert.equal((await cipher.read(byte, 0, 1, pos)).bytesRead, 1);
            byte[0] ^= 1;
            assert.equal((await cipher.write(byte, 0, 1, pos)).bytesWritten, 1);
          } finally {
            await cipher.close();
          }
        }
        return pinned;
      },
    };
    return (await restore(request, vault, signal)).forRecoveryTools();
  }
  if (negative)
    for (const fault of ['missing', 'corrupt', 'wrong_key'])
      await assert.rejects(check(fault), RecoveryArtifactRestoreError);
  const result = await check();
  assert.equal(result.authenticated, true);
  assert.equal(result.sha256, plaintext.sha256);
  assert.equal(result.byteSize, plaintext.byteSize);
  assert.equal(dirname(result.path), workspace);
  await unlink(result.path);
}

export async function rehearseCapacityOriginals(f, inventory, log = () => {}) {
  assert.equal(process.env.CREST_ENV, 'test');
  assert.equal(f.client.connectionParameters.host, '127.0.0.1');
  assert.match(f.client.connectionParameters.database, /^crest_migrate_[a-f0-9]{16}$/);
  const history = (
    await f.client.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')
  ).rows;
  const profile = volumeSourceProfile(history);
  assert(profile?.registered);
  const ordinal = await capacityOrdinals(f, inventory);
  const number = (object) => ordinal.get(object.attachmentId);
  const ordered = inventory.objects
    .slice()
    .sort((a, b) => number(a) - number(b) || a.variant.localeCompare(b.variant));
  const signal = AbortSignal.timeout(6 * 3600000);
  const start = performance.now();
  const workspace = await privateWorkspace();
  assert.equal(dirname(resolve(workspace)), resolve('.local/recovery-drill'));
  assert.match(basename(workspace), /^case-[a-zA-Z0-9]+$/);
  let verified = 0,
    originals = 0,
    previews = 0,
    cipherBytes = 0;
  const stats = () => ({
    verified,
    originals,
    previews,
    cipherBytes,
    elapsedSeconds: Math.round((performance.now() - start) / 1000),
    peakMiB: Math.round(process.resourceUsage().maxRSS / 1024),
  });
  try {
    const pilot = await capacityImage();
    const generations = [await keyPair(workspace), await keyPair(workspace)];
    assert.notEqual(generations[0].recipient, generations[1].recipient);
    const encrypt = createRecoveryFileEncryption(launch),
      restore = createRecoveryArtifactRestore(launch);
    for (const [i, keys] of generations.entries()) {
      const objects = ordered.filter((object) => Number(number(object) >= growthOriginals.first) === i);
      const other = generations[1 - i];
      const pointId = randomUUID();
      const header = { ...profile, pointId };
      const retainUntil = new Date(Date.now() + 30 * 86400000).toISOString();
      let pair,
        n,
        current,
        negative = true;
      const attempt = {
        view: () => ({ header, reviewRequired: false }),
        async publish({ purpose, byteSize, sha256, retainUntil }, path) {
          assert.equal(purpose, 'original');
          const artifact = { key: randomUUID(), versionId: randomUUID(), byteSize, sha256, retainUntil };
          const plaintext = { byteSize: current.byteSize, sha256: current.sha256 };
          try {
            await checkRoundTrip({
              path,
              artifact,
              workspace,
              keys,
              other,
              plaintext,
              negative,
              restore,
              signal,
            });
          } catch (error) {
            log('restore refused', i, number(current), current.variant, error.name);
            throw error;
          }
          if (current.variant === 'original') originals += plaintext.byteSize;
          else previews += plaintext.byteSize;
          verified++;
          cipherBytes += byteSize;
          if (negative || verified % 500 === 0) log('authenticated', i, stats());
          negative = false;
          return artifact;
        },
      };
      const readSource = async (object) => {
        current = object;
        if (i === 0) return Buffer.from(pilot[object.variant]);
        if (n !== number(object)) {
          n = number(object);
          pair = await growthReceipt(n);
        }
        return pair[object.variant];
      };
      const archive = await captureRecoveryOriginalArchive(
        { inventory: { ...inventory, objects }, recipient: keys.recipient, workspace, retainUntil },
        { encrypt, readSource, attempt, vault: {} },
        signal,
      );
      assert.equal(archive.forRecoveryTools().publishedObjectCount, objects.length);
      assert.equal(archive.forRecoveryTools().pointId, pointId);
      assert.equal(negative, false);
      log('generation complete', i, stats());
    }
    assert.equal(verified, inventory.objects.length);
    assert(originals >= 100_000_000_000);
    assert(cipherBytes > originals + previews);
    return {
      ...stats(),
      keyGenerations: 2,
      rejectedCases: 6,
      providerVerified: false,
      completeBackup: false,
    };
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}
