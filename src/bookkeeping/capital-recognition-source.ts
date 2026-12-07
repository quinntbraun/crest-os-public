import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {isFinanceCents} from './finance-inclusive-charge.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import {parseUnclassifiedCapitalRequest} from './unclassified-capital-contract.ts';
import {capitalRecognitionHash as hash,parseCapitalRecognitionRequest,parseCapitalRecognitionOutcome} from './capital-recognition-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('CAPITAL_RECOGNITION_SOURCE_REQUIRED');}
// Database proof covers every recorded group/date, interval, journal and policy.
// This independently checks wire identity, original sources and current cents;
// it does not certify carrying value or completeness of a business's books.
export async function readCapitalRecognitionHistory(query:Query,args:unknown[],business:string,epoch:string,originId:string){
 require(customerUuid(business)&&customerUuid(epoch)&&customerUuid(originId)&&args.length===8&&args[7]===business&&customerUuid(args[2]));
 const raw=await query('SELECT crest_commands.read_fictional_capital_recognition_history($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid) AS result',[...args,epoch,originId]);
 return parseCapitalRecognitionHistory(raw,business,epoch,originId);
}
// The same closed history checks also serve independently reconstructed
// recovery records; supplied rows never establish session or posting authority.
export function parseCapitalRecognitionHistory(raw:unknown,business:string,epoch:string,originId:string){
 require(customerUuid(business)&&customerUuid(epoch)&&customerUuid(originId));
 require(exact(raw,['profile','businessId','originId','recoveryEpoch','asOfOn','originalSourceSha256','origin','basisCorrections','entries','revision','capacity','postingAuthorized','cleanCloseEligible','sourceSha256'])&&raw.profile==='crest.capital-recognition-history.v1'&&raw.businessId===business&&raw.originId===originId&&raw.recoveryEpoch===epoch&&customerDate(raw.asOfOn)&&hash(raw.originalSourceSha256)&&hash(raw.sourceSha256)&&raw.postingAuthorized===false&&raw.cleanCloseEligible===false&&Array.isArray(raw.entries)&&raw.entries.length<=10000&&raw.revision===raw.entries.length.toString()&&Array.isArray(raw.basisCorrections)&&raw.basisCorrections.length<=10000);
 const {sourceSha256,...body}=raw,content=postgresJsonb(body);require(Buffer.byteLength(content)<=16777216&&createHash('sha256').update(content).digest('hex')===sourceSha256);
 const asOfOn=raw.asOfOn,origin=parseUnclassifiedCapitalRequest(raw.origin,business);require(origin.action==='classify'&&origin.reference.resolutionId===originId);let basis=BigInt(origin.cents),recognized=0n;
 const correctionIds=new Set<string>(),corrections=raw.basisCorrections.map(value=>{
  require(exact(value,['id','businessId','itemId','operationId','eventId','groupSequence','eventSequence','componentSequence','action','cause','cents','effectiveOn','economicOn','reversesId','originalSourceSha256','sourceSha256','moneyEvidence'])&&customerUuid(value.id)&&!correctionIds.has(value.id)&&value.businessId===business&&value.itemId===origin.itemId&&customerUuid(value.operationId)&&customerUuid(value.eventId)&&customerVersion(value.groupSequence)&&value.eventSequence===1&&value.componentSequence===1&&value.action==='reverse'&&value.cause===origin.cause&&isFinanceCents(value.cents)&&value.cents!=='0'&&customerDate(value.effectiveOn)&&value.effectiveOn>=origin.effectiveOn&&value.effectiveOn<=asOfOn&&value.economicOn===origin.cost.incurredOn&&value.reversesId===originId&&value.originalSourceSha256===raw.originalSourceSha256&&hash(value.sourceSha256)&&value.moneyEvidence===null);basis-=BigInt(value.cents);require(basis>=0n);correctionIds.add(value.id);return Object.freeze({...value});
 });
 const entries=raw.entries.map((value,index)=>{require(value&&typeof value==='object'&&!Array.isArray(value));const request=parseCapitalRecognitionRequest((value as Record<string,unknown>).body,business),outcome=parseCapitalRecognitionOutcome({state:'committed',receipt:value},request);require(outcome.state==='committed'&&request.originId===originId&&request.expectedRevision===index.toString()&&request.effectiveOn>=origin.effectiveOn&&request.effectiveOn<=asOfOn&&(request.kind==='depreciation')===(origin.cause==='fixed_asset'));return outcome.receipt;});
 type Entry=typeof entries[number];const ids=new Set<string>(),operations=new Set<string>(),events=new Set<string>(),parents=new Map<string,{entry:Entry;remaining:bigint}>();let residual=origin.cause==='prepaid'?0n:origin.schedule.residualCents===null?null:BigInt(origin.schedule.residualCents);
 for(const entry of entries){const r=entry.body,amount=BigInt(r.cents);require(!ids.has(entry.recognitionId)&&!operations.has(entry.operationId)&&!events.has(entry.eventId));ids.add(entry.recognitionId);operations.add(entry.operationId);events.add(entry.eventId);
  if(r.kind==='depreciation'){require(r.review.residualCents!==null);const reviewed=BigInt(r.review.residualCents);require(residual===null||residual===reviewed);residual=reviewed;}
  if(r.action==='post'){recognized+=amount;parents.set(entry.recognitionId,{entry,remaining:amount});}
  else{const parent=parents.get(r.reversesId!);require(parent&&parent.entry.sourceSha256===r.originalSourceSha256&&parent.remaining>=amount&&parent.entry.body.kind===r.kind&&parent.entry.body.effectiveOn<=r.effectiveOn&&parent.entry.body.startsOn===r.startsOn&&parent.entry.body.throughOn===r.throughOn&&parent.entry.body.expenseMappingId===r.expenseMappingId&&parent.entry.body.controlMappingId===r.controlMappingId&&isDeepStrictEqual(parent.entry.body.review,r.review));parent.remaining-=amount;recognized-=amount;}
  require(recognized>=0n);
 }
 residual??=0n;const c=raw.capacity;require(exact(c,['basisCents','recognizedCents','residualCents','availableCents','recordedCarryingCents','verifiedCarryingValue'])&&[c.basisCents,c.recognizedCents,c.residualCents,c.availableCents,c.recordedCarryingCents].every(isFinanceCents)&&c.basisCents===basis.toString()&&c.recognizedCents===recognized.toString()&&c.residualCents===residual.toString()&&recognized<=basis&&(basis===0n||basis-recognized>=residual)&&c.recordedCarryingCents===(basis-recognized).toString()&&c.availableCents===(basis-recognized>residual?basis-recognized-residual:0n).toString()&&c.verifiedCarryingValue===false);
 return Object.freeze({sourceSha256,revision:raw.revision,origin,entries:Object.freeze(entries),basisCorrections:Object.freeze(corrections),capacity:Object.freeze({basisCents:c.basisCents as string,recognizedCents:c.recognizedCents as string,residualCents:c.residualCents as string,availableCents:c.availableCents as string,recordedCarryingCents:c.recordedCarryingCents as string,verifiedCarryingValue:false as const}),financialHistoryVerified:false as const,postingAuthorized:false as const,cleanCloseEligible:false as const});
}
