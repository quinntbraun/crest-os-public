import {sealSingleEmbeddedFeeIdentity} from './embedded-fee-contract.ts';
import {parseFeeAttributionReceipt} from './fee-attribution-contract.ts';
import {economicFeeIdentityKey} from './economic-fee-identity.ts';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {parseDirectReceiptInput,directReceiptMatchesInput,parseDirectReceiptReference,parseDirectReceiptResult,parseZeroNetDirectReceiptCore} from './direct-receipt-contract.ts';
function require(value:unknown):asserts value{if(!value)throw Error('DIRECT_RECEIPT_FEE_REVIEW_REQUIRED');}
const positive=(value:unknown):value is string=>isFinanceCents(value)&&value!=='0';
export function parseDirectReceiptFeeResult(value:unknown,businessId:string,reference:ReturnType<typeof parseDirectReceiptReference>){
 if(exact(value,['state'])&&value.state==='absent'||exact(value,['state','reason'])&&value.state==='conflict'||exact(value,['state','receipt'])&&value.state==='retired'){const outcome=parseDirectReceiptResult(value,businessId,reference);require(outcome.state!=='committed');return{outcome,baseResult:null};}
 require(exact(value,['state','receipt'])&&value.state==='committed'&&value.receipt!==null&&typeof value.receipt==='object'&&!Array.isArray(value.receipt));const wire=value.receipt as Record<string,unknown>,fee=wire.embeddedFee;
 require((wire.schemaVersion===4||wire.schemaVersion===5)&&exact(fee,['baseSchemaVersion','cents','netCents','mappingId','accountId','evidenceId','confirmation'])&&(fee.baseSchemaVersion===1||fee.baseSchemaVersion===2||fee.baseSchemaVersion===3)&&positive(fee.cents)&&isFinanceCents(fee.netCents)&&(wire.schemaVersion===5?fee.netCents==='0':fee.netCents!=='0')&&customerUuid(fee.mappingId)&&customerUuid(fee.accountId)&&(fee.evidenceId===null||customerUuid(fee.evidenceId))&&financeAccountReviewReason(fee.confirmation));
 const base={...wire};delete base.embeddedFee;const baseResult=wire.schemaVersion===5?parseZeroNetDirectReceiptCore(value,businessId,reference):parseDirectReceiptResult({state:'committed',receipt:{...base,schemaVersion:fee.baseSchemaVersion}},businessId,reference);require(baseResult.state==='committed'&&BigInt(baseResult.receipt.grossCents)===BigInt(fee.cents)+BigInt(fee.netCents)&&fee.evidenceId===baseResult.receipt.externalEvidenceId&&fee.accountId!==baseResult.receipt.accountId);
 const receipt=Object.freeze({...baseResult.receipt,businessId,schemaVersion:wire.schemaVersion,embeddedFee:Object.freeze({baseSchemaVersion:fee.baseSchemaVersion,cents:fee.cents,netCents:fee.netCents,mappingId:fee.mappingId,accountId:fee.accountId,evidenceId:fee.evidenceId,confirmation:fee.confirmation})});return{outcome:Object.freeze({state:'committed' as const,receipt}),baseResult};
}

function freeze<T>(value:T):T{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;}
export function parseDirectReceiptFeeSave(value:unknown,businessId:string){
 require(customerUuid(businessId)&&exact(value,['receipt','embeddedFee','feeIdentity']));const receipt=freeze(structuredClone(parseDirectReceiptInput(value.receipt))),f=value.embeddedFee;
 require(exact(f,['cents','netCents','mappingId','confirmation'])&&positive(f.cents)&&isFinanceCents(f.netCents)&&BigInt(receipt.grossCents)===BigInt(f.cents)+BigInt(f.netCents)&&customerUuid(f.mappingId)&&financeAccountReviewReason(f.confirmation));
 const embeddedFee=Object.freeze({cents:f.cents,netCents:f.netCents,mappingId:f.mappingId,confirmation:f.confirmation}),feeIdentity=sealSingleEmbeddedFeeIdentity(value.feeIdentity,businessId,receipt.reference.operationId,f.cents);require(feeIdentity!==null);return Object.freeze({receipt,embeddedFee,feeIdentity});
}
// Explicit fee mode accepts retained older receipts too. Legacy mode never admits v4/v5.
export function parseDirectReceiptResultForFeeMode(value:unknown,businessId:string,reference:ReturnType<typeof parseDirectReceiptReference>,enabled=false){
 if(enabled&&exact(value,['state','receipt'])&&value.state==='committed'&&value.receipt!==null&&typeof value.receipt==='object'&&!Array.isArray(value.receipt)&&[4,5].includes((value.receipt as Record<string,unknown>).schemaVersion as number))return parseDirectReceiptFeeResult(value,businessId,reference).outcome;
 return parseDirectReceiptResult(value,businessId,reference);
}
export function parseDirectReceiptFeeSaveOutcome(value:unknown,businessId:string,input:ReturnType<typeof parseDirectReceiptFeeSave>){
 const reference=input.receipt.reference;
 if(exact(value,['state','receipt','feeAttribution'])&&value.state==='committed'){
  const {outcome,baseResult}=parseDirectReceiptFeeResult({state:value.state,receipt:value.receipt},businessId,reference);require(outcome.state==='committed'&&baseResult?.state==='committed'&&directReceiptMatchesInput(baseResult,input.receipt));
  const embedded=outcome.receipt.embeddedFee,f=input.embeddedFee;require(embedded.cents===f.cents&&embedded.netCents===f.netCents&&embedded.mappingId===f.mappingId&&embedded.confirmation===f.confirmation);
  const expected=input.feeIdentity,feeAttribution=parseFeeAttributionReceipt(value.feeAttribution,businessId,{operationId:expected.operationId,recoveryEpoch:reference.recoveryEpoch,componentId:expected.componentId});
  require(feeAttribution.eventId===outcome.receipt.eventId&&feeAttribution.cents===f.cents&&feeAttribution.reason===expected.reason&&feeAttribution.feeEvidence.reference===expected.feeEvidence.reference&&feeAttribution.feeEvidence.sha256===expected.feeEvidence.sha256&&economicFeeIdentityKey(feeAttribution.economicFee,businessId)===economicFeeIdentityKey(expected.economicFee,businessId));return Object.freeze({...outcome,feeAttribution});
 }
 const outcome=parseDirectReceiptFeeResult(value,businessId,reference).outcome;require(outcome.state==='conflict');return outcome;
}
