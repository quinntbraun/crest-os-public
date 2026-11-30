import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
export async function exerciseClosingMutationBarrier168({sandbox,target,admin,owner}){
 const closing=await sandbox.connect(target),writer=await sandbox.connect(target),provider=randomUUID(),session=randomUUID(),hash=randomBytes(32),auth=owner.auth();let pending;
 try{
  await admin.query("INSERT INTO auth.sessions(id,user_id,aal,created_at,updated_at) VALUES($1,$2,'aal2',clock_timestamp(),clock_timestamp())",[provider,auth[4]]);
  await admin.query("WITH observed AS MATERIALIZED(SELECT clock_timestamp()-interval '1 second' AS stamp) INSERT INTO crest_private.app_sessions(id,actor_id,provider_session_id,token_hash,issued_security_epoch,created_at,authenticated_at,last_active_at,expires_at,trusted,provider_token_ciphertext,key_id,created_by,updated_by) SELECT $1,id,$3,$4,current_security_epoch,stamp,stamp,stamp,stamp+interval '12 hours',false,$5,'synthetic',id,id FROM crest_private.actors CROSS JOIN observed WHERE id=$2",[session,owner.actor,provider,hash,randomBytes(32)]);
  const other=[hash,session,auth[2],auth[3],auth[4],provider,auth[6],auth[7]];await closing.query('SET ROLE crest_finance_preview');await writer.query('SET ROLE crest_web');
  const closingPid=(await closing.query('SELECT pg_backend_pid() AS pid')).rows[0].pid,writerPid=(await writer.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  const closeFence=()=>closing.query('SELECT crest_commands.lock_fictional_period_closing_save_v168($1,$2,$3,$4,$5,$6,$7,$8,$9) AS result',[...auth,owner.epoch]);
  const ordinary=()=>writer.query("SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'crm.manage',false) AS result",[...other,owner.epoch]);
  async function blocked(waiter,holder){const until=Date.now()+3000;while(Date.now()<until){if((await admin.query('SELECT $1::integer=ANY(pg_blocking_pids($2::integer)) AS blocked',[holder,waiter])).rows[0].blocked)return;await delay(20);}throw Error('CLOSING_MUTATION_BARRIER_WAIT_REQUIRED');}
  await closing.query('BEGIN');await closeFence();await writer.query('BEGIN');pending=ordinary();await blocked(writerPid,closingPid);await closing.query('COMMIT');assert.equal((await pending).rows[0].result.businessId,owner.business);pending=null;await writer.query('ROLLBACK');
  await writer.query('BEGIN');await ordinary();await closing.query('BEGIN');pending=closeFence();await blocked(closingPid,writerPid);await writer.query('COMMIT');assert.equal((await pending).rows[0].result.businessId,owner.business);pending=null;await closing.query('ROLLBACK');
  const signature='crest_commands.lock_period_closing_mutation_authority_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean)';for(const role of ['crest_web','crest_finance_preview','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);
  assert.equal((await admin.query("SELECT encode(sha256(convert_to(pg_get_functiondef('crest_commands.lock_mutation_authority(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean)'::regprocedure),'UTF8')),'hex') AS sha")).rows[0].sha,'65c9d9b3b95c652900bba8a812d32eb63c36b6b9484b95bfb512542729309916');
  return {separateAuthenticatedSessions:true,closeBlocksOrdinaryMutation:true,closeWaitsForEarlierOrdinaryMutation:true,releaseResumesWaitingCommand:true,sharedAuthorityFunctionUnchanged:true,noNormalBarrierExecuteGrants:true,normalRuntimeEnabled:false};
 }finally{await closing.query('ROLLBACK').catch(()=>{});await writer.query('ROLLBACK').catch(()=>{});await pending?.catch(()=>{});hash.fill(0);await closing.end();await writer.end();}
}
