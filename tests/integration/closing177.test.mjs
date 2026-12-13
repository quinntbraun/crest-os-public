import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyOwnerSource177 } from '../support/owner-source177.mjs';
import { randomUUID } from 'node:crypto';
import { parsePeriodCloseSourceSnapshot } from '../../src/bookkeeping/period-close-source-snapshot.ts';
import { preparePeriodClosingPlan } from '../../src/bookkeeping/period-closing-plan.ts';
import { dispatchClearing } from '../../src/bookkeeping/clearing-command.ts';
import { stageOwnerOperations177 } from '../../scripts/assemble-owner-operations177.mjs';
import { periodClosingAvailable } from '../../src/bookkeeping/period-closing-capability.ts';
import { exerciseMinimalCleanClose168 } from '../support/period-close-clean168.mjs';
import { migrationSandbox } from '../support/migration-sandbox.mjs';
import { installProviderSchema } from '../support/provider-schema.mjs';
import { recoveryCluster } from '../support/recovery-drill.mjs';

async function bankMovements({ admin, finance, owner, period, paidOn, channelId, auth, run }) {
  const identity = {
    code: '2390',
    accountType: 'liability',
    normalSide: 'credit',
    controlKind: 'unidentified_inflow',
    reportRole: 'unidentified_inflow',
  };
  const account = randomUUID();
  assert.equal(
    (
      await run('save_finance_account', [
        ...auth(),
        1,
        account,
        '0',
        { identity, name: 'Synthetic open funds', active: true, reason: null },
      ])
    ).state,
    'committed',
  );
  assert.equal(
    (
      await run('approve_fixed_finance_mapping', [
        ...auth(),
        'unidentified_inflow',
        '0',
        account,
        paidOn,
        'Synthetic approval',
      ])
    ).state,
    'committed',
  );
  const query = async (sql, args) => (await finance.query(sql, args)).rows[0].result;
  const operation = () => ({ operationId: randomUUID(), recoveryEpoch: owner.epoch });
  const evidence = { reference: 'Synthetic supporting statement', sha256: '1'.repeat(64) };
  const common = {
    schemaVersion: 1,
    businessId: owner.business,
    cents: '500',
    channel: { channelId, version: '1' },
    approval: { actorId: owner.actor, evidence },
    reason: 'Synthetic bank confirmation',
  };
  const external = (signedCents) => ({
    envelopeId: randomUUID(),
    rawReference: 'Synthetic evidence ' + signedCents,
    identity: { namespace: 'SyntheticBankTransaction', id: randomUUID() },
    confirmedOn: paidOn,
    signedCents,
    providerStatus: 'confirmed',
    evidence,
  });
  const movement = async (intent, payload) => {
    await finance.query('BEGIN');
    try {
      const api = (action, body) =>
        dispatchClearing(
          'unclassified-incoming-' + action,
          query,
          owner.auth(),
          owner.business,
          owner.epoch,
          { reviewEpoch: owner.epoch, intent, payload: body },
          () => {},
        );
      const result = await api('save', await api('read', payload));
      assert.equal(result.state, 'committed');
      await finance.query('COMMIT');
      return result.eventId;
    } catch (error) {
      await finance.query('ROLLBACK');
      throw error;
    }
  };
  const deposit = { itemId: randomUUID(), fundingOriginId: randomUUID() };
  const initial = await movement('deposit', {
    ...common,
    reference: { ...operation(), ...deposit },
    kind: 'inflow',
    actualOn: paidOn,
    externalEvidence: external('500'),
    resolutionTask: {
      taskId: randomUUID(),
      assignedActorId: owner.actor,
      dueOn: paidOn,
      reason: 'Check bank',
    },
  });
  const binding = {
    businessId: owner.business,
    periodId: period.id,
    startsOn: period.startsOn,
    throughOn: period.throughOn,
    generation: period.generation,
    state: period.state,
    timeZone: period.timeZone,
  };
  const wire = await run('read_fictional_period_close_sources_v168', [
    ...owner.auth(),
    period.id,
    period.generation,
  ]);
  const source = await parsePeriodCloseSourceSnapshot(wire, binding);
  assert.equal(wire.snapshot.trialBalance.suspense.unresolvedInflowCents, '500');
  assert.equal(wire.snapshot.components.suspense.openItems[0].itemId, deposit.itemId);
  const plan = preparePeriodClosingPlan(source, {
    schemaVersion: 1,
    sourceSha256: source.sourceSha256,
    sourceInventoryConfirmed: true,
    evidence,
    reason: 'Reviewed all sources',
  }).forOwnerReview();
  assert.equal(plan.state, 'blocked');
  assert(plan.blockers.some((x) => x.code === 'exception_resolution_required' && x.exceptionId === account));
  const refund = await movement('bank', {
    ...common,
    ...deposit,
    reference: { ...operation(), returnId: randomUUID(), moneyMovementId: randomUUID() },
    effectiveOn: paidOn,
    action: 'return',
    reversesId: null,
    originalSourceSha256: null,
    externalEvidence: external('-500'),
    confirmation: { kind: 'mistaken_incoming', confirmed: true, evidence },
  });
  return Promise.all(
    [initial, refund].map(async (eventId, i) => {
      const statementRowId = randomUUID(),
        signedCents = i ? '-500' : '500';
      const { rows } = await admin.query(
        'SELECT id FROM crest.money_movements WHERE business_id=$1 AND event_id=$2',
        [owner.business, eventId],
      );
      assert.equal(rows.length, 1);
      return {
        row: { id: statementRowId, statementOn: paidOn, signedCents },
        allocation: { statementRowId, movementId: rows[0].id, signedCents },
      };
    }),
  );
}

test(
  'typed month-end preserves clean and qualified closing, lock fences and bank reconciliation',
  { timeout: 600000 },
  async () => {
    const cluster = await recoveryCluster();
    let sandbox;
    try {
      sandbox = await migrationSandbox(cluster.testDatabaseUrl);
      const target = await sandbox.database();
      const admin = await sandbox.connect(target);
      await sandbox.apply(target, await sandbox.prefix(0), true);
      await installProviderSchema(admin, target);
      await sandbox.apply(target, await sandbox.prefix(176));
      await stageOwnerOperations177(sandbox, admin);
      const web = await sandbox.connect(target),
        finance = await sandbox.connect(target);
      await web.query('SET ROLE crest_web');
      await finance.query('SET ROLE crest_finance_preview');
      assert(
        await periodClosingAvailable(async (sql, args) => (await finance.query(sql, args)).rows[0].result),
      );
      const { month } = (
        await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")
      ).rows[0];
      const proof = await exerciseMinimalCleanClose168({
        sandbox,
        target,
        admin,
        web,
        finance,
        month,
        bankActivity: true,
        additionalBankRows: bankMovements,
      });
      const { business_id: business } = (
        await admin.query('SELECT business_id FROM crest.accounting_period_closes LIMIT 1')
      ).rows[0];
      const retained = await verifyOwnerSource177({ admin, sandbox, target, business });
      assert.equal(retained.clearing.unidentifiedCents, '0');
      assert.equal(retained.clearing.returns, 1);
      for (const key of [
        'cleanCloseCommitted',
        'qualifiedCloseCommitted',
        'freshConnectionOriginalRecovered',
        'duplicateSaveReturnsOriginal',
        'twoOriginalClosesRetained',
        'dedicatedBankStatementCloseProven',
        'reopenRelockProven',
        'lockedSourceCreationAndMoveRefused',
        'refusedSourceCreatesNoOperation',
        'absentCloseRetirementAndIdReuseFenceVerified',
      ])
        assert.equal(proof[key], true, key);
      const recovered = await verifyOwnerRecovery177({ admin, sandbox, target, business });
      assert.equal(recovered.closing.closes, 2);
      assert.equal(proof.periodLockedGeneration, '3');
      const reports = (await admin.query('SELECT source_snapshot FROM crest.accounting_period_closes')).rows;
      assert.equal(reports.length, 2);
      for (const { source_snapshot: wire } of reports) {
        assert.equal(wire.snapshot.trialBalance.schemaVersion, 16);
        assert.equal(wire.snapshot.components.suspense.typedResolutionSupported, true);
        assert.deepEqual(wire.snapshot.components.suspense.openItems, []);
        assert.equal(wire.snapshot.components.suspense.rows[0].lines.length, 2);
      }
    } finally {
      await sandbox?.close();
      await cluster.close();
    }
  },
);
