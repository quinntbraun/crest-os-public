import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {emptyMapping,inspectHistoryFile,mapHistory} from '../../src/reports/history-csv.ts';
import {parseReviewFilter,parseReviewSave,parseReviewPage,parseReviewResult,reviewFilter} from '../../src/reports/owner-review.ts';

export function ownerReviews(finance,person) {
  async function read(section,id=null,filter='',offset=0) {
    const request=parseReviewFilter({...reviewFilter(section,id),filter,offset});
    const {rows}=await finance.query('select crest_commands.read_owner_review177($1,$2,$3,$4,$5,$6,$7,$8,$9) as page',
      [...person.auth(),request]);
    return parseReviewPage(rows[0].page,person.business,request);
  }
  async function save(body,operationId=randomUUID(),reviewEpoch=person.epoch) {
    const request=parseReviewSave({reviewEpoch,operationId,body});
    const {rows}=await finance.query('select crest_commands.save_owner_review177($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as result',
      [...person.auth(),reviewEpoch,operationId,body]);
    return parseReviewResult(rows[0].result,person.business,request);
  }
  return {read,save};
}

export async function verifyJobCosts({finance,person,readReport,jobId,other}) {
  const {read,save}=ownerReviews(finance,person);
  const initial=await read('cost',jobId);
  assert.equal(initial.current,null);
  const saveId=randomUUID();
  const cost={kind:'cost',target:jobId,previous:null,reason:'No direct costs recorded. Reviewed travel separately.',
    data:{complete:true,travelCents:'605',parts:[]}};
  await assert.rejects(save(cost,saveId,randomUUID()),{message:'RECOVERY_REVIEW_REQUIRED'});
  assert.equal((await save({...cost,data:{...cost.data,parts:[{line:randomUUID(),cents:'12'}]}})).reason,'allocation');
  const saved=await save(cost,saveId);
  assert.equal(saved.state,'committed');
  assert.deepEqual(await save(cost,saveId),saved);
  assert.equal((await save({...cost,reason:'Another calculation'},saveId)).reason,'operation');
  assert.equal((await save(cost)).reason,'revision');
  assert.equal((await read('cost',jobId)).current.operationId,saveId);
  const foreign=ownerReviews(finance,other);
  await assert.rejects(foreign.read('cost',jobId),{code:'22023'});
  assert.equal((await foreign.read('lookup',saveId)).current,null);
  const all=await readReport();
  assert.equal(all.totals.reviewedJobs,'1');
  assert.equal(all.totals.assignedCostCents,'0');
  assert.equal(all.totals.travelEstimateCents,'605');
  assert.equal(all.totals.reviewedContributionCents,undefined);
  const partial={...cost,previous:saveId,data:{...cost.data,complete:false}};
  const result=await save(partial);
  assert.equal(result.receipt.sequence,'2');
  assert.equal((await readReport()).totals.missingCosts,'1');
  assert.deepEqual((await read('lookup',saveId)).current,saved.receipt);
}

export async function verifyReferenceImports({admin,finance,web,person,readReport}) {
  const {read,save}=ownerReviews(finance,person);
  const id=randomUUID();
  const csv='Type,Recorded,Name,Work,Amount,ID,Status\r\n'+
    'job,2021-01-06,Test,Detail,150.00,J1,paid\r\n'+
    'quote,2021-01-05,Test,Detail,150.00,Q1,accepted\r\n'+
    'invoice,2021-01-06,Test,Detail,150.00,I1,paid\r\n'+
    'payment,2021-01-06,Test,Detail,150.00,P1,paid\r\n'+
    'job,2021-01-06,Test,Detail,150.00,J2,paid\r\n'+
    'job,2021-01-06,Test,Detail,150.00,J1,paid\r\n'+
    'payment,2021-02-29,Test,Detail,150.00,P2,paid\r\n'+
    'payment,2021-01-07,Test,Detail,19.000,P3,paid\r\n';
  const mapping={...emptyMapping,kind:'Type',occurredOn:'Recorded',customer:'Name',description:'Work',
    amountCents:'Amount',externalId:'ID',status:'Status'};
  const input=async (text=csv)=>mapHistory(await inspectHistoryFile(Buffer.from(text)),mapping,'Synthetic','dollars')[0];
  const stage={kind:'stage',previous:null,target:null,reason:'Stage paid history',data:await input()};
  const approval=batch=>({kind:'decide',target:batch,previous:null,reason:'Confirm distinct historical evidence',data:{decision:'approve'}});
  const before=await readReport();
  const first=await save(stage,id);
  assert.deepEqual(first,await save(stage,id));
  assert.deepEqual(first.receipt.data.rows.map(r=>r.result),['create','create','create','create','similar','match','reject','reject']);
  assert.deepEqual(first.receipt.data.rows.slice(-2).map(r=>r.issue),['date','amount']);
  assert.equal((await read('batch',id)).decision,'pending');
  assert.equal((await read('history')).total,0);
  assert.equal((await readReport()).totals.pendingHistory,'1');
  const concurrent=await save(stage);
  const approvalId=randomUUID();
  const approved=await save(approval(id),approvalId);
  assert.equal(approved.receipt.data.accepted,5);
  assert.deepEqual(await save(approval(id),approvalId),approved);
  assert.deepEqual((await read('lookup',approvalId)).current,approved.receipt);
  assert.equal((await save(approval(id))).reason,'revision');
  assert.equal((await save(approval(concurrent.receipt.operationId))).reason,'preview');
  const discard={...approval(concurrent.receipt.operationId),data:{decision:'discard'}};
  assert.equal((await save(discard)).receipt.data.accepted,0);
  assert.equal((await read('history')).total,5);
  assert.equal((await read('history',null,'payment')).total,1);
  assert.equal((await read('batch',id)).decision,'approve');
  assert.equal((await read('batches',null,'pending')).total,0);
  const retry=await save(stage);
  assert.equal(retry.receipt.data.rows.filter(row=>row.result==='match').length,6);
  assert.equal((await save(approval(retry.receipt.operationId))).receipt.data.accepted,0);
  const correction=await save({...stage,data:await input(csv.replace('Test,Detail,150.00,J1','Test,Changed,130.00,J1'))});
  assert.equal(correction.receipt.data.rows[0].result,'conflict');
  assert.equal((await save(approval(correction.receipt.operationId))).receipt.data.accepted,0);
  const retired=randomUUID();
  const retire={kind:'retire',target:null,previous:null,reason:'Close uncertain save',data:{}};
  assert.equal((await save(retire,retired)).receipt.kind,'retire');
  assert.equal((await save(stage,retired)).reason,'operation');
  assert.deepEqual(await save(retire,id),first);
  assert.equal((await read('history')).total,5);
  const after=await readReport();
  assert.deepEqual(after.totals,before.totals);
  assert.equal(after.postedEvents,before.postedEvents);
  const count=(await admin.query(`SELECT count(*)::int AS n FROM crest_private.operations o
    JOIN crest_private.audit_events a ON (a.business_id,a.operation_id)=(o.business_id,o.operation_id)
    WHERE o.business_id=$1 AND o.command_type LIKE 'owner.history.%'
      AND o.state='committed' AND o.result=a.delta->'after' AND o.result->>'auditEventId'=a.id::text`,[person.business])).rows[0];
  assert.equal(count.n,8);
  await assert.rejects(ownerReviews(web,person).read('history'),{code:'42501'});
  await assert.rejects(ownerReviews(web,person).save(stage),{code:'42501'});
}

export async function verifyLeadDecisions({finance,web,person,readReport}) {
  const {read,save}=ownerReviews(finance,person);
  const ids=[];
  for (const label of ['First lead','Repeated inquiry','Another inquiry']) {
    const id=randomUUID();
    const args=[...person.auth(),person.epoch,randomUUID(),id,{label,customerId:null,sourceId:null,referralText:null,
      phone:null,email:null,requestedScope:'Synthetic',availability:null,estimatedCents:null,followUpAt:null,notes:null}];
    const result=await web.query('SELECT crest_commands.save_lead($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,1,$11,0,$12) AS value',args);
    assert.equal(result.rows[0].value.state,'committed');
    ids.push(id);
  }
  assert.equal((await read('duplicate',ids[1])).total,2);
  assert.equal((await read('duplicate',ids[1],'First')).rows[0].id,ids[0]);
  const body={kind:'duplicate',target:ids[1],previous:null,reason:'Owner confirmed same inquiry',data:{original:ids[0]}};
  const saved=await save(body);
  assert.equal(saved.state,'committed');
  assert.equal((await save({...body,target:ids[0],data:{original:ids[2]}})).reason,'original');
  assert.equal((await save({...body,target:ids[2],data:{original:ids[1]}})).reason,'original');
  const filtered=await readReport();
  assert.equal(filtered.totals.leads,'2');
  assert.equal(filtered.totals.openLeads,'2');
  assert.equal(filtered.totals.duplicateLeads,'1');
  assert.equal((await read('duplicate',ids[0])).total,1);
  assert.equal((await save({...body,previous:saved.receipt.operationId,data:{original:null}})).state,'committed');
  assert.equal((await readReport()).totals.leads,'3');
}
