import 'server-only';
import {customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {parseCloseWorkReviewHistory} from './period-close-work-review-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
export async function readCloseWorkReviewHistory(query:Query,args:unknown[],businessId:string,scope:Parameters<typeof parseCloseWorkReviewHistory>[2],before:string|null,expectedLatest:string|null=null,ownerMoneyReports:boolean|'actualReturn'=false,ownerBalances=false){
 if(ownerBalances&&ownerMoneyReports!=='actualReturn')throw Error('CLOSE_WORK_HISTORY_REQUIRED');
 if(args.length!==8||args[7]!==businessId||!customerUuid(businessId)||!customerUuid(scope.periodId)||!customerUuid(scope.itemId)||!customerVersion(scope.periodGeneration,true)||(scope.itemKind!=='pending_draft'&&scope.itemKind!=='unbilled_work'&&scope.itemKind!=='balance_account')||(before!==null&&!customerVersion(before)))throw Error('CLOSE_WORK_HISTORY_REQUIRED');
 const raw=await query('SELECT crest_commands.'+(ownerBalances?'read_fictional_period_close_work_review_history_v167':ownerMoneyReports==='actualReturn'?'read_fictional_period_close_work_review_history_v157':ownerMoneyReports?'read_fictional_period_close_work_review_history_with_owner_money':'read_fictional_period_close_work_review_history')+'($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::bigint,$11::text,$12::uuid,$13::bigint) AS result',[...args,scope.periodId,scope.periodGeneration,scope.itemKind,scope.itemId,before]);return parseCloseWorkReviewHistory(raw,businessId,scope,before,expectedLatest);
}
