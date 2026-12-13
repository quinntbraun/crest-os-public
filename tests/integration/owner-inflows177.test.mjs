import assert from 'node:assert/strict';
import {test} from 'node:test';
import {exerciseUnclassifiedInflowReturn} from './unclassified-inflow-return.test.mjs';
import {stageOwnerOperations177} from '../../scripts/assemble-owner-operations177.mjs';
import {parseUnclassifiedTrialBalanceV16, parseUnclassifiedRecordedIncomeV7} from '../../src/bookkeeping/unclassified-report-contract.ts';
import {parseUnclassifiedJournalV21} from '../../src/bookkeeping/fee-journal-report-contract.ts';
import {unresolvedReportWarning} from '../../src/client/unclassified-report-warning.ts';
import {parseActivityReport,summaryRequest} from '../../src/reports/owner-activity.ts';

async function verifyIncomingReports({month,later,call,owner}) {
  const business=owner.business;
  const auth=owner.auth();
  const journal=parseUnclassifiedJournalV21(
    await call('read_fictional_journal_v21',[...auth,later,null,null,40,null]),business,later,null,null,null);
  assert.equal(journal.rows.length,10);
  assert.equal(journal.rows.filter(r=>r.source.kind==='unclassified_inflow').length,2);
  assert.equal(journal.rows.filter(r=>r.source.kind==='unclassified_inflow_return').length,8);
  for(const [on,expected] of [[month,'800'],[later,'300']]) {
    const trial=parseUnclassifiedTrialBalanceV16(await call('read_fictional_trial_balance_v16',[...auth,on]),business,on);
    const income=parseUnclassifiedRecordedIncomeV7(
      await call('read_fictional_recorded_income_statement_v7',[...auth,month,on]),business,month,on);
    assert.equal(income.netIncomeCents,'0');
    assert.deepEqual(trial.suspense,income.suspense);
    assert.equal(trial.suspense.unresolvedInflowCents,expected);
    assert.equal(trial.suspense.unresolvedInflowCount,'1');
    assert.equal(trial.suspense.unresolvedOutflowCents,'0');
    assert.match(unresolvedReportWarning(trial),/unidentified deposit/);
    const request=summaryRequest(month,on);
    const activity=parseActivityReport(await call('read_owner_activity177',[...auth,month,on,null,null,null,0,null]),business,request);
    assert.equal(activity.totals.unknownInCents,expected);
    assert.equal(activity.totals.balanceCreditsCents,expected);
    assert.equal(activity.totals.unclassifiedItems,'1');
    assert.equal(activity.totals.receivedCents,undefined);
  }
}
test('incoming funds, returns, bank recredits and unrecognized residuals stay separate from revenue', {timeout:480000},async()=>{
  let completed=false;
  await exerciseUnclassifiedInflowReturn({
    currentInstallation:stageOwnerOperations177,
    afterWorkflow:async context=>{
      await verifyIncomingReports(context);
      completed=true;
    },
  });
  assert(completed);
});
