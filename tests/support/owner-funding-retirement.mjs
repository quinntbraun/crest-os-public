import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {postOwnerFundingCorrection,lookupOwnerFundingCorrection,retireOwnerFundingCorrection} from '../../src/bookkeeping/owner-funding-correction-command.ts';
import {postOwnerFundingRestoration,lookupOwnerFundingRestoration,retireOwnerFundingRestoration} from '../../src/bookkeeping/owner-funding-restoration-command.ts';
const authTypes='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
const signatures=['correction','restoration'].flatMap(family=>[
 'crest_commands.lookup_fictional_owner_funding_'+family+'('+authTypes+',uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_funding_'+family+'('+authTypes+',uuid,uuid,uuid,uuid,uuid,text)',
]);
signatures.push('crest_commands.correct_fictional_contribution_to_owner_payable('+authTypes+',uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)','crest_commands.correct_fictional_owner_payable_to_contribution('+authTypes+',uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)');
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOwnerFundingRetirement({sandbox,admin,finance,other,web,owner,directory}){
 let step='migration',pending;
 try{
  await sandbox.applyHeldSql(admin,await readFile('planning/proposals/20270509200000_owner_funding_retirement.sql','utf8'));
  step='access';for(const signature of signatures.filter(s=>s.includes('retire_'))){assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',['crest_finance_preview',signature,'EXECUTE'])).rows[0].allowed,false);assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',['crest_web',signature,'EXECUTE'])).rows[0].allowed,false);}
  await assert.rejects(web.query('SELECT * FROM crest.owner_funding_corrections'),error=>error.code==='42501');
  for(const signature of signatures)await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');
  const query=client=>async(sql,args)=>(await client.query(sql,args)).rows[0].result;
  const review='Synthetic fresh owner review closes absent original funding request';
  const families=[{leaf:'obligationId',post:postOwnerFundingCorrection,lookup:lookupOwnerFundingCorrection,retire:retireOwnerFundingCorrection},{leaf:'contributionId',post:postOwnerFundingRestoration,lookup:lookupOwnerFundingRestoration,retire:retireOwnerFundingRestoration}];
  const reference=(family,epoch=owner.epoch)=>({operationId:randomUUID(),recoveryEpoch:epoch,correctionId:randomUUID(),[family.leaf]:family.leaf==='contributionId'?null:randomUUID()});
  const lookup=(family,ref,client=finance)=>tx(client,()=>family.lookup(query(client),owner.auth(),owner.business,ref));
  const retire=(family,ref,client=finance)=>tx(client,()=>family.retire(query(client),owner.auth(),owner.business,owner.epoch,ref,review));
  const absentOperations=[];
  step='absent-and-retired';
  for(const family of families){
   const ref=reference(family,randomUUID());absentOperations.push(ref.operationId);
   assert.deepEqual(await lookup(family,ref),{state:'absent'});const closed=await retire(family,ref);assert.equal(closed.state,'retired');assert.equal(closed.receipt.originalEpoch,ref.recoveryEpoch);assert.equal(closed.receipt.reviewEpoch,owner.epoch);
   assert.deepEqual(await lookup(family,ref),closed);assert.deepEqual(await retire(family,ref),closed);
   assert.deepEqual(await lookup(family,{...ref,correctionId:randomUUID()}),{state:'conflict',reason:'operation'});assert.deepEqual(await lookup(family,{...ref,recoveryEpoch:randomUUID()}),{state:'conflict',reason:'operation'});
   assert.deepEqual(await retire(family,{...ref,[family.leaf]:randomUUID()}),{state:'conflict',reason:'operation'});
   const opposite=families.find(item=>item!==family);assert.deepEqual(await retire(opposite,{...reference(opposite),operationId:ref.operationId}),{state:'conflict',reason:'operation'});
  }
  const mapping=(await admin.query("SELECT id FROM crest.account_mapping_versions WHERE business_id=$1 AND purpose='due_owner' AND effective_from<=DATE '2026-06-23' ORDER BY effective_from DESC LIMIT 1",[owner.business])).rows[0].id;
  const root=(await admin.query('SELECT l.id FROM crest.owner_contribution_lots l WHERE l.business_id=$1 AND l.source_correction_id IS NOT NULL AND NOT EXISTS(SELECT FROM crest.owner_contribution_movements m WHERE(m.business_id,m.contribution_lot_id)=(l.business_id,l.id)) ORDER BY l.id LIMIT 1',[owner.business])).rows[0];assert(root);
  const evidence={reference:'Synthetic interrupted funding request review',sha256:'a'.repeat(64)};
  const forward=()=>({reference:reference(families[0]),actualOn:'2026-06-21',payableMappingId:mapping,selectedSlices:[{contributionLotId:root.id,offsetCents:'0',cents:'1'}],evidence,reason:'Synthetic original conversion for interrupted save race',confirmed:true});
  const inverse=obligationId=>({reference:reference(families[1]),actualOn:'2026-06-22',contributionMappingId:null,selectedSlices:[{obligationId,offsetCents:'0',cents:'1'}],evidence,reason:'Synthetic original restoration for interrupted save race',confirmed:true});
  const otherPid=(await other.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  const waitForLock=async()=>{const deadline=Date.now()+5000;while(Date.now()<deadline){if((await admin.query("SELECT wait_event_type='Lock' AS blocked FROM pg_stat_activity WHERE pid=$1",[otherPid])).rows[0]?.blocked)return;await delay(10);}assert.fail('OWNER_FUNDING_EXPECTED_LOCK_NOT_OBSERVED');};
  const observePending=promise=>{pending=promise;pending.catch(()=>{});return pending;};
  step='writer-wins-forward';const seed=forward();
  await finance.query('BEGIN');const committed=await families[0].post(query(finance),owner.auth(),owner.business,owner.epoch,seed);
  observePending(retire(families[0],seed.reference,other));await waitForLock();await finance.query('COMMIT');assert.deepEqual(await pending,committed);pending=undefined;
  assert.deepEqual(await lookup(families[0],seed.reference),committed);
  step='writer-wins-inverse';const restoration=inverse(seed.reference.obligationId);
  await finance.query('BEGIN');const restored=await families[1].post(query(finance),owner.auth(),owner.business,owner.epoch,restoration);
  observePending(retire(families[1],restoration.reference,other));await waitForLock();await finance.query('COMMIT');assert.deepEqual(await pending,restored);pending=undefined;
  step='retirement-wins';
  for(const [index,request] of [forward(),inverse(seed.reference.obligationId)].entries()){
   const family=families[index];absentOperations.push(request.reference.operationId);
   await finance.query('BEGIN');const closed=await family.retire(query(finance),owner.auth(),owner.business,owner.epoch,request.reference,review);assert.equal(closed.state,'retired');
   observePending(tx(other,()=>family.post(query(other),owner.auth(),owner.business,owner.epoch,request)));await waitForLock();await finance.query('COMMIT');assert.deepEqual(await pending,{state:'conflict',reason:'operation'});pending=undefined;
   assert.deepEqual(await lookup(family,request.reference),closed);assert.deepEqual(await tx(finance,()=>family.post(query(finance),owner.auth(),owner.business,owner.epoch,request)),{state:'conflict',reason:'operation'});
  }
  step='no-financial-sources';assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.owner_funding_corrections WHERE business_id=$1 AND operation_id=ANY($2::uuid[])',[owner.business,absentOperations])).rows[0].n,0);
  assert.equal((await admin.query("SELECT count(*)::int AS n FROM crest_private.operations o JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.entity_id)=(o.business_id,o.operation_id,o.id) AND a.action='retire' AND a.entity_kind='operations' WHERE o.business_id=$1 AND o.operation_id=ANY($2::uuid[]) AND o.state='committed'",[owner.business,absentOperations])).rows[0].n,absentOperations.length);
  const proof={profile:'crest.held-owner-funding-retirement.v1',actualApplicationBridge:true,bothDirectionsAbsentAndRetired:true,crossEpochOriginalReferencePreserved:true,originalIdentityConflictsRefused:true,writerWinsBothDirections:true,retirementWinsBothDirections:true,realDatabaseLockWaitObserved:true,lateOriginalPostsRefused:true,retirementCreatesNoFinancialSource:true,retainedAuditRows:true,normalRuntimeEnabled:false,expandedExportAndRecoveryAccepted:false,realUseReady:false};await writeFile(directory+'/owner-funding-retirement-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }catch(error){const safe={checkStage:step,code:typeof error?.code==='string'&&/^[A-Z0-9_]{2,40}$/.test(error.code)?error.code:null,constraint:typeof error?.constraint==='string'&&/^[a-z0-9_]{1,100}$/.test(error.constraint)?error.constraint:null,boundary:typeof error?.message==='string'&&/^[A-Z][A-Z0-9_]{1,100}$/.test(error.message)?error.message:null,sqlPosition:typeof error?.position==='string'&&/^\d{1,8}$/.test(error.position)?error.position:null};await writeFile(directory+'/owner-funding-retirement-failure.json',JSON.stringify(safe,null,2)+'\n');throw Object.assign(Error('OWNER_FUNDING_RETIREMENT_NATIVE_CHECK_FAILED'),safe);
 }finally{await finance.query('ROLLBACK').catch(()=>{});if(pending)await pending.catch(()=>{});await other.query('ROLLBACK').catch(()=>{});for(const signature of signatures)await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_finance_preview').catch(()=>{});}
}
