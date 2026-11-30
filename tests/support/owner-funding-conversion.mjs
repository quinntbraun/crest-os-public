import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {command} from './invoice-outstanding-fixture.mjs';
import {postOwnerFundingCorrection,lookupOwnerFundingCorrection} from '../../src/bookkeeping/owner-funding-correction-command.ts';
const postName='correct_fictional_contribution_to_owner_payable',lookupName='lookup_fictional_owner_funding_correction';
const postSignature='crest_commands.'+postName+'(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)';
const lookupSignature='crest_commands.'+lookupName+'(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOwnerFundingConversion({sandbox,admin,finance,other,web,owner,directory,contributionId,returnSignature,repaymentSignature,makeReturn,postReturn,makeRepayment,postRepayment}){
 let step='baseline';const signatures=[postSignature,lookupSignature,returnSignature,repaymentSignature];
 try{
  const fees=async()=>(await admin.query('SELECT source_sha256,crest_private.embedded_fee_line(business_id,event_id,journal_line_id) AS proof FROM crest.fee_components WHERE business_id=$1 ORDER BY id',[owner.business])).rows;
  const beforeFees=await fees(),original=(await admin.query('SELECT to_jsonb(l) AS original FROM crest.owner_contribution_lots l WHERE business_id=$1 AND id=$2',[owner.business,contributionId])).rows[0].original,expenseCount=(await admin.query('SELECT count(*)::int AS n FROM crest.posted_expenses WHERE business_id=$1',[owner.business])).rows[0].n;
  step='migration';await sandbox.applyHeldSql(admin,await readFile('planning/proposals/20270509180000_owner_funding_conversion.sql','utf8'));assert.deepEqual(await fees(),beforeFees);
  step='access';for(const signature of [postSignature,lookupSignature])assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',['crest_finance_preview',signature,'EXECUTE'])).rows[0].allowed,false);
  await assert.rejects(web.query('SELECT * FROM crest.owner_funding_corrections'),error=>error.code==='42501');
  for(const signature of signatures)await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');
  const mapping=(await admin.query("SELECT id FROM crest.account_mapping_versions WHERE business_id=$1 AND purpose='due_owner' AND effective_from<=DATE '2026-06-08' ORDER BY effective_from DESC LIMIT 1",[owner.business])).rows[0].id;
  const request=(offset='2',on='2026-06-08')=>{const operation=randomUUID(),correction=randomUUID(),obligation=randomUUID();return {operation,correction,obligation,args:[...owner.auth(),owner.epoch,operation,correction,obligation,mapping,on,[{contributionLotId:contributionId,offsetCents:offset,cents:'1'}],{reference:'Synthetic original contribution was an evidenced repayable cost',sha256:'f'.repeat(64)},'Synthetic explicit correction of original personal funding classification',true]};};
  const query=client=>async(sql,args)=>(await client.query(sql,args)).rows[0].result;
  const ref=r=>({operationId:r.operation,recoveryEpoch:owner.epoch,correctionId:r.correction,obligationId:r.obligation});
  const post=(r,client=finance)=>tx(client,()=>postOwnerFundingCorrection(query(client),r.args.slice(0,8),owner.business,owner.epoch,{reference:ref(r),actualOn:r.args[13],payableMappingId:r.args[12],selectedSlices:r.args[14],evidence:r.args[15],reason:r.args[16],confirmed:r.args[17]}));
  step='post';const first=request(),result=await post(first);assert.equal(result.state,'committed');assert.equal(result.receipt.kind,'contribution_to_obligation');assert.equal(result.receipt.obligationId,first.obligation);assert.equal(result.receipt.cents,'1');assert.deepEqual(await post(first),result);
  const lookup=()=>tx(finance,()=>lookupOwnerFundingCorrection(query(finance),owner.auth(),owner.business,ref(first)));assert.deepEqual(await lookup(),result);
  const changed={...first,args:[...first.args]};changed.args[16]='Synthetic changed original reason';assert.deepEqual(await post(changed),{state:'conflict',reason:'operation'});
  assert.deepEqual((await admin.query('SELECT to_jsonb(l) AS original FROM crest.owner_contribution_lots l WHERE business_id=$1 AND id=$2',[owner.business,contributionId])).rows[0].original,original);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.posted_expenses WHERE business_id=$1',[owner.business])).rows[0].n,expenseCount);
  const movements=(await admin.query('SELECT count(*)::int AS n FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2 UNION ALL SELECT count(*)::int FROM crest.money_movements WHERE business_id=$1 AND event_id=$2',[owner.business,result.receipt.eventId])).rows;assert(movements.every(row=>row.n===0));
  const journal=(await admin.query('SELECT l.purpose,l.debit_cents::text,l.credit_cents::text FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id)=($1,$2) ORDER BY l.purpose',[owner.business,result.receipt.eventId])).rows;
  assert.deepEqual(journal,[{purpose:'owner_correction_capital',debit_cents:'1',credit_cents:'0'},{purpose:'owner_correction_payable',debit_cents:'0',credit_cents:'1'}]);
  step='capacity';await assert.rejects(post(request()),error=>error.code==='23514'&&error.message==='OWNER_CONTRIBUTION_CAPACITY_REQUIRED');
  await assert.rejects(postReturn(makeReturn('2','61')),error=>error.code==='23514'&&error.message==='OWNER_CONTRIBUTION_CAPACITY_REQUIRED');
  await assert.rejects(post(request('3','2026-06-01')),error=>error.code==='23514'&&error.message==='OWNER_FUNDING_CORRECTION_SOURCE_REQUIRED');
  const unconfirmed=request('3');unconfirmed.args[17]=false;await assert.rejects(tx(finance,()=>command(finance,postName,unconfirmed.args.map(value=>Array.isArray(value)?JSON.stringify(value):value))),error=>error.code==='22023');
  step='race';const outcomes=await Promise.allSettled([post(request('3','2026-06-09'),finance),postReturn(makeReturn('3','59'),other)]);
  assert.equal(outcomes.filter(outcome=>outcome.status==='fulfilled'&&outcome.value.state==='committed').length,1);assert.equal(outcomes.filter(outcome=>outcome.status==='rejected'&&outcome.reason.code==='23514'&&outcome.reason.message==='OWNER_CONTRIBUTION_CAPACITY_REQUIRED').length,1);
  step='reimburse';const repaid=await postRepayment(makeRepayment(first.obligation,'60'));assert.equal(repaid.state,'committed');await assert.rejects(postRepayment(makeRepayment(first.obligation,'62')),error=>error.code==='23514'&&error.message==='OWNER_UNPAID_OBLIGATION_REQUIRED');
  assert.deepEqual(await lookup(),result);assert.deepEqual(await fees(),beforeFees);
  const events=(await admin.query('SELECT id FROM crest.financial_events WHERE business_id=$1 AND owner_funding_correction_id IS NOT NULL',[owner.business])).rows;
  for(const event of events)await admin.query('SELECT crest_private.verify_finance_event_posting($1,$2)',[owner.business,event.id]);
  for(const query of ['UPDATE crest.owner_funding_corrections SET cents=cents WHERE false','DELETE FROM crest.owner_funding_corrections WHERE false'])await assert.rejects(admin.query(query),error=>error.code==='55000');
  const proof={profile:'crest.held-owner-funding-conversion.v1',actualCorrectionPosted:true,originalCostAndContributionPreserved:true,exactCapitalDebitPayableCredit:true,noInventedMoneyMovement:true,conversionAndReturnShareCapacity:true,concurrentConversionOrReturnSingleWinner:true,backdatedSourceRefused:true,explicitConfirmationRequired:true,originalLookupAndReplay:true,changedRequestConflicts:true,convertedObligationReimbursedOnce:true,originalReceiptRetainedAfterSettlement:true,originalFeeHashesPreserved:true,immutableForcedScope:true,normalRuntimeEnabled:false,inverseCorrectionEnabled:false,expandedExportAndRecoveryAccepted:false,realUseReady:false};
  await writeFile(directory+'/owner-funding-conversion-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }catch(error){const safe={checkStage:step,code:typeof error?.code==='string'&&/^[A-Z0-9_]{2,40}$/.test(error.code)?error.code:null,constraint:typeof error?.constraint==='string'&&/^[a-z0-9_]{1,100}$/.test(error.constraint)?error.constraint:null,boundary:typeof error?.message==='string'&&/^[A-Z][A-Z0-9_]{1,100}$/.test(error.message)?error.message:null,sqlPosition:typeof error?.position==='string'&&/^\d{1,8}$/.test(error.position)?error.position:null};await writeFile(directory+'/owner-funding-conversion-failure.json',JSON.stringify(safe,null,2)+'\n');throw Object.assign(Error('OWNER_FUNDING_CONVERSION_NATIVE_CHECK_FAILED'),safe);}
 finally{for(const signature of signatures)await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_finance_preview').catch(()=>{});}
}
