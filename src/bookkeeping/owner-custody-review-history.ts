import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {parseCustodyReviewHistoryRequest,parseCustodyReviewHistory} from './owner-custody-review-history-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid';
export async function custodyReviewHistoryAvailable(query:Query){
 const value=await query("SELECT coalesce(p.prokind='f' AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND cardinality(p.proconfig)=2 AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE'),false) AS result FROM (SELECT to_regprocedure($1) AS oid) wanted LEFT JOIN pg_catalog.pg_proc p ON p.oid=wanted.oid",['crest_commands.read_fictional_owner_custody_interval_review_history('+auth+',uuid,bigint)']);
 if(typeof value!=='boolean')throw Error('CUSTODY_INTERVAL_HISTORY_REQUIRED');return value;
}
export async function readCustodyReviewHistory(query:Query,args:readonly unknown[],businessId:string,value:unknown){
 if(args.length!==8||args[7]!==businessId||!customerUuid(businessId))throw Error('CUSTODY_INTERVAL_HISTORY_REQUIRED');const request=parseCustodyReviewHistoryRequest(value);
 const raw=await query('SELECT crest_commands.read_fictional_owner_custody_interval_review_history($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::bigint) AS result',[...args,request.channelId,request.beforeSequence]);
 parseCustodyReviewHistory(raw,businessId,request);return raw as object;
}
