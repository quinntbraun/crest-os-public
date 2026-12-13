import 'server-only';
import {customerUuid} from '../customer/customer-contract.ts';
import {parseUnclassifiedOutflowDirectory} from './unclassified-outflow-directory-contract.ts';
export async function readUnclassifiedOutflowDirectory(query:(sql:string,args:unknown[])=>Promise<unknown>,args:unknown[],business:string,after:unknown){
 if(args.length!==8||args[7]!==business||!customerUuid(args[2])||!customerUuid(business)||after!==null&&!customerUuid(after))throw Error('UNCLASSIFIED_DIRECTORY_REVIEW_REQUIRED');
 const authority=[...args],actor=args[2];
 const result=await query('SELECT crest_commands.read_unclassified_outflow_directory($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid) AS result',[...authority,after]);
 return parseUnclassifiedOutflowDirectory(result,business,actor,after as string|null);
}
