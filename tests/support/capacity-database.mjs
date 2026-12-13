// Private, synthetic scale rehearsal. The local ciphertext transport below is
// not a vault, object-retention proof or provider connection.
import assert from 'node:assert/strict';
import pg from 'pg';
import { spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, readFile, rm } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { once } from 'node:events';
import { isDeepStrictEqual } from 'node:util';
import { pipeline } from 'node:stream/promises';
import { keyPair, privateWorkspace, recoveryCluster } from './recovery-drill.mjs';
import { verifyRecoveryBackupReader } from '../../src/tooling/recovery-backup-reader.ts';
import { withRecoveryBackupLease } from '../../src/tooling/recovery-backup-lease.ts';
import {
  createRecoveryDatabaseBundle,
  createRecoveryArtifactRestore,
} from '../../src/tooling/recovery-database-capture.ts';
import { restoreDatabaseParts } from '../../src/tooling/recovery-database-volumes.ts';
import { captureRecoveryFinancialControls } from '../../src/tooling/recovery-financial-controls.ts';
import { captureRecoveryDatabaseInventory } from '../../src/tooling/recovery-database-inventory.ts';
import { captureRecoveryOriginalInventory } from '../../src/tooling/recovery-original-inventory.ts';
import { parseArchiveMetadata178 } from '../../src/tooling/recovery-json.ts';
import { volumeSourceProfile } from '../../src/tooling/volume-history.ts';

const age = resolve('.local/tools/recovery/age/age' + (process.platform === 'win32' ? '.exe' : ''));
function launcher(container) {
  assert.match(container, /^crest-recovery-[a-f0-9]{16}$/);
  return (tool, args, env) => {
    const options = { env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] };
    if (tool === 'age') return spawn(age, args, options);
    assert.equal(tool, 'pg_dump');
    if (env.PGHOST) {
      assert.equal(env.PGHOST, '127.0.0.1');
      env = { ...env, PGPORT: '5432' };
    }
    return spawn(
      'docker',
      [
        'exec',
        '-i',
        ...Object.keys(env)
          .filter((key) => key.startsWith('PG'))
          .flatMap((key) => ['--env', key]),
        container,
        tool,
        ...args,
      ],
      { ...options, env },
    );
  };
}

async function readSnapshot(admin, business, migrations, work, signal) {
  const { host, port, database } = admin.connectionParameters;
  assert.equal(host, '127.0.0.1');
  assert.match(database, /^crest_migrate_[a-f0-9]{16}$/);
  const profile = volumeSourceProfile(migrations);
  assert(profile?.registered);
  const login = 'capacity_backup_' + randomBytes(8).toString('hex'),
    password = randomBytes(32).toString('hex');
  const connectionString =
    'postgresql://' + login + ':' + password + '@' + host + ':' + port + '/' + database;
  await admin.query(
    `CREATE ROLE "${login}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`,
  );
  const reader = new pg.Client({
    connectionString,
    options: '-c role=crest_backup_reader',
    connectionTimeoutMillis: 5000,
  });
  reader.on('error', () => {});
  try {
    await admin.query(`GRANT crest_backup_reader TO "${login}" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE`);
    await reader.connect();
    await verifyRecoveryBackupReader(reader, migrations);
    return await withRecoveryBackupLease(
      reader,
      business,
      signal,
      async (lease) => {
        return (await lease.capture((snapshot, live) => work(snapshot, live, connectionString))).value;
      },
      profile.sourceSchemaVersion,
    );
  } finally {
    await reader.end().catch(() => {});
    await admin.query(`DROP ROLE "${login}"`);
  }
}

async function restoreRoles(admin, inventory) {
  for (const name of inventory.roleCreationOrder) {
    const role = inventory.roles.find((r) => r.rolname === name);
    assert.match(name, /^crest_[a-z_]+$/);
    const backup = name === 'crest_backup_reader';
    assert(
      !role.rolsuper &&
        !role.rolinherit &&
        !role.rolcreaterole &&
        !role.rolcreatedb &&
        !role.rolcanlogin &&
        !role.rolreplication &&
        role.rolbypassrls === backup &&
        role.rolconnlimit === -1 &&
        role.rolconfig === null,
    );
    if (!(await admin.query('SELECT FROM pg_roles WHERE rolname=$1', [name])).rowCount)
      await admin.query(
        `CREATE ROLE "${name}" NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION ${backup ? 'BYPASSRLS' : 'NOBYPASSRLS'}`,
      );
  }
  await admin.query('GRANT pg_read_all_data TO crest_backup_reader WITH ADMIN FALSE,INHERIT TRUE,SET FALSE');
}

async function restoreDump(cluster, admin, path, signal) {
  const proc = spawn(
    'docker',
    [
      'exec',
      '-i',
      cluster.containerName,
      'pg_restore',
      '--username=supabase_admin',
      '--dbname=' + admin.connectionParameters.database,
      '--no-password',
      '--single-transaction',
      '--exit-on-error',
    ],
    { windowsHide: true, signal, stdio: ['pipe', 'ignore', 'pipe'] },
  );
  let stderr = '';
  proc.stderr.on('data', (data) => {
    if (stderr.length < 256) stderr += data.toString().slice(0, 256);
  });
  const [sent, exited] = await Promise.allSettled([
    pipeline(createReadStream(path), proc.stdin, { signal }),
    once(proc, 'close'),
  ]);
  assert(
    exited.status === 'fulfilled' && exited.value[0] === 0 && sent.status === 'fulfilled' && !stderr,
    'CAPACITY_RESTORE_REFUSED ' +
      stderr
        .split('\n')[0]
        .replace(/[^a-zA-Z .:_-]/g, '')
        .slice(0, 135),
  );
}

async function openEncrypted(bundle, workspace, keys, launch, signal) {
  const files = new Map();
  const vault = {
    async retrieveEncryptedFile(artifact, path) {
      assert(files.has(artifact.key));
      await copyFile(files.get(artifact.key), path, 1);
      return artifact;
    },
  };
  function register(file) {
    const key = randomUUID();
    files.set(key, file.path);
    return {
      key,
      versionId: randomUUID(),
      ...file.ciphertext,
      retainUntil: new Date(Date.now() + 86400000).toISOString(),
    };
  }
  const restore = createRecoveryArtifactRestore(launch);
  const recover = async (kind, artifact, plaintext) =>
    (
      await restore({ kind, workspace, identityFile: keys.path, artifact, plaintext }, vault, signal)
    ).forRecoveryTools().path;
  const meta = bundle.encryptedInventory;
  const decoded = await recover('metadata178', register(meta), meta.plaintext);
  const data = parseArchiveMetadata178(await readFile(decoded, 'utf8'));
  assert(isDeepStrictEqual(data.databaseInventory, bundle.inventory));
  assert(isDeepStrictEqual(data.originalInventory, bundle.originalInventory));
  assert(isDeepStrictEqual(data.financialControls, bundle.financialControls));
  const parts = bundle.database.parts.map((part) => ({
    offset: part.offset,
    artifact: register(part),
    plaintext: part.plaintext,
  }));
  return restoreDatabaseParts(
    parts,
    bundle.database.plaintext,
    workspace,
    (part) => recover('database_part', part.artifact, part.plaintext),
    signal,
  );
}

function compare(previous, current, keys) {
  for (const key of keys)
    assert(isDeepStrictEqual(previous[key], current[key]), 'CAPACITY_COMPARISON_REQUIRED ' + key);
}

export async function rehearseCapacityDatabase(f, container, onStage = () => {}) {
  assert.equal(process.env.CREST_ENV, 'test');
  const signal = AbortSignal.timeout(3 * 3600000);
  const started = Date.now();
  const stage = (what, details = {}) =>
    onStage(what, {
      ...details,
      elapsedMs: Date.now() - started,
      peakMiB: Math.round(process.resourceUsage().maxRSS / 1024),
    });
  const launch = launcher(container);
  const workspace = await privateWorkspace();
  assert.equal(dirname(resolve(workspace)), resolve('.local/recovery-drill'));
  assert.match(basename(workspace), /^case-[a-zA-Z0-9]+$/);
  try {
    const keys = await keyPair(workspace);
    const migrations = (
      await f.client.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')
    ).rows;
    stage('capture');
    const capture = createRecoveryDatabaseBundle(launch);
    const bundle = await readSnapshot(
      f.client,
      f.business,
      migrations,
      async (snapshot, live, connectionString) => {
        try {
          return (
            await capture(
              {
                snapshot,
                workspace,
                connectionString,
                environment: 'test',
                rootCertificate: null,
                recipient: keys.recipient,
              },
              live,
            )
          ).forRecoveryTools();
        } catch (error) {
          stage('refused', { code: error.name, stage: error.stage });
          throw error;
        }
      },
      signal,
    );
    const summary = {
      rows: bundle.inventory.rowCount,
      originals: bundle.originalInventory.objects.length,
      databaseBytes: bundle.database.plaintext.byteSize,
      encryptedParts: bundle.database.parts.length,
      encryptedBytes: bundle.database.parts.reduce((sum, item) => sum + item.ciphertext.byteSize, 0),
      metadataBytes: bundle.encryptedInventory.plaintext.byteSize,
    };
    stage('authenticate', summary);
    const dump = await openEncrypted(bundle, workspace, keys, launch, signal);
    stage('restore');
    const cluster = await recoveryCluster();
    try {
      const admin = new pg.Client({
        connectionString: await cluster.database(),
        connectionTimeoutMillis: 5000,
      });
      await admin.connect();
      try {
        await restoreRoles(admin, bundle.inventory);
        await restoreDump(cluster, admin, dump, signal);
        stage('compare');
        await readSnapshot(
          admin,
          f.business,
          migrations,
          async (snapshot, live) => {
            const inventory = (await captureRecoveryDatabaseInventory(snapshot, live)).forRecoveryTools();
            compare(bundle.inventory, inventory, [
              'tables',
              'roles',
              'roleCreationOrder',
              'extensions',
              'rowCount',
              'fingerprint',
            ]);
            compare(
              bundle.originalInventory,
              (await captureRecoveryOriginalInventory(snapshot, live)).forRecoveryTools(),
              ['objects', 'stagingReservations', 'pendingCount'],
            );
            compare(
              bundle.financialControls,
              (await captureRecoveryFinancialControls(snapshot, live)).forRecoveryTools(),
              [
                'entries',
                'trialBalance',
                'centTotals',
                'journalDebitCents',
                'journalCreditCents',
                'ownerWorkspace167SourceConsistency',
              ],
            );
          },
          signal,
        );
        stage('verified', summary);
        return {
          ...summary,
          elapsedMs: Date.now() - started,
          peakMiB: Math.round(process.resourceUsage().maxRSS / 1024),
          freshCluster: true,
          objectBytesVerified: false,
          completeBackup: false,
        };
      } finally {
        await admin.end();
      }
    } finally {
      await cluster.close();
    }
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}
