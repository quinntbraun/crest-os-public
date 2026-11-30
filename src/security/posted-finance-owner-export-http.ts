import {ownerWorkspace167SourceProfile} from '../tooling/owner-workspace167-catalog.ts';
import {createOwnerWorkspace167FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerWorkspaceFinanceWorkbook167} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createCustodyHistory166FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatCustodyHistoryFinanceWorkbook166} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createCustodyInterval165FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatCustodyIntervalReviewFinanceWorkbook165} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createCustodyFeeReport164FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatCustodyFeeReportFinanceWorkbook164} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerReference163FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerReferenceFinanceWorkbook163} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createFeeOriginal162FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatFeeOriginalFinanceWorkbook162} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerFee161FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerFeeFinanceWorkbook161} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerExternalMatch160FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerExternalMatchFinanceWorkbook160} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerExternalMatch159FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerExternalMatchFinanceWorkbook159} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerExternalEvidence158FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerExternalEvidenceFinanceWorkbook158} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerActualReturn157FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerActualReturnFinanceWorkbook157} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerMoney156FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerMoneyFinanceWorkbook156} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerMoney155FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerMoneyFinanceWorkbook155} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerMoney154FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerMoneyFinanceWorkbook154} from '../bookkeeping/owner-money-finance-workbook.ts';
import {createOwnerMoney153FinanceSourceCollector} from './business-foundation-collector.ts';
import {formatOwnerMoneyFinanceWorkbook153} from '../bookkeeping/owner-money-finance-workbook.ts';
import 'server-only';
import {createHash} from 'node:crypto';
import {zipSync} from 'fflate';
import {customerInstant,customerUuid} from '../customer/customer-contract.ts';
import {verifyFinanceSourceExport} from '../tooling/verify-finance-source-export.ts';
import {createBusinessTransferFinanceSourceCollector,createOpeningTransferFinanceSourceCollector,createTransit149FinanceSourceCollector,createFee150FinanceSourceCollector,createOpeningPostedFinanceSourceCollector,createServiceRefundSourceCollector} from './business-foundation-collector.ts';
import {productionCapability} from './production-capabilities.ts';
import type {ProductionCapabilityConfiguration} from './production-capabilities.ts';
import {getServerBuildIdentity,getServerMigrationIdentity} from '../server/build-identity.ts';
import {validateFinanceExportConnection} from '../server/production-finance-export-configuration.ts';
import {readBrowserCookies} from './browser-http.ts';
import {readFlatJsonBody,privateJsonResponse} from './private-http.ts';
import {createRequestProtection} from './request-protection.ts';
import {sessionCredentialHash} from './session-credential.ts';
import {sessionDatabase} from './session-database.ts';
import type {SessionDatabaseConfiguration} from './session-database.ts';
import {createSessionLifecycle} from './session-lifecycle.ts';
import {createSessionRequestAdmission} from './session-request-admission.ts';
import {createSessionCsrfVerifier} from './session-request-guard.ts';
import {downloadObject} from './source-export-download-contract.ts';
import {createTrustedTransport} from './trusted-transport.ts';
import type {IngressConfiguration,transportFromIncomingMessage} from './trusted-transport.ts';
import {postedFinanceExportLimit,postedFinanceExportName,postedFinanceExportPath,postedFinanceProfileForSchema} from './posted-finance-owner-export-contract.ts';

export type PostedFinanceExportDiagnostic=Readonly<{stage:string;code:string;aborted:boolean;observedAheadMs:number|null;recordedAheadMs:number|null;recordedAfterObservedMs:number|null}>;
type Configuration=SessionDatabaseConfiguration&ProductionCapabilityConfiguration&{origin:string;ingress:IngressConfiguration;businessId:string;
 exportConnectionString:string;appReleaseId:string;sourceSchemaVersion:number;
 syntheticMigrationIdentity?:readonly Readonly<{version:string;name:string}>[];diagnostic?:(detail:PostedFinanceExportDiagnostic)=>void};
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
const digest=(bytes:string|Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
function require(value:unknown):asserts value{if(!value)throw Error('POSTED_FINANCE_EXPORT_UNAVAILABLE');}
export function postedFinanceExportFailure(status=503){
 const response=privateJsonResponse({error:'POSTED_FINANCE_EXPORT_UNAVAILABLE'},status);
 if(status===405)response.headers.set('Allow','POST');
 if(status===429)response.headers.set('Retry-After','60');
 return response;
}

export function createPostedFinanceOwnerExportHttp(config:Configuration,provider:Parameters<typeof createSessionLifecycle>[1],
 tokens:Parameters<typeof createSessionLifecycle>[2]){
 const {businessId,environment,appReleaseId,sourceSchemaVersion}=config;
 // Production admission waits for full runtime/recovery adoption; staged tests require exact migration identity.
 if(sourceSchemaVersion===167&&(environment!=='test'&&!ownerWorkspace167SourceProfile.registered||!config.syntheticMigrationIdentity&&environment==='test'))throw Error('POSTED_FINANCE_EXPORT_CONFIGURATION_REQUIRED');
 const identity=environment==='production'?getServerBuildIdentity():null;
 if(config.syntheticMigrationIdentity!==undefined&&environment!=='test')throw Error('POSTED_FINANCE_EXPORT_CONFIGURATION_REQUIRED');
 const migrationIdentity=environment==='production'?getServerMigrationIdentity():config.syntheticMigrationIdentity??null;
 if(migrationIdentity&&migrationIdentity.length!==sourceSchemaVersion)throw Error('POSTED_FINANCE_EXPORT_CONFIGURATION_REQUIRED');
 if(!['production','test'].includes(environment)||!customerUuid(businessId)||!/^[a-f0-9]{40}$/.test(appReleaseId)
  ||!Number.isSafeInteger(sourceSchemaVersion)||sourceSchemaVersion<89||sourceSchemaVersion>999)
  throw Error('POSTED_FINANCE_EXPORT_CONFIGURATION_REQUIRED');
 if(environment==='production'){
  if(!productionCapability(config,'financeExports')||!identity||!migrationIdentity||identity.appReleaseId!==appReleaseId||identity.sourceSchemaVersion!==sourceSchemaVersion)throw Error('POSTED_FINANCE_EXPORT_CONFIGURATION_REQUIRED');
  validateFinanceExportConnection(config.connectionString,{connectionString:config.exportConnectionString});
 }
 const resolve=createTrustedTransport(config),protect=createRequestProtection(config),csrf=createSessionCsrfVerifier(config);
 const admit=createSessionRequestAdmission(config),database=sessionDatabase(config),sessions=createSessionLifecycle(config,provider,tokens);
 const profile=postedFinanceProfileForSchema(sourceSchemaVersion);
 const collect=sourceSchemaVersion===167?createOwnerWorkspace167FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===166?createCustodyHistory166FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===165?createCustodyInterval165FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===164?createCustodyFeeReport164FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===163?createOwnerReference163FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===162?createFeeOriginal162FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===161?createOwnerFee161FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===160?createOwnerExternalMatch160FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===159?createOwnerExternalMatch159FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===158?createOwnerExternalEvidence158FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===157?createOwnerActualReturn157FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===156?createOwnerMoney156FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===155?createOwnerMoney155FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===154?createOwnerMoney154FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===153?createOwnerMoney153FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===150?createFee150FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===149?createTransit149FinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===148?createOpeningTransferFinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):sourceSchemaVersion===147?createBusinessTransferFinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):(sourceSchemaVersion===144||sourceSchemaVersion===145||sourceSchemaVersion===146)?createOpeningPostedFinanceSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}}):createServiceRefundSourceCollector({businessId,environment,connectionString:config.exportConnectionString,...migrationIdentity?{migrationIdentity}:{}},
  sourceSchemaVersion>=91,sourceSchemaVersion>=93,sourceSchemaVersion>=94,sourceSchemaVersion>=95,sourceSchemaVersion>=96,sourceSchemaVersion>=97,sourceSchemaVersion>=98,sourceSchemaVersion>=99,sourceSchemaVersion>=100,sourceSchemaVersion>=101,sourceSchemaVersion>=102,sourceSchemaVersion>=103,sourceSchemaVersion>=105,sourceSchemaVersion>=107,sourceSchemaVersion>=108,sourceSchemaVersion>=109);
 let active=false;
 async function authorized<T>(credential:string,signal:AbortSignal,work:(args:unknown[],actorId:string)=>Promise<T>){
  const hash=sessionCredentialHash(credential);
  try{
   const session=await sessions.verify(credential,signal,'background',true);
   require(!signal.aborted);
   return await work([hash,session.sessionId,session.actorId,session.provider.issuer,session.provider.subject,
    session.provider.sessionId,new Date(session.provider.expiresAt),businessId],session.actorId);
  }finally{hash.fill(0);}
 }
 async function authorize(credential:string,signal:AbortSignal){
  return authorized(credential,signal,async(args,actorId)=>{
   const context=downloadObject(await database('SELECT crest_commands.authorize_posted_finance_export('+authority+') AS result',args,signal),
    ['schemaVersion','businessId','actorId','recoveryEpoch']);
   const recoveryEpoch=context.recoveryEpoch;
   require(context.schemaVersion===1&&context.businessId===businessId&&context.actorId===actorId&&customerUuid(recoveryEpoch));
   return {actorId,recoveryEpoch};
  });
 }
 return async (request:Request,peer:ReturnType<typeof transportFromIncomingMessage>)=>{
  let stage='request';const clock={observedAheadMs:null as number|null,recordedAheadMs:null as number|null,recordedAfterObservedMs:null as number|null};
  let started=false,entered=false,archive:Uint8Array<ArrayBuffer>|undefined;
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(60000)]);
  try{
   resolve(request,peer);
   const url=new URL(request.url);
   if(url.search||url.hash||![postedFinanceExportPath,postedFinanceExportPath+'/context'].includes(url.pathname))return postedFinanceExportFailure(404);
   if(request.method!=='POST')return postedFinanceExportFailure(405);
   protect.requireOrigin(request);
   const bounded=new Request(request,{signal}),credential=readBrowserCookies(bounded.headers).session;
   require(credential);
   await readFlatJsonBody(bounded,[],32);
   await csrf(bounded,credential,signal);
   started=true;
   if(!await admit(credential,'ordinary',signal))return postedFinanceExportFailure(429);
   if(url.pathname.endsWith('/context')){
    await authorize(credential,signal);
    return privateJsonResponse({profile});
   }
   if(active)return postedFinanceExportFailure(429);
   active=true;entered=true;
   stage='authorize';const first=await authorize(credential,signal);
   stage='collect';const capture=(await collect(signal)).forFinanceServer();
   require(capture.businessId===businessId&&capture.profile===profile&&!signal.aborted);
   stage='verify';const checked=verifyFinanceSourceExport(capture.manifest,capture.files,businessId);
   require(checked.profile===profile&&checked.verified);
   const observedAt:unknown=JSON.parse(capture.manifest).observedAt;
   stage='snapshot_time';clock.observedAheadMs=typeof observedAt==='string'&&Number.isFinite(Date.parse(observedAt))?Date.parse(observedAt)-Date.now():null;
   require(typeof observedAt==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?\+00:00$/.test(observedAt)
    &&Number.isFinite(Date.parse(observedAt))&&Date.parse(observedAt)<=Date.now());
   stage='format';const manifestSha256=digest(capture.manifest);
   const provenance={schemaVersion:1,profile,businessId,observedAt,
    appReleaseId,sourceSchemaVersion,manifestSha256,completePortableExport:false,completeBackup:false};
   const entries=Object.fromEntries([...capture.files,{name:'manifest.json',content:capture.manifest},
    {name:'export_delivery.json',content:JSON.stringify(provenance,null,2)+'\n'}].map(file=>[file.name,Buffer.from(file.content)]));
   const workbook=sourceSchemaVersion===167?formatOwnerWorkspaceFinanceWorkbook167(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===166?formatCustodyHistoryFinanceWorkbook166(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===165?formatCustodyIntervalReviewFinanceWorkbook165(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===164?formatCustodyFeeReportFinanceWorkbook164(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===163?formatOwnerReferenceFinanceWorkbook163(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===162?formatFeeOriginalFinanceWorkbook162(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===161?formatOwnerFeeFinanceWorkbook161(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===160?formatOwnerExternalMatchFinanceWorkbook160(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===159?formatOwnerExternalMatchFinanceWorkbook159(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===158?formatOwnerExternalEvidenceFinanceWorkbook158(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===157?formatOwnerActualReturnFinanceWorkbook157(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===156?formatOwnerMoneyFinanceWorkbook156(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===155?formatOwnerMoneyFinanceWorkbook155(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===154?formatOwnerMoneyFinanceWorkbook154(capture.manifest,capture.files,businessId,appReleaseId):sourceSchemaVersion===153?formatOwnerMoneyFinanceWorkbook153(capture.manifest,capture.files,businessId,appReleaseId):null;
   if(workbook){entries['business_records.xlsx']=Buffer.from(workbook.bytes);entries['workbook_coverage.json']=Buffer.from(JSON.stringify({sourceSchemaVersion,appReleaseId,snapshotManifestSha256:manifestSha256,sheets:workbook.sheets,sidecarReferences:workbook.sidecarReferences})+'\n');}
   try{
    require(Object.keys(entries).length===checked.files+2+(workbook?2:0)&&Object.values(entries).reduce((sum,bytes)=>sum+bytes.length,0)<=postedFinanceExportLimit);
    stage='package';archive=new Uint8Array(zipSync(entries));
   }finally{for(const bytes of Object.values(entries))bytes.fill(0);}
   require(archive.byteLength>0&&archive.byteLength<=postedFinanceExportLimit&&!signal.aborted);
   const archiveSha256=digest(archive),archiveBytes=archive.byteLength;
   const scope={profile,sourceSchemaVersion,appReleaseId,businessId,actorId:first.actorId,
    recoveryEpoch:first.recoveryEpoch,observedAt,manifestSha256,archiveSha256,archiveBytes};
   stage='handoff';await authorized(credential,signal,async(args,actorId)=>{
    require(actorId===first.actorId);
    await database.commandTransaction(async(query,current)=>{
     const result=downloadObject(await query('SELECT crest_commands.'+(sourceSchemaVersion===167?'record_posted_finance_export_access_v167':sourceSchemaVersion===166?'record_posted_finance_export_access_v166':sourceSchemaVersion===165?'record_posted_finance_export_access_v165':sourceSchemaVersion===164?'record_posted_finance_export_access_v164':sourceSchemaVersion===163?'record_posted_finance_export_access_v163':sourceSchemaVersion===162?'record_posted_finance_export_access_v162':sourceSchemaVersion===161?'record_posted_finance_export_access_v161':sourceSchemaVersion===160?'record_posted_finance_export_access_v160':sourceSchemaVersion===159?'record_posted_finance_export_access_v159':sourceSchemaVersion===158?'record_posted_finance_export_access_v158':sourceSchemaVersion===157?'record_posted_finance_export_access_v157':sourceSchemaVersion===156?'record_posted_finance_export_access_v156':sourceSchemaVersion===155?'record_posted_finance_export_access_v155':sourceSchemaVersion===154?'record_posted_finance_export_access_v154':sourceSchemaVersion===153?'record_posted_finance_export_access_v153':sourceSchemaVersion===150?'record_posted_finance_export_access_v150':'record_posted_finance_export_access')+'('+authority+
      ',$9::uuid,$10::integer,$11::text,$12::text,$13::text,$14::text,$15::integer) AS result',
      [...args,first.recoveryEpoch,sourceSchemaVersion,appReleaseId,observedAt,manifestSha256,archiveSha256,archiveBytes]),
      ['schemaVersion','state','operationId','auditEventId','recordedAt','scope']);
     stage='handoff_scope';const returnedScope=downloadObject(result.scope,Object.keys(scope));
     clock.recordedAheadMs=typeof result.recordedAt==='string'&&Number.isFinite(Date.parse(result.recordedAt))?Date.parse(result.recordedAt)-Date.now():null;
     clock.recordedAfterObservedMs=typeof result.recordedAt==='string'&&Number.isFinite(Date.parse(result.recordedAt))?Date.parse(result.recordedAt)-Date.parse(observedAt):null;
     require(!current.aborted&&result.schemaVersion===1&&result.state==='authorized_handoff'&&customerUuid(result.operationId)
      &&customerUuid(result.auditEventId)&&customerInstant(result.recordedAt)
      &&Date.parse(result.recordedAt)>=Date.parse(observedAt)&&Date.parse(result.recordedAt)<=Date.now()
      &&Object.entries(scope).every(([key,value])=>returnedScope[key]===value));
    },signal);
   });
   require(!signal.aborted);
   stage='response';const headers=new Headers(privateJsonResponse({}).headers);
   headers.set('Cache-Control','private, no-store, max-age=0, no-transform');
   headers.set('Content-Type','application/zip');
   headers.set('Content-Length',String(archiveBytes));
   headers.set('Content-Disposition','attachment; filename="'+postedFinanceExportName+'"');
   headers.set('X-Crest-SHA256',archiveSha256);
   const bytes=archive;
   let released=false;
   const release=()=>{if(released)return;released=true;bytes.fill(0);active=false;};
   const body=new ReadableStream<Uint8Array>({
    pull(stream){stream.enqueue(bytes);stream.close();},
    cancel(){release();},
   });
   const response=new Response(body,{headers});
   postedFinanceArchiveReleases.set(response,release);
   entered=false;
   archive=undefined;
   return response;
  }catch(error){
   const candidate=error instanceof Error?error.message:'';const code=/^(?:POSTED_FINANCE_|SESSION_|FINANCE_|OWNER_|SOURCE_|CUSTODY_|FEE_|CURRENT_BUSINESS_|BUSINESS_)[A-Z0-9_]{1,100}$/.test(candidate)?candidate:typeof(error as {code?:unknown})?.code==='string'&&/^[A-Z0-9]{5}$/.test((error as {code:string}).code)?(error as {code:string}).code:'INTERNAL_FAILURE';
   try{config.diagnostic?.(Object.freeze({stage,code,aborted:signal.aborted,...clock}));}catch{/* Diagnostic delivery cannot alter the private failure response. */}return postedFinanceExportFailure(started?503:400);
  }
  finally{archive?.fill(0);if(entered)active=false;}
 };
}
const postedFinanceArchiveReleases=new WeakMap<Response,()=>void>();
export function discardPostedFinanceExport(response:Response){
 postedFinanceArchiveReleases.get(response)?.();
 postedFinanceArchiveReleases.delete(response);
}
