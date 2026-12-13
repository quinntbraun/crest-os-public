// Incident-only source-runtime exclusion. No web route or automatic startup use.
import pg from 'pg';
import {setTimeout as delay} from 'node:timers/promises';
import {recoveryDatabaseEndpoint} from './recovery-database-endpoint.ts';
import {createRecoveryRuntimeFenceHistory,inspectRecoveryRuntimeFenceHistory,readRecoveryRuntimeFenceReceipt} from './recovery-fence-journal.ts';
import type {RecoveryRuntimeFenceReceipt} from './recovery-fence-journal.ts';

export const recoveryRuntimeCapabilities=Object.freeze(['crest_web','crest_finance_preview','crest_export','crest_custody_photo_dispatch','crest_supplier_bill_document_worker','crest_legacy_contact_dispatch','crest_calendar_oauth','crest_calendar_dispatch'] as const);
type Capability=typeof recoveryRuntimeCapabilities[number];
export type RecoveryRuntimeFenceIntent=Readonly<{profile:'crest.recovery-runtime-fence-intent.v1';incidentId:string;operationId:string;pointId:string;authorizationEvidenceSha256:string;database:string;endpoint:string;recordedAt:string;logins:readonly Readonly<{name:string;capability:Capability;oid:number}>[]}>;
type Stage='input'|'identity'|'selection'|'prepared'|'intent'|'disable'|'disable-commit'|'disabled-journal'|'drain'|'drained-journal';
export class RecoveryRuntimeFenceError extends Error{readonly stage:Stage;constructor(stage:Stage){super('RECOVERY_RUNTIME_FENCE_REVIEW_REQUIRED');this.name='RecoveryRuntimeFenceError';this.stage=stage;}}
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/,login=/^crest_[a-z0-9_]{1,57}$/;
function require(value:unknown):asserts value{if(!value)throw Error('REVIEW_REQUIRED');}
const verifiedStates=new WeakMap<object,Readonly<{receipt:RecoveryRuntimeFenceReceipt;logins:RecoveryRuntimeFenceIntent['logins'];knownRuntimeCoverageVerified:boolean}>>();
export function verifiedRecoveryRuntimeFenceState(value:unknown){const result=value&&typeof value==='object'?verifiedStates.get(value):undefined;require(result);return result;}
export function verifiedRecoveryRuntimeFenceCoverage(value:unknown){const result=verifiedRecoveryRuntimeFenceState(value);require(result.knownRuntimeCoverageVerified);return result;}

export async function fenceRecoveryRuntimeLogins(input:Readonly<{client:pg.Client;expectedDatabase:string;incidentId:string;operationId:string;pointId:string;authorizationEvidenceSha256:string;journalDirectory:string;logins:readonly Readonly<{name:string;capability:Capability}>[]}>,external:AbortSignal){
 let stage:Stage='input',transaction=false,history:Awaited<ReturnType<typeof createRecoveryRuntimeFenceHistory>>|undefined;
 const client=input.client,signal=AbortSignal.any([external,AbortSignal.timeout(60000)]),abort=()=>{if(client instanceof pg.Client)void client.end().catch(()=>{});};signal.addEventListener('abort',abort,{once:true});
 try{
  signal.throwIfAborted();require(client instanceof pg.Client&&uuid.test(input.incidentId)&&uuid.test(input.operationId)&&uuid.test(input.pointId)&&/^[a-f0-9]{64}$/.test(input.authorizationEvidenceSha256)&&typeof input.expectedDatabase==='string'&&input.expectedDatabase.length>0&&input.expectedDatabase.length<=63&&!/[\p{Cc}\p{Cf}]/u.test(input.expectedDatabase));
  require(Array.isArray(input.logins)&&input.logins.length>0&&input.logins.length<=64);
  const selected=Object.freeze(input.logins.map(row=>{require(row&&Object.keys(row).sort().join(',')==='capability,name'&&typeof row.name==='string'&&login.test(row.name)&&recoveryRuntimeCapabilities.includes(row.capability)&&!recoveryRuntimeCapabilities.some(role=>role===row.name));return Object.freeze({name:row.name,capability:row.capability});}).sort((a,b)=>a.name.localeCompare(b.name)));
  require(new Set(selected.map(row=>row.name)).size===selected.length);
  const configuration=Object.freeze({expectedDatabase:input.expectedDatabase,incidentId:input.incidentId,operationId:input.operationId,pointId:input.pointId,authorizationEvidenceSha256:input.authorizationEvidenceSha256,journalDirectory:input.journalDirectory});
  stage='identity';await client.query('SET search_path=pg_catalog');const identity=(await client.query('SELECT current_database() AS database,current_user=session_user AND rolsuper AS administrator,session_user::text AS principal FROM pg_catalog.pg_roles WHERE rolname=current_user')).rows[0];require(identity?.administrator===true&&identity.database===configuration.expectedDatabase&&!selected.some(row=>row.name===identity.principal));
  const endpoint=await recoveryDatabaseEndpoint(client,sql=>client.query(sql));
  await client.query('BEGIN');transaction=true;await client.query("SET LOCAL statement_timeout='5s'");await client.query("SET LOCAL lock_timeout='3s'");stage='selection';
  const names=selected.map(row=>row.name),roles=(await client.query(`SELECT r.oid,r.rolname,r.rolcanlogin,r.rolsuper,r.rolinherit,r.rolcreaterole,r.rolcreatedb,r.rolreplication,r.rolbypassrls,r.rolconfig,
   (SELECT count(*)::int FROM pg_auth_members m WHERE m.member=r.oid) AS memberships,
   EXISTS(SELECT 1 FROM pg_shdepend d WHERE d.refclassid='pg_authid'::regclass AND d.refobjid=r.oid AND d.deptype='o') AS owns_objects
   FROM pg_roles r WHERE r.rolname=ANY($1::text[]) ORDER BY r.rolname`,[names])).rows;require(roles.length===selected.length);
  for(const planned of selected){const role=roles.find(row=>row.rolname===planned.name);require(role&&role.rolcanlogin&&!role.rolsuper&&!role.rolinherit&&!role.rolcreaterole&&!role.rolcreatedb&&!role.rolreplication&&!role.rolbypassrls&&role.rolconfig===null&&role.memberships===1&&!role.owns_objects);
   const binding=(await client.query(`SELECT target.rolname,NOT(target.rolcanlogin OR target.rolsuper OR target.rolinherit OR target.rolcreaterole OR target.rolcreatedb OR target.rolreplication OR target.rolbypassrls) AND target.rolconfig IS NULL AND NOT m.admin_option AND NOT m.inherit_option AND m.set_option AND NOT EXISTS(SELECT 1 FROM pg_auth_members parent WHERE parent.member=target.oid) AS allowed FROM pg_auth_members m JOIN pg_roles target ON target.oid=m.roleid WHERE m.member=$1`,[role.oid])).rows;require(binding.length===1&&binding[0].rolname===planned.capability&&binding[0].allowed===true);
  }
  const preparedOwners=[...new Set([...names,...selected.map(row=>row.capability)])];
  async function noPrepared(){require((await client.query('SELECT count(*)::int AS n FROM pg_prepared_xacts WHERE owner=ANY($1::text[])',[preparedOwners])).rows[0]?.n===0);}
  stage='prepared';await noPrepared();
  const intent:RecoveryRuntimeFenceIntent=Object.freeze({profile:'crest.recovery-runtime-fence-intent.v1',incidentId:configuration.incidentId,operationId:configuration.operationId,pointId:configuration.pointId,authorizationEvidenceSha256:configuration.authorizationEvidenceSha256,database:configuration.expectedDatabase,endpoint,recordedAt:new Date().toISOString(),logins:Object.freeze(selected.map(row=>Object.freeze({...row,oid:roles.find(role=>role.rolname===row.name).oid as number})))});
  stage='intent';history=await createRecoveryRuntimeFenceHistory(configuration.journalDirectory,intent,signal);signal.throwIfAborted();stage='disable';
  for(const role of intent.logins){signal.throwIfAborted();await client.query('ALTER ROLE "'+role.name+'" NOLOGIN');const current=(await client.query('SELECT oid,rolcanlogin FROM pg_roles WHERE rolname=$1',[role.name])).rows[0];require(current?.oid===role.oid&&current.rolcanlogin===false);}
  stage='disable-commit';signal.throwIfAborted();await client.query('COMMIT');transaction=false;
  stage='disabled-journal';await history.recordDisabled(signal);
  // NOLOGIN must be committed before terminating sessions, so old passwords
  // cannot reconnect between termination and the credential fence.
  stage='prepared';await noPrepared();stage='drain';const oids=intent.logins.map(row=>row.oid),backends=(await client.query('SELECT pid,backend_type FROM pg_stat_activity WHERE usesysid=ANY($1::oid[])',[oids])).rows;require(backends.length<=1000&&backends.every(row=>row.backend_type==='client backend'));
  for(const row of backends){signal.throwIfAborted();require((await client.query('SELECT pg_terminate_backend($1) AS signalled',[row.pid])).rows[0]?.signalled===true);}
  const deadline=Date.now()+10000;let remaining=1;while(Date.now()<deadline){signal.throwIfAborted();remaining=(await client.query('SELECT count(*)::int AS n FROM pg_stat_activity WHERE usesysid=ANY($1::oid[])',[oids])).rows[0].n;if(remaining===0)break;await delay(100,undefined,{signal});}require(remaining===0);await noPrepared();
  require((await client.query('SELECT count(*)::int AS n FROM pg_roles WHERE oid=ANY($1::oid[]) AND NOT rolcanlogin',[oids])).rows[0]?.n===intent.logins.length);
  stage='drained-journal';await history.recordDrained(signal);
  const receipt=history.receipt();await inspectRecoveryRuntimeFenceHistory(configuration.journalDirectory,receipt,signal);
  const evidence=Object.freeze({profile:'crest.recovery-runtime-fence.v1' as const,incidentId:intent.incidentId,operationId:intent.operationId,pointId:intent.pointId,database:intent.database,endpoint,selectedLoginCount:intent.logins.length,terminatedConnectionCount:backends.length,selectedLoginsDisabled:true as const,selectedConnectionsDrained:true as const,allRuntimeCredentialsFenced:false as const,providerSessionsRevoked:false as const,ownerAuthorizationVerified:false as const,independentCustodyVerified:false as const,reopenAuthorized:false as const}),result=Object.freeze({forRecoveryTools:()=>evidence,forStatusReceipt:()=>receipt,toJSON():never{throw new RecoveryRuntimeFenceError('selection');}});verifiedStates.set(result,Object.freeze({receipt,logins:intent.logins,knownRuntimeCoverageVerified:false}));return result;
 }catch{throw new RecoveryRuntimeFenceError(stage);}finally{signal.removeEventListener('abort',abort);if(client instanceof pg.Client){if(transaction)await client.query('ROLLBACK').catch(()=>{});await client.end().catch(()=>{});}await history?.close();}
}

// Recheck saved, externally pinned Linux history against the live source. This
// observes selected identities only; it neither mutates nor authorizes reopen.
type StateInput=Readonly<{client:pg.Client;journalDirectory:string;receipt:unknown}>;
export async function verifyRecoveryRuntimeFenceState(input:StateInput,external:AbortSignal){return verifyRuntimeState(input,external,false);}
export async function verifyRecoveryRuntimeFenceCoverage(input:StateInput,external:AbortSignal){return verifyRuntimeState(input,external,true);}
async function verifyRuntimeState(input:StateInput,external:AbortSignal,coverageRequired:boolean){
 const client=input.client,signal=AbortSignal.any([external,AbortSignal.timeout(30000)]);let stage:'receipt'|'journal'|'identity'|'roles'|'drain'|'coverage'|'recheck'='receipt';const abort=()=>{if(client instanceof pg.Client)void client.end().catch(()=>{});};signal.addEventListener('abort',abort,{once:true});
 try{
  signal.throwIfAborted();require(client instanceof pg.Client);const receipt=readRecoveryRuntimeFenceReceipt(input.receipt),journalDirectory=input.journalDirectory;
  stage='journal';const saved=await inspectRecoveryRuntimeFenceHistory(journalDirectory,receipt,signal);
  stage='identity';await client.query('SET search_path=pg_catalog');const identity=(await client.query('SELECT current_database() AS database,current_user=session_user AND rolsuper AS administrator,session_user::text AS principal FROM pg_roles WHERE rolname=current_user')).rows[0];require(identity?.administrator===true&&identity.database===receipt.database&&!saved.intent.logins.some(row=>row.name===identity.principal)&&await recoveryDatabaseEndpoint(client,sql=>client.query(sql))===receipt.endpoint);
  const names=saved.intent.logins.map(row=>row.name),oids=saved.intent.logins.map(row=>row.oid);
  async function roles(){const rows=(await client.query('SELECT oid,rolname,rolcanlogin,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolreplication,rolbypassrls,rolconfig FROM pg_roles WHERE rolname=ANY($1::text[])',[names])).rows;require(rows.length===names.length);for(const planned of saved.intent.logins){const row=rows.find(value=>value.rolname===planned.name);require(row&&row.oid===planned.oid&&!row.rolcanlogin&&!row.rolsuper&&!row.rolinherit&&!row.rolcreaterole&&!row.rolcreatedb&&!row.rolreplication&&!row.rolbypassrls&&row.rolconfig===null);const memberships=(await client.query('SELECT target.rolname,NOT(target.rolcanlogin OR target.rolsuper OR target.rolinherit OR target.rolcreaterole OR target.rolcreatedb OR target.rolreplication OR target.rolbypassrls) AND target.rolconfig IS NULL AND NOT m.admin_option AND NOT m.inherit_option AND m.set_option AND NOT EXISTS(SELECT 1 FROM pg_auth_members parent WHERE parent.member=target.oid) AS allowed FROM pg_auth_members m JOIN pg_roles target ON target.oid=m.roleid WHERE m.member=$1',[planned.oid])).rows;require(memberships.length===1&&memberships[0].rolname===planned.capability&&memberships[0].allowed===true);}}
  const preparedOwners=[...new Set([...names,...saved.intent.logins.map(row=>row.capability)])];
  async function drained(){require((await client.query('SELECT (SELECT count(*) FROM pg_stat_activity WHERE usesysid=ANY($1::oid[]))=0 AND (SELECT count(*) FROM pg_prepared_xacts WHERE owner=ANY($2::text[]))=0 AS closed',[oids,preparedOwners])).rows[0]?.closed===true);}
  async function coverage(){
   require((await client.query('SELECT count(*)::int AS n FROM pg_prepared_xacts WHERE owner=ANY($1::text[])',[recoveryRuntimeCapabilities])).rows[0]?.n===0);
   const capabilities=(await client.query('SELECT r.oid,r.rolcanlogin,r.rolsuper,r.rolinherit,r.rolcreaterole,r.rolcreatedb,r.rolreplication,r.rolbypassrls,r.rolconfig,EXISTS(SELECT 1 FROM pg_auth_members p WHERE p.member=r.oid) AS inherited,EXISTS(SELECT 1 FROM pg_stat_activity a WHERE a.usesysid=r.oid) AS connected FROM pg_roles r WHERE r.rolname=ANY($1::text[])',[recoveryRuntimeCapabilities])).rows;
   for(const role of capabilities)require(!role.rolcanlogin&&!role.rolsuper&&!role.rolinherit&&!role.rolcreaterole&&!role.rolcreatedb&&!role.rolreplication&&!role.rolbypassrls&&role.rolconfig===null&&!role.inherited&&!role.connected);
   const rows=(await client.query(`SELECT r.oid,r.rolname,cap.rolname AS capability,r.rolcanlogin,r.rolsuper,r.rolinherit,r.rolcreaterole,r.rolcreatedb,r.rolreplication,r.rolbypassrls,r.rolconfig,
    (SELECT count(*)::int FROM pg_auth_members parent WHERE parent.member=r.oid) AS memberships,
    EXISTS(SELECT 1 FROM pg_auth_members child WHERE child.roleid=r.oid) AS delegated,
    EXISTS(SELECT 1 FROM pg_stat_activity a WHERE a.usesysid=r.oid) AS connected,
    EXISTS(SELECT 1 FROM pg_prepared_xacts p WHERE p.owner=r.rolname) AS prepared,
    EXISTS(SELECT 1 FROM pg_shdepend d WHERE d.refclassid='pg_authid'::regclass AND d.refobjid=r.oid AND d.deptype='o') AS owns_objects,
    NOT(cap.rolcanlogin OR cap.rolsuper OR cap.rolinherit OR cap.rolcreaterole OR cap.rolcreatedb OR cap.rolreplication OR cap.rolbypassrls) AND cap.rolconfig IS NULL AND NOT EXISTS(SELECT 1 FROM pg_auth_members parent WHERE parent.member=cap.oid) AND NOT m.admin_option AND NOT m.inherit_option AND m.set_option AS allowed
    FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member JOIN pg_roles cap ON cap.oid=m.roleid WHERE cap.rolname=ANY($1::text[]) ORDER BY r.rolname COLLATE "C",cap.rolname COLLATE "C" LIMIT 4097`,[recoveryRuntimeCapabilities])).rows;
   require(rows.length>=names.length&&rows.length<=4096);const found=new Set<number>();for(const row of rows){require(Number.isSafeInteger(row.oid)&&!found.has(row.oid)&&typeof row.rolname==='string'&&login.test(row.rolname)&&!row.rolcanlogin&&!row.rolsuper&&!row.rolinherit&&!row.rolcreaterole&&!row.rolcreatedb&&!row.rolreplication&&!row.rolbypassrls&&row.rolconfig===null&&row.memberships===1&&!row.delegated&&!row.connected&&!row.prepared&&!row.owns_objects&&row.allowed===true);found.add(row.oid);}
   for(const planned of saved.intent.logins)require(rows.some(row=>row.oid===planned.oid&&row.rolname===planned.name&&row.capability===planned.capability));return rows.length;
  }
  stage='roles';await roles();stage='drain';await drained();let coveredCount:number|undefined;if(coverageRequired){stage='coverage';coveredCount=await coverage();}stage='recheck';await inspectRecoveryRuntimeFenceHistory(journalDirectory,receipt,signal);require(await recoveryDatabaseEndpoint(client,sql=>client.query(sql))===receipt.endpoint);await roles();await drained();if(coverageRequired){stage='coverage';coveredCount=await coverage();}signal.throwIfAborted();
  const evidence=Object.freeze({profile:coverageRequired?'crest.recovery-runtime-fence-coverage.v1' as const:'crest.recovery-runtime-fence-state.v1' as const,selectedLoginCount:names.length,...(coverageRequired?{knownRuntimeCoverageVerified:true as const,knownRuntimeMemberCount:coveredCount,allKnownRuntimeLoginsDisabled:true as const,allKnownRuntimeConnectionsDrained:true as const}:{}),journalFingerprintsVerified:true as const,selectedRoleIdentitiesVerified:true as const,selectedLoginsDisabled:true as const,selectedConnectionsDrained:true as const,stateVerifiedAt:new Date().toISOString(),allRuntimeCredentialsFenced:false as const,providerSessionsRevoked:false as const,ownerAuthorizationVerified:false as const,independentCustodyVerified:false as const,reopenAuthorized:false as const}),result=Object.freeze({forRecoveryTools:()=>evidence,forStatusReceipt:()=>receipt,toJSON():never{throw Error('RECOVERY_RUNTIME_FENCE_STATE_PRIVATE');}});verifiedStates.set(result,Object.freeze({receipt,logins:saved.intent.logins,knownRuntimeCoverageVerified:coverageRequired}));return result;
 }catch{
  throw Object.assign(Error('RECOVERY_RUNTIME_FENCE_STATE_REVIEW_REQUIRED'),{stage});
 }finally{signal.removeEventListener('abort',abort);if(client instanceof pg.Client)await client.end().catch(()=>{});}
}
