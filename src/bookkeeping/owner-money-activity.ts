import 'server-only';
import {customerUuid,customerDate} from '../customer/customer-contract.ts';
import {parseOwnerMoneyHistoryScope,parseOwnerMoneyHistory,parseOwnerActualReturnHistory,parseOwnerMoneyActionOptions} from './owner-money-activity-contract.ts';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function scope(args:unknown[],businessId:string){if(args.length!==8||args[7]!==businessId||!customerUuid(businessId))throw Error('OWNER_MONEY_ACTIVITY_REVIEW_REQUIRED');return [...args];}
export async function readOwnerMoneyHistory(query:Query,args:unknown[],businessId:string,input:unknown){
 const auth=scope(args,businessId),request=parseOwnerMoneyHistoryScope(input),cursor=request.beforeCursor;
 return parseOwnerMoneyHistory(await query('SELECT crest_commands.read_fictional_owner_money_history('+authority+',$9::date,$10::text,$11::uuid,$12::bigint,$13::bigint) AS result',[...auth,request.actualOn,request.kind,request.rootId,cursor?.commitSequence??null,cursor?.eventSequence??null]),businessId,request);
}
export async function readOwnerMoneyActionOptions(query:Query,args:unknown[],businessId:string,actualOn:unknown){
 const auth=scope(args,businessId);if(actualOn!==null&&!customerDate(actualOn))throw Error('OWNER_MONEY_ACTIVITY_REVIEW_REQUIRED');
 return parseOwnerMoneyActionOptions(await query('SELECT crest_commands.read_fictional_owner_money_action_options('+authority+',$9::date) AS result',[...auth,actualOn]),businessId,actualOn);
}
export async function readOwnerActualReturnHistory(query:Query,args:unknown[],businessId:string,input:unknown){
 const auth=scope(args,businessId),request=parseOwnerMoneyHistoryScope(input),cursor=request.beforeCursor;
 return parseOwnerActualReturnHistory(await query('SELECT crest_commands.read_fictional_owner_money_history_v2('+authority+',$9::date,$10::text,$11::uuid,$12::bigint,$13::bigint) AS result',[...auth,request.actualOn,request.kind,request.rootId,cursor?.commitSequence??null,cursor?.eventSequence??null]),businessId,request);
}
