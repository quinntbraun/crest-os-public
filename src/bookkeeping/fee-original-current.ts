import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {parseMoneyAccountFeeOperation} from './money-account-fee-command-contract.ts';
import {feeOriginalKind,parseFeeOriginalCurrent} from './fee-original-current-contract.ts';
import type {FeeOriginalKind} from './fee-original-current-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const signature='crest_commands.read_fictional_fee_original_current(bytea,uuid,uuid,text,uuid,uuid,timestamp with time zone,uuid,text,uuid,uuid,uuid,uuid)';
export async function feeOriginalCurrentAvailable(query:Query){
 const result=await query(`SELECT coalesce(p.oid IS NOT NULL AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE'),false) AS result FROM (SELECT to_regprocedure($1::text) AS oid) s LEFT JOIN pg_proc p ON p.oid=s.oid`,[signature]);
 if(typeof result!=='boolean')throw Error('FEE_ORIGINAL_CURRENT_REVIEW_REQUIRED');return result;
}
export async function readFeeOriginalCurrent(query:Query,args:unknown[],businessId:string,kind:FeeOriginalKind,input:unknown){
 feeOriginalKind(kind);if(args.length!==8||args[7]!==businessId||!customerUuid(businessId))throw Error('FEE_ORIGINAL_CURRENT_REVIEW_REQUIRED');const operation=parseMoneyAccountFeeOperation(input);
 return parseFeeOriginalCurrent(await query('SELECT crest_commands.read_fictional_fee_original_current($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::text,$10::uuid,$11::uuid,$12::uuid,$13::uuid) AS result',[...args,kind,operation.operationId,operation.recoveryEpoch,operation.feeId,operation.componentId]),businessId,kind,operation);
}
