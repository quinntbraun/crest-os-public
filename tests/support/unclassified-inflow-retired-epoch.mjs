import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {recoverUnclassifiedInflow} from '../../src/bookkeeping/unclassified-inflow-command.ts';

export async function exerciseUnclassifiedInflowRetiredEpoch({sandbox,target,admin,owner}){
 let stage='setup';
 try{
  const signatures=['crest_commands.lookup_fictional_unclassified_inflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid)','crest_commands.retire_fictional_unclassified_inflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)'];
  for(const signature of signatures){for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');}
  const finance=await sandbox.connect(target);await finance.query('SET ROLE crest_finance_preview');let epoch=owner.epoch;
  const tx=async run=>{await finance.query('BEGIN');try{const result=await run();await finance.query('COMMIT');return result;}catch(error){await finance.query('ROLLBACK');throw error;}},query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
  const footprint=async()=>{const result=[];for(const source of ['unclassified_money_items','unclassified_inflow_returns','funding_origins','funding_partitions','financial_events','money_movements','journal_entries','journal_lines'])result.push({source,rows:(await admin.query('SELECT to_jsonb(t)::text AS value FROM crest.'+source+' t ORDER BY to_jsonb(t)::text')).rows});return result;};
  const reference={operationId:randomUUID(),recoveryEpoch:owner.epoch,itemId:randomUUID(),fundingOriginId:randomUUID()},before=await footprint();
  const auditCount=async()=>(await admin.query('SELECT count(*)::int AS n FROM crest_private.audit_events WHERE(business_id,operation_id)=($1,$2)',[owner.business,reference.operationId])).rows[0].n;
  stage='first retirement';const first=await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,epoch,reference,'Synthetic explicit review of absent original deposit'));assert.equal(first.state,'retired');assert.equal(first.receipt.reviewEpoch,owner.epoch);assert.equal(await auditCount(),1);assert.deepEqual(await footprint(),before);
  for(let rotation=1;rotation<=2;rotation++){
   epoch=randomUUID();await admin.query('UPDATE crest_private.business_recovery_authorities SET active_epoch=$2,version=version+1 WHERE business_id=$1',[owner.business,epoch]);
   stage='raw_original_'+rotation;
   const raw=await tx(()=>query('SELECT crest_commands.lookup_fictional_unclassified_inflow_original($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',[...owner.auth(),epoch,reference.operationId,reference.recoveryEpoch,reference.itemId,reference.fundingOriginId]));assert.deepEqual(raw,first);assert.notEqual(raw.receipt.reviewEpoch,epoch);console.log(JSON.stringify({initialInflowRetiredEpochRotation:rotation,databaseReceiptUnchanged:true,databaseReceiptKeepsHistoricalEpoch:true}));
   stage='typed_original_'+rotation;
   assert.deepEqual(await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,epoch,reference)),first);
   assert.deepEqual(await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,epoch,reference,'Synthetic duplicate review after an authority change')),first);
   assert.equal(await auditCount(),1);assert.deepEqual(await footprint(),before);
  }
  stage='absence and mismatches';const absent={operationId:randomUUID(),recoveryEpoch:owner.epoch,itemId:randomUUID(),fundingOriginId:randomUUID()};assert.equal((await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,epoch,absent))).state,'review_required');
  for(const field of ['itemId','fundingOriginId','recoveryEpoch'])assert.equal((await tx(()=>recoverUnclassifiedInflow(query,owner.auth(),owner.business,epoch,{...reference,[field]:randomUUID()}))).state,'conflict');
  const proof={profile:'crest.initial-inflow-retirement-epoch.v1',controlledEpochRotations:2,databaseReceiptNeverChanged:true,typedLookupPreservesRecordedEpoch:true,duplicateRetirementPreservesRecordedEpoch:true,oldAbsenceRequiresReview:true,wrongOriginalReferencesRefused:true,retirementAuditCount:1,financialFootprintUnchanged:true,operatorRecoveryDrill:false,normalRuntimeEnabled:false,completeBackup:false};console.log(JSON.stringify(proof));return proof;
 }catch(error){console.error('SYNTHETIC_INITIAL_INFLOW_EPOCH_STAGE',stage);throw error;}
}
