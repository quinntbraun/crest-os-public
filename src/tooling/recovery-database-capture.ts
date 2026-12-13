import { recoveryAgeCiphertextLimit } from './recovery-encryption-limits.ts';
import { recoveryDatabaseLoginSupported } from './recovery-database-login.ts';
// Isolated recovery-tool mechanics. No web import, credential provisioning,
// runtime grant, scheduler or complete-backup authority.
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { open, lstat, mkdtemp, rm, unlink, realpath } from 'node:fs/promises';
import { isAbsolute, join, resolve, dirname, basename } from 'node:path';
import { Readable, Transform, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import {
  sealDatabaseParts,
  recoveryArchiveMetadataLimit,
  recoveryDatabasePartBytes,
} from './recovery-database-volumes.ts';
import { usesRecoveryVolumes, recoveryBackupSnapshotMatches } from './recovery-backup-lease.ts';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';
import { captureRecoveryDatabaseInventory } from './recovery-database-inventory.ts';
import { captureRecoveryOriginalInventory } from './recovery-original-inventory.ts';
import { captureRecoveryFinancialControls } from './recovery-financial-controls.ts';
import {
  openRecoveryReleaseFile,
  recoveryReleaseFileLimit,
  recoveryReleasePartLimit,
} from './recovery-release-files.ts';
import { readRecoveryReleaseArchive } from './recovery-release-archive.ts';
import type { createRecoveryVault, RecoveryVaultArtifact } from './recovery-vault.ts';

type VerifiedReleaseFile = Readonly<{
  path: string;
  kind: 'source' | 'image';
  release: ReturnType<typeof readRecoveryReleaseArchive>['release'];
  byteSize: number;
  sha256: string;
}>;
const verifiedReleaseFiles = new WeakMap<object, VerifiedReleaseFile>();
export function verifiedRecoveryReleaseFile(value: unknown): VerifiedReleaseFile {
  const found = value && typeof value === 'object' ? verifiedReleaseFiles.get(value) : undefined;
  if (!found) throw new RecoveryReleaseRestoreError();
  return found;
}
type Command = 'pg_dump' | 'age';
export type RecoveryCaptureLauncher = (
  command: Command,
  args: string[],
  environment: Record<string, string>,
) => ChildProcessWithoutNullStreams;
export type RecoveryDatabaseCaptureInput = Readonly<{
  environment: 'production' | 'test';
  connectionString: string;
  rootCertificate: string | null;
  workspace: string;
  snapshot: RecoveryBackupSnapshot;
  recipient: string;
}>;
export class RecoveryDatabaseCaptureError extends Error {
  constructor() {
    super('RECOVERY_DATABASE_CAPTURE_REVIEW_REQUIRED');
    this.name = 'RecoveryDatabaseCaptureError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new RecoveryDatabaseCaptureError();
}
const limit = 1024 * 1024 * 1024,
  ageHeader = Buffer.from('age-encryption.org/v1\n'),
  dumpHeader = Buffer.from('PGDMP');

function databaseTarget(input: RecoveryDatabaseCaptureInput) {
  const url = new URL(input.connectionString),
    database = decodeURIComponent(url.pathname.slice(1)),
    user = decodeURIComponent(url.username),
    password = decodeURIComponent(url.password),
    host = url.hostname.replace(/^\[|\]$/g, ''),
    port = Number(url.port || 5432);
  require(
    ['production', 'test'].includes(input.environment) &&
      ['postgres:', 'postgresql:'].includes(url.protocol) &&
      !url.search &&
      !url.hash &&
      host.length > 0 &&
      /^[a-zA-Z0-9_][a-zA-Z0-9_-]{0,62}$/.test(database) &&
      recoveryDatabaseLoginSupported(url) &&
      password.length > 0 &&
      password.length <= 4096 &&
      !password.includes('\0') &&
      port > 0 &&
      port <= 65535,
  );
  require(
    input.environment !== 'test' ||
      (['127.0.0.1', '::1'].includes(host) &&
        /^crest_migrate_[a-f0-9]{16}$/.test(database) &&
        input.rootCertificate === null),
  );
  require(
    input.environment !== 'production' ||
      (process.platform === 'linux' &&
        typeof input.rootCertificate === 'string' &&
        isAbsolute(input.rootCertificate)),
  );
  return { host, port, database, user, password, secure: input.environment === 'production' };
}
function childEnvironment(home: string) {
  const env: Record<string, string> = {
    HOME: home,
    USERPROFILE: home,
    TMPDIR: home,
    TMP: home,
    TEMP: home,
    LANG: 'C.UTF-8',
    LC_ALL: 'C.UTF-8',
  };
  for (const name of ['PATH', 'SystemRoot', 'WINDIR']) if (process.env[name]) env[name] = process.env[name]!;
  return env;
}
function tracked(child: ChildProcessWithoutNullStreams, signal: AbortSignal) {
  let errored = false,
    stderr = 0,
    stopping = false;
  const timer: ReturnType<typeof setTimeout>[] = [];
  const stop = () => {
    if (stopping) return;
    stopping = true;
    child.kill('SIGTERM');
    const t = setTimeout(() => child.kill('SIGKILL'), 1000);
    t.unref();
    timer.push(t);
  };
  child.on('error', () => {
    errored = true;
  });
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.length;
    if (stderr > 16384) stop();
  });
  const closed = new Promise<void>((ok, bad) =>
    child.once('close', (code) => {
      signal.removeEventListener('abort', stop);
      for (const t of timer) clearTimeout(t);
      if (code !== 0 || errored || stderr !== 0) bad(new RecoveryDatabaseCaptureError());
      else ok();
    }),
  );
  void closed.catch(() => {});
  signal.addEventListener('abort', stop, { once: true });
  if (signal.aborted) stop();
  return { child, closed };
}
async function version(
  launch: RecoveryCaptureLauncher,
  command: Command,
  env: Record<string, string>,
  signal: AbortSignal,
) {
  const tool = tracked(launch(command, ['--version'], env), signal),
    chunks: Buffer[] = [];
  let bytes = 0;
  tool.child.stdin.end();
  tool.child.stdout.on('data', (chunk: Buffer) => {
    bytes += chunk.length;
    if (bytes > 4096) tool.child.kill('SIGKILL');
    else chunks.push(chunk);
  });
  await tool.closed;
  require(bytes <= 4096);
  return Buffer.concat(chunks).toString('utf8').trim();
}
function meter(expected: Buffer) {
  const digest = createHash('sha256'),
    prefix = Buffer.alloc(expected.length);
  let bytes = 0,
    prefixBytes = 0;
  const stream = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      bytes += chunk.length;
      if (bytes > limit) {
        done(new RecoveryDatabaseCaptureError());
        return;
      }
      const take = Math.min(chunk.length, prefix.length - prefixBytes);
      if (take > 0) {
        chunk.copy(prefix, prefixBytes, 0, take);
        prefixBytes += take;
      }
      digest.update(chunk);
      done(null, chunk);
    },
  });
  return {
    stream,
    finish() {
      require(bytes >= expected.length && prefix.equals(expected));
      return Object.freeze({ byteSize: bytes, sha256: digest.digest('hex') });
    },
  };
}

// Trusted launcher seam is for real-process native fixtures. Production uses the
// fixed executable factory below; no launcher is accepted by a runtime profile.
export function createRecoveryDatabaseCapture(launch: RecoveryCaptureLauncher) {
  return async (input: RecoveryDatabaseCaptureInput, external: AbortSignal) => {
    const volumes = usesRecoveryVolumes(input.snapshot);
    let sealed: Awaited<ReturnType<typeof sealDatabaseParts>> | undefined;
    let home: string | undefined,
      path: string | undefined,
      file: Awaited<ReturnType<typeof open>> | undefined,
      created = false,
      complete = false;
    const controller = new AbortController(),
      signal = AbortSignal.any([
        external,
        controller.signal,
        AbortSignal.timeout(volumes ? 2700000 : 900000),
      ]);
    const children: ReturnType<typeof tracked>[] = [];
    let jobs: Promise<unknown>[] = [];
    try {
      signal.throwIfAborted();
      const target = databaseTarget(input);
      require(
        recoveryBackupSnapshotMatches(input.snapshot, target) &&
          isAbsolute(input.workspace) &&
          /^age1[a-z0-9]{58}$/.test(input.recipient),
      );
      const workspace = await lstat(input.workspace);
      require(
        workspace.isDirectory() &&
          (process.platform !== 'linux' ||
            ((workspace.mode & 0o077) === 0 && workspace.uid === process.getuid!())),
      );
      if (input.environment === 'production') require((await lstat(input.rootCertificate!)).isFile());
      home = await mkdtemp(join(input.workspace, '.capture-home-'));
      const env = childEnvironment(home),
        toolSignal = AbortSignal.any([signal, AbortSignal.timeout(10000)]);
      const dumpVersion = await version(launch, 'pg_dump', env, toolSignal),
        ageVersion = await version(launch, 'age', env, toolSignal);
      require(
        /^pg_dump \(PostgreSQL\) 17\.11(?:\s|$)/.test(dumpVersion) &&
          ['1.3.2', 'v1.3.2'].includes(ageVersion),
      );
      require(recoveryBackupSnapshotMatches(input.snapshot, target));
      const databaseEnv = {
        ...env,
        PGHOST: target.host,
        PGPORT: String(target.port),
        PGDATABASE: target.database,
        PGUSER: target.user,
        PGPASSWORD: target.password,
        PGCONNECT_TIMEOUT: '5',
        PGAPPNAME: 'crest_recovery_dump',
        PGSSLMODE: target.secure ? 'verify-full' : 'disable',
        ...(target.secure ? { PGSSLROOTCERT: input.rootCertificate! } : {}),
        PGOPTIONS: '-c statement_timeout=900000 -c lock_timeout=5000 -c row_security=off',
      };
      const dump = tracked(
        launch(
          'pg_dump',
          [
            '--format=custom',
            ...(volumes ? ['--compress=zstd:level=3'] : []),
            '--no-password',
            '--lock-wait-timeout=5s',
            '--snapshot=' + input.snapshot.id,
            '--role=' + input.snapshot.databaseRole,
          ],
          databaseEnv,
        ),
        signal,
      );
      children.push(dump);
      dump.child.stdin.end();
      const context = Object.freeze({
        snapshotId: input.snapshot.id,
        database: input.snapshot.database,
        databaseRole: input.snapshot.databaseRole,
        tools: Object.freeze({ pgDump: dumpVersion, age: ageVersion }),
        completeBackup: false as const,
      });
      if (volumes) {
        sealed = await sealDatabaseParts(
          dump.child.stdout,
          (bytes) => sealPrivateBytes(launch, input, bytes, signal, recoveryDatabasePartBytes),
          signal,
        );
        await dump.closed;
        signal.throwIfAborted();
        require(recoveryBackupSnapshotMatches(input.snapshot, target));
        const evidence = Object.freeze({
          profile: 'crest.encrypted-database-capture.v2' as const,
          ...context,
          ...sealed,
        });
        complete = true;
        return Object.freeze({
          forRecoveryTools: () => evidence,
          toJSON(): never {
            throw new RecoveryDatabaseCaptureError();
          },
        });
      }
      path = join(input.workspace, 'database-' + randomUUID() + '.age');
      file = await open(path, 'wx', 0o600);
      created = true;
      const age = tracked(launch('age', ['--encrypt', '--recipient', input.recipient], env), signal);
      children.push(age);
      const plain = meter(dumpHeader),
        cipher = meter(ageHeader),
        output = file;
      const sink = new Writable({
        write(chunk: Buffer, _encoding, done) {
          void (async () => {
            let offset = 0;
            while (offset < chunk.length) {
              signal.throwIfAborted();
              const result = await output.write(chunk, offset, chunk.length - offset);
              require(result.bytesWritten > 0);
              offset += result.bytesWritten;
            }
          })().then(
            () => done(),
            () => done(new RecoveryDatabaseCaptureError()),
          );
        },
      });
      jobs = [
        pipeline(dump.child.stdout, plain.stream, age.child.stdin, { signal }),
        pipeline(age.child.stdout, cipher.stream, sink, { signal }),
        dump.closed,
        age.closed,
      ];
      for (const job of jobs) void job.catch(() => controller.abort());
      await Promise.all(jobs);
      signal.throwIfAborted();
      require(recoveryBackupSnapshotMatches(input.snapshot, target));
      const plaintext = plain.finish(),
        ciphertext = cipher.finish();
      await output.sync();
      await output.close();
      file = undefined;
      if (process.platform === 'linux') {
        const directory = await open(input.workspace, 'r');
        try {
          await directory.sync();
        } finally {
          await directory.close();
        }
      }
      const evidence = Object.freeze({
        profile: 'crest.encrypted-database-capture.v1' as const,
        path,
        ...context,
        plaintext,
        ciphertext,
      });
      complete = true;
      return Object.freeze({
        forRecoveryTools: () => evidence,
        toJSON(): never {
          throw new RecoveryDatabaseCaptureError();
        },
      });
    } catch {
      throw new RecoveryDatabaseCaptureError();
    } finally {
      controller.abort();
      await Promise.allSettled([...jobs, ...children.map((child) => child.closed)]);
      if (!complete && sealed) await Promise.allSettled(sealed.parts.map((part) => unlink(part.path)));
      await file?.close().catch(() => {});
      if (created && !complete && path) await unlink(path).catch(() => {});
      if (
        home &&
        dirname(resolve(home)) === resolve(input.workspace) &&
        basename(home).startsWith('.capture-home-')
      )
        await rm(home, { recursive: true, force: true }).catch(() => {});
    }
  };
}

async function pinnedRecoveryExecutable(path: string) {
  require(process.platform === 'linux' && typeof path === 'string' && isAbsolute(path));
  const file = await lstat(path);
  require(
    file.isFile() &&
      (file.mode & 0o111) !== 0 &&
      (file.mode & 0o022) === 0 &&
      (file.uid === 0 || file.uid === process.getuid!()),
  );
}
async function pinnedRecoveryLauncher(
  tools: Readonly<{ pgDump: string; age: string }>,
): Promise<RecoveryCaptureLauncher> {
  require(process.platform === 'linux' && Object.keys(tools).sort().join(',') === 'age,pgDump');
  for (const path of [tools.pgDump, tools.age]) await pinnedRecoveryExecutable(path);
  return (command, args, env) =>
    spawn(command === 'pg_dump' ? tools.pgDump : tools.age, args, {
      env: { ...env, NODE_ENV: 'production' },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
}
export async function createPinnedRecoveryDatabaseCapture(tools: Readonly<{ pgDump: string; age: string }>) {
  const capture = createRecoveryDatabaseCapture(await pinnedRecoveryLauncher(tools));
  return (input: Omit<RecoveryDatabaseCaptureInput, 'environment'>, signal: AbortSignal) =>
    capture({ ...input, environment: 'production' }, signal);
}

async function sealPrivateBytes(
  launch: RecoveryCaptureLauncher,
  input: Readonly<{ workspace: string; recipient: string }>,
  plainInput: Uint8Array,
  signal: AbortSignal,
  maximum = 26214400,
) {
  let file: Awaited<ReturnType<typeof open>> | undefined,
    path: string | undefined,
    home: string | undefined,
    created = false,
    complete = false,
    plain: Buffer | undefined;
  let encryptor: ReturnType<typeof tracked> | undefined;
  let jobs: Promise<unknown>[] = [];
  const controller = new AbortController(),
    active = AbortSignal.any([signal, controller.signal, AbortSignal.timeout(60000)]);
  try {
    active.throwIfAborted();
    require(
      isAbsolute(input.workspace) &&
        /^age1[a-z0-9]{58}$/.test(input.recipient) &&
        plainInput instanceof Uint8Array &&
        plainInput.byteLength <= maximum,
    );
    const workspace = await lstat(input.workspace);
    require(
      workspace.isDirectory() &&
        (process.platform !== 'linux' ||
          ((workspace.mode & 0o077) === 0 && workspace.uid === process.getuid!())),
    );
    plain = Buffer.from(plainInput);
    const plaintext = Object.freeze({
      byteSize: plain.length,
      sha256: createHash('sha256').update(plain).digest('hex'),
    });
    home = await mkdtemp(join(input.workspace, '.capture-home-'));
    const environment = childEnvironment(home);
    require(
      ['1.3.2', 'v1.3.2'].includes(
        await version(launch, 'age', environment, AbortSignal.any([active, AbortSignal.timeout(10000)])),
      ),
    );
    path = join(input.workspace, 'artifact-' + randomUUID() + '.age');
    file = await open(path, 'wx', 0o600);
    created = true;
    encryptor = tracked(launch('age', ['--encrypt', '--recipient', input.recipient], environment), active);
    const cipher = meter(ageHeader),
      output = file;
    const sink = new Writable({
      write(chunk: Buffer, _encoding, done) {
        void (async () => {
          let offset = 0;
          while (offset < chunk.length) {
            active.throwIfAborted();
            const result = await output.write(chunk, offset, chunk.length - offset);
            require(result.bytesWritten > 0);
            offset += result.bytesWritten;
          }
        })().then(
          () => done(),
          () => done(new RecoveryDatabaseCaptureError()),
        );
      },
    });
    jobs = [
      pipeline(Readable.from([plain]), encryptor.child.stdin, { signal: active }),
      pipeline(encryptor.child.stdout, cipher.stream, sink, { signal: active }),
      encryptor.closed,
    ];
    for (const job of jobs) void job.catch(() => controller.abort());
    await Promise.all(jobs);
    active.throwIfAborted();
    const ciphertext = cipher.finish();
    require(ciphertext.byteSize <= recoveryAgeCiphertextLimit(plain.length));
    await output.sync();
    await output.close();
    file = undefined;
    if (process.platform === 'linux') {
      const directory = await open(input.workspace, 'r');
      try {
        await directory.sync();
      } finally {
        await directory.close();
      }
    }
    complete = true;
    return Object.freeze({ path, plaintext, ciphertext });
  } catch {
    throw new RecoveryDatabaseCaptureError();
  } finally {
    controller.abort();
    await Promise.allSettled([...jobs, ...(encryptor ? [encryptor.closed] : [])]);
    plain?.fill(0);
    await file?.close().catch(() => {});
    if (created && !complete && path) await unlink(path).catch(() => {});
    if (
      home &&
      dirname(resolve(home)) === resolve(input.workspace) &&
      basename(home).startsWith('.capture-home-')
    )
      await rm(home, { recursive: true, force: true }).catch(() => {});
  }
}
export function createRecoveryFileEncryption(launch: RecoveryCaptureLauncher) {
  return async (
    input: Readonly<{ workspace: string; recipient: string; bytes: Uint8Array; archiveIndex178?: true }>,
    signal: AbortSignal,
  ) => {
    const evidence = await sealPrivateBytes(
      launch,
      input,
      input.bytes,
      signal,
      input.archiveIndex178 === true ? recoveryArchiveMetadataLimit : 26214400,
    );
    return Object.freeze({
      forRecoveryTools: () => evidence,
      toJSON(): never {
        throw new RecoveryDatabaseCaptureError();
      },
    });
  };
}
export async function createPinnedRecoveryFileEncryption(tools: Readonly<{ pgDump: string; age: string }>) {
  return createRecoveryFileEncryption(await pinnedRecoveryLauncher(tools));
}
export function createRecoveryReleaseFileEncryption(launch: RecoveryCaptureLauncher) {
  return async (
    input: Readonly<{
      workspace: string;
      recipient: string;
      path: string;
      expected: Readonly<{ byteSize: number; sha256: string }>;
      range?: Readonly<{ offset: number; byteSize: number; sha256: string }>;
    }>,
    external: AbortSignal,
  ) => {
    let source: Awaited<ReturnType<typeof openRecoveryReleaseFile>> | undefined,
      file: Awaited<ReturnType<typeof open>> | undefined,
      home: string | undefined,
      path: string | undefined,
      created = false,
      complete = false,
      encryptor: ReturnType<typeof tracked> | undefined;
    let jobs: Promise<unknown>[] = [];
    const controller = new AbortController(),
      signal = AbortSignal.any([external, controller.signal, AbortSignal.timeout(900000)]);
    try {
      signal.throwIfAborted();
      require(
        isAbsolute(input.workspace) &&
          /^age1[a-z0-9]{58}$/.test(input.recipient) &&
          Number.isSafeInteger(input.expected.byteSize) &&
          input.expected.byteSize > 0 &&
          input.expected.byteSize <= recoveryReleaseFileLimit &&
          /^[a-f0-9]{64}$/.test(input.expected.sha256),
      );
      const workspace = await lstat(input.workspace);
      require(
        workspace.isDirectory() &&
          (process.platform !== 'linux' ||
            ((workspace.mode & 0o077) === 0 && workspace.uid === process.getuid!())),
      );
      const range = input.range ?? { offset: 0, ...input.expected };
      require(
        Number.isSafeInteger(range.offset) &&
          range.offset >= 0 &&
          Number.isSafeInteger(range.byteSize) &&
          range.byteSize > 0 &&
          range.byteSize <= recoveryReleasePartLimit &&
          range.offset + range.byteSize <= input.expected.byteSize &&
          /^[a-f0-9]{64}$/.test(range.sha256),
      );
      source = await openRecoveryReleaseFile(input.path);
      require(source.byteSize === input.expected.byteSize);
      home = await mkdtemp(join(input.workspace, '.capture-home-'));
      const environment = childEnvironment(home);
      require(
        ['1.3.2', 'v1.3.2'].includes(
          await version(launch, 'age', environment, AbortSignal.any([signal, AbortSignal.timeout(10000)])),
        ),
      );
      path = join(input.workspace, 'release-' + randomUUID() + '.age');
      file = await open(path, 'wx', 0o600);
      created = true;
      encryptor = tracked(launch('age', ['--encrypt', '--recipient', input.recipient], environment), signal);
      const plain = meter(Buffer.alloc(0)),
        cipher = meter(ageHeader),
        output = file,
        sink = new Writable({
          write(chunk: Buffer, _encoding, done) {
            void (async () => {
              let offset = 0;
              while (offset < chunk.length) {
                signal.throwIfAborted();
                const result = await output.write(chunk, offset, chunk.length - offset);
                require(result.bytesWritten > 0);
                offset += result.bytesWritten;
              }
            })().then(
              () => done(),
              () => done(new RecoveryDatabaseCaptureError()),
            );
          },
        });
      jobs = [
        pipeline(source.stream(signal, range), plain.stream, encryptor.child.stdin, { signal }),
        pipeline(encryptor.child.stdout, cipher.stream, sink, { signal }),
        encryptor.closed,
      ];
      for (const job of jobs) void job.catch(() => controller.abort());
      await Promise.all(jobs);
      signal.throwIfAborted();
      const plaintext = plain.finish(),
        ciphertext = cipher.finish();
      require(
        plaintext.byteSize === range.byteSize &&
          plaintext.sha256 === range.sha256 &&
          ciphertext.byteSize <= recoveryAgeCiphertextLimit(plaintext.byteSize),
      );
      await source.verifyUnchanged();
      await output.sync();
      await output.close();
      file = undefined;
      if (process.platform === 'linux') {
        const directory = await open(input.workspace, 'r');
        try {
          await directory.sync();
        } finally {
          await directory.close();
        }
      }
      const evidence = Object.freeze({
        profile: 'crest.encrypted-release-file.v1' as const,
        path,
        plaintext,
        ciphertext,
        source: Object.freeze({ ...input.expected }),
        offset: range.offset,
        completeBackup: false as const,
      });
      complete = true;
      return Object.freeze({
        forRecoveryTools: () => evidence,
        toJSON(): never {
          throw new RecoveryDatabaseCaptureError();
        },
      });
    } catch {
      throw new RecoveryDatabaseCaptureError();
    } finally {
      controller.abort();
      await Promise.allSettled([...jobs, ...(encryptor ? [encryptor.closed] : [])]);
      await source?.close().catch(() => {});
      await file?.close().catch(() => {});
      if (created && !complete && path) await unlink(path).catch(() => {});
      if (
        home &&
        dirname(resolve(home)) === resolve(input.workspace) &&
        basename(home).startsWith('.capture-home-')
      )
        await rm(home, { recursive: true, force: true }).catch(() => {});
    }
  };
}
export async function createPinnedRecoveryReleaseFileEncryption(
  tools: Readonly<{ pgDump: string; age: string }>,
) {
  return createRecoveryReleaseFileEncryption(await pinnedRecoveryLauncher(tools));
}
// Installer retention encrypts existing archives; no native pg_dump is needed.
export async function createPinnedRecoveryReleaseAgeEncryption(age: string) {
  if (process.platform === 'win32') {
    const { assertPrivateWindowsFile } = await import('./private-windows-file.ts');
    await assertPrivateWindowsFile(age, 'executable', AbortSignal.timeout(15000));
  } else await pinnedRecoveryExecutable(age);
  return createRecoveryReleaseFileEncryption((command, args, env) => {
    require(command === 'age');
    return spawn(age, args, {
      env: { ...env, NODE_ENV: 'production' },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
  });
}
export class RecoveryReleaseRestoreError extends Error {
  constructor() {
    super('RECOVERY_RELEASE_RESTORE_REVIEW_REQUIRED');
    this.name = 'RecoveryReleaseRestoreError';
  }
}
export function createRecoveryReleaseArchiveRestore(launch: RecoveryCaptureLauncher) {
  return async (
    input: Readonly<{ archive: unknown; workspace: string; identityFile: string }>,
    vault: Pick<ReturnType<typeof createRecoveryVault>, 'retrieveEncryptedFile'>,
    external: AbortSignal,
  ) => {
    let output: Awaited<ReturnType<typeof open>> | undefined,
      path: string | undefined,
      home: string | undefined,
      cipherPath: string | undefined,
      created = false,
      complete = false,
      encryptor: ReturnType<typeof tracked> | undefined;
    let jobs: Promise<unknown>[] = [];
    const controller = new AbortController(),
      signal = AbortSignal.any([external, controller.signal, AbortSignal.timeout(900000)]);
    try {
      signal.throwIfAborted();
      const archive = readRecoveryReleaseArchive(input.archive);
      require(isAbsolute(input.workspace) && isAbsolute(input.identityFile));
      const workspace = await lstat(input.workspace),
        identity = await lstat(input.identityFile);
      require(
        workspace.isDirectory() &&
          identity.isFile() &&
          identity.size > 0 &&
          identity.size <= 65536 &&
          (process.platform !== 'linux' ||
            ((workspace.mode & 0o077) === 0 &&
              workspace.uid === process.getuid!() &&
              (identity.mode & 0o077) === 0 &&
              (identity.uid === 0 || identity.uid === process.getuid!()))),
      );
      home = await mkdtemp(join(input.workspace, '.restore-home-'));
      const environment = childEnvironment(home);
      require(
        ['1.3.2', 'v1.3.2'].includes(
          await version(launch, 'age', environment, AbortSignal.any([signal, AbortSignal.timeout(10000)])),
        ),
      );
      path = join(input.workspace, 'recovered-release-' + randomUUID() + '.tar');
      output = await open(path, 'wx', 0o600);
      created = true;
      const full = createHash('sha256');
      let written = 0;
      for (const part of archive.parts) {
        signal.throwIfAborted();
        require(part.offset === written);
        const destination = join(input.workspace, 'restore-cipher-' + randomUUID() + '.age'),
          receipt = await vault.retrieveEncryptedFile(part.artifact, destination, signal);
        cipherPath = destination;
        require(isDeepStrictEqual(receipt, part.artifact));
        encryptor = tracked(
          launch('age', ['--decrypt', '--identity', input.identityFile], environment),
          signal,
        );
        const cipher = meter(ageHeader),
          plain = meter(Buffer.alloc(0)),
          file = output;
        const sink = new Writable({
          write(chunk: Buffer, _encoding, done) {
            void (async () => {
              require(written + chunk.length <= archive.byteSize);
              let offset = 0;
              while (offset < chunk.length) {
                signal.throwIfAborted();
                const result = await file.write(chunk, offset, chunk.length - offset);
                require(result.bytesWritten > 0);
                offset += result.bytesWritten;
              }
              full.update(chunk);
              written += chunk.length;
            })().then(
              () => done(),
              () => done(new RecoveryReleaseRestoreError()),
            );
          },
        });
        jobs = [
          pipeline(createReadStream(cipherPath), cipher.stream, encryptor.child.stdin, { signal }),
          pipeline(encryptor.child.stdout, plain.stream, sink, { signal }),
          encryptor.closed,
        ];
        for (const job of jobs) void job.catch(() => controller.abort());
        await Promise.all(jobs);
        const actualCipher = cipher.finish(),
          actualPlain = plain.finish();
        require(
          actualCipher.byteSize === part.artifact.byteSize &&
            actualCipher.sha256 === part.artifact.sha256 &&
            actualPlain.byteSize === part.plaintext.byteSize &&
            actualPlain.sha256 === part.plaintext.sha256,
        );
        signal.throwIfAborted();
        await unlink(cipherPath);
        cipherPath = undefined;
        encryptor = undefined;
        jobs = [];
      }
      require(written === archive.byteSize && full.digest('hex') === archive.sha256);
      signal.throwIfAborted();
      await output.sync();
      require((await output.stat()).size === archive.byteSize);
      await output.close();
      output = undefined;
      if (process.platform === 'linux') {
        const directory = await open(input.workspace, 'r');
        try {
          await directory.sync();
        } finally {
          await directory.close();
        }
      }
      const evidence = Object.freeze({
        profile: 'crest.authenticated-recovered-release.v1' as const,
        path,
        kind: archive.kind,
        release: archive.release,
        byteSize: archive.byteSize,
        sha256: archive.sha256,
        authenticated: true as const,
        applicationLoaded: false as const,
        completeBackup: false as const,
      });
      complete = true;
      const verified = Object.freeze({
        forRecoveryTools: () => evidence,
        toJSON(): never {
          throw new RecoveryReleaseRestoreError();
        },
      });
      verifiedReleaseFiles.set(verified, evidence);
      return verified;
    } catch {
      throw new RecoveryReleaseRestoreError();
    } finally {
      controller.abort();
      await Promise.allSettled([...jobs, ...(encryptor ? [encryptor.closed] : [])]);
      await output?.close().catch(() => {});
      if (cipherPath) await unlink(cipherPath).catch(() => {});
      if (created && !complete && path) await unlink(path).catch(() => {});
      if (
        home &&
        dirname(resolve(home)) === resolve(input.workspace) &&
        basename(home).startsWith('.restore-home-')
      )
        await rm(home, { recursive: true, force: true }).catch(() => {});
    }
  };
}
export async function createPinnedRecoveryReleaseArchiveRestore(
  tools: Readonly<{ pgDump: string; age: string }>,
) {
  return createRecoveryReleaseArchiveRestore(await pinnedRecoveryLauncher(tools));
}

export class RecoveryArtifactRestoreError extends Error {
  constructor() {
    super('RECOVERY_ARTIFACT_RESTORE_REVIEW_REQUIRED');
    this.name = 'RecoveryArtifactRestoreError';
  }
}
type ArtifactKind =
  | 'database'
  | 'database_part'
  | 'metadata178'
  | 'metadata'
  | 'original'
  | 'quarantine'
  | 'file_index';
// Runs only on the separate restore host. No SQL, extraction, rendering,
// provider write or application start follows authenticated byte recovery.
export function createRecoveryArtifactRestore(launch: RecoveryCaptureLauncher) {
  return async (
    input: Readonly<{
      kind: ArtifactKind;
      artifact: RecoveryVaultArtifact;
      plaintext: Readonly<{ byteSize: number; sha256: string }>;
      workspace: string;
      identityFile: string;
    }>,
    vault: Pick<ReturnType<typeof createRecoveryVault>, 'retrieveEncryptedFile'>,
    external: AbortSignal,
  ) => {
    let output: Awaited<ReturnType<typeof open>> | undefined,
      path: string | undefined,
      cipherPath: string | undefined,
      home: string | undefined,
      workspace: string | undefined,
      created = false,
      complete = false,
      tool: ReturnType<typeof tracked> | undefined;
    let jobs: Promise<unknown>[] = [];
    const controller = new AbortController(),
      signal = AbortSignal.any([external, controller.signal, AbortSignal.timeout(900000)]);
    try {
      signal.throwIfAborted();
      const request = Object.freeze({
          ...input,
          artifact: Object.freeze({ ...input.artifact }),
          plaintext: Object.freeze({ ...input.plaintext }),
        }),
        maximum =
          request.kind === 'database'
            ? limit
            : request.kind === 'database_part'
              ? recoveryDatabasePartBytes
              : request.kind === 'metadata178'
                ? recoveryArchiveMetadataLimit
                : request.kind === 'metadata'
                  ? 8388608
                  : 26214400;
      require(
        [
          'database',
          'database_part',
          'metadata',
          'metadata178',
          'original',
          'quarantine',
          'file_index',
        ].includes(request.kind) &&
          Number.isSafeInteger(request.plaintext.byteSize) &&
          request.plaintext.byteSize >= (request.kind === 'quarantine' ? 0 : 1) &&
          request.plaintext.byteSize <= maximum &&
          /^[a-f0-9]{64}$/.test(request.plaintext.sha256) &&
          isAbsolute(request.workspace) &&
          isAbsolute(request.identityFile),
      );
      workspace = request.workspace;
      const root = await lstat(request.workspace),
        identity = await lstat(request.identityFile);
      require(
        root.isDirectory() &&
          identity.isFile() &&
          identity.size > 0 &&
          identity.size <= 65536 &&
          (process.platform !== 'linux' ||
            ((root.mode & 0o077) === 0 &&
              root.uid === process.getuid!() &&
              (identity.mode & 0o077) === 0 &&
              (identity.uid === 0 || identity.uid === process.getuid!()))),
      );
      home = await mkdtemp(join(request.workspace, '.restore-artifact-home-'));
      const environment = childEnvironment(home);
      require(
        ['1.3.2', 'v1.3.2'].includes(
          await version(launch, 'age', environment, AbortSignal.any([signal, AbortSignal.timeout(10000)])),
        ),
      );
      const destination = join(request.workspace, 'restore-artifact-cipher-' + randomUUID() + '.age'),
        receipt = await vault.retrieveEncryptedFile(request.artifact, destination, signal);
      cipherPath = destination;
      require(isDeepStrictEqual(receipt, request.artifact));
      path = join(request.workspace, 'recovered-artifact-' + randomUUID() + '.bin');
      output = await open(path, 'wx', 0o600);
      created = true;
      tool = tracked(launch('age', ['--decrypt', '--identity', request.identityFile], environment), signal);
      const cipher = meter(ageHeader),
        plain = meter(
          request.kind === 'database'
            ? dumpHeader
            : request.kind === 'metadata' || request.kind === 'metadata178' || request.kind === 'file_index'
              ? Buffer.from('{')
              : Buffer.alloc(0),
        ),
        file = output;
      let written = 0;
      const sink = new Writable({
        write(chunk: Buffer, _encoding, done) {
          void (async () => {
            require(written + chunk.length <= request.plaintext.byteSize);
            let offset = 0;
            while (offset < chunk.length) {
              signal.throwIfAborted();
              const result = await file.write(chunk, offset, chunk.length - offset);
              require(result.bytesWritten > 0);
              offset += result.bytesWritten;
            }
            written += chunk.length;
          })().then(
            () => done(),
            () => done(new RecoveryArtifactRestoreError()),
          );
        },
      });
      jobs = [
        pipeline(createReadStream(cipherPath), cipher.stream, tool.child.stdin, { signal }),
        pipeline(tool.child.stdout, plain.stream, sink, { signal }),
        tool.closed,
      ];
      for (const job of jobs) void job.catch(() => controller.abort());
      await Promise.all(jobs);
      const actualCipher = cipher.finish(),
        actualPlain = plain.finish();
      require(
        actualCipher.byteSize === request.artifact.byteSize &&
          actualCipher.sha256 === request.artifact.sha256 &&
          actualPlain.byteSize === request.plaintext.byteSize &&
          actualPlain.sha256 === request.plaintext.sha256,
      );
      signal.throwIfAborted();
      await output.sync();
      require((await output.stat()).size === request.plaintext.byteSize);
      await output.close();
      output = undefined;
      await unlink(cipherPath);
      cipherPath = undefined;
      if (process.platform === 'linux') {
        const directory = await open(request.workspace, 'r');
        try {
          await directory.sync();
        } finally {
          await directory.close();
        }
      }
      signal.throwIfAborted();
      const evidence = Object.freeze({
        profile: 'crest.authenticated-recovered-artifact.v1' as const,
        kind: request.kind,
        path,
        ...actualPlain,
        authenticated: true as const,
        applied: false as const,
        rendered: false as const,
        completeBackup: false as const,
      });
      complete = true;
      return Object.freeze({
        forRecoveryTools: () => evidence,
        toJSON(): never {
          throw new RecoveryArtifactRestoreError();
        },
      });
    } catch {
      throw new RecoveryArtifactRestoreError();
    } finally {
      controller.abort();
      await Promise.allSettled([...jobs, ...(tool ? [tool.closed] : [])]);
      await output?.close().catch(() => {});
      if (cipherPath) await unlink(cipherPath).catch(() => {});
      if (created && !complete && path) await unlink(path).catch(() => {});
      if (
        home &&
        workspace &&
        dirname(resolve(home)) === resolve(workspace) &&
        basename(home).startsWith('.restore-artifact-home-')
      )
        await rm(home, { recursive: true, force: true }).catch(() => {});
    }
  };
}
export async function createPinnedRecoveryArtifactRestore(tools: Readonly<{ pgDump: string; age: string }>) {
  return createRecoveryArtifactRestore(await pinnedRecoveryLauncher(tools));
}
async function captureBundle(
  launch: RecoveryCaptureLauncher,
  capture: ReturnType<typeof createRecoveryDatabaseCapture>,
  input: RecoveryDatabaseCaptureInput,
  signal: AbortSignal,
) {
  // The inventory and encrypted dump must both finish before the lease releases
  // the exported snapshot. No later connection may fill in missing metadata.
  const inventory = await captureRecoveryDatabaseInventory(input.snapshot, signal);
  const originalInventory = await captureRecoveryOriginalInventory(input.snapshot, signal);
  const financialControls = await captureRecoveryFinancialControls(input.snapshot, signal);
  const database = await capture(input, signal),
    evidence = database.forRecoveryTools();
  let complete = false;
  try {
    require(inventory.forRecoveryTools().snapshotId === evidence.snapshotId);
    const metadata = Object.freeze({
      profile: 'crest.private-database-recovery-metadata.v2' as const,
      databaseInventory: inventory.forRecoveryTools(),
      originalInventory: originalInventory.forRecoveryTools(),
      financialControls: financialControls.forRecoveryTools(),
    });
    const maximum = usesRecoveryVolumes(input.snapshot) ? recoveryArchiveMetadataLimit : 8388608;
    const metadataBytes = Buffer.from(JSON.stringify(metadata) + '\n');
    let encryptedInventory;
    try {
      require(metadataBytes.length <= maximum);
      encryptedInventory = await sealPrivateBytes(launch, input, metadataBytes, signal, maximum);
    } finally {
      metadataBytes.fill(0);
    }
    complete = true;
    return Object.freeze({
      forRecoveryTools: () =>
        Object.freeze({
          profile: 'crest.private-database-bundle.v1' as const,
          database: evidence,
          inventory: inventory.forRecoveryTools(),
          originalInventory: originalInventory.forRecoveryTools(),
          financialControls: financialControls.forRecoveryTools(),
          encryptedInventory,
          completeBackup: false as const,
        }),
      toJSON(): never {
        throw new RecoveryDatabaseCaptureError();
      },
    });
  } finally {
    if (!complete)
      await Promise.allSettled(
        ('parts' in evidence ? evidence.parts : [evidence]).map((part) => unlink(part.path)),
      );
  }
}
export function createRecoveryDatabaseBundle(launch: RecoveryCaptureLauncher) {
  const capture = createRecoveryDatabaseCapture(launch);
  return (input: RecoveryDatabaseCaptureInput, signal: AbortSignal) =>
    captureBundle(launch, capture, input, signal);
}
export async function createPinnedRecoveryDatabaseBundle(tools: Readonly<{ pgDump: string; age: string }>) {
  const bundle = createRecoveryDatabaseBundle(await pinnedRecoveryLauncher(tools));
  return (input: Omit<RecoveryDatabaseCaptureInput, 'environment'>, signal: AbortSignal) =>
    bundle({ ...input, environment: 'production' }, signal);
}

// Authenticate a bounded export ZIP completely before exposing plaintext.
// Existing database/original/release restore profiles and limits are unchanged.
export function createRecoveryExportDecryption(launch: RecoveryCaptureLauncher) {
  return async (
    input: Readonly<{
      workspace: string;
      identityFile: string;
      ciphertext: Uint8Array;
      expectedCiphertext: Readonly<{ byteSize: number; sha256: string }>;
      expectedPlaintext: Readonly<{ byteSize: number; sha256: string }>;
    }>,
    external: AbortSignal,
  ) => {
    const workspacePath = input.workspace;
    const controller = new AbortController(),
      signal = AbortSignal.any([external, controller.signal, AbortSignal.timeout(900000)]),
      chunks: Buffer[] = [];
    let home: string | undefined,
      tool: ReturnType<typeof tracked> | undefined,
      jobs: Promise<unknown>[] = [],
      cipher: Buffer | undefined;
    try {
      signal.throwIfAborted();
      const request = {
        ...input,
        expectedCiphertext: { ...input.expectedCiphertext },
        expectedPlaintext: { ...input.expectedPlaintext },
      };
      require(
        process.platform === 'linux' &&
          isAbsolute(request.workspace) &&
          isAbsolute(request.identityFile) &&
          (await realpath(request.workspace)) === resolve(request.workspace) &&
          (await realpath(request.identityFile)) === resolve(request.identityFile),
      );
      const workspace = await lstat(request.workspace),
        identity = await lstat(request.identityFile);
      require(
        workspace.isDirectory() &&
          !workspace.isSymbolicLink() &&
          workspace.uid === process.getuid!() &&
          (workspace.mode & 0o077) === 0 &&
          identity.isFile() &&
          !identity.isSymbolicLink() &&
          identity.nlink === 1 &&
          identity.size > 0 &&
          identity.size <= 65536 &&
          (identity.uid === 0 || identity.uid === process.getuid!()) &&
          (identity.mode & 0o077) === 0,
      );
      for (const [descriptor, maximum] of [
        [request.expectedCiphertext, 135266304],
        [request.expectedPlaintext, 134217728],
      ] as const)
        require(
          Number.isSafeInteger(descriptor.byteSize) &&
            descriptor.byteSize > 0 &&
            descriptor.byteSize <= maximum &&
            /^[a-f0-9]{64}$/.test(descriptor.sha256),
        );
      require(
        request.ciphertext instanceof Uint8Array &&
          request.ciphertext.byteLength === request.expectedCiphertext.byteSize,
      );
      cipher = Buffer.from(request.ciphertext);
      require(
        createHash('sha256').update(cipher).digest('hex') === request.expectedCiphertext.sha256 &&
          cipher.subarray(0, ageHeader.length).equals(ageHeader),
      );
      home = await mkdtemp(join(request.workspace, '.restore-export-home-'));
      const environment = childEnvironment(home);
      require(
        ['1.3.2', 'v1.3.2'].includes(
          await version(launch, 'age', environment, AbortSignal.any([signal, AbortSignal.timeout(10000)])),
        ),
      );
      tool = tracked(launch('age', ['--decrypt', '--identity', request.identityFile], environment), signal);
      const digest = createHash('sha256');
      let written = 0;
      const sink = new Writable({
        write(chunk: Buffer, _encoding, done) {
          try {
            signal.throwIfAborted();
            require(written + chunk.length <= request.expectedPlaintext.byteSize);
            written += chunk.length;
            digest.update(chunk);
            chunks.push(Buffer.from(chunk));
            done();
          } catch {
            done(new RecoveryArtifactRestoreError());
          }
        },
      });
      jobs = [
        pipeline(Readable.from([cipher]), tool.child.stdin, { signal }),
        pipeline(tool.child.stdout, sink, { signal }),
        tool.closed,
      ];
      for (const job of jobs) void job.catch(() => controller.abort());
      await Promise.all(jobs);
      signal.throwIfAborted();
      require(
        written === request.expectedPlaintext.byteSize &&
          digest.digest('hex') === request.expectedPlaintext.sha256,
      );
      const after = await lstat(request.identityFile);
      require(
        identity.dev === after.dev &&
          identity.ino === after.ino &&
          identity.size === after.size &&
          identity.mode === after.mode &&
          identity.uid === after.uid &&
          identity.mtimeMs === after.mtimeMs &&
          identity.ctimeMs === after.ctimeMs,
      );
      const bytes = Buffer.concat(chunks, written);
      return Object.freeze({
        forRecoveryTools: () =>
          Object.freeze({ bytes, authenticated: true as const, completeBackup: false as const }),
        toJSON(): never {
          throw new RecoveryArtifactRestoreError();
        },
      });
    } catch {
      throw new RecoveryArtifactRestoreError();
    } finally {
      controller.abort();
      await Promise.allSettled([...jobs, ...(tool ? [tool.closed] : [])]);
      for (const bytes of chunks) bytes.fill(0);
      cipher?.fill(0);
      if (
        home &&
        dirname(resolve(home)) === resolve(workspacePath) &&
        basename(home).startsWith('.restore-export-home-')
      )
        await rm(home, { recursive: true, force: true }).catch(() => {});
    }
  };
}
export async function createPinnedRecoveryExportDecryption(tools: Readonly<{ age: string }>) {
  require(process.platform === 'linux' && Object.keys(tools).join(',') === 'age');
  const age = tools.age;
  require(isAbsolute(age));
  const file = await lstat(age);
  require(
    file.isFile() &&
      (file.mode & 0o111) !== 0 &&
      (file.mode & 0o022) === 0 &&
      (file.uid === 0 || file.uid === process.getuid!()),
  );
  return createRecoveryExportDecryption((command, args, env) => {
    require(command === 'age');
    return spawn(age, args, {
      env: { ...env, NODE_ENV: 'production' },
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
  });
}
