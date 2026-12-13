import assert from 'node:assert/strict';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { rehearseManagedBackup169Baseline } from './managed-backup169-rehearsal.mjs';
import { verifiedHostedInstall176Baseline } from '../../src/tooling/hosted-install176-baseline.ts';
import { runManagedInstallPreparationCommand } from '../../src/tooling/managed-install-preparation-command.ts';
import { createHostedInstallCustody } from '../../src/tooling/hosted-install-custody.ts';
import { executeHostedInstall176 } from '../../src/tooling/hosted-install176-execution.ts';
import { prepareHostedInstall176Psql } from '../../src/tooling/hosted-install176-psql.ts';
import { reconcileHostedInstall176 } from '../../src/tooling/hosted-install176-reconciliation.ts';
import { createRecoveryVault } from '../../src/tooling/recovery-vault.ts';
import { inspectHostedInstall176Target } from '../../src/tooling/hosted-install176-target.ts';

export async function rehearseHostedInstall176Execution(
  { baselineProof, retainedProof, writerClient, readerClient },
  signal,
) {
  assert.equal(process.env.CREST_ENV, 'test');
  const baseline = verifiedHostedInstall176Baseline(baselineProof),
    directory = baseline.directory;
  let accepted, reconciled;
  const original = await rehearseManagedBackup169Baseline({
    atomic: true,
    resolutionReference176: true,
    ownerOperations177: baseline.version === 177,
    operations178: baseline.version === 178,
    checkedReports179:baseline.version === 179,
    fieldService180:baseline.version === 180,
    reviewedBooks181:baseline.version === 181,
    physicalMoney182:baseline.version === 182,
    settlementClose183:baseline.version === 183,
    statementCsv184:baseline.version === 184,
    async prepare176(input, source) {
      assert.equal(source.historyRowsSha256, baseline.historyRowsSha256);
      const prepared = await runManagedInstallPreparationCommand(
        [
          '--release-manifest',
          join(directory, 'release-manifest.json'),
          '--release-sha256',
          baseline.releaseManifestSha256,
          '--baseline-manifest',
          join(directory, 'baseline-manifest.json'),
          '--baseline-sha256',
          baseline.baselineManifestSha256,
          '--application-archive',
          join(directory, 'application.dump'),
          '--history-archive',
          join(directory, 'history.dump'),
          '--database',
          input.database,
          '--output-root',
          directory,
        ],
        signal,
      );
      const script = await readFile(join(prepared.directory, 'prepared-install.sql'), 'utf8');
      assert.equal(createHash('sha256').update(script).digest('hex'), prepared.scriptSha256);
      return {
        script,
        sha256: prepared.scriptSha256,
        installerRole: prepared.installerRole,
        productionReady: false,
        restoredSourceInventoryJson: baseline.backupInventoryJson,
      };
    },
    async install176(context) {
      const row = (
          await context.client.query(
            'SELECT system_identifier::text,current_database() AS database,(SELECT oid::text FROM pg_database WHERE datname=current_database()) AS oid FROM pg_control_system()',
          )
        ).rows[0],
        targetSha256 = createHash('sha256')
          .update(JSON.stringify([row.system_identifier, row.database, row.oid]))
          .digest('hex');
      let dispatched = 0;
      const program = await prepareHostedInstall176Psql(
        { client: context.client, baselineProof, retainedProof, targetSha256, rootCertificate: null },
        signal,
      );
      assert.equal(program.database, context.database);
      try {
        accepted = await executeHostedInstall176(
          {
            client: context.client,
            baselineProof,
            retainedProof,
            targetSha256,
            scriptSha256: program.scriptSha256,
          },
          {
            custody: createHostedInstallCustody(writerClient, readerClient, 'fictional-installer176'),
            async dispatch(request) {
              assert.equal(request.database, context.database);
              assert.equal(request.targetSha256, targetSha256);
              assert.equal(request.scriptSha256, program.scriptSha256);
              dispatched++;
              const result = await program.dispatch(request, signal);
              try {
                const observed = await inspectHostedInstall176Target(
                  { client: context.client, baselineProof, targetSha256 },
                  signal,
                );
                console.error('SYNTHETIC_INSTALL176_POST_COMMIT ' + JSON.stringify(observed));
              } catch (error) {
                console.error(
                  'SYNTHETIC_INSTALL176_POST_COMMIT_REFUSAL ' +
                    JSON.stringify({ stage: error.stage ?? 'unknown' }),
                );
                throw error;
              }
              return result;
            },
          },
          signal,
        );
      } catch (error) {
        console.error(
          'SYNTHETIC_INSTALL176_COORDINATOR_FAILURE ' +
            JSON.stringify({
              phase: error.phase ?? 'unknown',
              targetStage: error.targetStage ?? null,
              databaseDispatchStarted: error.databaseDispatchStarted === true,
              retryAuthorized: false,
            }),
        );
        throw error;
      }
      const parameters = context.client.connectionParameters,
        reader = new pg.Client({
          host: parameters.host,
          port: parameters.port,
          user: parameters.user,
          password: parameters.password,
          database: parameters.database,
          ssl: false,
          connectionTimeoutMillis: 5000,
        });
      reader.on('error', () => {});
      await reader.connect();
      reconciled = await reconcileHostedInstall176(
        { client: reader, baselineProof, targetSha256 },
        {
          custody: createHostedInstallCustody(writerClient, readerClient, 'fictional-installer176'),
          reader: createRecoveryVault(readerClient, 'fictional-installer176'),
        },
        signal,
      );
      assert.equal(reconciled.state, 'installation_acknowledged');
      assert.equal(reconciled.retainedArtifactsIndependentlyVerified, true);
      assert.equal(reconciled.acknowledgementWritten, false);
      assert.equal(reconciled.retryAuthorized, false);
      assert.equal(dispatched, 1);
      assert.equal(accepted.coreDatabaseInstalled, true);
      assert.equal(accepted.emptyBusinessVerified, true);
      assert.equal(accepted.historyRowsSha256, baseline.historyRowsSha256);
      assert.equal(accepted.realCustomerImportAuthorized, false);
      assert.equal(accepted.productionReady, false);
      assert.equal(accepted.retryAuthorized, false);
    },
  });
  assert(accepted);
  for (const field of [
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
    assert.equal(original[field], true, field);
  return {
    profile: `crest.synthetic-retained-baseline-install${baseline.version}.v1`,
    accepted,
    reconciled,
    concretePinnedPsqlDispatcherProven: true,
    independentReadOnlyReconciliationProven: true,
    originalNativeAssertionsPreserved: true,
    fullRoutineAndSchemaCatalogsVerifiedUnderInstallLock: true,
    exactMigrationHistoryRowsVerified: true,
    realPsqlSingleTransaction: true,
    localProtocolOnly: true,
    liveCloudWrites: 0,
    productionActivated: false,
  };
}
