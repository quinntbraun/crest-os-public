import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

export async function exerciseAuthenticatedMonthEnd156({admin,owner,call}){
 const fingerprint=async()=>{const snapshot=[];for(const table of ['financial_events','journal_entries','journal_lines','accounting_period_locks'])snapshot.push((await admin.query('SELECT row_to_json(t)::text AS value FROM crest.'+table+' t WHERE business_id=$1 ORDER BY id',[owner.business])).rows);return snapshot;};
 const before=await fingerprint(),requestedOn='2026-07-31';
 async function read(){const response=await call('period-close-workspace',{requestedOn});assert.equal(response.status,200);const workspace=await response.json();assert.equal(workspace.state,'review');assert.equal(workspace.review.lockAuthorized,false);assert.equal(workspace.completeBooks,false);return workspace;}
 const workspace=await read(),period=workspace.period,cash=workspace.balances.rows.find(row=>row.controlKind==='cash'&&row.sourceState==='matched');assert(cash);
 const evidence={reference:'Synthetic witnessed July count and supporting schedule',sha256:'c'.repeat(64)};
 const operation={operationId:randomUUID(),recoveryEpoch:owner.epoch,periodId:period.id,accountId:cash.accountId};
 const count={schemaVersion:1,businessId:owner.business,periodId:period.id,periodGeneration:period.generation,accountId:cash.accountId,sourceSha256:workspace.balances.sourceSha256,asOfOn:workspace.balances.asOfOn,observedAt:'2026-07-31T12:00:00.000000Z',reason:'Synthetic original physical count',evidence,detail:{kind:'cash_count',locations:[{itemId:randomUUID(),location:'Synthetic cash box',amountCents:cash.bookCents}]}};
 const first={operation,expectedRevision:'0',count};
 async function countSave(save){return call('period-close-count-save',{reviewEpoch:owner.epoch,save});}
 const response=await countSave(first);assert.equal(response.status,200);const saved=await response.json();assert.equal(saved.state,'committed');assert.equal(saved.receipt.reviewState,'review_ready');
 const replay=await countSave(first);assert.equal(replay.status,200);assert.deepEqual(await replay.json(),saved);
 const original=await call('period-close-count-lookup',{reviewEpoch:owner.epoch,operation});assert.equal(original.status,200);assert.deepEqual(await original.json(),saved);
 const mismatch={...first,operation:{...operation,operationId:randomUUID()},expectedRevision:'1',count:{...count,reason:'Synthetic one-cent physical discrepancy retained',detail:{kind:'cash_count',locations:[{...count.detail.locations[0],amountCents:(BigInt(cash.bookCents)+1n).toString()}]}}};
 const changed=await countSave(mismatch);assert.equal(changed.status,200);const changedCount=await changed.json();assert.equal(changedCount.receipt.reviewState,'needs_review');assert.equal(changedCount.receipt.differenceCents,'1');
 const countHistory=await call('period-close-count-history',{requestedOn,periodId:period.id,periodGeneration:period.generation,accountId:cash.accountId,beforeRevision:null,pageSize:10,latestRevision:'2'});assert.equal(countHistory.status,200);const counts=await countHistory.json();assert.equal(counts.rows.length,2);assert.equal(counts.rows[0].receipt.countId,changedCount.receipt.countId);assert.equal(counts.rows[1].receipt.countId,saved.receipt.countId);
 const staleRevision=await countSave({...first,operation:{...operation,operationId:randomUUID()}});assert.equal(staleRevision.status,409);assert.deepEqual(await staleRevision.json(),{error:'PERIOD_CLOSE_COUNT_REVISION_CONFLICT'});
 const current=await read(),account=current.balances.rows.find(row=>row.requirement==='transit'&&row.sourceState==='matched');assert(account);
 const reviewOperation={operationId:randomUUID(),recoveryEpoch:owner.epoch,periodId:period.id,itemKind:'balance_account',itemId:account.accountId};
 const review={operation:reviewOperation,periodGeneration:period.generation,workflowSha256:current.balances.sourceSha256,expectedPreviousOperationId:null,decision:'verified',reason:'Synthetic underlying schedule and sources checked',evidence};
 async function reviewSave(save){return call('close-work-review-save',{reviewEpoch:owner.epoch,save});}
 const checked=await reviewSave(review);assert.equal(checked.status,200);const savedReview=await checked.json();assert.equal(savedReview.state,'committed');assert.equal(savedReview.receipt.decision,'verified');
 const repeated=await reviewSave(review);assert.equal(repeated.status,200);assert.deepEqual(await repeated.json(),savedReview);
 const recovered=await call('close-work-review-lookup',{reviewEpoch:owner.epoch,operation:reviewOperation});assert.equal(recovered.status,200);assert.deepEqual(await recovered.json(),savedReview);
 const concern={...review,operation:{...reviewOperation,operationId:randomUUID()},expectedPreviousOperationId:reviewOperation.operationId,decision:'needs_review',reason:'Synthetic unresolved schedule concern retained'};
 const concerned=await reviewSave(concern);assert.equal(concerned.status,200);const savedConcern=await concerned.json();assert.equal(savedConcern.receipt.reviewSequence,'2');
 const history=await call('close-work-review-history',{periodId:period.id,periodGeneration:period.generation,itemKind:'balance_account',itemId:account.accountId,beforeSequence:null,latestSequence:'2'});assert.equal(history.status,200);const reviews=await history.json();assert.equal(reviews.rows.length,2);assert.equal(reviews.rows[0].receipt.operationId,concern.operation.operationId);
 const stale=await reviewSave({...concern,operation:{...reviewOperation,operationId:randomUUID()},expectedPreviousOperationId:concern.operation.operationId,workflowSha256:'0'.repeat(64)});assert.equal(stale.status,409);assert.deepEqual(await stale.json(),{error:'CLOSE_WORK_SOURCE_CONFLICT'});
 const after=await read();assert.equal(after.review.state,'needs_review');assert(after.review.blockers.length>0);assert.equal(after.balanceReviews.rows.find(row=>row.accountId===account.accountId).decision,'needs_review');
 assert.deepEqual(await fingerprint(),before);
 return {counts,reviews,workspace:after,proof:{genuineCurrentPhysicalCountSaveReplayAndHistory:true,countDiscrepancyRetainedWithoutPosting:true,staleCountRevisionRefused:true,genuineCurrentAccountReviewSaveReplayAndHistory:true,accountConcernRetained:true,staleAccountReviewRefused:true,monthEndReviewDidNotPostOrLock:true}};
}
