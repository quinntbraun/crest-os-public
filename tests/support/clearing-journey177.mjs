import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {dispatchClearing} from '../../src/bookkeeping/clearing-command.ts';
import {clearingAvailable} from '../../src/bookkeeping/clearing-capability.ts';
import {parseCustomerFundsReport} from '../../src/bookkeeping/customer-funds-report-contract.ts';
import {parseReceivableAging} from '../../src/bookkeeping/receivable-aging-contract.ts';
import {parsePeriodCloseBalanceControls} from '../../src/bookkeeping/period-close-balance-contract.ts';
import {parsePeriodCloseSuspenseInventory} from '../../src/bookkeeping/period-close-suspense-inventory.ts';
import {checkClosingSuspense} from '../../src/bookkeeping/period-close-suspense-contract.ts';
import {accountPresets} from '../../src/bookkeeping/chart-of-accounts.ts';
import {parseClearingSubmission} from '../../src/bookkeeping/clearing-attempt.ts';
import {saveUnclassifiedOutflow} from '../../src/bookkeeping/unclassified-outflow-command.ts';
import {reviewUnclassifiedMoney} from '../../src/bookkeeping/unclassified-money-source.ts';
import {parseUnclassifiedJournalV21} from '../../src/bookkeeping/fee-journal-report-contract.ts';
import {parseUnclassifiedTrialBalanceV16,parseUnclassifiedRecordedIncomeV7} from '../../src/bookkeeping/unclassified-report-contract.ts';
import {parseExcessReturnOptions,parseExcessReturnResult} from '../../src/bookkeeping/excess-return-contract.ts';
import {parseHeldTipOptions,parseHeldTipResult} from '../../src/bookkeeping/held-tip-contract.ts';
import {parseBusinessTransferHistory} from '../../src/bookkeeping/business-transfer-command-contract.ts';
import {readUnclassifiedTransferHistory} from '../../src/bookkeeping/unclassified-transfer-history.ts';
import {parseActivityReport,summaryRequest} from '../../src/reports/owner-activity.ts';

const confirmed = () => ({
  namespace:'SyntheticBankTransaction',id:randomUUID(),rawReference:'Synthetic verified entry',
});
const reversal = (decision,cents=decision.input.cents) => ({
  ...decision.input,action:'reverse',reversesId:decision.id,cents,detail:null,reason:'Correction with new evidence',
});

function workspace(ctx) {
  const {call,save,auth,owner,tx,evidence,draft,month,channelId,query}=ctx;
  const {actor,business,epoch}=owner;
  const read=request=>tx(()=>call('read_clearing177',[...auth(),request]));
  async function api(intent,payload,action='read'){
    let submitted=false;
    const result=await tx(()=>dispatchClearing('unclassified-incoming-'+action,query,owner.auth(),business,epoch,
      {intent,payload,reviewEpoch:epoch},()=>{submitted=true;}));
    assert.equal(submitted,action!=='read');
    return result;
  }
  const page=(kind='inflow',itemId=null,section='directory',cause=null)=>
    api('list',{kind,itemId,section,cause,filter:'',offset:0});
  async function verifiedWrite(kind,body){
    const {attempt}=parseClearingSubmission(kind,body,business,actor,epoch);
    assert.equal((await api('recover',{attempt})).state,'absent');
    const posted=await api(kind,body,'save');
    assert.equal(posted.state,'committed');
    assert.deepEqual(await api('recover',{attempt}),posted);
    assert.deepEqual(await api('recover',{attempt,reason:'Original may have posted'},'retire'),posted);
    return posted;
  }

  async function account(code,controlKind,accountType,normalSide,reportRole=controlKind) {
    const id=randomUUID();
    await save('save_finance_account',[...auth(),randomUUID(),1,id,'0',{
      identity:{code,accountType,normalSide,controlKind,reportRole},
      name:'Synthetic '+reportRole,active:true,reason:null,
    }]);
    return id;
  }
  async function map(code,purpose,type,side,control=purpose) {
    const id=await account(code,control,type,side,purpose);
    const result=await save('approve_fixed_finance_mapping',[...auth(),randomUUID(),purpose,'0',id,month,'Synthetic reviewed mapping']);
    return result.id;
  }
  async function withdrawal(cents) {
    const out={
      schemaVersion:1,businessId:business,reference:{operationId:randomUUID(),recoveryEpoch:epoch,itemId:randomUUID(),fundingOriginId:null},
      kind:'outflow',actualOn:month,channel:{channelId,version:'1'},cents,
      externalEvidence:{envelopeId:randomUUID(),identity:{namespace:'SyntheticBankTransaction',id:randomUUID()},
        rawReference:'Synthetic actual withdrawal',confirmedOn:month,signedCents:'-'+cents,providerStatus:'confirmed',evidence},
      approval:{actorId:actor,evidence},resolutionTask:{taskId:randomUUID(),assignedActorId:actor,dueOn:month,
        reason:'Confirm beneficiary and liability'},reason:'Synthetic confirmed withdrawal',
    };
    const preview=await tx(()=>reviewUnclassifiedMoney(query,owner.auth(),business,epoch,out));
    const posted=await tx(()=>saveUnclassifiedOutflow(query,owner.auth(),business,epoch,{...out,sourceSha256:preview.sourceSha256}));
    assert.equal(posted.state,'committed');
    return out.reference.itemId;
  }
  function input(cause,cents,targetId=null,detail=null) {
    return {kind:'inflow',cause,cents,action:'classify',effectiveOn:month,itemId:draft.reference.itemId,targetId,
      detail,evidence,reason:'Reviewed synthetic '+cause,reversesId:null};
  }
  async function preview(input) {
    const review=await read({section:'preview',input});
    const id=randomUUID(),op=randomUUID();
    const body={schemaVersion:1,businessId:business,id,approvedBy:actor,mode:'post',input,reviewSha256:review.sha256};
    return {body,review,id,op,input};
  }
  const submit=d=>tx(()=>call('save_clearing177',[...auth(),d.op,d.body]));
  async function post(input) {
    const prepared=await preview(input);
    const reviewed=await api('decision',input);
    assert.equal(reviewed.sha256,prepared.review.sha256);
    assert(!('ranges' in reviewed)&&!('lotRanges' in reviewed));
    const posted=await verifiedWrite('decision',{operationId:prepared.op,id:prepared.id,input,reviewSha256:reviewed.sha256});
    const saved=await submit(prepared);
    assert.equal(saved.state,'committed');
    assert.equal(saved.receipt.eventId,posted.eventId);
    assert.equal(saved.receipt.id,prepared.id);
    assert.equal(saved.receipt.cents,input.cents);
    return {...prepared,receipt:saved.receipt};
  }
  return {...ctx,account,map,withdrawal,input,post,preview,submit,page,read,api,verifiedWrite};
}

async function reviewSafety(w) {
  const {input,preview,post,submit,owner,read,admin,month}=w;
  const interest=input('other_income','90',null,'bank_interest');
  const stale=await preview(interest);
  const entry=await post(interest);
  assert.deepEqual(await submit(entry),{state:'committed',receipt:entry.receipt});
  const lookup=d=>read({section:'lookup',operationId:d.op,recoveryEpoch:owner.epoch,id:d.id});
  assert.deepEqual(await lookup(entry),{state:'committed',receipt:entry.receipt});
  assert.equal((await submit({...entry,body:{...entry.body,input:{...interest,cents:'91'}}})).state,'conflict');
  await assert.rejects(submit(stale),{code:'40001',message:'CLEARING_REVIEW_CHANGED'});
  assert.equal((await lookup(stale)).state,'absent');
  const retirement={mode:'retire',schemaVersion:1,id:stale.id,businessId:owner.business,approvedBy:owner.actor,originalEpoch:owner.epoch,reason:'Verified absent'};
  assert.equal((await submit({...stale,body:retirement})).receipt.state,'retired');
  await assert.rejects(submit({...stale,op:randomUUID(),body:retirement}),{code:'23514'});
  const fresh=await preview(interest);
  await assert.rejects(submit({...fresh,body:{...fresh.body,id:stale.id}}),{code:'23514'});
  await assert.rejects(submit({...entry,op:randomUUID(),body:{...retirement,id:entry.id}}),{code:'23514'});
  assert.equal((await submit(stale)).state,'conflict');
  for(const recoveryEpoch of [owner.epoch,randomUUID()]){
    const attempt={businessId:owner.business,kind:'decision',reference:{operationId:randomUUID(),id:randomUUID(),recoveryEpoch}};
    assert.equal((await w.api('recover',{attempt})).state,recoveryEpoch===owner.epoch?'absent':'review_required');
    assert.equal((await w.api('recover',{attempt,reason:'Review complete'},'retire')).state,'retired');
    assert.equal((await w.api('recover',{attempt})).state,'retired');
  }
  assert.deepEqual((await submit({...entry,body:{...retirement,id:entry.id}})).receipt,entry.receipt);
  await assert.rejects(preview({...interest,targetId:randomUUID()}),{code:'22023'});
  await assert.rejects(preview({...interest,cents:'911'}),{code:'23514'});
  await assert.rejects(preview({...interest,accountId:randomUUID()}),{code:'22023'});
  await assert.rejects(preview({...interest,effectiveOn:'1899-12-31'}),{code:'22023'});
  await assert.rejects(preview({...interest,detail:'service_revenue'}),{code:'22023'});
  await assert.rejects(preview(input('customer_payment','10',randomUUID())),{code:'23514'});
  const opening=(await admin.query('SELECT count(*) AS n FROM crest.money_movements WHERE business_id=$1',[owner.business])).rows[0];
  assert.equal(opening.n,'1');
  const next=(await admin.query("SELECT ($1::date+1)::text AS on_date",[month])).rows[0].on_date;
  await post({...reversal(entry,'40'),effectiveOn:next});
  // The 40 cents released tomorrow cannot be taken today.
  const before=await preview(input('customer_payment','910',owner.customer));
  assert.deepEqual(before.review.ranges,[{offsetCents:'90',cents:'910'}]);
  await assert.rejects(preview(input('customer_payment','911',owner.customer)),{code:'23514'});
  await post(reversal(entry,'50'));
  await assert.rejects(preview(reversal(entry,'1')),{code:'23514'});
}

async function principal(w) {
  const {input,post,preview,owner,withdrawal,page,query}=w;
  const debt=await post(input('borrowing','260',null,{lender:'Synthetic bank',agreementReference:'Agreement A'}));
  const itemId=await withdrawal('300');
  const targets=()=>page('outflow',itemId,'choices','debt_principal');
  assert.equal((await targets()).rows[0].id,debt.id);
  const repayment={...input('debt_principal','215',debt.id),kind:'outflow',itemId};
  await assert.rejects(preview({...repayment,cents:'261'}),{code:'23514'});
  const paid=await post(repayment);
  await assert.rejects(preview(reversal(debt,'46')),{code:'23514'});
  await post(reversal(paid,'30'));
  assert.equal((await targets()).rows[0].capacityCents,'75');
  await post(reversal(debt,'75'));
  assert.equal((await targets()).total,0);
  const history=await readUnclassifiedTransferHistory(query,owner.auth(),owner.business,owner.epoch,itemId);
  assert.equal(history.capacity.unresolvedCents,'115');
  assert.equal(history.capacity.activeAllocations[0].cause,'debt_principal');
  return itemId;
}

async function customerAndTax(w) {
  const {input,owner,post,preview,save,month,account,map,auth,call,channelId,withdrawal,page}=w;
  const held=await post(input('customer_payment','280',owner.customer));
  const district='Synthetic-'+randomUUID();
  const tax=await account('2100','tax_payable','liability','credit');
  const profile=await save('approve_finance_tax_profile',[...auth(),randomUUID(),district,'tip',null,'0',month,
    'inclusive_single','0.1','Synthetic customer tip only','Synthetic classification']);
  const taxMapping=await save('approve_invoice_tax_payable_mapping',[...auth(),randomUUID(),district,'0',tax,month,
    'Synthetic jurisdiction mapping']);
  const revenue=await map('4100','tips_revenue','revenue','credit',null);
  const options=await call('read_fictional_held_tip_options',[...owner.auth(),owner.customer,district,month]);
  assert.equal(options.lots[0].fundLotId,held.id);
  parseHeldTipOptions(options,owner.business,owner.customer,district,month);
  const tipReference={operationId:randomUUID(),tipRealizationId:randomUUID(),recoveryEpoch:owner.epoch};
  const tip=await save('realize_fictional_held_tip',[...auth(),tipReference.operationId,tipReference.tipRealizationId,held.id,owner.customer,
    month,'1','66',district,profile.id,revenue,taxMapping.id,'Synthetic customer confirmed','Synthetic tip']);
  assert.equal(tip.taxCents,'6');
  const realized=parseHeldTipResult({state:'committed',receipt:tip},owner.business,tipReference);
  assert.equal(realized.receipt.fundingTemplate,'P35');
  assert.equal(realized.receipt.fundingEventId,held.receipt.eventId);
  const itemId=await withdrawal('35');
  const taxPayment={...input('tax_payable_settlement','5',taxMapping.id),kind:'outflow',itemId};
  await assert.rejects(preview({...taxPayment,targetId:randomUUID()}),{code:'23514'});
  await assert.rejects(preview({...taxPayment,cents:'7'}),{code:'23514'});
  const remitted=await post(taxPayment);
  await post(reversal(remitted,'2'));
  const choices=await page('outflow',itemId,'choices','tax_payable_settlement');
  assert.equal(choices.rows[0].label,district);
  assert.equal(choices.rows[0].capacityCents,'3');

  const raw=await call('read_fictional_excess_return_options',[...owner.auth(),owner.customer,month]);
  const extras=parseExcessReturnOptions(raw,owner.business,owner.customer,month);
  assert.equal(extras.lots[0].originalPaymentId,null);
  const operationId=randomUUID(),excessReturnId=randomUUID();
  const receipt=await save('record_fictional_excess_return',[...auth(),operationId,excessReturnId,null,held.id,owner.customer,
    channelId,'1',month,'80','104','Synthetic returned excess','Synthetic return',confirmed(),'25']);
  const returned=parseExcessReturnResult({state:'committed',receipt},owner.business,{operationId,excessReturnId,recoveryEpoch:owner.epoch});
  assert.equal(returned.receipt.identifiedInflowId,held.id);
  await assert.rejects(preview(reversal(held,'190')),{code:'23514'});
  const correction=await post(reversal(held,'29'));
  assert.deepEqual(correction.review.lotRanges,[{offsetCents:'66',cents:'13'},{offsetCents:'104',cents:'16'}]);
}

async function supplier(w) {
  const {web,auth,save,month,map,input,post,preview,page,channelId}=w;
  await map('1120','other_receivable','asset','debit');
  const cost=await map('5096','category_software','expense','debit',null);
  const expenseId=randomUUID();
  const args=[...auth(),randomUUID(),expenseId,'0',{
    paidOn:month,amountCents:'400',currency:'USD',category:'software',description:'Synthetic software cost',
    vendor:'Synthetic software vendor',paymentMethod:'bank',reference:null,notes:null,voided:false,changeReason:null,
  }];
  const saved=await web.query('SELECT crest_commands.save_expense('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS result',args);
  assert.equal(saved.rows[0].result.state,'committed');
  await save('post_fictional_same_day_expense',[...auth(),randomUUID(),randomUUID(),expenseId,'1',channelId,'1',cost,
    month,month,'verified_nonrecoverable','1',null,'Synthetic original receipt unavailable',null,
    'Synthetic inclusive purchase-tax decision reviewed',confirmed()]);
  const available=()=>page('claim',null,'choices','supplier_refund_cost');
  const [source]=(await available()).rows;
  assert.equal(source.capacityCents,'400');
  const direct=input('supplier_refund_cost','100',source.id);
  await post(direct);
  const claim={...direct,kind:'claim',itemId:null,cents:'175',detail:{
    supplier:'Synthetic software vendor',claimReference:'Claim-84',unconditional:true,
  }};
  const receivable=await post(claim);
  await assert.rejects(preview(claim),{code:'23514',message:'CLEARING_CLAIM_DUPLICATE'});
  await assert.rejects(preview({...direct,cents:'126'}),{code:'23514'});
  const options=await page('inflow',direct.itemId,'choices','supplier_refund_claim');
  assert.equal(options.rows[0].id,receivable.id);
  assert.equal(options.rows[0].capacityCents,'175');
  const settlement=await post(input('supplier_refund_claim','90',receivable.id));
  await assert.rejects(preview(reversal(receivable,'86')),{code:'23514'});
  await post(reversal(settlement,'20'));
  await post(reversal(receivable,'40'));
  assert.equal((await available()).rows[0].capacityCents,'165');
}

async function transfer(w) {
  const {owner,account,auth,map,save,month,channelId,evidence,page,call,post,input,preview}=w;
  const wallet=await account('1030','wallet','asset','debit','money');
  const originChannelId=randomUUID(),transferId=randomUUID();
  await save('save_money_channel',[...auth(),randomUUID(),originChannelId,'0',{
    identity:{accountId:wallet,kind:'wallet',ownershipScope:'dedicated_business',providerNamespace:'synthetic_outgoing',maskedSuffix:'1984'},
    label:'Synthetic origin wallet',effectiveFrom:month,ownershipEvidence:'Synthetic verified dedicated business account',
    openingState:'verified_zero',openingOn:month,openingCents:'0',openingEvidence:'Synthetic independently verified zero',
    active:true,reason:'Synthetic transfer setup',
  }]);
  await map('1060','transfer_transit','asset','debit');
  const dispatch={transferId,legId:randomUUID(),kind:'dispatch',actualOn:month,originChannelId,
    destinationChannelId:channelId,originVersion:'1',destinationVersion:'1',grossCents:'300',netCents:null,
    feeState:null,feeCents:null,feeConfirmation:null,feeExpectationCents:null,expectedRemainingCents:null,
    outflowEvidence:{...confirmed(),confirmation:'Synthetic verified money moved'},inflowEvidence:null,
    settlementEvidence:evidence,reason:'Synthetic actual dispatch'};
  await save('record_fictional_business_transfer',[...auth(),randomUUID(),dispatch]);
  const arrival=input('transfer_arrival','261',transferId);
  const available=await page('inflow',arrival.itemId,'choices','transfer_arrival');
  assert.equal(available.rows[0].capacityCents,'300');
  const accepted=await post(arrival);
  await assert.rejects(preview({...arrival,cents:'40'}),{code:'23514'});
  await post(reversal(accepted,'26'));
  const raw=await call('read_fictional_business_transfer_history',[...owner.auth(),transferId]);
  const history=parseBusinessTransferHistory(raw,owner.business,transferId);
  assert.equal(history.remainingTransitCents,'65');
  assert.equal(history.identifiedArrivals.length,2);
  assert.throws(()=>parseBusinessTransferHistory({...raw,identifiedArrivals:raw.identifiedArrivals.slice(0,1)},owner.business,transferId));
}

async function reports(w,on,remaining) {
  const {owner,month,call,admin}=w;
  const {business}=owner;
  const args=owner.auth();
  const income=parseUnclassifiedRecordedIncomeV7(
    await call('read_fictional_recorded_income_statement_v7',[...args,month,on]),business,month,on);
  const trial=parseUnclassifiedTrialBalanceV16(await call('read_fictional_trial_balance_v16',[...args,on]),business,on);
  assert.deepEqual(income.suspense,trial.suspense);
  assert.equal(income.suspense.unresolvedInflowCents,remaining);
  assert.equal(income.suspense.unresolvedOutflowCents,'147');
  assert.equal(income.netIncomeCents,'-105');
  const activity=parseActivityReport(await call('read_owner_activity177',[...args,month,on,null,null,null,0,null]),
    business,summaryRequest(month,on));
  assert.equal(activity.totals.receivedCents,'251');
  assert.equal(activity.totals.refundedCents,'25');
  assert.equal(activity.totals.netCashCents,'226');
  assert.equal(activity.totals.incomeCents,'-105');
  assert.equal(activity.totals.unknownInCents,remaining);
  const funds=parseCustomerFundsReport(await call('read_fictional_customer_funds_v157',[...args,on]),business,on);
  assert.equal(funds.totalCents,activity.totals.heldCents);
  parseReceivableAging(await call('read_fictional_receivable_aging_v157',[...args,on]),business,on);
  const {id,through_on,time_zone}=(await admin.query('SELECT id,through_on::text,time_zone FROM crest.accounting_periods WHERE business_id=$1 AND starts_on=$2',[business,month])).rows[0];
  const period={businessId:business,periodId:id,startsOn:month,throughOn:through_on,timeZone:time_zone,generation:'0',state:'open'};
  const inventory=parsePeriodCloseSuspenseInventory(await call('read_fictional_period_close_suspense_inventory',[...args,id,0]),period);
  assert.equal(inventory.needsReview,true);
  checkClosingSuspense(inventory,trial);
  const balances=parsePeriodCloseBalanceControls(await call('read_fictional_period_close_balance_controls_v6',[...args,id,0]),period);
  assert(balances.rows.some(row=>row.controlKind==='debt'&&row.sourceState==='matched'));
  assert(balances.rows.some(row=>row.controlKind==='other_receivable'&&row.sourceState==='matched'));
  assert(balances.rows.every(row=>['matched','kernel_verified'].includes(row.sourceState)));
  const journal=parseUnclassifiedJournalV21(await call('read_fictional_journal_v21',[...args,on,null,null,40,null]),
    business,on,null,null,null);
  assert(journal.rows.some(line=>line.source.kind==='clearing_decision'));
  const counts=await admin.query(`SELECT count(*)::int AS n,
    count(DISTINCT d.event_id)::int AS events,count(m.id)::int AS movements,
    (SELECT count(*)::int FROM crest.payments WHERE business_id=$1) AS payments
    FROM crest.clearing_decisions d LEFT JOIN crest.money_movements m
      ON (m.business_id,m.event_id)=(d.business_id,d.event_id) WHERE d.business_id=$1`,[business]);
  assert.equal(counts.rows[0].movements,0);
  assert.equal(counts.rows[0].payments,0);
  assert.equal(counts.rows[0].events,counts.rows[0].n);
  assert(counts.rows[0].n>=18);
}

export async function clearingJourney(context) {
  const w=workspace(context);
  assert.equal(await w.tx(()=>clearingAvailable(w.query)),true);
  for(const {purpose,identity} of accountPresets.filter(row=>row.purpose)){
    const {code,accountType,normalSide,controlKind,reportRole}=identity;
    const {matched}=(await w.admin.query(`SELECT crest_private.fixed_finance_mapping_matches($1,
      jsonb_populate_record(NULL::crest.accounts,$2::jsonb)) AS matched`,[purpose,JSON.stringify({
        code,account_type:accountType,normal_side:normalSide,control_kind:controlKind,report_role:reportRole,currency:'USD',
      })])).rows[0];
    assert.equal(matched,true,code);
  }
  const {map,input,post,owner,admin,month,record,prepare,page}=w;
  await map('4200','other_income','revenue','credit',null);
  await map('2300','debt','liability','credit');
  await map('2000','customer_funds','liability','credit');
  await map('3100','owner_contribution','equity','credit',null);
  await map('1190','suspense_outflow','asset','debit');
  await reviewSafety(w);
  await principal(w);
  const equity=await post(input('owner_contribution','100',owner.actor));
  await post(reversal(equity,'35'));
  await customerAndTax(w);
  await transfer(w);
  await supplier(w);
  const next=(await admin.query('SELECT ($1::date+1)::text AS next',[month])).rows[0].next;
  assert.equal((await page()).rows[0].remainingCents,'94');
  await assert.rejects(prepare('return','55'),{code:'23514'});
  const refund=await prepare('return','94',null,next);
  async function postedMovement(body){
    const {sourceSha256,rangeSelectionSha256,expectedRevision,...draft}=body;
    assert.deepEqual(await w.api('bank',draft),body);
    assert(sourceSha256&&rangeSelectionSha256&&expectedRevision);
    const result=await w.verifiedWrite('bank',body);
    const confirmed=await record(body);
    assert.equal(result.eventId,confirmed.receipt.eventId);
    return confirmed;
  }
  const paid=await postedMovement(refund);
  assert.equal(paid.state,'committed');
  assert.equal(paid.receipt.unidentifiedCents,'0');
  await assert.rejects(prepare('return','1',null,next),{code:'23514'});
  const credit=await postedMovement(await prepare('bank_recredit','20',paid.receipt.returnId,next));
  assert.equal(credit.receipt.unidentifiedCents,'20');
  await reports(w,next,'20');
  assert((await page('inflow',w.draft.reference.itemId,'history')).rows.length>5);
  assert((await page('claim',null,'history')).rows.length>0);
  for(const row of (await page('outflow')).rows)await page('outflow',row.id,'history');
  const deposit=structuredClone(w.draft);
  deposit.reference={operationId:randomUUID(),itemId:randomUUID(),recoveryEpoch:owner.epoch,fundingOriginId:randomUUID()};
  deposit.externalEvidence.envelopeId=randomUUID();
  deposit.externalEvidence.identity.id=randomUUID();
  deposit.resolutionTask.taskId=randomUUID();
  await w.verifiedWrite('deposit',await w.api('deposit',deposit));
  await assert.rejects(w.api('deposit',deposit));
  return true;
}
