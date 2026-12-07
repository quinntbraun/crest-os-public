import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import pg from 'pg';
import {migrationTestTarget} from '../../src/tooling/migration-coordinator.ts';
import {createLiveProviderSessionLookup,ProviderSessionLookupError} from '../../src/security/provider-session-db.ts';

export async function checkBoundProviderReader(admin,url,grantAdministrator=admin){
 migrationTestTarget('test',url);assert.equal(process.env.CREST_ENV,'test');
 const subject=randomUUID(),other=randomUUID(),session=randomUUID(),login='provider_candidate_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
 let ownedLogin=false,ownedUsers=false,ownedSession=false,raw;
 try{
  assert.equal((await admin.query("SELECT has_schema_privilege('crest_auth_reader','auth','USAGE') AS allowed")).rows[0].allowed,false);
  await admin.query(`CREATE ROLE "${login}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);ownedLogin=true;
  await admin.query(`GRANT crest_web TO "${login}" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE`);
  await admin.query("INSERT INTO auth.users(id,email,aud,role) VALUES($1,'candidate-one@example.invalid','authenticated','authenticated'),($2,'candidate-two@example.invalid','authenticated','authenticated')",[subject,other]);ownedUsers=true;
  await admin.query("INSERT INTO auth.sessions(id,user_id,aal,not_after,created_at,updated_at) VALUES($1,$2,'aal2',clock_timestamp()+interval '1 hour',clock_timestamp(),clock_timestamp())",[session,subject]);
  ownedSession=true;
  const u=new URL(url);u.username=login;u.password=password;const lookup=createLiveProviderSessionLookup({connectionString:u.toString(),environment:'test'}),signal=()=>new AbortController().signal;
  assert.equal(await lookup(subject,session,signal()),true);
  assert.equal(await lookup(other,session,signal()),false);
  assert.equal(await lookup(subject,randomUUID(),signal()),false);
  await admin.query("UPDATE auth.sessions SET aal='aal1' WHERE id=$1",[session]);assert.equal(await lookup(subject,session,signal()),false);
  await admin.query("UPDATE auth.sessions SET aal='aal2',not_after=clock_timestamp()-interval '1 second' WHERE id=$1",[session]);assert.equal(await lookup(subject,session,signal()),false);
  await admin.query("UPDATE auth.sessions SET not_after='infinity' WHERE id=$1",[session]);assert.equal(await lookup(subject,session,signal()),false);
  await admin.query('UPDATE auth.sessions SET not_after=NULL WHERE id=$1',[session]);assert.equal(await lookup(subject,session,signal()),true);
  // Column grants retain their actual grantor. A superuser's ordinary REVOKE
  // can select a different grantor and leave the intended negative case intact.
  await grantAdministrator.query('REVOKE SELECT(id) ON auth.sessions FROM crest_auth_reader');
  try{assert.equal((await admin.query("SELECT has_column_privilege('crest_auth_reader','auth.sessions','id','SELECT') AS allowed")).rows[0].allowed,false);await assert.rejects(lookup(subject,session,signal()),error=>error instanceof ProviderSessionLookupError);}finally{await grantAdministrator.query('GRANT SELECT(id) ON auth.sessions TO crest_auth_reader');}
  await grantAdministrator.query('DROP POLICY crest_auth_reader_sessions ON auth.sessions');
  try{assert.equal(await lookup(subject,session,signal()),false);}finally{await grantAdministrator.query('CREATE POLICY crest_auth_reader_sessions ON auth.sessions FOR SELECT TO crest_auth_reader USING(true)');}
  raw=new pg.Client({connectionString:u.toString(),options:'-c role=crest_web'});await raw.connect();
  await assert.rejects(raw.query('SELECT * FROM auth.sessions'),{code:'42501'});
  await raw.query('BEGIN ISOLATION LEVEL REPEATABLE READ');await assert.rejects(raw.query('SELECT crest_commands.provider_session_is_live($1,$2)',[subject,session]),{code:'25001'});await raw.query('ROLLBACK');
  await admin.query('DELETE FROM auth.sessions WHERE id=$1',[session]);ownedSession=false;assert.equal(await lookup(subject,session,signal()),false);
  return {officialAuthSchema:true,existingLiveProviderAdapter:true,actualRestrictedLogin:true,readerAuthNamespaceUsage:false,liveExactSessionAccepted:true,foreignMissingExpiredInfiniteAal1DeletedRejected:true,missingColumnGrantAndRlsPolicyRejected:true,rawSessionReadDenied:true,staleIsolationRejected:true};
 }finally{
  await raw?.end().catch(()=>{});
  if(ownedSession)await admin.query('DELETE FROM auth.sessions WHERE id=$1',[session]);
  if(ownedUsers)await admin.query('DELETE FROM auth.users WHERE id=ANY($1::uuid[])',[[subject,other]]);
  if(ownedLogin)await admin.query(`DROP ROLE "${login}"`);
 }
}
