import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {assertPriorCustodyProfileRefusesNewSources} from './owner-custody-recovery.mjs';

export async function exerciseOwnerContributionMovementStorage({sandbox,target,admin,web,finance,other,business,registry,directory,returnSignature,makeReturn,postReturn}){
 let step='baseline';
 try{
  const tables=['financial_events','journal_entries','journal_lines','owner_settlements','owner_contribution_consumptions'];
  const fingerprints=async()=>{const result=[];for(const table of tables)result.push((await admin.query("SELECT count(*)::text AS count,encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t) ORDER BY id),'[]'::jsonb)::text,'UTF8')),'hex') AS sha256 FROM crest."+table+' t')).rows[0]);return result;};
  const before=await fingerprints(),originalCount=Number(before.at(-1).count);assert(originalCount>0);
  step='migration';await sandbox.applyHeldSql(admin,await readFile('planning/proposals/20270509170000_owner_contribution_movements.sql','utf8'));
  step='backfill';assert.deepEqual(await fingerprints(),before);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.owner_contribution_movements')).rows[0].n,originalCount);
  assert.equal((await admin.query("SELECT relrowsecurity AND relforcerowsecurity AS protected FROM pg_class WHERE oid='crest.owner_contribution_movements'::regclass")).rows[0].protected,true);
  assert.equal((await admin.query("SELECT to_regprocedure('crest_private.owner_contribution_movement_seed()') IS NULL AND NOT EXISTS(SELECT FROM pg_policies WHERE schemaname='crest' AND tablename='owner_contribution_movements' AND policyname='contribution_movement_upgrade') AS removed")).rows[0].removed,true);
  await admin.query('SELECT crest_private.verify_owner_contribution_movements($1)',[business]);
  step='access';for(const role of ['crest_web','crest_finance_preview','crest_backup_reader'])assert.equal((await admin.query("SELECT has_table_privilege($1,'crest.owner_contribution_movements','SELECT') OR has_table_privilege($1,'crest.owner_contribution_movements','INSERT') AS allowed",[role])).rows[0].allowed,false);
  await assert.rejects(web.query('SELECT * FROM crest.owner_contribution_movements'),error=>error.code==='42501');
  for(const command of ['UPDATE crest.owner_contribution_movements SET cents=cents WHERE false','DELETE FROM crest.owner_contribution_movements WHERE false','TRUNCATE crest.owner_contribution_movements'])await assert.rejects(admin.query(command),error=>error.code==='55000');
  const copy="INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id) SELECT business_id,contribution_lot_id,event_id,owner_actor_id,account_id,";
  await assert.rejects(admin.query(copy+"'capital_return',offset_cents,cents,source_consumption_id FROM crest.owner_contribution_movements LIMIT 1"),error=>error.code==='23505');
  await assert.rejects(admin.query(copy+"'convert_to_obligation',offset_cents,cents,source_consumption_id FROM crest.owner_contribution_movements LIMIT 1"),error=>error.code==='23514');
  step='append';await admin.query('GRANT EXECUTE ON FUNCTION '+returnSignature+' TO crest_finance_preview');
  try{
   const first=makeReturn(0),second=makeReturn(1);assert.notDeepEqual(first.args[15],second.args[15]);assert.deepEqual(first.args[16],second.args[16]);
   const results=await Promise.allSettled([postReturn(first,finance),postReturn(second,other)]);
   assert.equal(results.filter(result=>result.status==='fulfilled'&&result.value.state==='committed').length,1);assert.equal(results.filter(result=>result.status==='rejected'&&result.reason.code==='23514'&&['OWNER_AVAILABLE_CONTRIBUTION_REQUIRED','OWNER_CONTRIBUTION_CAPACITY_REQUIRED'].includes(result.reason.message)).length,1);
  }finally{await admin.query('REVOKE EXECUTE ON FUNCTION '+returnSignature+' FROM crest_finance_preview');}
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.owner_contribution_movements')).rows[0].n,originalCount+1);
  await admin.query('SELECT crest_private.verify_owner_contribution_movements($1)',[business]);
  step='profile';await assertPriorCustodyProfileRefusesNewSources({sandbox,target,admin,business,registry});
  const proof={profile:'crest.held-owner-contribution-movement-storage.v1',existingCapitalReturnSourcesUnchanged:true,allPriorReturnRangesMaterialized:true,priorRangeCount:originalCount,newReturnMovementAutomatic:true,concurrentReturnSingleWinner:true,concurrentDistinctCustodyRanges:true,exactSourceAndDatedCapacityVerified:true,immutableRows:true,forcedScopedSecurity:true,migrationHelperRemoved:true,duplicateSourceRefused:true,unsupportedConversionRefused:true,oldPrivateRecoveryProfileRefused:true,conversionPostingEnabled:false,expandedExportAndRecoveryAccepted:false,normalRuntimeEnabled:false,realUseReady:false};
  await writeFile(directory+'/owner-contribution-movement-storage-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }catch(error){throw Object.assign(Error('OWNER_CONTRIBUTION_MOVEMENT_NATIVE_CHECK_FAILED'),{checkStage:step,code:typeof error?.code==='string'&&/^[A-Z0-9_]{2,40}$/.test(error.code)?error.code:null,constraint:typeof error?.constraint==='string'&&/^[a-z0-9_]{1,100}$/.test(error.constraint)?error.constraint:null});}
}
