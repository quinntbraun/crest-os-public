import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createInstaller176SyntheticBaseline } from '../support/installer176-synthetic-software.mjs';
import { rehearseHostedInstall176Retention } from '../support/hosted-install176-retention-rehearsal.mjs';
import { rehearseHostedInstall176Execution } from '../support/hosted-install176-execution-rehearsal.mjs';

// Fictional CI replies and nonexecutable software bytes are explicit fixtures.
// Databases, immutable migrations, encryption, psql and restore checks are real.
test(
  'the registered retained baseline installs once and independently reconciles without retry authority',
  { timeout: 720000 },
  async () => {
    assert.equal(process.env.CREST_ENV, 'test');
    const signal = AbortSignal.timeout(700000),
      workspace = process.cwd(),
      outputRoot = resolve('.local');
    await mkdir(outputRoot, { recursive: true, mode: 0o700 });
    const baselineProof = await createInstaller176SyntheticBaseline(workspace, outputRoot, signal);
    const proof = await rehearseHostedInstall176Retention(
      {
        baselineProof,
        outputParent: outputRoot,
        afterRetained: (input) => rehearseHostedInstall176Execution({ baselineProof, ...input }, signal),
      },
      signal,
    );
    // The installer and its receipts must match the independently registered source edition.
    const { migrations } = JSON.parse(await readFile('supabase/migration-checksums.json', 'utf8'));
    const edition = migrations.length;
    const installed = proof.operatorInstallation;
    assert.equal(proof.profile, `crest.synthetic-real-age-installer-retention${edition}.v1`);
    assert.equal(installed.profile, `crest.synthetic-retained-baseline-install${edition}.v1`);
    assert.equal(installed.accepted.profile, `crest.acknowledged-managed-install${edition}.v1`);
    assert.equal(installed.reconciled.profile, `crest.hosted-install-reconciliation${edition}.v1`);
    assert.equal(installed.accepted.coreDatabaseInstalled, true);
    for (const field of [
      'concretePinnedPsqlDispatcherProven',
      'independentReadOnlyReconciliationProven',
      'originalNativeAssertionsPreserved',
      'fullRoutineAndSchemaCatalogsVerifiedUnderInstallLock',
      'exactMigrationHistoryRowsVerified',
      'realPsqlSingleTransaction',
    ])
      assert.equal(installed[field], true, field);
    assert.equal(installed.reconciled.state, 'installation_acknowledged');
    for (const result of [installed.accepted, installed.reconciled]) {
      assert.equal(result.realCustomerImportAuthorized, false);
      assert.equal(result.productionReady, false);
      assert.equal(result.retryAuthorized, false);
    }
    assert.equal(proof.completeBackup, false);
    assert.equal(proof.liveCloudWrites, 0);
    assert.equal(proof.productionActivated, false);
    await writeFile(
      resolve(`.local/hosted-install${edition}-execution-proof.json`),
      JSON.stringify({ ...proof, softwareAcceptanceFixtureOnly: true, realCIAdmission: false }, null, 2) +
        '\n',
      { flag: 'wx', mode: 0o600 },
    );
  },
);
