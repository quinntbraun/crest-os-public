import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {command} from './invoice-outstanding-fixture.mjs';
import {readOwnerMoneyDirectory} from '../../src/bookkeeping/owner-money-workspace.ts';
import {readOwnerMoneyActionOptions} from '../../src/bookkeeping/owner-money-activity.ts';
import {saveOwnerRepayment,recoverOwnerRepayment} from '../../src/bookkeeping/owner-repayment-command.ts';
import {ownerRepaymentSignatures,ownerRepaymentsAvailable} from '../../src/bookkeeping/owner-repayment-capability.ts';
import {selectOwnerRepaymentSources} from '../../src/bookkeeping/owner-repayment-selection.ts';
import {observePostOwnerRepaymentSources} from './owner-custody-recovery.mjs';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOwnerRepaymentWorkspace({sandbox,target,admin,finance,owner,registry,directory,onStage}){
 onStage('owner-repayment-workspace-access');
 const readers=['read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)','read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)'];
 for(const sign of ownerRepaymentSignatures)await admin.query('REVOKE EXECUTE ON FUNCTION '+sign+' FROM crest_finance_preview');
 const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
 assert.equal(await ownerRepaymentsAvailable(query),false);
 for(const sign of [...ownerRepaymentSignatures,...readers.map(s=>'crest_commands.'+s)])await admin.query('GRANT EXECUTE ON FUNCTION '+sign+' TO crest_finance_preview');assert.equal(await ownerRepaymentsAvailable(query),true);
 onStage('owner-repayment-workspace-period');
 const period=await tx(finance,()=>command(finance,'configure_fictional_invoice_setup',[...owner.auth(),owner.epoch,randomUUID(),{kind:'accounting_period',startsOn:'2026-07-01',reason:'Synthetic reviewed month for owner repayment interface'}]));assert.equal(period.state,'committed');
 const read=kind=>tx(finance,()=>readOwnerMoneyDirectory(query,owner.auth(),owner.business,{kind,actualOn:'2026-07-01',afterId:null}));
 const before=await read('obligation'),options=await tx(finance,()=>readOwnerMoneyActionOptions(query,owner.auth(),owner.business,'2026-07-01'));assert.equal(options.period.state,'open');
 const sources=['financial_events','journal_entries','journal_lines','owner_obligations','owner_contribution_lots','owner_custody_lots'];
 const retained=[];for(const table of sources){const rows=(await admin.query('SELECT id::text,row_to_json(t)::text AS original FROM crest.'+table+' t WHERE business_id=$1 ORDER BY id',[owner.business])).rows;retained.push({table,rows});}
 const eventCount=async()=>(await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].count,initialEvents=await eventCount();
 const saved=[];
 for(const flow of ['external','noncash_designation']){
  onStage('owner-repayment-workspace-'+flow);
  const debts=await read('obligation'),funds=await read('custody'),root=debts.rows.find(r=>r.sourceKind==='approved_opening'&&BigInt(r.availableCents)>0n),channel=options.channels.find(c=>c.ownerId===root.ownerId&&funds.rows.some(r=>r.ownerId===c.ownerId&&r.channelId===c.id&&BigInt(r.availableCents)>0n));assert(root&&channel);
  const selected=selectOwnerRepaymentSources(root,funds.rows,channel,'1'),reference={operationId:randomUUID(),recoveryEpoch:owner.epoch,settlementId:randomUUID()},input={reference,channelId:channel.id,channelVersion:channel.version,actualOn:'2026-07-01',flow,...selected,evidence:{reference:'Synthetic reviewed owner repayment record',sha256:'e'.repeat(64)},reason:'Synthetic user-reviewed one-cent repayment from original sources',externalIdentity:flow==='external'?{namespace:'OwnerRepayment',id:randomUUID(),rawReference:'Synthetic actual transfer to owner'}:null};
  const result=await tx(finance,()=>saveOwnerRepayment(query,owner.auth(),owner.business,owner.epoch,input));assert.equal(result.state,'committed');assert.equal(result.receipt.cents,'1');assert.equal(result.receipt.flow,flow);assert.equal(result.receipt.externalEvidenceId===null,flow==='noncash_designation');
  assert.deepEqual(await tx(finance,()=>recoverOwnerRepayment(query,owner.auth(),owner.business,owner.epoch,reference)),result);
  assert.deepEqual(await tx(finance,()=>saveOwnerRepayment(query,owner.auth(),owner.business,owner.epoch,input)),result);
  const conflict=await tx(finance,()=>saveOwnerRepayment(query,owner.auth(),owner.business,owner.epoch,{...input,reason:'Changed original request'}));assert.equal(conflict.state,'conflict');saved.push({flow,settlementId:reference.settlementId,cents:result.receipt.cents});
 }
 onStage('owner-repayment-workspace-retirement');
 const absent={operationId:randomUUID(),recoveryEpoch:owner.epoch,settlementId:randomUUID()};assert.equal((await tx(finance,()=>recoverOwnerRepayment(query,owner.auth(),owner.business,owner.epoch,absent))).state,'absent');
 const retired=await tx(finance,()=>recoverOwnerRepayment(query,owner.auth(),owner.business,owner.epoch,absent,'Synthetic fresh review: this original attempt was never recorded'));assert.equal(retired.state,'retired');assert.deepEqual(await tx(finance,()=>recoverOwnerRepayment(query,owner.auth(),owner.business,owner.epoch,absent)),retired);
 assert.equal(await eventCount(),initialEvents+2);
 const after=await read('obligation');assert.equal(after.summary.owedToOwnerCents,(BigInt(before.summary.owedToOwnerCents)-2n).toString());assert.equal(after.summary.businessCustodyCents,(BigInt(before.summary.businessCustodyCents)-2n).toString());assert.equal(after.summary.contributionCents,before.summary.contributionCents);
 for(const {table,rows}of retained)for(const row of rows){const actual=(await admin.query('SELECT row_to_json(t)::text AS original FROM crest.'+table+' t WHERE business_id=$1 AND id=$2',[owner.business,row.id])).rows[0];assert.equal(actual.original,row.original);}
 onStage('owner-repayment-workspace-current-source-proof');
 await observePostOwnerRepaymentSources({sandbox,target,business:owner.business,registry,directory,expected:after.summary});
 for(const sign of [...ownerRepaymentSignatures,...readers.map(s=>'crest_commands.'+s)])await admin.query('REVOKE EXECUTE ON FUNCTION '+sign+' FROM crest_finance_preview');assert.equal(await ownerRepaymentsAvailable(query),false);
 await writeFile(directory+'/owner-repayment-workspace-proof.json',JSON.stringify({actualPosts:saved,actualPeriodSetupCommand:true,choicesAndSourceSelectionsUsed:true,originalLookupAndReplay:true,changedOriginalConflicts:true,absentRetirementCreatesNoFinancialEvent:true,owedAndCustodyDecreaseByExactSelectedCents:true,contributionBalanceUnchanged:true,allOriginalFinancialAndSourceRowsUnchanged:true,retainedRowsSha256:createHash('sha256').update(JSON.stringify(retained)).digest('hex'),postWriteRestrictedSourceObservation:true,normalRuntimeEnabled:false,completeBackup:false,realUseReady:false},null,2)+'\n');
}
