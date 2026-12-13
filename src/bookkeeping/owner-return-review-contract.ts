import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseOwnerReturnReversalSlices,parseOwnerCapitalReturnReversalInput} from './owner-capital-return-reversal-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_RETURN_REVIEW_REQUIRED');}
export function parseOwnerReturnReview(value:unknown,businessId:string,settlementId:string,actualOn:string){
 require(customerUuid(businessId)&&customerUuid(settlementId)&&customerDate(actualOn)&&exact(value,['schemaVersion','businessId','settlementId','eventId','ownerId','actualOn','originalOn','originalCents','availableCents','flow','channelLabel','externalEvidenceId','evidence','reason','custodySlices','contributionSlices','financeSequence','completeBooks','businessOn','timeZone'])
  &&value.schemaVersion===1&&value.businessId===businessId&&value.settlementId===settlementId&&value.actualOn===actualOn&&customerUuid(value.eventId)&&customerUuid(value.ownerId)&&customerDate(value.originalOn)&&value.originalOn<=actualOn&&customerDate(value.businessOn)&&actualOn<=value.businessOn&&isFinanceCents(value.originalCents)&&value.originalCents!=='0'&&isFinanceCents(value.availableCents)&&BigInt(value.availableCents)<=BigInt(value.originalCents)&&customerVersion(value.financeSequence)&&value.completeBooks===false
  &&(value.flow==='external'||value.flow==='noncash_designation')&&(value.flow==='external'?customerUuid(value.externalEvidenceId):value.externalEvidenceId===null)&&financeAccountReviewReason(value.channelLabel)&&financeAccountReviewReason(value.reason)&&typeof value.timeZone==='string'&&value.timeZone.length<=100);
 try{new Intl.DateTimeFormat('en-US',{timeZone:value.timeZone});}catch{throw Error('OWNER_RETURN_REVIEW_REQUIRED');}
 const evidence=value.evidence;require(exact(evidence,['reference','sha256'])&&financeAccountReviewReason(evidence.reference)&&typeof evidence.sha256==='string'&&/^[a-f0-9]{64}$/.test(evidence.sha256));
 const availableCents=value.availableCents;
 function slices(raw:unknown){require(Array.isArray(raw));const rows=raw.length?parseOwnerReturnReversalSlices(raw):Object.freeze([]);let previous:typeof rows[number]|undefined;
  for(const row of rows){require(!previous||row.originalMovementId>previous.originalMovementId||row.originalMovementId===previous.originalMovementId&&BigInt(row.offsetCents)>=BigInt(previous.offsetCents)+BigInt(previous.cents));previous=row;}
  require(rows.reduce((sum,row)=>sum+BigInt(row.cents),0n)===BigInt(availableCents));return rows;
 }
 return Object.freeze({schemaVersion:1 as const,businessId,settlementId,eventId:value.eventId,ownerId:value.ownerId,actualOn,originalOn:value.originalOn,originalCents:value.originalCents,availableCents:value.availableCents,flow:value.flow as 'external'|'noncash_designation',channelLabel:value.channelLabel,externalEvidenceId:value.externalEvidenceId as string|null,evidence:Object.freeze({reference:evidence.reference,sha256:evidence.sha256}),reason:value.reason,custodySlices:slices(value.custodySlices),contributionSlices:slices(value.contributionSlices),financeSequence:value.financeSequence,businessOn:value.businessOn,timeZone:value.timeZone,completeBooks:false as const});
}
export function prepareOwnerReturnReversal(review:ReturnType<typeof parseOwnerReturnReview>,input:{cents:string;reference:{operationId:string;recoveryEpoch:string;reversalId:string};reason:string;evidence:{reference:string;sha256:string}}){
 require(isFinanceCents(input.cents)&&input.cents!=='0'&&BigInt(input.cents)<=BigInt(review.availableCents));
 function take(rows:ReturnType<typeof parseOwnerReturnReview>['custodySlices']){let remaining=BigInt(input.cents);const selected=[];
  for(const row of rows){if(!remaining)break;const cents=BigInt(row.cents)<remaining?BigInt(row.cents):remaining;selected.push({originalMovementId:row.originalMovementId,offsetCents:row.offsetCents,cents:cents.toString()});remaining-=cents;}
  require(remaining===0n);return selected;
 }
 return parseOwnerCapitalReturnReversalInput({reference:input.reference,originalSettlementId:review.settlementId,actualOn:review.actualOn,kind:'erroneous_no_movement',custodySlices:take(review.custodySlices),contributionSlices:take(review.contributionSlices),evidence:input.evidence,reason:input.reason,confirmed:true});
}

