import assert from 'node:assert/strict';

// Exercise the ordinary authenticated routes, with only registered permissions.
// Reading the review must never authorize a close or replace missing evidence.
export async function exerciseAuthenticatedFinance156Reports({call,context,diagnose}){
 for(const name of ['owner-money-reports','fee-reports','fee-attribution','money-account-fees','embedded-transfer-fees','embedded-receipt-fees','embedded-refund-fees','period-close-controls','close-work-reviews']){
  assert.equal(context.headers['x-crest-'+name],'1',name);
 }
 const wires={};
 for(const [route,input,version] of [
  ['opening-report-trial-balance',{throughOn:'2026-07-31'},14],
  ['opening-report-income',{fromOn:'2026-07-01',throughOn:'2026-07-31'},5],
  ['opening-report-journal',{throughOn:'2026-07-31',accountId:null,afterLineId:null,sourceSha256:null},19],
  ['receivable-aging',{throughOn:'2026-07-31'},null],
  ['customer-funds-report',{throughOn:'2026-07-31'},null],
 ]){
  const response=await call(route,input);
  if(response.status!==200)await diagnose?.(route);
  assert.equal(response.status,200,route);
  const wire=await response.json();if(version!==null)assert.equal(wire.schemaVersion,version,route);
  wires[route]=wire;
 }
 const response=await call('period-close-workspace',{requestedOn:'2026-07-31'});
 assert.equal(response.status,200,'period-close-workspace');
 const workspace=await response.json();
 assert.equal(workspace.state,'review');
 assert.equal(workspace.lockPerformed,false);assert.equal(workspace.completeBooks,false);
 assert.equal(workspace.review.lockAuthorized,false);
 assert.equal(workspace.review.lockPerformed,false);assert.equal(workspace.review.completeBooks,false);
 assert.equal(workspace.review.state,'needs_review');assert(workspace.review.blockers.length>0);
 assert(workspace.workDisclosures&&workspace.outstanding&&workspace.balanceReviews);
 return {wires,workspace,proof:{registeredFeeReportRoutesVerified:true,registeredMonthEndWorkspaceVerified:true}};
}
