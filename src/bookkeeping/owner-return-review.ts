import 'server-only';
import {customerUuid,customerDate} from '../customer/customer-contract.ts';
import {parseOwnerReturnReview} from './owner-return-review-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
export async function readOwnerReturnReview(query:Query,args:unknown[],businessId:string,settlementId:unknown,actualOn:unknown){
 if(args.length!==8||args[7]!==businessId||!customerUuid(businessId)||!customerUuid(settlementId)||!customerDate(actualOn))throw Error('OWNER_RETURN_REVIEW_REQUIRED');
 const raw=await query('SELECT crest_commands.read_fictional_owner_return_review($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::date,$10::uuid) AS result',[...args,actualOn,settlementId]);
 return parseOwnerReturnReview(raw,businessId,settlementId,actualOn);
}

