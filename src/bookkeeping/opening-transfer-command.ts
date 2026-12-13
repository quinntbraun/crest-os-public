import 'server-only';
import {readBusinessTransferOptions} from './business-transfer-command.ts';
import {customerUuid,customerDate,customerVersion} from '../customer/customer-contract.ts';
import {financeAccountReviewReason} from './finance-account-contract.ts';
import {parseOpeningTransferSaveRequest,parseOpeningTransferOperation,parseOpeningTransferOutcome,openingTransferReceiptMatches,parseOpeningTransferLots,parseOpeningTransferHistory} from './opening-transfer-command-contract.ts';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function require(value:unknown):asserts value{if(!value)throw Error('OPENING_TRANSFER_COMMAND_REVIEW_REQUIRED');}
function scope(args:unknown[],business:string,epoch?:string){require(args.length===8&&args[7]===business&&customerUuid(business)&&(epoch===undefined||customerUuid(epoch)));return Object.freeze([...args]);}
// Caller owns the acknowledged transaction. No resubmission or implicit retry.
export async function saveOpeningTransfer(query:Query,args:unknown[],businessId:string,epoch:string,input:unknown){
 const authority=scope(args,businessId,epoch),request=parseOpeningTransferSaveRequest(input);require(request.operation.recoveryEpoch===epoch);
 const body=JSON.stringify(request.body),operation=request.operation;
 const result=parseOpeningTransferOutcome(await query('SELECT crest_commands.record_fictional_opening_transfer_settlement('+auth+',$9::uuid,$10::uuid,$11::jsonb) AS result',[...authority,epoch,operation.operationId,body]),businessId,operation,epoch,'save');
 if(result.state==='committed')openingTransferReceiptMatches(result.receipt,request);return result;
}
export async function recoverOpeningTransfer(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown){
 const authority=scope(args,businessId,reviewEpoch),operation=parseOpeningTransferOperation(input);
 return parseOpeningTransferOutcome(await query('SELECT crest_commands.lookup_fictional_opening_transfer_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',[...authority,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.componentId,operation.settlementId]),businessId,operation,reviewEpoch,'lookup');
}
export async function retireOpeningTransfer(query:Query,args:unknown[],businessId:string,reviewEpoch:string,input:unknown,reason:unknown){
 const authority=scope(args,businessId,reviewEpoch),operation=parseOpeningTransferOperation(input);require(financeAccountReviewReason(reason));
 return parseOpeningTransferOutcome(await query('SELECT crest_commands.retire_fictional_opening_transfer_original('+auth+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',[...authority,reviewEpoch,operation.operationId,operation.recoveryEpoch,operation.componentId,operation.settlementId,reason]),businessId,operation,reviewEpoch,'retire');
}
export async function readOpeningTransferLots(query:Query,args:unknown[],businessId:string,status:unknown,afterSequence:unknown){
 const authority=scope(args,businessId);require((status==='all'||status==='in_transit'||status==='settled')&&(afterSequence===null||customerVersion(afterSequence)));
 return parseOpeningTransferLots(await query('SELECT crest_commands.read_fictional_opening_transfer_lots('+auth+',$9::text,$10::bigint) AS result',[...authority,status,afterSequence]),businessId,status,afterSequence);
}
export async function readOpeningTransferHistory(query:Query,args:unknown[],businessId:string,componentId:unknown,afterSequence:unknown){
 const authority=scope(args,businessId);require(customerUuid(componentId)&&(afterSequence===null||customerVersion(afterSequence)));
 return parseOpeningTransferHistory(await query('SELECT crest_commands.read_fictional_opening_transfer_history('+auth+',$9::uuid,$10::bigint) AS result',[...authority,componentId,afterSequence]),businessId,componentId,afterSequence);
}
// Shares the existing dated eligible-channel reader, without creating any money.
export async function readOpeningTransferOptions(query:Query,args:unknown[],businessId:string,actualOn:unknown){
 require(customerDate(actualOn));return readBusinessTransferOptions(query,[...scope(args,businessId)],businessId,actualOn);
}
