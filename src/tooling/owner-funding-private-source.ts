// Separate pinned held funding candidate. Observation cannot create this brand.
import {createHash} from 'node:crypto';
import pg from 'pg';
import {observeOwnerFundingPrivateSources} from './owner-custody-private-source.ts';
import {ownerFundingPrivateCandidateCatalog as catalog} from './owner-funding-catalog.ts';
type Input=Parameters<typeof observeOwnerFundingPrivateSources>[0];
type Data=Awaited<ReturnType<typeof observeOwnerFundingPrivateSources>> extends {forRecoveryTools:()=>infer T}?T:never;
const captures=new WeakMap<object,Data>();
function require(value:unknown):asserts value{if(!value)throw Error('FUNDING_PINNED_PRIVATE_SOURCE_REQUIRED');}
export function verifiedOwnerFundingPrivateCapture(value:unknown){const data=value&&typeof value==='object'?captures.get(value):undefined;require(data);return data;}
export async function captureOwnerFundingPrivateCandidate(input:Input,signal:AbortSignal){
 try{
 const migrations=Object.freeze(input.migrations.map(row=>Object.freeze({version:row.version,name:row.name})));
 require(createHash('sha256').update(JSON.stringify(migrations)).digest('hex')===catalog.migrationIdentitySha256);
 const observation=await observeOwnerFundingPrivateSources({...input,migrations},signal),data=observation.forRecoveryTools();
 require(data.sources.length===catalog.sourceCount&&data.routines.routineCount===catalog.routineCount&&data.routines.sha256===catalog.routineSha256&&data.schema.objectCount===catalog.schemaObjectCount&&data.schema.sha256===catalog.schemaSha256);
 require(data.financial.journalBalanced&&data.financial.ownerCustody?.ownerFundingCapacity.correctionCapacityReplayed&&data.financial.ownerCustody?.corrections?.derivedMovementGeometryVerified);
 const envelope=Object.freeze({forRecoveryTools:()=>Object.freeze({...data,profile:catalog.profile,catalog}),toJSON(){throw Error('FUNDING_PRIVATE_SOURCE_PRIVATE');}});captures.set(envelope,data);return envelope;
 }finally{if(input.client instanceof pg.Client)await input.client.end().catch(()=>{});}
}
