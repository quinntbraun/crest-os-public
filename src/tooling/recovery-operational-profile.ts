import { createPrivateKey, createPublicKey } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { lstat, readFile } from 'node:fs/promises';
import { S3Client } from '@aws-sdk/client-s3';
import pg from 'pg';
import { readRecoveryCaptureProfile } from './recovery-capture-profile.ts';
import { readRecoveryCaptureRegistry } from './recovery-capture-registry.ts';
import { readRecoveryReleaseManifest } from './recovery-release-distribution.ts';
import { readRecoveryFileWorkerManifest } from './recovery-file-worker-distribution.ts';
import { readRecoveryConfiguration } from './recovery-configuration.ts';
import { readPrivateToolText } from './private-tool-files.ts';
import { parseRecoveryJson } from './recovery-json.ts';
import { ensure, fields, keyId, readPublicationAcceptance, sha } from './recovery-publication-approval.ts';
import type { RecoveryEdition } from './recovery-publication-approval.ts';
import { createRecoveryAudit } from './recovery-publication-audit.ts';
import { createCatalogReader, createMetadataWriter } from './recovery-publication-vault.ts';
import { createRecoveryVault } from './recovery-vault.ts';
import { createResendRecoveryAlertDelivery } from './recovery-alert-resend.ts';

function path(value: unknown): asserts value is string {
  ensure(typeof value === 'string' && isAbsolute(value) && !value.includes('\0'));
}
function secret(value: unknown): asserts value is string {
  ensure(
    typeof value === 'string' && value.length >= 16 && value.length <= 512 && !/[\s\p{Cc}]/u.test(value),
  );
}
async function directory(value: string) {
  path(value);
  const data = await lstat(value);
  ensure(
    data.isDirectory() &&
      !data.isSymbolicLink() &&
      data.uid === process.getuid!() &&
      (data.mode & 0o077) === 0,
  );
}
export async function readPublicationKey(file: string, signal: AbortSignal) {
  const text = await readPrivateToolText(file, 16384, signal, false);
  ensure(/^-----BEGIN PUBLIC KEY-----\r?\n[A-Za-z0-9+/=\r\n]+-----END PUBLIC KEY-----\r?\n?$/.test(text));
  const key = createPublicKey(text);
  keyId(key);
  return key;
}
function login(value: unknown, source: URL) {
  ensure(typeof value === 'string' && value.length <= 8192);
  const db = new URL(value);
  ensure(
    db.protocol === source.protocol &&
      db.host === source.host &&
      db.pathname === source.pathname &&
      !db.search &&
      !db.hash &&
      db.username &&
      db.password,
  );
  ensure(!decodeURIComponent(db.password).includes('\0'));
  const name = decodeURIComponent(db.username);
  ensure(
    /^[a-z0-9_]{1,63}(?:\.[a-z0-9-]{1,63})?$/.test(name) && name !== decodeURIComponent(source.username),
  );
  return { name, url: value, password: decodeURIComponent(db.password) };
}

export async function publicationProfile(file: string, signal: AbortSignal) {
  ensure(process.platform === 'linux' && process.versions.node === '24.22.0');
  const load = async (file: string, privateOnly = true, limit = 65536) =>
    parseRecoveryJson(await readPrivateToolText(file, limit, signal, privateOnly), limit);
  const config = await load(file);
  fields(config, [
    'profile',
    'captureFile',
    'scope',
    'timeZone',
    'reader',
    'auditReaderUrl',
    'auditWriterUrl',
    'publisherPublicFile',
    'publisherPrivateFile',
    'acceptanceFile',
    'authorityPublicFile',
    'mail',
    'alertDirectory',
  ]);
  ensure(
    config.profile === 'crest.operational-recovery.v1' &&
      (config.scope === 'complete' || config.scope === 'scheduling') &&
      typeof config.timeZone === 'string',
  );
  path(config.captureFile);
  path(config.publisherPublicFile);
  path(config.publisherPrivateFile);
  path(config.acceptanceFile);
  path(config.authorityPublicFile);
  path(config.alertDirectory);
  const primary = readRecoveryCaptureProfile(await load(config.captureFile)).forRecoveryTools();
  ensure(primary.schemaVersion === 3 && primary.softwareReuse && primary.distribution.fileWorker);
  await Promise.all(
    [
      primary.stateDirectory,
      primary.workspaceDirectory,
      config.alertDirectory,
      primary.softwareReuse.registryDirectory,
    ].map(directory),
  );
  ensure(
    new Set([
      primary.stateDirectory,
      primary.workspaceDirectory,
      config.alertDirectory,
      primary.softwareReuse.registryDirectory,
    ]).size === 4,
  );
  fields(config.reader, ['accessKeyId', 'secretAccessKey']);
  secret(config.reader.accessKeyId);
  secret(config.reader.secretAccessKey);
  ensure(
    config.reader.accessKeyId !== primary.vault.accessKeyId &&
      config.reader.secretAccessKey !== primary.vault.secretAccessKey,
  );
  const readerKeys = {
    accessKeyId: config.reader.accessKeyId,
    secretAccessKey: config.reader.secretAccessKey,
  };
  fields(config.mail, ['sender', 'ownerEmail', 'apiKey']);
  const mail = createResendRecoveryAlertDelivery(
    config.mail as Parameters<typeof createResendRecoveryAlertDelivery>[0],
  );

  const connection = new URL(primary.databaseUrl);
  const reader = login(config.auditReaderUrl, connection),
    writer = login(config.auditWriterUrl, connection);
  ensure(
    reader.name !== writer.name &&
      new Set([reader.password, writer.password, decodeURIComponent(connection.password)]).size === 3,
  );
  const root = await readPrivateToolText(primary.rootCertificateFile, 1048576, signal);
  ensure(root.includes('-----BEGIN CERTIFICATE-----'));
  const client = (connectionString: string, role: string) =>
    new pg.Client({
      connectionString,
      options: '-c role=' + role,
      connectionTimeoutMillis: 5000,
      query_timeout: role === 'crest_backup_reader' ? 130000 : 30000,
      statement_timeout: 20000,
      ssl: { ca: root, rejectUnauthorized: true },
    });
  const distribution = readRecoveryReleaseManifest(
    await load(primary.distribution.manifestFile, false, 1048576),
  );
  const { release, ...manifest } = distribution;
  const worker = primary.distribution.fileWorker;
  const workerManifest = await load(worker.manifestFile, false, 1048576);
  const { workerImageId } = readRecoveryFileWorkerManifest(workerManifest, distribution);
  const { sourceSchemaVersion, registrySha256, migrations } = readRecoveryCaptureRegistry(
    await readFile(new URL('../../supabase/migration-checksums.json', import.meta.url)),
  );
  ensure(
    sourceSchemaVersion >= 178 &&
      release.sourceSchemaVersion === sourceSchemaVersion &&
      release.migrationRegistrySha256 === registrySha256 &&
      release.containerImageId,
  );
  const expected = {
    businessId: primary.businessId,
    appReleaseId: release.appReleaseId,
    migrationRegistrySha256: registrySha256,
    sourceSchemaVersion,
    referenceDirectoryId: primary.referenceDirectoryId,
  };
  const source = await readPrivateToolText(primary.recipeFile, 262144, signal);
  readRecoveryConfiguration(source, expected);
  const publisher = await readPublicationKey(config.publisherPublicFile, signal);
  const authority = await readPublicationKey(config.authorityPublicFile, signal);
  const software = await readPublicationKey(primary.softwareReuse.publicKeyFile, signal);
  ensure(new Set([keyId(authority), keyId(publisher), keyId(software)]).size === 3);
  const vault = primary.vault;
  const edition: RecoveryEdition = Object.freeze({
    ...expected,
    scope: config.scope,
    timeZone: config.timeZone,
    applicationImageDigest: release.containerImageId,
    workerImageDigest: workerImageId,
    recipientSha256: sha(primary.recipient),
    publisherKeySha256: keyId(publisher),
    softwareKeySha256: keyId(software),
    vaultSha256: sha(JSON.stringify([vault.endpoint, vault.region, vault.bucket])),
    sourceStoresSha256: sha(
      JSON.stringify(
        Object.entries(primary.sources).map(([name, item]) => [name, item.accountId, item.bucket]),
      ),
    ),
    configurationSha256: sha(
      JSON.stringify([
        sha(root),
        connection.host,
        connection.pathname,
        connection.username,
        reader.name,
        writer.name,
        sha(source),
        vault.accessKeyId,
        readerKeys.accessKeyId,
        Object.values(primary.sources).map((item) => item.accessKeyId),
        sha(primary.monitorPingUrl),
        config.mail.sender,
        config.mail.ownerEmail,
        sha(JSON.stringify(manifest)),
        sha(JSON.stringify(workerManifest)),
      ]),
    ),
  });
  const audit = createRecoveryAudit(
    {
      writer: () => client(writer.url, 'crest_backup_audit_writer'),
      reader: () => client(reader.url, 'crest_backup_audit_reader'),
    },
    edition,
  );
  const privateFile = config.publisherPrivateFile,
    approvalFile = config.acceptanceFile;
  const keys = async (signal: AbortSignal) => {
    const acceptance = readPublicationAcceptance(
      await readPrivateToolText(approvalFile, 65536, signal),
      authority,
      edition,
    );
    const privateKey = createPrivateKey(await readPrivateToolText(privateFile, 16384, signal));
    ensure(
      privateKey.asymmetricKeyType === 'ed25519' &&
        keyId(createPublicKey(privateKey)) === edition.publisherKeySha256,
    );
    return { acceptance, privateKey };
  };
  const inputs = {
    businessId: primary.businessId,
    expectedAppReleaseId: release.appReleaseId,
    migrationRegistrySha256: registrySha256,
    migrations,
    database: {
      connectionString: primary.databaseUrl,
      rootCertificate: primary.rootCertificateFile,
      workspace: primary.workspaceDirectory,
      recipient: primary.recipient,
    },
    distribution: {
      manifest,
      sourcePath: primary.distribution.sourceFile,
      imagePath: primary.distribution.imageFile,
      partByteSize: primary.distribution.partByteSize,
      fileWorker: { manifest: workerManifest, sourcePath: worker.sourceFile, imagePath: worker.imageFile },
    },
    configuration: { source, expected },
  };
  return Object.freeze({
    edition,
    keys,
    primary,
    mail,
    alertDirectory: config.alertDirectory,
    publisher,
    audit,
    inputs,
    backup: () => client(primary.databaseUrl, 'crest_backup_reader'),
    openVault() {
      const sdk = (credentials: typeof readerKeys) =>
        new S3Client({
          region: vault.region,
          endpoint: vault.endpoint,
          credentials,
          forcePathStyle: true,
          maxAttempts: 1,
          requestChecksumCalculation: 'WHEN_REQUIRED',
          responseChecksumValidation: 'WHEN_REQUIRED',
          requestHandler: { connectionTimeout: 5000, requestTimeout: 300000, throwOnRequestTimeout: true },
          logger: { debug() {}, info() {}, warn() {}, error() {} },
        });
      const verify = sdk(readerKeys),
        publish = sdk({ accessKeyId: vault.accessKeyId, secretAccessKey: vault.secretAccessKey });
      const reader = createCatalogReader(verify, vault.bucket);
      return Object.freeze({
        reader,
        write: createMetadataWriter(publish, vault.bucket, reader),
        vault: createRecoveryVault(publish, vault.bucket),
        verifyNew: createRecoveryVault(verify, vault.bucket).verify,
        close() {
          publish.destroy();
          verify.destroy();
        },
      });
    },
    toJSON(): never {
      throw Error('PRIVATE_PROFILE');
    },
  });
}
export type OperationalProfile = Awaited<ReturnType<typeof publicationProfile>>;
