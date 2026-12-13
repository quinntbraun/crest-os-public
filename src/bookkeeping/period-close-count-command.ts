import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {parseInvoiceSetupRead} from './invoice-setup-contract.ts';
import {parsePeriodCloseBalanceControls} from './period-close-balance-contract.ts';
import {preparePeriodClosePhysicalCount,savedCountWarnings} from './period-close-physical-count-contract.ts';
import {parsePeriodCloseCountSaveRequest,parsePeriodCloseCountOperation,parsePeriodCloseCountRetirement,parsePeriodCloseCountOutcome} from './period-close-count-command-contract.ts';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSE_COUNT_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],businessId:string,epoch:string){require(args.length===8&&args[7]===businessId&&customerUuid(businessId)&&customerUuid(epoch));}
// Caller owns an acknowledged finance transaction. Never retry a possibly committed
// write here; return only after the caller's COMMIT has been acknowledged.
export async function savePeriodClosePhysicalCount(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown,feeReports=false,ownerMoneyReports:boolean|'actualReturn'=false,ownerBalances=false){
 require(!ownerBalances||ownerMoneyReports==='actualReturn');
 scope(args,businessId,epoch);const request=parsePeriodCloseCountSaveRequest(input);require(request.operation.recoveryEpoch===epoch);
 const requestedOn=request.count.asOfOn as string;
 const setup=parseInvoiceSetupRead(await query('SELECT crest_commands.read_fictional_invoice_setup('+authority+',$9::date) AS result',[...args,requestedOn]),businessId,requestedOn),period=setup.period;
 require(period&&period.id===request.operation.periodId&&(period.state==='open'||period.state==='locked')&&typeof period.generation==='string');
 const binding={businessId,periodId:period.id,generation:period.generation,startsOn:period.startsOn,throughOn:period.throughOn,timeZone:period.timeZone,state:period.state as 'open'|'locked'};
 const inventory=parsePeriodCloseBalanceControls(await query('SELECT crest_commands.'+(ownerBalances?'read_fictional_period_close_balance_controls_v6':ownerMoneyReports==='actualReturn'?'read_fictional_period_close_balance_controls_v5':ownerMoneyReports?'read_fictional_period_close_balance_controls_v4':feeReports?'read_fictional_period_close_balance_controls_v3':'read_fictional_period_close_balance_controls')+'('+authority+',$9::uuid,$10::bigint) AS result',[...args,period.id,period.generation]),binding);
 const prepared=preparePeriodClosePhysicalCount(request.count,inventory);
 const body={schemaVersion:1,businessId,periodId:prepared.periodId,periodGeneration:prepared.periodGeneration,accountId:prepared.accountId,sourceSha256:prepared.sourceSha256,asOfOn:prepared.asOfOn,observedAt:prepared.observedAt,reason:prepared.reason,evidence:prepared.evidence,detail:prepared.detail};
 const raw=await query('SELECT crest_commands.'+(ownerBalances?'save_fictional_period_close_physical_count_v167':ownerMoneyReports==='actualReturn'?'save_fictional_period_close_physical_count_v157':ownerMoneyReports?'save_fictional_period_close_physical_count_with_owner_money':feeReports?'save_fictional_period_close_physical_count_with_fees':'save_fictional_period_close_physical_count')+'('+authority+',$9::uuid,$10::uuid,$11::bigint,$12::jsonb) AS result',[...args,epoch,request.operation.operationId,request.expectedRevision,JSON.stringify(body)]);
 const result=parsePeriodCloseCountOutcome(raw,businessId,request.operation,epoch,'save');
 if(result.state==='committed'){
  savedCountWarnings(prepared,result.receipt.reviewState);
  require(result.receipt.revision===(BigInt(request.expectedRevision)+1n).toString()&&result.receipt.sourceSha256===prepared.sourceSha256&&result.receipt.periodGeneration===prepared.periodGeneration&&result.receipt.asOfOn===prepared.asOfOn&&result.receipt.bookCents===prepared.bookCents&&result.receipt.countedCents===prepared.countedCents&&result.receipt.differenceCents===prepared.differenceCents);
 }
 return result;
}
export async function recoverPeriodClosePhysicalCount(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason?:string){
 scope(args,businessId,reviewEpoch);const operation=parsePeriodCloseCountOperation(input),retiring=reason!==undefined;
 if(retiring)parsePeriodCloseCountRetirement({operation,reason});
 const values=[...args,reviewEpoch,operation.operationId,operation.recoveryEpoch];
 const raw=retiring?await query('SELECT crest_commands.retire_fictional_period_close_physical_count('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...values,operation.periodId,operation.accountId,reason]):await query('SELECT crest_commands.lookup_fictional_period_close_physical_count('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',values);
 return parsePeriodCloseCountOutcome(raw,businessId,operation,reviewEpoch,retiring?'retire':'lookup');
}
