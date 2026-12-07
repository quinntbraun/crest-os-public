import 'server-only';
import {customerDate,customerUuid} from '../customer/customer-contract.ts';
import {parseTransferFeeOptions} from './transfer-fee-contract.ts';
export async function readTransferFeeOptions(query:(sql:string,args:unknown[])=>Promise<unknown>,args:unknown[],businessId:string,actualOn:unknown){if(args.length!==8||args[7]!==businessId||!customerUuid(businessId)||!customerDate(actualOn))throw Error('TRANSFER_FEE_REVIEW_REQUIRED');return parseTransferFeeOptions(await query('SELECT crest_commands.read_fictional_transfer_fee_options($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::date) AS result',[...args,actualOn]),businessId,actualOn);}
