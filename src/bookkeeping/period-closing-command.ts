import 'server-only';
import {customerUuid,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parsePeriodClosingBody,parsePeriodClosingReference,parsePeriodClosingResultWire} from './period-closing-contract.ts';
import {parsePeriodCloseSourceSnapshot} from './period-close-source-snapshot.ts';
import {parsePeriodCloseSourceConfirmation,preparePeriodClosingPlan,verifiedPeriodClosingPlan} from './period-closing-plan.ts';
import {parseInvoiceSetupRead} from './invoice-setup-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
type Binding=Parameters<typeof parsePeriodCloseSourceSnapshot>[1];
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_REVIEW_REQUIRED');}
function authorize(args:readonly unknown[],businessId:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId));}
// Caller owns the transaction. Keep the full source snapshot and process-local
// capabilities on the server; the editor receives only the typed review.
export async function reviewPeriodClosing(query:Query,args:readonly unknown[],businessId:string,binding:Binding,confirmation:unknown=null){
 authorize(args,businessId);require(binding.businessId===businessId&&binding.state==='open');
 const scope=Object.freeze({...binding}),authorityArgs=[...args],approved=confirmation===null?null:parsePeriodCloseSourceConfirmation(confirmation);
 const wire=await query('SELECT crest_commands.read_fictional_period_close_sources_v168('+authority+',$9::uuid,$10::bigint) AS result',[...authorityArgs,scope.periodId,scope.generation]);
 const source=await parsePeriodCloseSourceSnapshot(wire,scope);
 if(approved&&approved.sourceSha256!==source.sourceSha256)return Object.freeze({state:'conflict' as const,reason:'source' as const});
 const plan=approved?preparePeriodClosingPlan(source,approved).forOwnerReview():null;
 return Object.freeze({state:'review' as const,profile:'crest.period-closing-review.v1' as const,businessId,periodId:scope.periodId,expectedGeneration:scope.generation,sourceSha256:source.sourceSha256,workspace:source.workspace,plan,lockAuthorized:false as const,lockPerformed:false as const});
}
export async function recoverPeriodClosing(query:Query,args:readonly unknown[],businessId:string,value:unknown){
 authorize(args,businessId);const ref=parsePeriodClosingReference(value);
 return parsePeriodClosingResultWire(await query('SELECT crest_commands.lookup_fictional_period_closing_current_v168('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,ref.recoveryEpoch,ref.operationId,ref.closingId]),businessId,ref);
}
// Caller owns the transaction: a returned receipt must be acknowledged only after
// COMMIT succeeds. The fence precedes lookup to avoid shared-lock upgrades.
export async function savePeriodClosing(query:Query,args:readonly unknown[],businessId:string,epoch:string,value:unknown,binding:Binding){
 authorize(args,businessId);require(customerUuid(epoch));const body=parsePeriodClosingBody(value);require(body.reference.recoveryEpoch===epoch&&binding.businessId===businessId&&binding.periodId===body.periodId&&binding.generation===body.expectedGeneration);
 const locked=await query('SELECT crest_commands.lock_fictional_period_closing_save_v168('+authority+',$9::uuid) AS result',[...args,epoch]);
 require(exact(locked,['actorId','businessId','sessionId','recoveryEpoch','capability'])&&locked.actorId===args[2]&&locked.businessId===businessId&&locked.sessionId===args[1]&&locked.recoveryEpoch===epoch&&locked.capability==='finance.post');
 const original=await recoverPeriodClosing(query,args,businessId,body.reference);
 if(original.state==='committed')return parsePeriodClosingResultWire(original,businessId,body.reference,body);
 if(original.state==='review_required'||original.state==='retired')return original;
 require(original.state==='absent');
 // The save fence holds the business finance lock. Inspect generation without a
 // failing SQL read so a losing concurrent request can commit a clean conflict.
 const current=parseInvoiceSetupRead(await query('SELECT crest_commands.read_fictional_invoice_setup('+authority+',$9::date) AS result',[...args,binding.startsOn]),businessId,binding.startsOn).period;
 require(current&&current.id===body.periodId&&current.startsOn===binding.startsOn&&current.throughOn===binding.throughOn&&current.timeZone===binding.timeZone);
 if(current.generation!==body.expectedGeneration||current.state!=='open')return Object.freeze({state:'conflict' as const,reason:'generation' as const});
 const wire=await query('SELECT crest_commands.read_fictional_period_close_sources_v168('+authority+',$9::uuid,$10::bigint) AS result',[...args,body.periodId,body.expectedGeneration]);
 const source=await parsePeriodCloseSourceSnapshot(wire,binding);
 if(source.sourceSha256!==body.sourceSha256)return Object.freeze({state:'conflict' as const,reason:'source' as const});
 const plan=verifiedPeriodClosingPlan(preparePeriodClosingPlan(source,body.confirmation));
 if(plan.planSha256!==body.planSha256)return Object.freeze({state:'conflict' as const,reason:'plan' as const});
 const result=parsePeriodClosingResultWire(await query('SELECT crest_commands.close_fictional_accounting_period_v168('+authority+',$9::uuid,$10::jsonb,$11::jsonb) AS result',[...args,epoch,JSON.stringify(body),JSON.stringify(plan.material)]),businessId,body.reference,body);
 require(result.state==='committed'||result.state==='conflict'||result.state==='blocked');if(result.state==='committed')require(result.receipt.actorId===args[2]);return result;
}
export async function retirePeriodClosing(query:Query,args:readonly unknown[],businessId:string,reviewEpoch:string,value:unknown,reason:string){
 authorize(args,businessId);require(customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));const ref=parsePeriodClosingReference(value);
 const result=parsePeriodClosingResultWire(await query('SELECT crest_commands.retire_fictional_period_closing_v168('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',[...args,reviewEpoch,ref.recoveryEpoch,ref.operationId,ref.closingId,reason]),businessId,ref);
 require(result.state==='committed'||result.state==='retired'||result.state==='review_required');return result;
}
