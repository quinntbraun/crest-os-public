// Separate pinned held opening-owner candidate. Observation cannot create this brand.
import {createHash} from 'node:crypto';
import pg from 'pg';
import {observeOwnerOpeningPrivateSources} from './owner-custody-private-source.ts';
import {ownerMoneyPrivateCandidateCatalog as catalog} from './owner-money-catalog.ts';
type Input=Parameters<typeof observeOwnerOpeningPrivateSources>[0];
type Data=Awaited<ReturnType<typeof observeOwnerOpeningPrivateSources>> extends {forRecoveryTools:()=>infer T}?T:never;
const captures=new WeakMap<object,Data>();
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_MONEY_PINNED_PRIVATE_SOURCE_REQUIRED');}
export function verifiedOwnerMoneyPrivateCapture(value:unknown){const data=value&&typeof value==='object'?captures.get(value):undefined;require(data);return data;}
export async function captureOwnerMoneyPrivateCandidate(input:Input,signal:AbortSignal){
 try{
 const migrations=Object.freeze(input.migrations.map(row=>Object.freeze({version:row.version,name:row.name})));
 require(createHash('sha256').update(JSON.stringify(migrations)).digest('hex')===catalog.migrationIdentitySha256);
 const observation=await observeOwnerOpeningPrivateSources({...input,migrations},signal),observed=observation.forRecoveryTools(),data=Object.freeze({...observed,originals:Object.freeze({...observed.originals,heldCandidate:'ownerMoney' as const})});
 require(data.sources.length===catalog.sourceCount&&data.routines.routineCount===catalog.routineCount&&data.routines.sha256===catalog.routineSha256&&data.schema.objectCount===catalog.schemaObjectCount&&data.schema.sha256===catalog.schemaSha256);
 const controls=data.financial.ownerOpeningSourceConsistency,businesses=data.sources.find(source=>source.source==='crest.businesses')?.rows.map(row=>row.id).sort();
 require(data.financial.journalBalanced&&controls&&businesses&&controls.businesses===businesses.length&&JSON.stringify(controls.proofs.map(proof=>proof.businessId).sort())===JSON.stringify(businesses)&&controls.proofs.every(proof=>'ownerCapacity' in proof&&proof.sourceConsistencyVerified&&proof.ownerCapacity.journalControlBalancesMatched&&proof.ownerCapacity.ownerFundingAndCustodyCapacityReplayed));
 const envelope=Object.freeze({forRecoveryTools:()=>Object.freeze({...data,profile:catalog.profile,catalog}),toJSON(){throw Error('OWNER_MONEY_PRIVATE_SOURCE_PRIVATE');}});captures.set(envelope,data);return envelope;
 }finally{if(input.client instanceof pg.Client)await input.client.end().catch(()=>{});}
}
