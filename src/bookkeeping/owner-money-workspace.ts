import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {parseOwnerMoneyScope,parseOwnerMoneyDirectory,parseOwnerActualReturnDirectory} from './owner-money-workspace-contract.ts';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
export async function readOwnerMoneyDirectory(query:Query,args:unknown[],businessId:string,input:unknown){
 if(args.length!==8||args[7]!==businessId||!customerUuid(businessId))throw Error('OWNER_MONEY_WORKSPACE_REVIEW_REQUIRED');
 const scope=parseOwnerMoneyScope(input),authority=[...args];
 return parseOwnerMoneyDirectory(await query('SELECT crest_commands.read_fictional_owner_money_directory($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::date,$10::text,$11::uuid) AS result',[...authority,scope.actualOn,scope.kind,scope.afterId]),businessId,scope);
}
// Explicit held157 directory; no normal route or runtime admission is added here.
export async function readOwnerActualReturnDirectory(query:Query,args:unknown[],businessId:string,input:unknown){
 if(args.length!==8||args[7]!==businessId||!customerUuid(businessId))throw Error('OWNER_MONEY_WORKSPACE_REVIEW_REQUIRED');
 const scope=parseOwnerMoneyScope(input),authority=[...args];
 return parseOwnerActualReturnDirectory(await query('SELECT crest_commands.read_fictional_owner_money_directory_v2($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::date,$10::text,$11::uuid) AS result',[...authority,scope.actualOn,scope.kind,scope.afterId]),businessId,scope);
}
