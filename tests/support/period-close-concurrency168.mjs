import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {savePeriodClosing,recoverPeriodClosing} from '../../src/bookkeeping/period-closing-command.ts';
export async function racePeriodClosing168({sandbox,target,admin,finance,owner,body,binding}){
 const alternate=await sandbox.connect(target),provider=randomUUID(),session=randomUUID(),hash=randomBytes(32),auth=owner.auth();
 await admin.query("INSERT INTO auth.sessions(id,user_id,aal,created_at,updated_at) VALUES($1,$2,'aal2',clock_timestamp(),clock_timestamp())",[provider,auth[4]]);
 await admin.query("WITH observed AS MATERIALIZED(SELECT clock_timestamp()-interval '1 second' AS stamp) INSERT INTO crest_private.app_sessions(id,actor_id,provider_session_id,token_hash,issued_security_epoch,created_at,authenticated_at,last_active_at,expires_at,trusted,provider_token_ciphertext,key_id,created_by,updated_by) SELECT $1,id,$3,$4,current_security_epoch,stamp,stamp,stamp,stamp+interval '12 hours',false,$5,'synthetic',id,id FROM crest_private.actors CROSS JOIN observed WHERE id=$2",[session,owner.actor,provider,hash,randomBytes(32)]);
 const secondAuth=[hash,session,auth[2],auth[3],auth[4],provider,auth[6],auth[7]],attempts=[body,{...body,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,closingId:randomUUID()}}];
 try{
  await alternate.query('SET ROLE crest_finance_preview');const results=await Promise.all([finance,alternate].map(async(client,index)=>{await client.query('BEGIN');try{const result=await savePeriodClosing(async(sql,args)=>(await client.query(sql,args)).rows[0].result,index===0?owner.auth():secondAuth,owner.business,owner.epoch,attempts[index],binding);assert.equal((await client.query('SELECT 1 AS ready')).rows[0].ready,1);await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}));
  assert.equal(results.filter(result=>result.state==='committed').length,1);assert.equal(results.filter(result=>result.state==='conflict'&&result.reason==='generation').length,1);const winner=results.findIndex(result=>result.state==='committed'),loser=1-winner;
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.accounting_period_closes WHERE business_id=$1',[owner.business])).rows[0].n,1);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.operations WHERE business_id=$1 AND operation_id=$2',[owner.business,attempts[loser].reference.operationId])).rows[0].n,0);
  assert.deepEqual(await recoverPeriodClosing(async(sql,args)=>(await finance.query(sql,args)).rows[0].result,owner.auth(),owner.business,attempts[loser].reference),{state:'absent'});
  return{body:attempts[winner],closed:results[winner],proof:{separateSessionsRaceVerified:true,exactlyOneCloseWinner:true,loserReturnsGenerationConflict:true,losingTransactionRemainsUsable:true,losingOperationNotReserved:true}};
 }finally{hash.fill(0);await alternate.end();}
}
