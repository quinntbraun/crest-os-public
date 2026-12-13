import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {readOwnerMoneyDirectory} from '../../src/bookkeeping/owner-money-workspace.ts';
import {readOwnerMoneyActionOptions} from '../../src/bookkeeping/owner-money-activity.ts';
import {saveOwnerCapitalReturn,recoverOwnerCapitalReturn} from '../../src/bookkeeping/owner-capital-return-command.ts';
import {ownerCapitalReturnSignatures,ownerCapitalReturnsAvailable} from '../../src/bookkeeping/owner-capital-return-capability.ts';
import {selectOwnerCapitalReturnSources} from '../../src/bookkeeping/owner-capital-return-selection.ts';
import {observePostOwnerRepaymentSources} from './owner-custody-recovery.mjs';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOwnerCapitalReturnWorkspace({sandbox,target,admin,finance,owner,registry,directory,onStage}){
 onStage('owner-capital-return-workspace-access');
 const readers=['read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)','read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)'];
 for(const sign of ownerCapitalReturnSignatures)await admin.query('REVOKE EXECUTE ON FUNCTION '+sign+' FROM crest_finance_preview');
 const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
 assert.equal(await ownerCapitalReturnsAvailable(query),false);
 for(const sign of [...ownerCapitalReturnSignatures,...readers.map(s=>'crest_commands.'+s)])await admin.query('GRANT EXECUTE ON FUNCTION '+sign+' TO crest_finance_preview');assert.equal(await ownerCapitalReturnsAvailable(query),true);
 const read=kind=>tx(finance,()=>readOwnerMoneyDirectory(query,owner.auth(),owner.business,{kind,actualOn:'2026-07-01',afterId:null}));
 const before=await read('contribution'),options=await tx(finance,()=>readOwnerMoneyActionOptions(query,owner.auth(),owner.business,'2026-07-01'));assert.equal(options.period.state,'open');
 const sources=['financial_events','journal_entries','journal_lines','owner_obligations','owner_contribution_lots','owner_custody_lots'];
 const retained=[];for(const table of sources){const rows=(await admin.query('SELECT id::text,row_to_json(t)::text AS original FROM crest.'+table+' t WHERE business_id=$1 ORDER BY id',[owner.business])).rows;retained.push({table,rows});}
 const eventCount=async()=>(await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].count,initialEvents=await eventCount();
 const saved=[];
 for(const flow of ['external','noncash_designation']){
  onStage('owner-capital-return-workspace-'+flow);
  const debts=await read('contribution'),funds=await read('custody'),root=debts.rows.find(r=>BigInt(r.availableCents)>0n),channel=options.channels.find(c=>c.ownerId===root.ownerId&&funds.rows.some(r=>r.ownerId===c.ownerId&&r.channelId===c.id&&BigInt(r.availableCents)>0n));assert(root&&channel);
  const selected=selectOwnerCapitalReturnSources(root,funds.rows,channel,'1'),reference={operationId:randomUUID(),recoveryEpoch:owner.epoch,settlementId:randomUUID()},input={reference,channelId:channel.id,channelVersion:channel.version,actualOn:'2026-07-01',flow,...selected,evidence:{reference:'Synthetic reviewed capital return record',sha256:'e'.repeat(64)},reason:'Synthetic user-reviewed one-cent capital return from original sources',externalIdentity:flow==='external'?{namespace:'OwnerCapitalReturn',id:randomUUID(),rawReference:'Synthetic actual transfer to owner'}:null};
  const result=await tx(finance,()=>saveOwnerCapitalReturn(query,owner.auth(),owner.business,owner.epoch,input));assert.equal(result.state,'committed');assert.equal(result.receipt.cents,'1');assert.equal(result.receipt.flow,flow);assert.equal(result.receipt.externalEvidenceId===null,flow==='noncash_designation');
  assert.deepEqual(await tx(finance,()=>recoverOwnerCapitalReturn(query,owner.auth(),owner.business,owner.epoch,reference)),result);
  assert.deepEqual(await tx(finance,()=>saveOwnerCapitalReturn(query,owner.auth(),owner.business,owner.epoch,input)),result);
  const conflict=await tx(finance,()=>saveOwnerCapitalReturn(query,owner.auth(),owner.business,owner.epoch,{...input,reason:'Changed original request'}));assert.equal(conflict.state,'conflict');saved.push({flow,settlementId:reference.settlementId,cents:result.receipt.cents});
 }
 onStage('owner-capital-return-workspace-retirement');
 const absent={operationId:randomUUID(),recoveryEpoch:owner.epoch,settlementId:randomUUID()};assert.equal((await tx(finance,()=>recoverOwnerCapitalReturn(query,owner.auth(),owner.business,owner.epoch,absent))).state,'absent');
 const retired=await tx(finance,()=>recoverOwnerCapitalReturn(query,owner.auth(),owner.business,owner.epoch,absent,'Synthetic fresh review: this original attempt was never recorded'));assert.equal(retired.state,'retired');assert.deepEqual(await tx(finance,()=>recoverOwnerCapitalReturn(query,owner.auth(),owner.business,owner.epoch,absent)),retired);
 assert.equal(await eventCount(),initialEvents+2);
 const after=await read('contribution');assert.equal(after.summary.owedToOwnerCents,before.summary.owedToOwnerCents);assert.equal(after.summary.businessCustodyCents,(BigInt(before.summary.businessCustodyCents)-2n).toString());assert.equal(after.summary.contributionCents,(BigInt(before.summary.contributionCents)-2n).toString());
 for(const {table,rows}of retained)for(const row of rows){const actual=(await admin.query('SELECT row_to_json(t)::text AS original FROM crest.'+table+' t WHERE business_id=$1 AND id=$2',[owner.business,row.id])).rows[0];assert.equal(actual.original,row.original);}
 onStage('owner-capital-return-workspace-current-source-proof');
 await observePostOwnerRepaymentSources({sandbox,target,business:owner.business,registry,directory,expected:after.summary,prefix:'post-capital-return'});
 for(const sign of [...ownerCapitalReturnSignatures,...readers.map(s=>'crest_commands.'+s)])await admin.query('REVOKE EXECUTE ON FUNCTION '+sign+' FROM crest_finance_preview');assert.equal(await ownerCapitalReturnsAvailable(query),false);
 await writeFile(directory+'/owner-capital-return-workspace-proof.json',JSON.stringify({actualPosts:saved,existingRealOpenPeriod:true,choicesAndSourceSelectionsUsed:true,originalLookupAndReplay:true,changedOriginalConflicts:true,absentRetirementCreatesNoFinancialEvent:true,contributionAndCustodyDecreaseByExactSelectedCents:true,owedBalanceUnchanged:true,allOriginalFinancialAndSourceRowsUnchanged:true,retainedRowsSha256:createHash('sha256').update(JSON.stringify(retained)).digest('hex'),postWriteRestrictedSourceObservation:true,normalRuntimeEnabled:false,completeBackup:false,realUseReady:false},null,2)+'\n');
}
