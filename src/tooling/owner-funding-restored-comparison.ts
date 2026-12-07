// Exact current-cohort comparison only. It cannot authorize normal recovery or reopen.
import {isDeepStrictEqual} from 'node:util';
import {verifiedOwnerFundingPrivateCapture} from './owner-funding-private-source.ts';
import {ownerFundingPrivateCandidateCatalog as catalog} from './owner-funding-catalog.ts';
function require(value:unknown):asserts value{if(!value)throw Error('FUNDING_RESTORED_COMPARISON_REQUIRED');}
type Capture=ReturnType<typeof verifiedOwnerFundingPrivateCapture>;
type Comparison=Readonly<{pointId:string;businessId:string;endpoint:string;migrations:Capture['migrations'];tables:Capture['databaseInventory']['tables'];routines:Capture['routines'];schema:Capture['schema']}>;
const comparisons=new WeakMap<object,Comparison>();
export function verifiedOwnerFundingRestoredComparison(value:unknown){const result=value&&typeof value==='object'?comparisons.get(value):undefined;require(result);return result;}
export function compareOwnerFundingRestoredDatabase(input:Readonly<{source:unknown;restored:unknown;pointId:string}>){
 const before=verifiedOwnerFundingPrivateCapture(input.source),after=verifiedOwnerFundingPrivateCapture(input.restored);
 require(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(input.pointId)&&before.endpoint!==after.endpoint&&before.businessId===after.businessId);
 for(const key of ['migrations','sources','physicalColumns','recordCount','routines','schema','foreignKeys'] as const)require(isDeepStrictEqual(before[key],after[key]));
 const {snapshotId:beforeSnapshot,...beforeFinancial}=before.financial,{snapshotId:afterSnapshot,...afterFinancial}=after.financial;
 require(typeof beforeSnapshot==='string'&&typeof afterSnapshot==='string'&&isDeepStrictEqual(beforeFinancial,afterFinancial));
 const {snapshotId:originalBefore,...beforeOriginals}=before.originals,{snapshotId:originalAfter,...afterOriginals}=after.originals;
 require(originalBefore===beforeSnapshot&&originalAfter===afterSnapshot&&isDeepStrictEqual(beforeOriginals,afterOriginals));
 for(const key of ['tables','roles','roleCreationOrder','extensions','serverVersion','rowCount','fingerprint'] as const)require(isDeepStrictEqual(before.databaseInventory[key],after.databaseInventory[key]));
 require(after.financial.journalBalanced&&after.financial.ownerCustody?.controlTotalsVerified&&after.financial.ownerCustody?.ownerFundingCapacity.correctionCapacityReplayed&&after.financial.ownerCustody?.corrections?.derivedMovementGeometryVerified);
 require(after.routines.sha256===catalog.routineSha256&&after.schema.sha256===catalog.schemaSha256);
 const comparison=Object.freeze({pointId:input.pointId,businessId:after.businessId,endpoint:after.endpoint,migrations:after.migrations,tables:after.databaseInventory.tables,routines:after.routines,schema:after.schema});
 const evidence=Object.freeze({profile:'crest.held-funding-restored-comparison.v1' as const,pointId:input.pointId,allDatabaseRowsCompared:true as const,financialControlsCompared:true as const,registered:false as const,restoreArtifactAuthorizationVerified:false as const,normalRecoveryAdmitted:false as const,reopenAuthorized:false as const});
 const envelope=Object.freeze({forRecoveryTools:()=>evidence,toJSON(){throw Error('FUNDING_RESTORED_COMPARISON_PRIVATE');}});comparisons.set(envelope,comparison);return envelope;
}
