import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {readOwnerMoneyDirectory} from '../../src/bookkeeping/owner-money-workspace.ts';
import {readOwnerMoneyActionOptions} from '../../src/bookkeeping/owner-money-activity.ts';
import {prepareOwnerFundingEdit} from '../../src/bookkeeping/owner-funding-edit-selection.ts';
import {saveOwnerFundingEdit,recoverOwnerFundingEdit} from '../../src/bookkeeping/owner-funding-edit-command.ts';
import {ownerFundingEditSignatures,ownerFundingEditsAvailable} from '../../src/bookkeeping/owner-funding-edit-capability.ts';
import {observePostOwnerRepaymentSources} from './owner-custody-recovery.mjs';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOwnerFundingEditWorkspace({sandbox,target,admin,finance,owner,registry,directory,onStage}){
 onStage('owner-funding-edit-workspace-access');
 const readers=['read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)','read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)'];
 for(const sign of ownerFundingEditSignatures)await admin.query('REVOKE EXECUTE ON FUNCTION '+sign+' FROM crest_finance_preview');
 const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
 assert.equal(await ownerFundingEditsAvailable(query),false);
 for(const sign of [...ownerFundingEditSignatures,...readers.map(s=>'crest_commands.'+s)])await admin.query('GRANT EXECUTE ON FUNCTION '+sign+' TO crest_finance_preview');
 assert.equal(await ownerFundingEditsAvailable(query),true);
 const read=kind=>tx(finance,()=>readOwnerMoneyDirectory(query,owner.auth(),owner.business,{kind,actualOn:'2026-07-01',afterId:null}));
 const before=await read('contribution'),options=await tx(finance,()=>readOwnerMoneyActionOptions(query,owner.auth(),owner.business,'2026-07-01'));assert.equal(options.period.state,'open');
 const retained=[];for(const table of ['financial_events','journal_entries','journal_lines','owner_obligations','owner_contribution_lots','owner_custody_lots']){const rows=(await admin.query('SELECT id::text,row_to_json(t)::text AS original FROM crest.'+table+' t WHERE business_id=$1 ORDER BY id',[owner.business])).rows;retained.push({table,rows});}
 const eventCount=async()=>(await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].count,initialEvents=await eventCount();
 const posts=[];
 async function post(direction,root){
  assert(root);const input=prepareOwnerFundingEdit({direction,root,cents:'1',actualOn:'2026-07-01',recoveryEpoch:owner.epoch,operationId:randomUUID(),correctionId:randomUUID(),resultId:randomUUID(),payableMappingId:options.payableMappingId,contributionMappingId:options.contributionMappingId,evidence:{reference:'Synthetic reviewed owner funding classification',sha256:'f'.repeat(64)},reason:'Synthetic explicit correction of original funding classification'}),reference={direction:input.direction,reference:input.save.reference};
  const result=await tx(finance,()=>saveOwnerFundingEdit(query,owner.auth(),owner.business,owner.epoch,input));assert.equal(result.state,'committed');assert.equal(result.receipt.cents,'1');
  assert.deepEqual(await tx(finance,()=>recoverOwnerFundingEdit(query,owner.auth(),owner.business,owner.epoch,reference)),result);
  assert.deepEqual(await tx(finance,()=>saveOwnerFundingEdit(query,owner.auth(),owner.business,owner.epoch,input)),result);
  assert.equal((await tx(finance,()=>saveOwnerFundingEdit(query,owner.auth(),owner.business,owner.epoch,{...input,save:{...input.save,reason:'Different original funding classification request'}}))).state,'conflict');
  posts.push({direction,sourceId:root.id,correctionId:result.receipt.correctionId,cents:result.receipt.cents});return {input,result};
 }
 onStage('owner-funding-edit-workspace-forward');
 const forward=await post('contribution_to_obligation',before.rows.find(r=>BigInt(r.availableCents)>0n)),mid=await read('obligation');
 assert.equal(mid.summary.contributionCents,(BigInt(before.summary.contributionCents)-1n).toString());assert.equal(mid.summary.owedToOwnerCents,(BigInt(before.summary.owedToOwnerCents)+1n).toString());assert.equal(mid.summary.businessCustodyCents,before.summary.businessCustodyCents);
 onStage('owner-funding-edit-workspace-exact-restoration');
 const converted=mid.rows.find(r=>r.id===forward.input.save.reference.obligationId),restored=await post('obligation_to_contribution',converted);
 assert.equal(restored.input.save.reference.contributionId,null);assert.equal(restored.input.save.contributionMappingId,null);assert.equal(restored.result.receipt.newContributionCents,'0');assert.equal(restored.result.receipt.restoredSlices.length,1);
 const roundtrip=await read('contribution');assert.deepEqual(roundtrip.summary,before.summary);
 onStage('owner-funding-edit-workspace-direct-reclassification');
 const debts=await read('obligation'),direct=debts.rows.find(r=>r.sourceKind==='approved_opening'&&BigInt(r.availableCents)>0n),newCapital=await post('obligation_to_contribution',direct);
 assert.equal(newCapital.result.receipt.newContributionCents,'1');assert.equal(newCapital.result.receipt.restoredSlices.length,0);assert(newCapital.input.save.reference.contributionId);
 for(const direction of ['contribution_to_obligation','obligation_to_contribution']){
  const reference={direction,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,correctionId:randomUUID(),...(direction==='contribution_to_obligation'?{obligationId:randomUUID()}:{contributionId:null})}};
  assert.equal((await tx(finance,()=>recoverOwnerFundingEdit(query,owner.auth(),owner.business,owner.epoch,reference))).state,'absent');
  const retired=await tx(finance,()=>recoverOwnerFundingEdit(query,owner.auth(),owner.business,owner.epoch,reference,'Synthetic explicit review of original unsaved correction'));assert.equal(retired.state,'retired');
  assert.deepEqual(await tx(finance,()=>recoverOwnerFundingEdit(query,owner.auth(),owner.business,owner.epoch,reference,'Later review cannot rewrite original review')),retired);
 }
 assert.equal(await eventCount(),initialEvents+3);
 const after=await read('contribution');assert.equal(after.summary.contributionCents,(BigInt(before.summary.contributionCents)+1n).toString());assert.equal(after.summary.owedToOwnerCents,(BigInt(before.summary.owedToOwnerCents)-1n).toString());assert.equal(after.summary.businessCustodyCents,before.summary.businessCustodyCents);
 for(const {table,rows}of retained)for(const row of rows){const actual=(await admin.query('SELECT row_to_json(t)::text AS original FROM crest.'+table+' t WHERE business_id=$1 AND id=$2',[owner.business,row.id])).rows[0];assert.equal(actual.original,row.original);}
 onStage('owner-funding-edit-workspace-current-source-proof');
 await observePostOwnerRepaymentSources({sandbox,target,business:owner.business,registry,directory,expected:after.summary,prefix:'post-funding-edit'});
 for(const sign of [...ownerFundingEditSignatures,...readers.map(s=>'crest_commands.'+s)])await admin.query('REVOKE EXECUTE ON FUNCTION '+sign+' FROM crest_finance_preview');assert.equal(await ownerFundingEditsAvailable(query),false);
 await writeFile(directory+'/owner-funding-edit-workspace-proof.json',JSON.stringify({posts,datedSourceSelectionsUsed:true,forwardAndExactRestorationRoundtrip:true,directOpeningPayableCreatesOnlyNewCapital:true,noMoneyMoved:true,originalLookupAndReplay:true,changedOriginalConflicts:true,bothAbsentRetirementsCreateNoFinancialEvent:true,repeatedRetirementPreservesOriginalReview:true,allOriginalFinancialAndSourceRowsUnchanged:true,retainedRowsSha256:createHash('sha256').update(JSON.stringify(retained)).digest('hex'),postWriteRestrictedSourceObservation:true,normalRuntimeEnabled:false,completeBackup:false,realUseReady:false},null,2)+'\n');
}

