import {fieldService180SourceProfile} from '../../src/tooling/field-service180-identity.ts';
import {checkedReports179SourceProfile} from '../../src/tooling/checked-reports179-identity.ts';
import { operations178SourceProfile } from '../../src/tooling/operations178-identity.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { rehearseManagedBackup169Baseline } from '../support/managed-backup169-rehearsal.mjs';
import { managedInstallEdition } from '../../src/tooling/managed-install-edition.ts';
import { ownerOperations177SourceProfile } from '../../src/tooling/owner-operations177-identity.ts';
import { resolutionReference176SourceProfile } from '../../src/tooling/resolution-reference176-identity.ts';
import { comparableManagedInstallScript } from '../support/managed-install-comparison.mjs';
const execute = promisify(execFile),
  hash = (value) => createHash('sha256').update(value).digest('hex'),
  encode = (value) => Buffer.from(JSON.stringify(value) + '\n');

// Explicitly fictional release identity: this exercises offline preparation,
// not CI acceptance or authority to execute a production installation.
function fictionalRelease(edition) {
  const sha = 'b'.repeat(64),
    registry = edition.catalog.migrationRegistrySha256;
  return {
    formatVersion: 2,
    sourceCommit: 'a'.repeat(40),
    workingTreeDirty: false,
    nodeVersion: '24.22.0',
    packageManager: 'npm@11.19.1',
    lockfileSha256: sha,
    migrationRegistrySha256: registry,
    canonicalMaintenanceSha256: sha,
    toolchainSha256: sha,
    compatibility: {
      schemaVersion: 1,
      appVersion: '0.1.0',
      databaseMajor: 17,
      schemaMinimum: 0,
      schemaMaximum: edition.version,
      reportVersion: 0,
      commandVersion: 1,
      productionActivation: 'blocked',
    },
    containerImageId: 'sha256:' + sha,
    buildIdentity: {
      schemaVersion: 1,
      appReleaseId: sha.slice(0, 40),
      sourceContentSha256: sha,
      migrationRegistrySha256: registry,
      sourceSchemaVersion: edition.version,
    },
    distributionDigest: 'sha256:' + sha,
    imageArchive: { file: 'crest-os-image.tar', byteSize: 100, sha256: sha },
    sourceArchive: { file: 'crest-os-source.tar', byteSize: 100, sha256: sha },
    productionActivation: 'blocked',
  };
}
for (const profile of [resolutionReference176SourceProfile, ownerOperations177SourceProfile, operations178SourceProfile,checkedReports179SourceProfile,fieldService180SourceProfile])
  test(
    'offline' +
      profile.sourceSchemaVersion +
      ' preparation compiles real archives and preserves full atomic installation and rollback',
    { timeout: 360000 },
    async () => {
      const edition = managedInstallEdition(profile.migrationRegistrySha256);
      let prepared = false;
      const result = await rehearseManagedBackup169Baseline({
        atomic: true,
        resolutionReference176: true,
        ownerOperations177: edition.version === 177,
        operations178: edition.version === 178,
        checkedReports179:edition.version === 179,
        fieldService180:edition.version === 180,
        async prepare176(compilerInput, source) {
          assert.equal(source.emptyBusinessCount, 0);
          const release = fictionalRelease(edition),
            releaseBytes = encode(release),
            { roles, namespaces, temporaryCreates, extensionUsers } = compilerInput;
          const baseline = {
              profile: edition.baselineProfile,
              sourceCommit: release.sourceCommit,
              sourceContentSha256: release.buildIdentity.sourceContentSha256,
              releaseManifestSha256: hash(releaseBytes),
              migrationRegistrySha256: edition.catalog.migrationRegistrySha256,
              emptyBusinessCount: source.emptyBusinessCount,
              applicationArchive: { byteSize: source.application.length, sha256: hash(source.application) },
              historyArchive: { byteSize: source.history.length, sha256: hash(source.history) },
              metadata: { roles, namespaces, temporaryCreates, extensionUsers },
            },
            baselineBytes = encode(baseline);
          const files = {
            release: join(source.directory, 'preparation-release.json'),
            baseline: join(source.directory, 'preparation-baseline.json'),
            application: join(source.directory, 'preparation-application.dump'),
            history: join(source.directory, 'preparation-history.dump'),
          };
          for (const [path, bytes] of [
            [files.release, releaseBytes],
            [files.baseline, baselineBytes],
            [files.application, source.application],
            [files.history, source.history],
          ])
            await writeFile(path, bytes, { flag: 'wx', mode: 0o600 });
          const args = [
            '--release-manifest',
            files.release,
            '--release-sha256',
            hash(releaseBytes),
            '--baseline-manifest',
            files.baseline,
            '--baseline-sha256',
            hash(baselineBytes),
            '--application-archive',
            files.application,
            '--history-archive',
            files.history,
            '--database',
            compilerInput.database,
            '--output-root',
            source.directory,
          ];
          const bad = Buffer.from(source.application);
          bad[10] ^= 1;
          const badPath = join(source.directory, 'preparation-tampered.dump');
          await writeFile(badPath, bad, { flag: 'wx', mode: 0o600 });
          const badArgs = [...args];
          badArgs[badArgs.indexOf('--application-archive') + 1] = badPath;
          await assert.rejects(
            execute(
              process.execPath,
              ['--conditions=react-server', 'scripts/prepare-hosted-install176.mjs', ...badArgs],
              { windowsHide: true, timeout: 30000, maxBuffer: 1048576 },
            ),
            (error) => error.stderr.trim() === 'MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED',
          );
          const command = await execute(
            process.execPath,
            ['--conditions=react-server', 'scripts/prepare-hosted-install176.mjs', ...args],
            { windowsHide: true, timeout: 120000, maxBuffer: 1048576 },
          );
          assert.equal(command.stderr, '');
          const receipt = JSON.parse(command.stdout),
            script = await readFile(join(receipt.directory, 'prepared-install.sql'), 'utf8'),
            disk = JSON.parse(await readFile(join(receipt.directory, 'preparation.json'), 'utf8'));
          assert.equal(disk.scriptSha256, receipt.scriptSha256);
          assert.equal(hash(Buffer.from(script)), receipt.scriptSha256);
          assert.equal(receipt.releaseManifestSha256, hash(releaseBytes));
          assert.equal(receipt.baselineManifestSha256, hash(baselineBytes));
          assert.equal(receipt.productionReady, false);
          assert.equal(receipt.releaseAccepted, false);
          assert.equal(receipt.executionAuthorized, false);
          assert.equal(receipt.emptyData.bootstrapRows, 14);
          assert.equal(receipt.emptyData.ownerRows, 0);
          assert.equal(receipt.emptyData.securityEventRows, 6);
          assert.equal(receipt.emptyData.businessRows, 0);
          assert.equal(receipt.profile, edition.preparedProfile);
          const previous = edition.compile(compilerInput);
          assert.equal(
            comparableManagedInstallScript(script, receipt.installerRole),
            comparableManagedInstallScript(previous.script, previous.installerRole),
          );
          prepared = true;
          return {
            script,
            sha256: receipt.scriptSha256,
            installerRole: receipt.installerRole,
            productionReady: false,
          };
        },
      });
      assert(prepared);
      assert.equal(result.schemaVersion, edition.version);
      assert.equal(result.routines, edition.catalog.routineCount);
      assert.equal(result.schemaObjects, edition.catalog.schemaObjectCount);
      for (const key of [
        'originalMigrationBytesUnchanged',
        'pinnedCliCreatedSourceHistory',
        'restoredHistoryExact',
        'globalDefaultPrivilegesExact',
        'namespaceOwnersAndGrantsExact',
        'restrictedBackupReaderProven',
        'wholeDatabaseReadProven',
        'applicationTableInventoryExact',
        'providerAuthFixturePreserved',
        'providerMfaFixturePreserved',
        'verifiedLedgerOwnerMapping',
        'providerAuthBridgeProven',
        'atomicInstallationProven',
        'lateFailureRollsBackRolesSchemaHistoryAndPolicy',
      ])
        assert.equal(result[key], true, key);
      assert.equal(result.closedRoleMemberships, 0);
      assert.equal(result.predefinedBackupReadMemberships, 1);
      assert.equal(result.managedAdministratorSuperuser, false);
      assert.equal(result.hostedDatabaseChanged, false);
      assert.equal(result.productionReady, false);
      assert.equal(result.releaseAccepted, false);
    },
  );
