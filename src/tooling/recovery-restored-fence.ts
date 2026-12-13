import {verifiedOwnerMoneyRestoredComparison} from './owner-money-restored-comparison.ts';
import {verifiedOwnerOpeningRestoredComparison} from './owner-opening-restored-comparison.ts';
import {verifiedOwnerFundingRestoredComparison} from './owner-funding-restored-comparison.ts';
import {verifiedPeriodClosing168RestoredComparison} from './period-closing-restored-database.ts';
// Privileged isolated-recovery primitive. Never exposed to the app or a worker.
// The caller owns incident authorization, external journal durability, isolation,
// provider revocation and credential fencing. This primitive only DISABLES writes.
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {verifiedRecoveryDatabaseComparison} from './recovery-restored-database.ts';
import {recoveryFinanceProofMatches} from './recovery-restored-finance.ts';
import {recoveryDatabaseEndpoint} from './recovery-database-endpoint.ts';
import {isDeepStrictEqual} from 'node:util';
import {withRecoveryBackupLease} from './recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from './recovery-backup-reader.ts';
import {captureRecoveryDatabaseInventory} from './recovery-database-inventory.ts';
import {captureRecoverySchemaCatalog} from './recovery-schema-catalog.ts';
import {captureRecoveryRoutineCatalog} from './recovery-routine-catalog.ts';
import {recoveryCanonicalSourceProfile} from './recovery-source-profile.ts';
import {schemaMigrationLock} from '../security/schema-migration-lock.ts';
import {verifiedOwnerCustodyRestoredComparison} from './owner-custody-restored-comparison.ts';

type Stage='proof'|'destination'|'lock'|'canonical'|'intent'|'changes'|'commit'|'committed-journal';
export class RecoveryRestoredFenceError extends Error{
 readonly stage:Stage;
 constructor(stage:Stage){super('RECOVERY_RESTORED_FENCE_REVIEW_REQUIRED');this.name='RecoveryRestoredFenceError';this.stage=stage;}
}
type Authority=Readonly<{businessId:string;previousEpoch:string;newEpoch:string;previousVersion:string}>;
export type RecoveryFenceIntent=Readonly<{profile:'crest.restored-write-fence.v1';incidentId:string;operationId:string;pointId:string;endpoint:string;authorities:readonly Authority[];ownerCount:number;sessionCount:number}>;
type Journal=Readonly<{
 // Must persist outside the restored database BEFORE returning. No automatic retry.
 recordIntent:(intent:RecoveryFenceIntent,signal:AbortSignal)=>Promise<void>;
 recordCommitted:(identity:Readonly<{incidentId:string;operationId:string;pointId:string}>,signal:AbortSignal)=>Promise<void>;
}>;
function require(value:unknown):asserts value{if(!value)throw Error('REVIEW_REQUIRED');}
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
type ClosingFence=Readonly<{comparison:ReturnType<typeof verifiedPeriodClosing168RestoredComparison>;incidentId:string;operationId:string;authorities:readonly Authority[];ownerCount:number}>;
const closingFences=new WeakMap<object,ClosingFence>();
// A completed mutation and acknowledged external journal are required. Public
// summaries (including genuine summaries) cannot recreate this capability.
export function verifiedPeriodClosing168TargetFence(value:unknown){const result=value&&typeof value==='object'?closingFences.get(value):undefined;require(result);return result;}

type FenceInput=Readonly<{comparison:unknown;financialProof:unknown;client:pg.Client;catalogClient:pg.Client;incidentId:string;operationId:string;journal:Journal}>;
export async function fenceRestoredDatabase(input:FenceInput,external:AbortSignal){return runFence(input,external,false);}
// Separately branded, pinned held-cohort path; can only close writes. Never
// accepted by the normal recovery command or used as a release/reopen proof.
export async function fenceOwnerCustodyCandidateDatabase(input:Omit<FenceInput,'financialProof'>,external:AbortSignal){return runFence({...input,financialProof:undefined},external,'ownerCustody');}
export async function fenceOwnerFundingCandidateDatabase(input:Omit<FenceInput,'financialProof'>,external:AbortSignal){return runFence({...input,financialProof:undefined},external,'ownerFunding');}
export async function fenceOwnerOpeningCandidateDatabase(input:Omit<FenceInput,'financialProof'>,external:AbortSignal){return runFence({...input,financialProof:undefined},external,'ownerOpening');}
// Snapshot-bound observed closing catalogs are not a registered baseline.
// This separately branded path can only invalidate sessions and close writes.
export async function fencePeriodClosing168CandidateDatabase(input:Omit<FenceInput,'financialProof'>,external:AbortSignal){return runFence({...input,financialProof:undefined},external,'periodClosing168');}
async function runFence(input:FenceInput,external:AbortSignal,candidate:false|'ownerCustody'|'ownerFunding'|'ownerOpening'|'ownerMoney'|'periodClosing168'){
 let stage:Stage='proof',transaction=false;const client=input.client,signal=AbortSignal.any([external,AbortSignal.timeout(900000)]);
 const abort=()=>{if(client instanceof pg.Client)void client.end().catch(()=>{});};signal.addEventListener('abort',abort,{once:true});
 try{
  signal.throwIfAborted();require(client instanceof pg.Client&&input.catalogClient instanceof pg.Client&&client!==input.catalogClient&&uuid.test(input.incidentId)&&uuid.test(input.operationId));
  if(!candidate)require(recoveryFinanceProofMatches(input.financialProof,input.comparison));
  const compared=candidate==='periodClosing168'?verifiedPeriodClosing168RestoredComparison(input.comparison):candidate==='ownerMoney'?verifiedOwnerMoneyRestoredComparison(input.comparison):candidate==='ownerOpening'?verifiedOwnerOpeningRestoredComparison(input.comparison):candidate==='ownerFunding'?verifiedOwnerFundingRestoredComparison(input.comparison):candidate?verifiedOwnerCustodyRestoredComparison(input.comparison):verifiedRecoveryDatabaseComparison(input.comparison);
  require(typeof input.journal?.recordIntent==='function'&&typeof input.journal?.recordCommitted==='function');
  const journal=input.journal;input=Object.freeze({...input,journal:Object.freeze({recordIntent:journal.recordIntent.bind(journal),recordCommitted:journal.recordCommitted.bind(journal)})});
  stage='destination';require(await recoveryDatabaseEndpoint(client,sql=>client.query(sql))===compared.endpoint);
  // A separate recovery administrator supplies this connection. No grants/login
  // are created and SET ROLE cannot promote an ordinary runtime connection.
  require((await client.query('SELECT current_user=session_user AND (rolsuper OR rolbypassrls) AS allowed FROM pg_catalog.pg_roles WHERE rolname=current_user')).rows[0]?.allowed===true);
  await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');transaction=true;
  await client.query("SET LOCAL statement_timeout='10s'");await client.query("SET LOCAL lock_timeout='5s'");
  stage='lock';
  require((await client.query('SELECT pg_try_advisory_xact_lock_shared($1::integer,$2::integer) AS acquired',[...schemaMigrationLock])).rows[0]?.acquired===true);
  // Offline destination only: block concurrent writers/DDL on restored ordinary
  // tables. ACCESS SHARE remains available to the independent limited verifier.
  const quote=(value:string)=>'"'+value.replaceAll('"','""')+'"';
  const tables=compared.tables.filter(table=>['r','p'].includes(table.kind));require(tables.length>0&&tables.length<=4096);
  await client.query('LOCK TABLE '+tables.map(table=>quote(table.schema)+'.'+quote(table.name)).join(',')+' IN EXCLUSIVE MODE');
  stage='canonical';
  await withRecoveryBackupLease(input.catalogClient,compared.businessId,signal,async lease=>{
   await verifyRecoveryBackupReader(input.catalogClient,compared.migrations);
   const source='sourceSchemaVersion' in compared?recoveryCanonicalSourceProfile(compared.sourceSchemaVersion,compared.migrationRegistrySha256):{routines:compared.routines,schema:compared.schema};
   await lease.capture(async snapshot=>{
    require(await recoveryDatabaseEndpoint(input.catalogClient,sql=>snapshot.query(sql))===compared.endpoint);
    const routines=await captureRecoveryRoutineCatalog(snapshot,lease.signal),schema=await captureRecoverySchemaCatalog(snapshot,lease.signal,(candidate==='ownerOpening'||candidate==='ownerMoney')?'ownerOpening':undefined);
    require(routines.sha256===source.routines.sha256&&routines.routineCount===source.routines.routineCount&&schema.sha256===source.schema.sha256&&schema.objectCount===source.schema.objectCount);
    const actual=(await captureRecoveryDatabaseInventory(snapshot,lease.signal)).forRecoveryTools();require(isDeepStrictEqual(actual.tables,compared.tables));
   });
  });
  const authorities=(await client.query('SELECT business_id::text,active_epoch::text,version::text FROM crest_private.business_recovery_authorities ORDER BY business_id LIMIT 10001 FOR UPDATE')).rows;
  const owners=(await client.query("SELECT id::text FROM crest_private.actors WHERE kind='owner' ORDER BY id LIMIT 10001 FOR UPDATE")).rows;
  const sessions=(await client.query('SELECT id::text FROM crest_private.app_sessions WHERE revoked_at IS NULL ORDER BY id LIMIT 100001 FOR UPDATE')).rows;
  require(authorities.length>0&&authorities.length<=10000&&owners.length>0&&owners.length<=10000&&sessions.length<=100000);
  require(authorities.some(row=>row.business_id===compared.businessId));
  require((await client.query('SELECT count(*)::int AS n FROM crest.businesses')).rows[0]?.n===authorities.length);
  // An ambiguous prior COMMIT requires original incident review, never a new epoch.
  require((await client.query('SELECT EXISTS(SELECT 1 FROM crest_private.identity_events WHERE operation_id=$1) OR EXISTS(SELECT 1 FROM crest_private.business_recovery_authorities WHERE incident_id=$2) AS used',[input.operationId,input.incidentId])).rows[0]?.used===false);
  const plan=Object.freeze(authorities.map(row=>{require(uuid.test(row.business_id)&&uuid.test(row.active_epoch)&&/^[1-9][0-9]*$/.test(row.version));return Object.freeze({businessId:row.business_id as string,previousEpoch:row.active_epoch as string,newEpoch:randomUUID(),previousVersion:row.version as string});}));
  stage='intent';signal.throwIfAborted();await input.journal.recordIntent(Object.freeze({profile:'crest.restored-write-fence.v1',incidentId:input.incidentId,operationId:input.operationId,pointId:compared.pointId,endpoint:compared.endpoint,authorities:plan,ownerCount:owners.length,sessionCount:sessions.length}),signal);signal.throwIfAborted();
  stage='changes';
  // Existing triggers retain security events, clear encrypted provider material
  // and reject session resurrection. No replication bypass or audit suppression.
  const revoked=await client.query('UPDATE crest_private.app_sessions SET revoked_at=clock_timestamp(),version=version+1,operation_id=$1 WHERE revoked_at IS NULL',[input.operationId]);require(revoked.rowCount===sessions.length);
  const rotated=await client.query("UPDATE crest_private.actors SET current_security_epoch=gen_random_uuid(),version=version+1,operation_id=$1 WHERE kind='owner'",[input.operationId]);require(rotated.rowCount===owners.length);
  for(const authority of plan){signal.throwIfAborted();const changed=await client.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,active_epoch=$1,incident_id=$2,version=version+1,operation_id=$3 WHERE business_id=$4 AND active_epoch=$5 AND version=$6',[authority.newEpoch,input.incidentId,input.operationId,authority.businessId,authority.previousEpoch,authority.previousVersion]);require(changed.rowCount===1);}
  require((await client.query('SELECT NOT EXISTS(SELECT 1 FROM crest_private.app_sessions WHERE revoked_at IS NULL OR provider_token_ciphertext IS NOT NULL OR key_id IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM crest_private.business_recovery_authorities WHERE writes_enabled) AS closed')).rows[0]?.closed===true);
  stage='commit';signal.throwIfAborted();await client.query('COMMIT');transaction=false;
  stage='committed-journal';await input.journal.recordCommitted(Object.freeze({incidentId:input.incidentId,operationId:input.operationId,pointId:compared.pointId}),signal);
  const evidence=Object.freeze({profile:candidate==='periodClosing168'?'crest.held-period-closing168-restored-write-fence.v1' as const:candidate==='ownerMoney'?'crest.held-owner-money-restored-write-fence.v1' as const:candidate==='ownerOpening'?'crest.held-opening-restored-write-fence.v1' as const:candidate==='ownerFunding'?'crest.held-funding-restored-write-fence.v1' as const:candidate?'crest.held-custody-restored-write-fence.v1' as const:'crest.restored-write-fence.v1' as const,...(candidate?{registered:false as const,normalRecoveryAdmitted:false as const}:{}),...(candidate==='periodClosing168'?{catalogRegistered:false as const}:{}),incidentId:input.incidentId,operationId:input.operationId,pointId:compared.pointId,businessCount:plan.length,ownerCount:owners.length,revokedSessionCount:sessions.length,localSessionsInvalidated:true as const,businessWritesDisabled:true as const,securityAndRecoveryEpochsRotated:true as const,providerSessionsRevoked:false as const,oldRuntimeCredentialsFenced:false as const,externalIncidentLogVerified:false as const,applicationStarted:false as const,reopenAuthorized:false as const});
  const result=Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw new RecoveryRestoredFenceError('changes');}});
  if(candidate==='periodClosing168')closingFences.set(result,Object.freeze({comparison:verifiedPeriodClosing168RestoredComparison(input.comparison),incidentId:input.incidentId,operationId:input.operationId,authorities:plan,ownerCount:owners.length}));
  return result;
 }catch{throw new RecoveryRestoredFenceError(stage);}finally{signal.removeEventListener('abort',abort);if(input.catalogClient instanceof pg.Client)await input.catalogClient.end().catch(()=>{});if(client instanceof pg.Client){if(transaction)await client.query('ROLLBACK').catch(()=>{});await client.end().catch(()=>{});}}
}

export async function fenceOwnerMoneyCandidateDatabase(input:Omit<FenceInput,'financialProof'>,external:AbortSignal){return runFence({...input,financialProof:undefined},external,'ownerMoney');}
