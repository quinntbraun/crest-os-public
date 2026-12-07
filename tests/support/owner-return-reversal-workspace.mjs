import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {readOwnerMoneyDirectory} from '../../src/bookkeeping/owner-money-workspace.ts';
import {readOwnerMoneyActionOptions} from '../../src/bookkeeping/owner-money-activity.ts';
import {selectOwnerCapitalReturnSources} from '../../src/bookkeeping/owner-capital-return-selection.ts';
import {saveOwnerCapitalReturn} from '../../src/bookkeeping/owner-capital-return-command.ts';
import {ownerCapitalReturnSignatures} from '../../src/bookkeeping/owner-capital-return-capability.ts';
import {readOwnerReturnReview} from '../../src/bookkeeping/owner-return-review.ts';
import {prepareOwnerReturnReversal} from '../../src/bookkeeping/owner-return-review-contract.ts';
import {saveOwnerCapitalReturnReversal,recoverOwnerCapitalReturnReversal} from '../../src/bookkeeping/owner-capital-return-reversal-command.ts';
import {ownerReturnReversalSignatures,ownerReturnReversalsAvailable} from '../../src/bookkeeping/owner-return-reversal-capability.ts';
import {exerciseOwnerMoneyPrivateRecovery,observePostOwnerRepaymentSources} from './owner-custody-recovery.mjs';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOwnerReturnReversalWorkspace({sandbox,target,admin,finance,web,owner,registry,directory,originalFiles,onStage}){
 onStage('owner-return-review-workspace-schema');
 await sandbox.applyHeldSql(admin,await readFile('planning/proposals/20270510190000_owner_return_review.sql','utf8'));
 const readers=['read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)','read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)'];
 const signatures=[...ownerReturnReversalSignatures,...ownerCapitalReturnSignatures,...readers.map(s=>'crest_commands.'+s)];
 for(const sign of ownerReturnReversalSignatures)await admin.query('REVOKE EXECUTE ON FUNCTION '+sign+' FROM crest_finance_preview');
 const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
 assert.equal(await ownerReturnReversalsAvailable(query),false);
 await assert.rejects(web.query('SELECT crest_private.owner_return_review($1,$2,$3)',[owner.business,randomUUID(),'2026-07-01']),e=>e.code==='42501');
 for(const sign of signatures)await admin.query('GRANT EXECUTE ON FUNCTION '+sign+' TO crest_finance_preview');
 assert.equal(await ownerReturnReversalsAvailable(query),true);
 const read=kind=>tx(finance,()=>readOwnerMoneyDirectory(query,owner.auth(),owner.business,{kind,actualOn:'2026-07-01',afterId:null}));
 const before=await read('contribution'),funds=await read('custody'),options=await tx(finance,()=>readOwnerMoneyActionOptions(query,owner.auth(),owner.business,'2026-07-01'));
 const root=before.rows.find(r=>BigInt(r.availableCents)>=2n),channel=options.channels.find(c=>c.ownerId===root?.ownerId&&funds.rows.some(r=>r.ownerId===c.ownerId&&r.channelId===c.id&&BigInt(r.availableCents)>=2n));assert(root&&channel);
 const originalInput={reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,settlementId:randomUUID()},channelId:channel.id,channelVersion:channel.version,actualOn:'2026-07-01',flow:'external',...selectOwnerCapitalReturnSources(root,funds.rows,channel,'2'),evidence:{reference:'Synthetic mistakenly recorded return',sha256:'c'.repeat(64)},reason:'Synthetic original return for no-movement correction',externalIdentity:{namespace:'SyntheticOwnerReturn',id:randomUUID(),rawReference:'Synthetic original transaction reference, retained after correction'}};
 const original=await tx(finance,()=>saveOwnerCapitalReturn(query,owner.auth(),owner.business,owner.epoch,originalInput));assert.equal(original.state,'committed');
 const settlementId=original.receipt.settlementId,review=()=>tx(finance,()=>readOwnerReturnReview(query,owner.auth(),owner.business,settlementId,'2026-07-01'));
 const initial=await review();assert.equal(initial.originalCents,'2');assert.equal(initial.availableCents,'2');assert.equal(initial.externalEvidenceId,original.receipt.externalEvidenceId);
 await assert.rejects(tx(finance,()=>readOwnerReturnReview(query,owner.auth(),owner.business,settlementId,'2026-06-30')),e=>e.code==='42501');
 await assert.rejects(tx(finance,()=>readOwnerReturnReview(query,owner.auth(),owner.business,randomUUID(),'2026-07-01')),e=>e.code==='42501');
 await assert.rejects(tx(finance,()=>readOwnerReturnReview(query,owner.auth(),owner.business,settlementId,'9999-12-31')),e=>e.code==='22023');
 const retained=[];for(const table of ['financial_events','owner_settlements','owner_custody_movements','owner_contribution_movements','owner_custody_range_movements','journal_entries','journal_lines','external_money_evidence']){const rows=(await admin.query('SELECT id::text,row_to_json(t)::text AS original FROM crest.'+table+' t WHERE business_id=$1 ORDER BY id',[owner.business])).rows;retained.push({table,rows});}
 const eventCount=async()=>(await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].count,initialEvents=await eventCount();
 const posts=[];let first;
 for(let index=0;index<2;index++){
  onStage('owner-return-review-workspace-partial-'+index);
  const current=await review();assert.equal(current.availableCents,String(2-index));
  const input=prepareOwnerReturnReversal(current,{cents:'1',reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,reversalId:randomUUID()},evidence:{reference:'Synthetic verified no actual movement or personal designation',sha256:'d'.repeat(64)},reason:'Explicit reviewed correction: this recorded return never took place'});
  const result=await tx(finance,()=>saveOwnerCapitalReturnReversal(query,owner.auth(),owner.business,owner.epoch,input));assert.equal(result.state,'committed');assert.equal(result.receipt.cents,'1');assert.equal(result.receipt.originalExternalEvidenceId,initial.externalEvidenceId);
  assert.deepEqual(await tx(finance,()=>recoverOwnerCapitalReturnReversal(query,owner.auth(),owner.business,owner.epoch,input.reference)),result);
  assert.deepEqual(await tx(finance,()=>saveOwnerCapitalReturnReversal(query,owner.auth(),owner.business,owner.epoch,input)),result);
  assert.equal((await tx(finance,()=>saveOwnerCapitalReturnReversal(query,owner.auth(),owner.business,owner.epoch,{...input,reason:'Changed original no-movement review'}))).state,'conflict');
  posts.push({reversalId:input.reference.reversalId,cents:result.receipt.cents});if(index===0)first=input;
 }
 const exhausted=await review();assert.equal(exhausted.availableCents,'0');assert.deepEqual(exhausted.custodySlices,[]);assert.deepEqual(exhausted.contributionSlices,[]);
 assert.equal(exhausted.originalCents,'2');assert.deepEqual(exhausted.evidence,initial.evidence);assert.equal(exhausted.externalEvidenceId,initial.externalEvidenceId);
 assert.throws(()=>prepareOwnerReturnReversal(exhausted,{cents:'1',reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,reversalId:randomUUID()},evidence:initial.evidence,reason:'Cannot restore an exhausted original return'}));
 await assert.rejects(tx(finance,()=>saveOwnerCapitalReturnReversal(query,owner.auth(),owner.business,owner.epoch,{...first,reference:{...first.reference,operationId:randomUUID(),reversalId:randomUUID()}})),e=>e.code==='23514');
 const absent={operationId:randomUUID(),recoveryEpoch:owner.epoch,reversalId:randomUUID()};
 assert.equal((await tx(finance,()=>recoverOwnerCapitalReturnReversal(query,owner.auth(),owner.business,owner.epoch,absent))).state,'absent');
 const retired=await tx(finance,()=>recoverOwnerCapitalReturnReversal(query,owner.auth(),owner.business,owner.epoch,absent,'Synthetic explicit review: this correction was not saved'));assert.equal(retired.state,'retired');
 assert.deepEqual(await tx(finance,()=>recoverOwnerCapitalReturnReversal(query,owner.auth(),owner.business,owner.epoch,absent)),retired);assert.equal(await eventCount(),initialEvents+2);
 const after=await read('contribution');assert.deepEqual(after.summary,before.summary);
 for(const {table,rows}of retained)for(const row of rows){const actual=(await admin.query('SELECT row_to_json(t)::text AS original FROM crest.'+table+' t WHERE business_id=$1 AND id=$2',[owner.business,row.id])).rows[0];assert.equal(actual.original,row.original);}
 onStage('owner-return-review-workspace-current-source-proof');
 await observePostOwnerRepaymentSources({sandbox,target,business:owner.business,registry,directory,expected:after.summary,prefix:'post-return-reversal'});
 await exerciseOwnerMoneyPrivateRecovery({sandbox,target,admin,business:owner.business,registry,directory,originalFiles,onStage});
 for(const sign of signatures)await admin.query('REVOKE EXECUTE ON FUNCTION '+sign+' FROM crest_finance_preview');assert.equal(await ownerReturnReversalsAvailable(query),false);
 await writeFile(directory+'/owner-return-reversal-workspace-proof.json',JSON.stringify({posts,originalSettlementId:settlementId,twoPartialCorrectionsExhaustOriginal:true,fullRoundtripRestoresContributionsAndCustody:true,originalLookupAndReplay:true,changedOriginalConflicts:true,databaseRejectsReusedOriginalRanges:true,preOriginalForeignAndFutureReadsRefused:true,privateWebExecutionRefused:true,absentRetirementCreatesNoFinancialEvent:true,allOriginalFinancialSourceAndExternalEvidenceRowsUnchanged:true,retainedRowsSha256:createHash('sha256').update(JSON.stringify(retained)).digest('hex'),postWriteRestrictedSourceObservation:true,normalRuntimeEnabled:false,completeBackup:false,realUseReady:false},null,2)+'\n');
}

