import 'server-only';
import {customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {parseFeeReviewCursor,parseFeeReviewDirectory,parseFeeReferenceHistory} from './fee-review-contract.ts';
type Query=(sql:string,args:unknown[])=>Promise<unknown>;
const auth='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
function scope(args:unknown[],businessId:string){if(args.length!==8||args[7]!==businessId||!customerUuid(businessId))throw Error('FEE_REVIEW_REQUIRED');}
export async function readFeeReviewDirectory(query:Query,args:unknown[],businessId:string,filter:unknown,cursor:unknown){scope(args,businessId);if(filter!=='needs_reference'&&filter!=='all')throw Error('FEE_REVIEW_REQUIRED');const after=parseFeeReviewCursor(cursor);return parseFeeReviewDirectory(await query('SELECT crest_commands.read_fictional_fee_review_directory('+auth+',$9::text,$10::bigint,$11::uuid) AS result',[...args,filter,after?.commitSequence??null,after?.journalLineId??null]),businessId,filter,after);}
export async function readFeeReferenceHistory(query:Query,args:unknown[],businessId:string,journalLineId:unknown,before:unknown){scope(args,businessId);if(!customerUuid(journalLineId)||(before!==null&&!customerVersion(before)))throw Error('FEE_REVIEW_REQUIRED');return parseFeeReferenceHistory(await query('SELECT crest_commands.read_fictional_fee_reference_history('+auth+',$9::uuid,$10::bigint) AS result',[...args,journalLineId,before]),businessId,journalLineId,before);}
