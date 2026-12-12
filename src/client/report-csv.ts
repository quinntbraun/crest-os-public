import {parseReportDownloadMetadata} from '../bookkeeping/report-download-contract';
import {financeHistoryCsv} from './finance-accounts';

type Metadata=ReturnType<typeof parseReportDownloadMetadata>;
export type ReportCsv=Readonly<{scope:Omit<Metadata,'sha256'|'byteSize'>;rows:readonly (readonly (string|bigint)[])[]}>;

// Snapshot text and scope before asynchronous hashing; never persist report rows.
export async function prepareReportCsv(input:ReportCsv,signal:AbortSignal){
 signal.throwIfAborted();
 const scope={...input.scope};
 if(!Array.isArray(input.rows)||input.rows.length>100000||!/^crest-[a-z0-9-]+\.csv$/.test(scope.filename))throw Error('REPORT_CSV_REVIEW_REQUIRED');
 for(const row of input.rows){if(!Array.isArray(row)||row.length>64||row.some(value=>typeof value!=='string'&&typeof value!=='bigint'))throw Error('REPORT_CSV_REVIEW_REQUIRED');}
 const text=financeHistoryCsv([['Report',scope.kind],['Business ID',scope.businessId],['Period',scope.period],['Observed UTC',scope.observedAt],['Time zone',scope.timeZone],['Units',scope.units],[],...input.rows]),bytes=new TextEncoder().encode(text);
 if(bytes.byteLength>16777216||text.includes('\0')||new TextDecoder('utf-8',{fatal:true}).decode(bytes)!==text)throw Error('REPORT_CSV_REVIEW_REQUIRED');
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(bytes)));
 signal.throwIfAborted();
 const metadata=parseReportDownloadMetadata({...scope,byteSize:bytes.byteLength,sha256:Array.from(digest,byte=>byte.toString(16).padStart(2,'0')).join('')});
 return Object.freeze({metadata,bytes});
}
