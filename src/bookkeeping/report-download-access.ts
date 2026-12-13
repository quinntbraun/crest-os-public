import 'server-only';
import {parseReportDownloadMetadata,parseReportDownloadAccess} from './report-download-contract.ts';
import {customerUuid} from '../customer/customer-contract.ts';
export async function recordReportDownloadAccess(query:(sql:string,args:unknown[])=>Promise<unknown>,args:unknown[],business:string,epoch:string,input:unknown){
 const metadata=parseReportDownloadMetadata(input);if(args.length!==8||args[7]!==business||metadata.businessId!==business||!customerUuid(epoch))throw Error('REPORT_DOWNLOAD_ACCESS_REQUIRED');
 const result=parseReportDownloadAccess(await query('SELECT crest_commands.record_financial_report_download_access($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::jsonb) AS result',[...args,epoch,JSON.stringify(metadata)]),metadata);
 if(result.scope.actorId!==args[2]||result.scope.recoveryEpoch!==epoch||Date.parse(result.recordedAt)<Date.parse(metadata.observedAt))throw Error('REPORT_DOWNLOAD_ACCESS_REQUIRED');return result;
}
