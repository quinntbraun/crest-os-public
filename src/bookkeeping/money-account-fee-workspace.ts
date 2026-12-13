import 'server-only';
import {customerUuid,customerDate,customerVersion} from '../customer/customer-contract.ts';
import {parseMoneyAccountFeeOptions,parseMoneyAccountFeeDirectory} from './money-account-fee-workspace-contract.ts';
type Query=(sql:string,values:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function scope(args:unknown[],businessId:string){if(args.length!==8||args[7]!==businessId||!customerUuid(businessId))throw Error('MONEY_ACCOUNT_FEE_WORKSPACE_REVIEW_REQUIRED');}
export async function readMoneyAccountFeeOptions(query:Query,args:unknown[],businessId:string,actualOn:unknown){scope(args,businessId);if(!customerDate(actualOn))throw Error('MONEY_ACCOUNT_FEE_WORKSPACE_REVIEW_REQUIRED');return parseMoneyAccountFeeOptions(await query('SELECT crest_commands.read_fictional_money_account_fee_options('+auth+',$9::date) AS result',[...args,actualOn]),businessId,actualOn);}
export async function readMoneyAccountFeeDirectory(query:Query,args:unknown[],businessId:string,beforeSequence:unknown){scope(args,businessId);if(beforeSequence!==null&&!customerVersion(beforeSequence))throw Error('MONEY_ACCOUNT_FEE_WORKSPACE_REVIEW_REQUIRED');return parseMoneyAccountFeeDirectory(await query('SELECT crest_commands.read_fictional_money_account_fee_directory('+auth+',$9::bigint) AS result',[...args,beforeSequence]),businessId,beforeSequence);}
