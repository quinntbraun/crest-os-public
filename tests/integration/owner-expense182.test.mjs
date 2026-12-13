import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exerciseMinimalCleanClose168 } from '../support/period-close-clean168.mjs';
import { migrationSandbox } from '../support/migration-sandbox.mjs';
import { installProviderSchema } from '../support/provider-schema.mjs';
import { recoveryCluster } from '../support/recovery-drill.mjs';
import { stagePhysicalMoney182 } from '../../scripts/assemble-physical-money182.mjs';
import { physicalMoney182SourceProfile } from '../../src/tooling/physical-money182-identity.ts';
import { reviewedBooksAvailable } from '../../src/bookkeeping/reviewed-book-capability.ts';
import {
  parsePaidExpenseOptions,
  parsePaidExpenseResult,
} from '../../src/bookkeeping/expenses/paid-expense-outcome.ts';

async function checkSavedExpense({ admin, finance, owner }) {
  const auth = owner.auth();
  const { business, epoch } = owner;
  const expenses = (
    await admin.query('SELECT id,expense_id,operation_id FROM crest.posted_expenses WHERE business_id=$1', [
      business,
    ])
  ).rows;
  assert.equal(expenses.length, 1);
  const [{ id: postedExpenseId, expense_id: expenseId, operation_id: operationId }] = expenses;
  const reference = { operationId, recoveryEpoch: epoch, postedExpenseId };
  const read = async (name, args) => {
    const params = [...auth, ...args];
    const sql =
      'SELECT crest_commands.' + name + '(' + params.map((_, n) => '$' + (n + 1)).join(',') + ') AS result';
    return (await finance.query(sql, params)).rows[0].result;
  };
  const wire = await read('read_fictional_same_day_expense_options', [expenseId]);
  const posted = parsePaidExpenseOptions(wire, business, expenseId);
  assert.equal(posted.state, 'posted');
  assert.equal(posted.receipt.personalFunding.kind, 'contribution');
  assert.equal(posted.receipt.personalFunding.cents, '31');
  assert.equal(posted.receipt.moneyMovementId, null);
  assert.equal(posted.receipt.custody.cents, '0');
  const raw = await read('lookup_fictional_same_day_expense', [epoch, operationId, postedExpenseId]);
  const original = parsePaidExpenseResult(raw, business, reference);
  assert.equal(original.state, 'committed');
  assert.deepEqual(original.receipt, posted.receipt);
  for (const mutate of [
    (r) => {
      r.personalFunding.cents = '32';
    },
    (r) => {
      r.custody.cents = '1';
    },
    (r) => {
      r.moneyMovementId = r.eventId;
    },
    (r) => {
      r.schemaVersion = 1;
    },
  ]) {
    const broken = structuredClone(wire);
    mutate(broken.receipt);
    assert.throws(() => parsePaidExpenseOptions(broken, business, expenseId));
  }
}

test(
  'personally funded expenses retain the funding election through month-end, relock and independent lookup',
  { timeout: 600000 },
  async () => {
    const cluster = await recoveryCluster();
    let sandbox;
    try {
      sandbox = await migrationSandbox(cluster.testDatabaseUrl);
      const target = await sandbox.database(),
        admin = await sandbox.connect(target);
      await sandbox.apply(target, await sandbox.prefix(0), true);
      await installProviderSchema(admin, target);
      await sandbox.apply(target, await sandbox.prefix(181));
      if (physicalMoney182SourceProfile.registered) await sandbox.apply(target, await sandbox.prefix(182));
      else await stagePhysicalMoney182(sandbox, admin);
      const web = await sandbox.connect(target),
        finance = await sandbox.connect(target);
      await web.query('SET ROLE crest_web');
      await finance.query('SET ROLE crest_finance_preview');
      const query = async (sql, args) => (await finance.query(sql, args)).rows[0].result;
      assert(await reviewedBooksAvailable(query, true));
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
        postedActivity: true,
        onCompleted: async (owner) => {
          await checkSavedExpense({ admin, finance, owner });
          return { verifiedOwnerFunding: true };
        },
      });
      for (const key of [
        'cleanCloseCommitted',
        'qualifiedCloseCommitted',
        'freshConnectionOriginalRecovered',
        'twoOriginalClosesRetained',
        'nonzeroPostedOwnerExpense',
        'personalFundingCountedOnce',
        'lockedFinancialPostingRefused',
      ])
        assert.equal(proof[key], true, key);
    } finally {
      await sandbox?.close();
      await cluster.close();
    }
  },
);
