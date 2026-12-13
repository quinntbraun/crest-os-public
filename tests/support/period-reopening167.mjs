import {parseReconciliationReview} from '../../src/bookkeeping/statement-reconciliation-contract.ts';
import {savePeriodReopening,recoverPeriodReopening,retirePeriodReopening} from '../../src/bookkeeping/period-reopening-command.ts';
import {exercisePeriodReopeningSource167} from './period-reopening-source167.mjs';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {exerciseAuthenticatedStatementReconciliation} from './authenticated-statement-reconciliation.mjs';

async function tx(client,work){
 await client.query('BEGIN');
 try{const value=await work();await client.query('COMMIT');return value;}
 catch(error){await client.query('ROLLBACK');throw error;}
}

export async function exercisePeriodReopening167({sandbox,target,admin,finance,owner,context,directory,orderedCustody=null}){
 const epoch=(await admin.query('SELECT active_epoch FROM crest_private.business_recovery_authorities WHERE business_id=$1',[owner.business])).rows[0].active_epoch;
 const contextBytes=await readFile('planning/proposals/statement_report_context167.sql');await sandbox.applyHeldSql(admin,contextBytes.toString());
 const current=await context.refreshFinanceContext();
 const call=async(route,payload)=>{const response=await context.post(route,payload,{'x-crest-edit-binding':current.headers['x-crest-edit-binding']});if(response.status>=400&&route!=='statement-staging-save'&&route!=='statement-reconciliation-approve'&&route!=='statement-reconciliation-review'){const error=await response.json();await writeFile(directory+'/held167-reopening-http-failure.json',JSON.stringify({route,status:response.status,error})+'\n');if(route==='statement-match-review'){try{await tx(finance,()=>finance.query('SELECT crest_commands.read_fictional_statement_match_review_v2($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::date) AS result',[...owner.auth(),payload.statementId,payload.fromOn]));}catch(cause){throw Error('Reopening seed '+route+': '+JSON.stringify(error)+' database '+cause.code+' '+cause.message,{cause});}}throw Error('Reopening seed '+route+': '+JSON.stringify(error));}return response;};
 const statement=await exerciseAuthenticatedStatementReconciliation({admin,owner:{...owner,epoch},call});
 await writeFile(directory+'/held167-current-statement-approval-proof.json',JSON.stringify(statement,null,2)+'\n');
 const bytes=await readFile('planning/proposals/period_reopening167.sql');
 await sandbox.applyHeldSql(admin,bytes.toString());
 const retirementBytes=await readFile('planning/proposals/period_reopening_retirement167.sql');await sandbox.applyHeldSql(admin,retirementBytes.toString());
 const signatures=['reopen_fictional_accounting_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)','lookup_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)'];
 for(const signature of signatures){
  for(const role of ['crest_web','crest_finance_preview','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,'crest_commands.'+signature])).rows[0].allowed,false);
  await admin.query('GRANT EXECUTE ON FUNCTION crest_commands.'+signature+' TO crest_finance_preview');
 }
 for(const signature of ['lock_fictional_period_reopening_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)','lookup_fictional_period_reopening_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)','retire_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)']){
  for(const role of ['crest_web','crest_finance_preview','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,'crest_commands.'+signature])).rows[0].allowed,false);
  await admin.query('GRANT EXECUTE ON FUNCTION crest_commands.'+signature+' TO crest_finance_preview');
 }
 const period=(await admin.query("SELECT id FROM crest.accounting_periods WHERE business_id=$1 AND starts_on='2026-06-01' AND through_on='2026-06-30'",[owner.business])).rows[0];assert(period);
 const original=(await admin.query('SELECT to_jsonb(r) AS row FROM crest.statement_reconciliations r WHERE business_id=$1 AND statement_id=$2',[owner.business,statement.statementId])).rows[0].row;
 const history=async()=>{
  const out={};
  for(const table of ['financial_events','journal_entries','journal_lines'])out[table]=(await admin.query('SELECT encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text),\'[]\'::jsonb)::text,\'UTF8\')),\'hex\') AS hash FROM crest.'+table+' t WHERE business_id=$1',[owner.business])).rows[0].hash;
  return out;
 };
 const before=await history();
 const appendPriorLock=async()=>tx(admin,async()=>{
  await admin.query('SELECT crest_commands.read_authorized_business_context($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid)',owner.auth());
  await admin.query("SELECT set_config('crest.business_id',$1,true)",[owner.business]);
  const generation=(await admin.query('SELECT (coalesce(max(generation),0)+1)::text AS n FROM crest.accounting_period_locks WHERE business_id=$1 AND period_id=$2',[owner.business,period.id])).rows[0].n;
  assert.equal(BigInt(generation)%2n,1n);
  const op=(await admin.query("SELECT operation_id FROM crest_private.operations WHERE business_id=$1 AND state='committed' AND operation_id NOT IN(SELECT operation_id FROM crest.accounting_period_locks WHERE business_id=$1) ORDER BY created_at LIMIT 1",[owner.business])).rows[0].operation_id;
  await admin.query("INSERT INTO crest.accounting_period_locks(business_id,period_id,generation,state,evidence_ref,created_by,operation_id) VALUES($1,$2,$3,'locked',$4,$5,$6)",[owner.business,period.id,generation,'Synthetic prior lock only; not an authoritative owner close',owner.actor,op]);
  return generation;
 });
 const generation=await appendPriorLock();
 const body=(g=generation)=>({reference:{operationId:randomUUID(),recoveryEpoch:epoch,reopeningId:randomUUID()},periodId:period.id,expectedGeneration:g,reason:'Synthetic owner reopening to correct and review this month'});
 const query=client=>async(sql,args)=>(await client.query(sql,args)).rows[0].result;
 const save=(client,input)=>savePeriodReopening(query(client),owner.auth(),owner.business,epoch,input);
 const lookup=(client,input)=>recoverPeriodReopening(query(client),owner.auth(),owner.business,input.reference);
 const first=body();
 const saved=await tx(finance,()=>save(finance,first));assert.equal(saved.state,'committed');await writeFile(directory+'/held167-period-reopening-response.json',JSON.stringify(saved)+'\n');
 assert.equal(saved.receipt.lockedGeneration,generation);assert.equal(saved.receipt.reopenedGeneration,(BigInt(generation)+1n).toString());
 assert(saved.receipt.invalidatedReconciliations.some(r=>r.reconciliationId===original.id));
 assert.equal(saved.receipt.draftCopies.length,1);assert.equal(saved.receipt.draftCopies[0].priorRevision,'1');assert.equal(saved.receipt.draftCopies[0].newRevision,'2');
 assert.deepEqual(await tx(finance,()=>save(finance,first)),saved);
 await assert.rejects(tx(finance,()=>save(finance,{...first,reason:'Changed body is a conflict'})),error=>error.message==='PERIOD_REOPEN_REVIEW_REQUIRED');
 assert.deepEqual(await tx(finance,()=>query(finance)('SELECT crest_commands.reopen_fictional_accounting_period($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::jsonb) AS result',[...owner.auth(),epoch,JSON.stringify({...first,reason:'Changed body is a conflict'})])),{state:'conflict',reason:'operation'});
 assert.deepEqual(await tx(finance,()=>save(finance,body())),{state:'conflict',reason:'generation'});
 const independent=await sandbox.connect(target);await independent.query('SET ROLE crest_finance_preview');
 try{assert.deepEqual(await tx(independent,()=>lookup(independent,first)),saved);}finally{await independent.end();}
 const currentStatement=await call('statement-reconciliation-current',{statementId:statement.statementId});assert.equal(currentStatement.status,200);assert.equal((await currentStatement.json()).state,'needs_review');
 assert.deepEqual((await admin.query('SELECT to_jsonb(r) AS row FROM crest.statement_reconciliations r WHERE business_id=$1 AND id=$2',[owner.business,original.id])).rows[0].row,original);
 const oldInput=parseReconciliationReview({statementId:statement.statementId,draftRevision:'1',previousReconciliationId:null,openingAllocations:original.plan.openingAllocations,timingEvidence:[]});
 await assert.rejects(tx(finance,()=>finance.query('SELECT crest_commands.review_fictional_statement_reconciliation_v3($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::bigint,$11::uuid,$12::jsonb,$13::jsonb) AS result',[...owner.auth(),oldInput.statementId,oldInput.draftRevision,null,JSON.stringify(oldInput.openingAllocations),'[]'])),error=>error.code==='40001'&&error.message==='STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED');
 const oldReview=await call('statement-reconciliation-review',{review:oldInput});const oldError=await oldReview.json();await writeFile(directory+'/held167-reopening-stale-review-http.json',JSON.stringify({status:oldReview.status,error:oldError})+'\n');assert.equal(oldReview.status,409,JSON.stringify(oldError));assert.equal(oldError.error,'STATEMENT_RECONCILIATION_CURRENT_DRAFT_REQUIRED');
 const nextGeneration=await appendPriorLock(),attempts=[body(nextGeneration),body(nextGeneration)],clients=await Promise.all([sandbox.connect(target),sandbox.connect(target)]);
 let outcomes;
 try{
  for(const client of clients)await client.query('SET ROLE crest_finance_preview');
  outcomes=await Promise.all(clients.map((client,index)=>tx(client,()=>save(client,attempts[index]))));
 }finally{await Promise.all(clients.map(client=>client.end()));}
 assert.equal(outcomes.filter(r=>r.state==='committed').length,1);assert.equal(outcomes.filter(r=>r.state==='conflict'&&r.reason==='generation').length,1);
 const loser=attempts[outcomes.findIndex(r=>r.state==='conflict')];assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.operations WHERE business_id=$1 AND operation_id=$2',[owner.business,loser.reference.operationId])).rows[0].n,0);
 assert.deepEqual(await tx(finance,async()=>{await finance.query("SET LOCAL DateStyle='SQL, DMY'");return lookup(finance,first);}),saved);
 await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business]);
 try{assert.deepEqual(await tx(finance,()=>lookup(finance,first)),saved);await assert.rejects(tx(finance,()=>save(finance,body())),error=>error.code==='P0001'&&error.message==='RECOVERY_REVIEW_REQUIRED');}
 finally{await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[owner.business]);}
 const nextEpoch=randomUUID();await admin.query('UPDATE crest_private.business_recovery_authorities SET active_epoch=$2,version=version+1 WHERE business_id=$1',[owner.business,nextEpoch]);
 assert.deepEqual(await tx(finance,()=>lookup(finance,first)),saved);const absent=body();assert.deepEqual(await tx(finance,()=>lookup(finance,absent)),{state:'review_required'});
 const retire=(client,reference)=>retirePeriodReopening(query(client),owner.auth(),owner.business,nextEpoch,reference,'Synthetic explicit review of an absent interrupted reopening');
 assert.deepEqual(await tx(finance,()=>retire(finance,first.reference)),saved,'a committed original must never be retired');
 const retired=await tx(finance,()=>retire(finance,absent.reference));assert.equal(retired.state,'retired');assert.deepEqual(await tx(finance,()=>retire(finance,absent.reference)),retired);
 const reopened=await sandbox.connect(target);await reopened.query('SET ROLE crest_finance_preview');try{assert.deepEqual(await tx(reopened,()=>lookup(reopened,absent)),retired);}finally{await reopened.end();}
 assert.deepEqual(await tx(finance,()=>lookup(finance,{reference:{...absent.reference,reopeningId:randomUUID()}})),{state:'review_required'});
 const lockedAgain=await appendPriorLock(),reuse={...body(lockedAgain),reference:{operationId:randomUUID(),recoveryEpoch:nextEpoch,reopeningId:absent.reference.reopeningId}};
 const lifecycle=async()=>{const counts={};for(const table of ['crest.accounting_period_reopenings','crest.accounting_period_locks','crest.statement_match_draft_revisions','crest_private.operations','crest_private.audit_events'])counts[table]=(await admin.query('SELECT count(*)::int AS n FROM '+table+' WHERE business_id=$1',[owner.business])).rows[0].n;return counts;};
 const retained=await lifecycle();await assert.rejects(tx(finance,()=>savePeriodReopening(query(finance),owner.auth(),owner.business,nextEpoch,reuse)),error=>error.code==='23514'&&error.message==='PERIOD_REOPEN_RETIRED');assert.deepEqual(await lifecycle(),retained);
 const wrongOperation={...reuse,reference:{...reuse.reference,operationId:absent.reference.operationId}};await assert.rejects(tx(finance,()=>savePeriodReopening(query(finance),owner.auth(),owner.business,nextEpoch,wrongOperation)),error=>error.message==='PERIOD_REOPEN_REVIEW_REQUIRED');assert.deepEqual(await lifecycle(),retained);
 assert.deepEqual(await history(),before);await writeFile(directory+'/held167-period-reopening-retirement-response.json',JSON.stringify(retired)+'\n');
 const sources=await exercisePeriodReopeningSource167({sandbox,target,admin,owner,directory,orderedCustody});
 const proof={sources,retirementCandidateSha256:createHash('sha256').update(retirementBytes).digest('hex'),strictApplicationAdapter:true,committedAbsentRetirement:true,retirementRecoveredAcrossConnections:true,committedOriginalCannotBeRetired:true,retiredIdentityReuseRefused:true,failedReuseRollsBackLocksDraftsOperationsAndAudits:true,candidateSha256:createHash('sha256').update(bytes).digest('hex'),registered:false,genuineInitialStatementApproval:statement.proof,recentAuthenticationBoundBySharedFence:true,nativeStaleAuthenticationProof:false,committedAuditedReopening:true,originalLockEvidenceRetained:true,overlappingStatementNeedsReview:true,originalStatementApprovalUnchanged:true,staleDraftRefused:true,unchangedSelectionsCopied:true,freshConnectionOriginalRecovery:true,originalLookupIndependentOfDateStyle:true,originalLookupWhilePaused:true,newSaveWhilePausedRefused:true,originalLookupAfterEpochRotation:true,absentOlderEpochNeedsReview:true,bodyConflictRefused:true,concurrentConnectionsOneWinner:true,loserHasNoOperation:true,financialHistoryUnchanged:true,recursiveDescendantNativeProof:false,normalRuntimeAdmission:false,normalSourceExportAndRecoveryAdmission:false,authoritativeCloseCommand:false,physicalPhone:false,realUseReady:false};
 await writeFile(directory+'/held167-period-reopening-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
}
