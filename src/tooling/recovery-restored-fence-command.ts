// Offline operator composition, absent from the ordinary web/worker runtime.
import type pg from 'pg';
import {fenceRestoredDatabase,fencePeriodClosing168CandidateDatabase,verifiedPeriodClosing168TargetFence} from './recovery-restored-fence.ts';
import {verifiedPeriodClosing168RestoredComparison} from './period-closing-restored-database.ts';
import {createRecoveryFenceJournal,inspectRecoveryFenceJournal} from './recovery-fence-journal.ts';

type ClosingJournal=Readonly<{fence:Awaited<ReturnType<typeof fencePeriodClosing168CandidateDatabase>>;journalDirectory:string;identity:Readonly<{incidentId:string;operationId:string;pointId:string}>;authorizationEvidenceSha256:string;headerSha256:string;intentSha256:string;commitSha256:string;intent:NonNullable<Awaited<ReturnType<typeof inspectRecoveryFenceJournal>>['intent']>}>;
const closingJournals=new WeakMap<object,ClosingJournal>();
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_TARGET_JOURNAL_REQUIRED');}
export function verifiedPeriodClosing168TargetJournal(value:unknown){const result=value&&typeof value==='object'?closingJournals.get(value):undefined;require(result);return result;}

// Re-open and compare against retained pins, never derive expected trust from
// the journal currently being inspected. No live database/reopen proof minted.
export async function recheckPeriodClosing168TargetJournal(value:unknown,signal:AbortSignal){
 try{const saved=verifiedPeriodClosing168TargetJournal(value),fence=verifiedPeriodClosing168TargetFence(saved.fence),actual=await inspectRecoveryFenceJournal(saved.journalDirectory,saved.identity,signal);require(actual.databaseCommitAcknowledged&&actual.headerSha256===saved.headerSha256&&actual.intentSha256===saved.intentSha256&&actual.commitSha256===saved.commitSha256&&actual.authorizationEvidenceSha256===saved.authorizationEvidenceSha256&&saved.identity.pointId===fence.comparison.pointId&&saved.identity.incidentId===fence.incidentId&&saved.identity.operationId===fence.operationId);return actual;}catch{throw Error('PERIOD_CLOSING_TARGET_JOURNAL_REQUIRED');}
}

// Separate held-cohort command; never normal admission. The genuine primitive
// is retained only after real Linux file+directory flush and journal readback.
export async function fencePeriodClosing168CandidateDatabaseWithJournal(input:Readonly<{
 comparison:unknown;client:pg.Client;catalogClient:pg.Client;incidentId:string;operationId:string;journalDirectory:string;authorizationEvidenceSha256:string;
}>,signal:AbortSignal){
 const {comparison,client,catalogClient,incidentId,operationId,journalDirectory,authorizationEvidenceSha256}=input;let journal:Awaited<ReturnType<typeof createRecoveryFenceJournal>>|undefined;
 try{
  const compared=verifiedPeriodClosing168RestoredComparison(comparison),identity=Object.freeze({incidentId,operationId,pointId:compared.pointId});journal=await createRecoveryFenceJournal(journalDirectory,{...identity,authorizationEvidenceSha256},signal);
  const fence=await fencePeriodClosing168CandidateDatabase({comparison,client,catalogClient,incidentId,operationId,journal},signal),inspected=await inspectRecoveryFenceJournal(journalDirectory,identity,signal);require(inspected.databaseCommitAcknowledged&&inspected.intent&&inspected.intentSha256&&inspected.commitSha256&&inspected.intent.endpoint===compared.endpoint&&inspected.authorizationEvidenceSha256===authorizationEvidenceSha256);
  const evidence=Object.freeze({profile:'crest.held-period-closing168-journaled-target-fence.v1' as const,actualLinuxFenceJournalVerified:true as const,journalFingerprintsVerified:true as const,databaseCommitAcknowledged:true as const,independentCustodyVerified:false as const,ownerAuthorizationVerified:false as const,databaseStateLeaseHeld:false as const,applicationStarted:false as const,normalRecoveryAdmitted:false as const,reopenAuthorized:false as const});const result=Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw Error('PERIOD_CLOSING_TARGET_JOURNAL_PRIVATE');}});closingJournals.set(result,Object.freeze({fence,journalDirectory,identity,authorizationEvidenceSha256,headerSha256:inspected.headerSha256,intentSha256:inspected.intentSha256,commitSha256:inspected.commitSha256,intent:inspected.intent}));await recheckPeriodClosing168TargetJournal(result,signal);return result;
 }catch{throw Error('PERIOD_CLOSING_TARGET_JOURNAL_REQUIRED');}finally{await client.end().catch(()=>{});await catalogClient.end().catch(()=>{});await journal?.close();}
}

export async function fenceRestoredDatabaseWithJournal(input:Readonly<{
 comparison:unknown;financialProof:unknown;client:pg.Client;catalogClient:pg.Client;
 incidentId:string;operationId:string;pointId:string;journalDirectory:string;
 authorizationEvidenceSha256:string;
}>,signal:AbortSignal){
 // Seal operator identity/ports before awaiting filesystem or database work.
 const {comparison,financialProof,client,catalogClient,incidentId,operationId,pointId,journalDirectory,authorizationEvidenceSha256}=input;
 let journal:Awaited<ReturnType<typeof createRecoveryFenceJournal>>|undefined;
 try{
  journal=await createRecoveryFenceJournal(journalDirectory,{incidentId,operationId,pointId,authorizationEvidenceSha256},signal);
  const fenced=await fenceRestoredDatabase({comparison,financialProof,client,catalogClient,incidentId,operationId,journal},signal);
  const inspected=await inspectRecoveryFenceJournal(journalDirectory,{incidentId,operationId,pointId},signal);
  const evidence=Object.freeze({fence:fenced.forRecoveryTools(),journal:Object.freeze({headerSha256:inspected.headerSha256,intentSha256:inspected.intentSha256,commitSha256:inspected.commitSha256,databaseCommitAcknowledged:inspected.databaseCommitAcknowledged,independentCustodyVerified:false as const,ownerAuthorizationVerified:false as const}),applicationStarted:false as const,reopenAuthorized:false as const});
  return Object.freeze({forRecoveryTools:()=>evidence,toJSON():never{throw Error('RECOVERY_RESTORED_FENCE_REVIEW_REQUIRED');}});
 }finally{
  // Includes file-creation failures before the primitive receives either client.
  await client.end().catch(()=>{});await catalogClient.end().catch(()=>{});await journal?.close();
 }
}
