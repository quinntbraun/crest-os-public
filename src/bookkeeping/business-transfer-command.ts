import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseBusinessTransferSaveRequest,parseBusinessTransferOperation,parseBusinessTransferOutcome,parseBusinessTransferHistory} from './business-transfer-command-contract.ts';
import {parseBusinessTransferOptions,parseBusinessTransferDirectory} from './business-transfer-workspace-contract.ts';
import {customerDate,customerVersion} from '../customer/customer-contract.ts';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('BUSINESS_TRANSFER_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],business:string,epoch?:string){require(args.length===8&&args[7]===business&&customerUuid(business)&&(epoch===undefined||customerUuid(epoch)));return Object.freeze([...args]);}
// Caller owns the acknowledged finance transaction. These methods never retry a
// submitted write, begin/commit a second transaction, or authorize a new attempt.
export async function saveBusinessTransfer(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 const authority=scope(args,businessId,epoch),request=parseBusinessTransferSaveRequest(input);require(request.operation.recoveryEpoch===epoch);
 // Seal every value before the first await; caller mutations cannot change the
 // operation, submitted body, or response comparison while SQL is in flight.
 const body=JSON.stringify(request.body),operation=request.operation;
 const result=parseBusinessTransferOutcome(await query('SELECT crest_commands.record_fictional_business_transfer('+auth+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...authority,epoch,operation.operationId,body]),businessId,operation,epoch,'save');
 if(result.state==='committed'){
  const receipt=result.receipt,b=request.body;require(receipt.kind===b.kind&&receipt.actualOn===b.actualOn&&receipt.grossCents===b.grossCents&&receipt.netCents===b.netCents&&receipt.feeState===b.feeState&&receipt.feeCents===b.feeCents);
  if(b.expectedRemainingCents!==null)require(receipt.remainingTransitCents===(BigInt(b.expectedRemainingCents)-BigInt(b.grossCents)).toString());
 }
 return result;
}
export async function recoverBusinessTransfer(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown){
 const authority=scope(args,businessId,reviewEpoch),operation=parseBusinessTransferOperation(input);
 const raw=await query('SELECT crest_commands.lookup_fictional_business_transfer_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',[...authority,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.transferId,operation.legId]);
 return parseBusinessTransferOutcome(raw,businessId,operation,reviewEpoch,'lookup');
}
export async function readBusinessTransferHistory(query:Query,args:unknown[],businessId:string,transferId:string){
 const authority=scope(args,businessId);require(customerUuid(transferId));
 return parseBusinessTransferHistory(await query('SELECT crest_commands.read_fictional_business_transfer_history('+auth+',$9::uuid) AS result',[...authority,transferId]),businessId,transferId);
}
export async function retireBusinessTransfer(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason:unknown){
 const authority=scope(args,businessId,reviewEpoch),operation=parseBusinessTransferOperation(input);require(financeAccountReviewReason(reason));
 const raw=await query('SELECT crest_commands.retire_fictional_business_transfer_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...authority,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.transferId,operation.legId,reason]);
 return parseBusinessTransferOutcome(raw,businessId,operation,reviewEpoch,'retire');
}
export async function readBusinessTransferOptions(query:Query,args:unknown[],businessId:string,actualOn:unknown){
 const authority=scope(args,businessId);require(customerDate(actualOn));return parseBusinessTransferOptions(await query('SELECT crest_commands.read_fictional_business_transfer_options('+auth+',$9::date) AS result',[...authority,actualOn]),businessId,actualOn);
}
export async function readBusinessTransferDirectory(query:Query,args:unknown[],businessId:string,status:unknown,afterSequence:unknown){
 const authority=scope(args,businessId);require((status==='all'||status==='in_transit'||status==='settled')&&(afterSequence===null||customerVersion(afterSequence)));
 return parseBusinessTransferDirectory(await query('SELECT crest_commands.read_fictional_business_transfer_directory('+auth+',$9::text,$10::bigint) AS result',[...authority,status,afterSequence]),businessId,status,afterSequence);
}
