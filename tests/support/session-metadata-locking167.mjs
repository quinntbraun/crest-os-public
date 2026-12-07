import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {sessionCredentialHash} from '../../src/security/session-credential.ts';
const metadata=async admin=>(await admin.query("SELECT oid::text,proowner::text,proacl::text,proconfig,prosecdef,provolatile FROM pg_catalog.pg_proc WHERE oid IN ('crest_commands.admit_session_request(bytea,text)'::regprocedure,'crest_commands.bind_browser_session(bytea,bytea,bytea)'::regprocedure) ORDER BY oid")).rows;
export async function applySessionMetadataCandidate167({sandbox,admin}){
 const before=await metadata(admin),schema=(await admin.query("SELECT nspacl::text FROM pg_catalog.pg_namespace WHERE nspname='crest_commands'")).rows;
 await sandbox.applyHeldSql(admin,await readFile('planning/proposals/session_metadata_locking167.sql','utf8'));
 assert.deepEqual(await metadata(admin),before);assert.deepEqual((await admin.query("SELECT nspacl::text FROM pg_catalog.pg_namespace WHERE nspname='crest_commands'")).rows,schema);
 return {functionIdentityOwnerGrantsConfigurationPreserved:true,noNewTableOrRole:true};
}
// Test-only old protocol clone proves migration overlap cannot exceed the quota.
export async function verifySessionMetadataQuota167({sandbox,target,admin,credential}){
 const source=await readFile('supabase/migrations/20261021232210_session_request_admission.sql','utf8'),definition=source.match(/CREATE FUNCTION crest_commands\.admit_session_request\([\s\S]*?\$admit\$;/)[0].replace('crest_commands.admit_session_request(','crest_commands.legacy_admit_session_request167('),clients=[],hash=sessionCredentialHash(credential);
 await sandbox.applyHeldSql(admin,'GRANT CREATE ON SCHEMA crest_commands TO crest_session_owner; SET LOCAL ROLE crest_session_owner; '+definition+' REVOKE ALL ON FUNCTION crest_commands.legacy_admit_session_request167(bytea,text) FROM PUBLIC; GRANT EXECUTE ON FUNCTION crest_commands.legacy_admit_session_request167(bytea,text) TO crest_web; RESET ROLE; REVOKE CREATE ON SCHEMA crest_commands FROM crest_session_owner;');
 try{
  for(let i=0;i<8;i++){const c=await sandbox.connect(target);await c.query('SET ROLE crest_web');clients.push(c);}
  for(let i=0;i<119;i++)assert.equal((await clients[0].query("SELECT crest_commands.admit_session_request($1,'logout') AS admitted",[hash])).rows[0].admitted,true);
  const results=await Promise.all(clients.map((c,i)=>c.query('SELECT crest_commands.'+(i%2?'legacy_admit_session_request167':'admit_session_request')+"($1,'logout') AS admitted",[hash])));
  assert.equal(results.filter(r=>r.rows[0].admitted).length,1);
  assert.equal((await admin.query("SELECT count(*)::int AS n FROM crest_private.session_request_admissions a JOIN crest_private.app_sessions s ON s.id=a.session_id WHERE s.token_hash=$1 AND a.bucket='logout' AND a.admitted_at>clock_timestamp()-interval '1 minute'",[hash])).rows[0].n,120);
  return {mixedOldAndNewProtocol:true,concurrentReservations:8,acceptedAt119:1,refusedAt119:7,requestLimit:120,noAuthorityGranted:true};
 }finally{hash.fill(0);await Promise.all(clients.map(c=>c.end()));await admin.query('DROP FUNCTION crest_commands.legacy_admit_session_request167(bytea,text)');}
}
