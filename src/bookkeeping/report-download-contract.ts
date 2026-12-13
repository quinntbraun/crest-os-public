import {customerUuid,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
const retainedReports=['income','revenue','expenses','balance_sheet','ledger_balances','journal_page','mileage_history','customer_funds','receivable_aging'] as const;
const ownerReports=['operating_summary','general_ledger','analysis_workbook','reference_history'] as const;
export const reportDownloadKinds=[...retainedReports,...ownerReports] as const;
const keys=['businessId','kind','period','observedAt','timeZone','filename','sha256','byteSize','units'] as const;
function require(value:unknown):asserts value{if(!value)throw Error('REPORT_DOWNLOAD_ACCESS_REQUIRED');}
export function parseReportDownloadMetadata(value:unknown){
 require(exact(value,keys)&&customerUuid(value.businessId)&&typeof value.kind==='string'&&reportDownloadKinds.some(kind=>kind===value.kind)
  &&typeof value.period==='string'&&value.period.length>0&&value.period.length<=200&&Array.from(value.period).every(character=>character.charCodeAt(0)>=32&&character.charCodeAt(0)!==127)
  &&customerInstant(value.observedAt)&&typeof value.timeZone==='string'&&/^[A-Za-z_0-9+\-/]{1,80}$/.test(value.timeZone)
  &&typeof value.filename==='string'&&value.filename.length<=185&&/^crest-[a-z0-9-]+\.(pdf|csv|xlsx)$/.test(value.filename)
  && ((value.kind==='analysis_workbook')===value.filename.endsWith('.xlsx'))
  &&typeof value.sha256==='string'&&/^[a-f0-9]{64}$/.test(value.sha256)&&Number.isSafeInteger(value.byteSize)&&Number(value.byteSize)>0&&Number(value.byteSize)<=16777216
  &&(value.units==='USD'||value.units==='Miles')&&((value.kind==='mileage_history')===(value.units==='Miles')));
 return Object.freeze({businessId:value.businessId,kind:value.kind as typeof reportDownloadKinds[number],period:value.period,observedAt:value.observedAt,timeZone:value.timeZone,filename:value.filename,sha256:value.sha256,byteSize:Number(value.byteSize),units:value.units});
}
export function parseReportDownloadAccess(value:unknown,expected:ReturnType<typeof parseReportDownloadMetadata>){
 require(exact(value,['schemaVersion','state','operationId','auditEventId','recordedAt','scope'])&&value.schemaVersion===1&&value.state==='authorized_handoff'&&customerUuid(value.operationId)&&customerUuid(value.auditEventId)&&customerInstant(value.recordedAt));
 const scope=value.scope;
 require(exact(scope,[...keys,'profile','sourceSchemaVersion','actorId','recoveryEpoch'])&&customerUuid(scope.actorId)&&customerUuid(scope.recoveryEpoch));
 const retained=scope.profile==='crest.financial-report-download.v1'&&Number.isInteger(scope.sourceSchemaVersion)
   &&[157,158,173,174,175,176].includes(Number(scope.sourceSchemaVersion))&&retainedReports.some(kind=>kind===scope.kind);
 const owner=scope.profile==='crest.financial-report-download.v2'&&(scope.sourceSchemaVersion===177||scope.sourceSchemaVersion===178||scope.sourceSchemaVersion===179||scope.sourceSchemaVersion===180||scope.sourceSchemaVersion===181||scope.sourceSchemaVersion===182||scope.sourceSchemaVersion===183||scope.sourceSchemaVersion===184);
 require(retained||owner);
 const metadata=parseReportDownloadMetadata(Object.fromEntries(keys.map(key=>[key,scope[key]])));require(JSON.stringify(metadata)===JSON.stringify(expected));
 return Object.freeze({schemaVersion:1 as const,state:'authorized_handoff' as const,operationId:value.operationId,auditEventId:value.auditEventId,recordedAt:value.recordedAt,scope:Object.freeze({...metadata,profile:scope.profile,sourceSchemaVersion:scope.sourceSchemaVersion,actorId:scope.actorId,recoveryEpoch:scope.recoveryEpoch})});
}
