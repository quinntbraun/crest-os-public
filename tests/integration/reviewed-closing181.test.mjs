import { verifyOwnerRecovery177 } from '../support/owner-recovery177.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { periodClosingAvailable } from '../../src/bookkeeping/period-closing-capability.ts';
import { exerciseMinimalCleanClose168 } from '../support/period-close-clean168.mjs';
import { migrationSandbox } from '../support/migration-sandbox.mjs';
import { installProviderSchema } from '../support/provider-schema.mjs';
import { recoveryCluster } from '../support/recovery-drill.mjs';

import { stageReviewedBooks181 } from '../../scripts/assemble-reviewed-books181.mjs';
import { reviewedBooks181SourceProfile } from '../../src/tooling/reviewed-books181-identity.ts';
import { dispatchBook } from '../../src/bookkeeping/reviewed-book-command.ts';

async function addExpenseAdjustment({ finance, owner, paidOn, run, auth }) {
  const targetId = randomUUID();
  for (const [id, code, accountType, normalSide, reportRole] of [
    [randomUUID(), '3300', 'equity', 'credit', 'prior_equity'],
    [targetId, '6100', 'expense', 'debit', 'expense'],
  ]) {
    const result = await run('save_finance_account', [
      ...auth(),
      1,
      id,
      '0',
      {
        identity: { code, accountType, normalSide, controlKind: null, reportRole },
        name: 'Approved ' + code,
        active: true,
        reason: 'Synthetic approved setup',
      },
    ]);
    assert.equal(result.state, 'committed');
  }
  const query = async (sql, args) => (await finance.query(sql, args)).rows[0].result;
  const { business, epoch } = owner;
  const input = {
    kind: 'prior_charge',
    effectiveOn: paidOn,
    cents: '13',
    costLineId: null,
    targetId,
    reversesId: null,
    schedule: { reference: 'Advised increase', sha256: 'a'.repeat(64) },
    approval: { reference: 'Signed by adviser', sha256: 'b'.repeat(64) },
    policyVersion: '1',
    itemReference: 'Historical supply charge',
    reason: 'Record prior cost correction',
    detail: {},
  };
  const review = await dispatchBook(
    'reviewed-books-read',
    query,
    owner.auth(),
    business,
    epoch,
    { reviewEpoch: epoch, intent: 'preview', payload: input },
    () => {},
  );
  const attempt = { businessId: business, operationId: randomUUID(), id: randomUUID(), recoveryEpoch: epoch };
  const committed = await dispatchBook(
    'reviewed-books-save',
    query,
    owner.auth(),
    business,
    epoch,
    { reviewEpoch: epoch, intent: 'post', payload: { attempt, input, reviewSha256: review.sha256 } },
    () => {},
  );
  assert.equal(committed.state, 'posted');
  return [];
}
test(
  'reviewed month-end preserves clean and qualified closing, lock fences and bank reconciliation',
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
      await sandbox.apply(target, await sandbox.prefix(180));
      if (reviewedBooks181SourceProfile.registered) await sandbox.apply(target, await sandbox.prefix(181));
      else await stageReviewedBooks181(sandbox, admin);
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
        additionalBankRows: addExpenseAdjustment,
      });
      const { business_id: business } = (
        await admin.query('SELECT business_id FROM crest.accounting_period_closes LIMIT 1')
      ).rows[0];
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
        assert(wire.snapshot.trialBalance.coverage.templates.includes('P36'));
      }
    } finally {
      await sandbox?.close();
      await cluster.close();
    }
  },
);
