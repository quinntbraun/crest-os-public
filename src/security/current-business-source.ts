import {ownerWorkspace167BusinessSourceInventory} from '../bookkeeping/owner-workspace167-source-columns.ts';
import {verifyOwnerWorkspace167Source} from '../bookkeeping/owner-workspace167-source.ts';
import {ownerCustodyIntervalReviewBusinessSourceInventory} from '../bookkeeping/owner-custody-interval-review-source-columns.ts';
import {verifyCustodyIntervalReviewCandidateSource} from '../bookkeeping/owner-custody-interval-review-source.ts';
import {ownerExternalAliasBusinessSourceInventory} from '../bookkeeping/owner-external-alias-source-columns.ts';
import {verifyOwnerExternalAliasSource} from '../bookkeeping/owner-external-alias-source.ts';
import {ownerMixedFeeBusinessSourceInventory} from '../bookkeeping/owner-mixed-fee-source-columns.ts';
import {verifyOwnerMixedFeeSource} from '../bookkeeping/owner-mixed-fee-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from '../bookkeeping/owner-external-match-correction-integrity.ts';
import {ownerExternalMatchBusinessSourceInventory} from '../bookkeeping/owner-external-match-source-columns.ts';
import {verifyOwnerExternalMatchRecoveryConsistency} from '../bookkeeping/owner-external-match-recovery-consistency.ts';
import {ownerExternalEvidenceBusinessSourceInventory} from '../bookkeeping/owner-external-evidence-source-columns.ts';
import {verifyOwnerExternalEvidenceRecoveryConsistency} from '../bookkeeping/owner-external-evidence-recovery-consistency.ts';
import {ownerActualReturnBusinessSourceInventory} from '../bookkeeping/owner-actual-return-source-columns.ts';
import {verifyOwnerActualReturnRecoveryConsistency} from '../bookkeeping/owner-actual-return-recovery-consistency.ts';
import {ownerOpeningBusinessSourceInventory} from '../bookkeeping/owner-opening-source-columns.ts';
import {verifyOwnerOpeningRecoveryConsistency} from '../bookkeeping/owner-opening-recovery-consistency.ts';
import {verifyFeeSourceIntegrity} from '../bookkeeping/fee-source-integrity.ts';
import {verifyBusinessTransferSourceIntegrity} from '../bookkeeping/business-transfer-source-integrity.ts';
import {verifyPeriodCloseSourceIntegrity} from '../bookkeeping/period-close-source-integrity.ts';
import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerUuid,customerInstant,exactCustomerObject} from '../customer/customer-contract.ts';
import {currentBusinessSourceInventory,currentBusinessSourceInventory140,currentBusinessSourceInventory141,currentBusinessSourceInventory142,currentBusinessSourceInventory143,currentBusinessSourceInventory144,currentBusinessSourceInventoryPeriodClose,currentBusinessSourceInventoryTransfers,currentBusinessSourceInventoryOpeningTransfers,currentBusinessSourceInventoryFees} from './current-business-source-inventory.ts';

type Row=Readonly<Record<string,string|null>>;
type Source=Readonly<{source:string;columns:readonly string[];types:Readonly<Record<string,string>>;primaryKey:readonly string[];rows:readonly Row[]}>;
export type CurrentBusinessSourceBinding=Readonly<{appReleaseId:string;sourceSchemaVersion:133|134|135|136|137|138|140|141|142|143|144|145|146|147|148|149|150|152|153|154|155|156|157|158|159|160|161|162|163|164|165|166|170}>;
// Source registration and owner installation remain separate decisions.
// Staged format compatibility only; normal runtime/source activation stays separately pinned.
export type CurrentBusinessFormatBinding=Readonly<{appReleaseId:string;sourceSchemaVersion:CurrentBusinessSourceBinding['sourceSchemaVersion']|167|168|169}>;
export type CurrentBusinessRows=Readonly<{schemaVersion:1;profile:'crest.settlement-close-business.v1'|'crest.physical-money-business.v1'|'crest.reviewed-books-business.v1'|'crest.owner-operations-business.v1'|'crest.unclassified-business-candidate.v1'|'crest.period-closing-base-candidate.v1'|'crest.period-closing-business-candidate.v1'|'crest.current-business-rows.v25'|'crest.ordered-reopening-business-candidate.v1'|'crest.ordered-custody-review-business-candidate.v1'|'crest.period-reopening-business-candidate.v1'|'crest.owner-custody-initial-review-business-candidate.v1'|'crest.current-business-rows.v21'|'crest.owner-custody-interval-review-business-candidate.v1'|'crest.current-business-rows.v20'|'crest.owner-external-alias-business-candidate.v1'|'crest.current-business-rows.v1'|'crest.current-business-rows.v2'|'crest.current-business-rows.v3'|'crest.current-business-rows.v4'|'crest.current-business-rows.v5'|'crest.current-business-rows.v6'|'crest.current-business-rows.v7'|'crest.current-business-rows.v8'|'crest.current-business-rows.v9'|'crest.current-business-rows.v10'|'crest.current-business-rows.v14'|'crest.current-business-rows.v15'|'crest.current-business-rows.v16'|'crest.current-business-rows.v17'|'crest.current-business-rows.v18'|'crest.current-business-rows.v19'|'crest.owner-external-match-business-candidate.v1'|'crest.owner-external-match-corrections-business-candidate.v1'|'crest.owner-custody-fee-business-candidate.v1'|'crest.owner-mixed-fee-business-candidate.v1'|'crest.owner-external-evidence-business-candidate.v1'|'crest.owner-custody-business-candidate.v1'|'crest.owner-funding-business-candidate.v1'|'crest.owner-return-business-candidate.v1'|'crest.owner-opening-business-candidate.v1'|'crest.owner-actual-return-business-candidate.v1';businessId:string;snapshotToken:string;observedAt:string;sources:readonly Source[];recordCount:number;completePortableExport:false;completeBackup:false}>;
type Query=(sql:string,args:unknown[])=>Promise<unknown[]>;
const statement='SELECT crest_commands.business_source_page_v1($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page';
function require(value:unknown):asserts value{if(!value)throw Error('CURRENT_BUSINESS_SOURCE_REVIEW_REQUIRED');}
const exact=exactCustomerObject;
export function compareSourceKeys(a:readonly string[],b:readonly string[]){
 for(let index=0;index<Math.min(a.length,b.length);index++){const order=Buffer.compare(Buffer.from(a[index]!),Buffer.from(b[index]!));if(order)return order;}
 return a.length-b.length;
}
async function captureRows(businessId:string,query:Query,check:()=>void,version:1|2|3|4|5|6|7|8|9|10|14|15|16|17|18|19|20|21|25){
 const inventory=version===25?ownerWorkspace167BusinessSourceInventory:version===21?ownerCustodyIntervalReviewBusinessSourceInventory:version===20?ownerExternalAliasBusinessSourceInventory:version===19?ownerMixedFeeBusinessSourceInventory:version===18?ownerExternalMatchBusinessSourceInventory:version===17?ownerExternalMatchBusinessSourceInventory:version===16?ownerExternalEvidenceBusinessSourceInventory:version===15?ownerActualReturnBusinessSourceInventory:version===14?ownerOpeningBusinessSourceInventory:version===1?currentBusinessSourceInventory:version===2?currentBusinessSourceInventory140:version===3?currentBusinessSourceInventory141:version===4?currentBusinessSourceInventory142:version===5?currentBusinessSourceInventory143:version===6?currentBusinessSourceInventory144:version===7?currentBusinessSourceInventoryPeriodClose:version===8?currentBusinessSourceInventoryTransfers:version===9?currentBusinessSourceInventoryOpeningTransfers:currentBusinessSourceInventoryFees;
 const selected=statement.replace('business_source_page_v1',`business_source_page_v${version}`);
 require(customerUuid(businessId));
 const sources:Source[]=[];let snapshotToken:string|null=null,observedAt:string|null=null,recordCount=0,bytes=0;
 for(const descriptor of inventory){
  let cursor:string[]|null=null,prior:string[]|null=null,types:Record<string,string>|undefined,primaryKey:string[]|undefined;
  const rows:Row[]=[];
  for(;;){
   check();const result=await query(selected,[businessId,descriptor.source,snapshotToken,cursor,100]);check();
   require(result.length===1&&exact(result[0],['page']));const page=result[0].page;
   require(exact(page,['schemaVersion','businessId','source','snapshotToken','observedAt','columns','types','primaryKey','rows','nextCursor'])&&page.schemaVersion===1&&page.businessId===businessId&&page.source===descriptor.source);
   require(typeof page.snapshotToken==='string'&&/^[a-f0-9]{64}$/.test(page.snapshotToken)&&customerInstant(page.observedAt)&&isDeepStrictEqual(page.columns,descriptor.columns));
   require(exact(page.types,descriptor.columns)&&descriptor.columns.every(column=>typeof (page.types as Record<string,unknown>)[column]==='string'));
   require(Array.isArray(page.primaryKey)&&page.primaryKey.length>0&&page.primaryKey.length<=16&&new Set(page.primaryKey).size===page.primaryKey.length&&page.primaryKey.every(key=>typeof key==='string'&&descriptor.columns.includes(key)));
   if(snapshotToken===null){snapshotToken=page.snapshotToken;observedAt=page.observedAt;}
   require(page.snapshotToken===snapshotToken&&page.observedAt===observedAt);
   if(types)require(isDeepStrictEqual(types,page.types)&&isDeepStrictEqual(primaryKey,page.primaryKey));
   else{types=Object.freeze({...page.types}) as Record<string,string>;primaryKey=[...page.primaryKey] as string[];}
   require(Array.isArray(page.rows)&&page.rows.length<=100);
   for(const row of page.rows){
    require(exact(row,descriptor.columns)&&descriptor.columns.every(column=>row[column]===null||typeof row[column]==='string'&&!row[column].includes('\0')&&Buffer.from(row[column]).toString('utf8')===row[column]));
    require(descriptor.source==='crest.businesses'?row.id===businessId:row.business_id===businessId);
    const key=primaryKey!.map(column=>row[column]);require(key.every(value=>typeof value==='string'));
    const current=key as string[];require(prior===null||compareSourceKeys(prior,current)<0);prior=current;
    bytes+=Buffer.byteLength(JSON.stringify(row));recordCount++;require(bytes<=33554432&&recordCount<=100000);
    rows.push(Object.freeze({...row}) as Row);
   }
   if(page.nextCursor===null)break;
   require(page.rows.length===100&&Array.isArray(page.nextCursor)&&isDeepStrictEqual(page.nextCursor,prior));cursor=[...page.nextCursor] as string[];
  }
  sources.push(Object.freeze({source:descriptor.source,columns:descriptor.columns,types:types!,primaryKey:Object.freeze(primaryKey!),rows:Object.freeze(rows)}));
 }
 require(snapshotToken!==null&&observedAt!==null);
 const captured=Object.freeze({schemaVersion:1,profile:`crest.current-business-rows.v${version}`,businessId,snapshotToken,observedAt,sources:Object.freeze(sources),recordCount,completePortableExport:false,completeBackup:false}) as CurrentBusinessRows;
 if(version===25)verifyOwnerWorkspace167Source(captured);if(version===21)verifyCustodyIntervalReviewCandidateSource(captured);if(version===20)verifyOwnerExternalAliasSource(captured);if(version===19)verifyOwnerMixedFeeSource(captured);if(version===18)verifyOwnerExternalMatchCorrectionIntegrity(captured);if(version===17)verifyOwnerExternalMatchRecoveryConsistency(captured);if(version===16)verifyOwnerExternalEvidenceRecoveryConsistency(captured);if(version===15)verifyOwnerActualReturnRecoveryConsistency(captured);if(version===14)verifyOwnerOpeningRecoveryConsistency(captured);if(version===10)verifyFeeSourceIntegrity(captured);if(version===7)verifyPeriodCloseSourceIntegrity(captured);if(version===8||version===9)verifyBusinessTransferSourceIntegrity(captured);return captured;
}

export function captureCurrentBusinessRows(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,1);}
export function captureCurrentBusinessRows140(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,2);}

export function captureCurrentBusinessRows141(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,3);}
// Explicit held reader; production composition stays pinned to registered141.
export function captureCurrentBusinessRows142(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,4);}

// Explicit held reader; no runtime composition or source adoption is implied.
export function captureCurrentBusinessRows143(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,5);}

// Held post143 reader; no registered migration or production composition change.
export function captureCurrentBusinessRows144(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,6);}

// Held count-source collector; normal145 composition remains v6.
export function capturePeriodCloseBusinessRows(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,7);}

export function captureBusinessTransferRows(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,8);}

// Held148 restricted snapshot reader; normal runtime remains147.
export function captureOpeningTransferRows(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,9);}

// Candidate150 reader only. Deployment and current runtime remain separately pinned.
export function captureFeeBusinessRows150(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,10);}

// Registered152 full owner-money vocabulary; source capture never grants recovery authority.
export function captureOwnerMoneyBusinessRows152(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,14);}

export function captureOwnerMoneyBusinessRows153(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,14);}

export function captureOwnerMoneyBusinessRows154(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,14);}

export function captureOwnerMoneyBusinessRows155(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,14);}

export function captureOwnerExternalMatchBusinessRows159(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,17);}

export function captureOwnerExternalEvidenceBusinessRows158(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,16);}

export function captureOwnerActualReturnBusinessRows157(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,15);}

export function captureOwnerMoneyBusinessRows156(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,14);}

export function captureOwnerExternalMatchBusinessRows160(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,18);}

export function captureOwnerFeeBusinessRows161(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,19);}

export function captureFeeOriginalBusinessRows162(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,19);}

// Held vocabulary20 capture. Registration and normal recovery remain separate.
export function captureOwnerExternalAliasRows163(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,20);}

export function captureCustodyIntervalReviewRows165(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,21);}

// New normal167 row/format protocol; registry/runtime admission remains separate.
export function captureOwnerWorkspaceBusinessRows167(businessId:string,query:Query,check:()=>void){return captureRows(businessId,query,check,25);}
