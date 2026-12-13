import { readFile } from 'node:fs/promises';
import { includesFieldRecords, isVolumeEdition } from '../../src/export/volume-edition.ts';
import {fieldRecords} from '../support/field-export180.mjs';
import {fieldOriginalFixture} from '../support/service-export-http180.mjs';
import {isReceiptDownloadResponse, writeReceiptDownloadResponse} from '../../src/bookkeeping/expenses/receipt-download-response.ts';
import {stageFieldService180} from '../../scripts/assemble-field-service180.mjs';
import {stageCheckedReports179} from '../../scripts/assemble-checked-reports179.mjs';
import {stageOperationalContinuity178} from '../../scripts/assemble-operational-continuity178.mjs';
import {openTestVolumeSourceExportRuntime} from '../../src/server/production-source-export-runtime.ts';
import {verifyCurrentVolumes} from '../support/verify-current-volumes.mjs';
import {stageOwnerOperations177} from '../../scripts/assemble-owner-operations177.mjs';
import {ownerOperations177SourceProfile} from '../../src/tooling/owner-operations177-identity.ts';
import {stageResolutionReference176} from '../support/resolution-reference176-candidate.mjs';
// Actual local GoTrue/MFA, restricted identities, encrypted SDK store and HTTP.
// Held candidate only; no production data, permission or financial capability.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sourceExportHttpDiagnostic} from '../support/source-export-http-diagnostic.mjs';
import {nativeExportCustody} from '../support/native-export-custody.mjs';
import {sessionExportCustody} from '../support/session-export-custody.mjs';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import {setTimeout as delay} from 'node:timers/promises';
import {TOTP,URI} from 'otpauth';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {startRealAuthService,authResult} from '../support/real-auth-service.mjs';
import {stageCurrentClosingExport173} from '../support/current-closing-export173-candidate.mjs';
import {stageCurrentAccounting175} from '../support/current-accounting175-candidate.mjs';
import {stageCurrentBusinessExport170} from '../support/current-business-export170-candidate.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {command} from '../support/invoice-outstanding-fixture.mjs';
import {custodyFixture} from '../support/source-export-custody-fixture.mjs';
import {createProviderBoundary} from '../../src/security/provider-auth.ts';
import {createLiveProviderSessionLookup} from '../../src/security/provider-session-db.ts';
import {createProviderTokenStore} from '../../src/security/provider-token-store.ts';
import {createSessionLifecycle} from '../../src/security/session-lifecycle.ts';
import {sessionCredentialHash} from '../../src/security/session-credential.ts';
import {createCsrfToken} from '../../src/security/request-protection.ts';
import {openCandidate177SourceExportRuntime,openCandidate176SourceExportRuntime,openCandidate175SourceExportRuntime,openCandidate173SourceExportRuntime,openCandidate170SourceExportRuntime} from '../../src/server/production-source-export-runtime.ts';
import {createSourceExportHttp} from '../../src/security/source-export-http.ts';
import {createSourceExportDownloadHttp} from '../../src/security/source-export-download-http.ts';
import {createBoundedNodeServer,writeOriginalOperationResponse} from '../../src/server/node-server.ts';
import {isSourceExportDownloadResponse,writeSourceExportDownloadResponse} from '../../src/server/source-export-download-response.ts';
import {transportFromIncomingMessage} from '../../src/security/trusted-transport.ts';
import {describeCurrentSourceLogicalFiles,readCurrentSourceLogicalSelection} from '../../src/client/current-source-logical-files.ts';
const quote=value=>'"'+value.replaceAll('"','""')+'"',sha=bytes=>createHash('sha256').update(bytes).digest('hex');
async function transaction(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
// Exercise the complete registered tree without replacing the historical release fixtures.
const registry = process.env.CREST_TEST_REGISTERED_VOLUME_EXPORT === '1'
  ? await readFile('supabase/migration-checksums.json')
  : undefined;
const history = registry && JSON.parse(registry).migrations;
const schema = history?.length ?? (process.env.CREST_TEST_FIELD_EXPORT === '1' ? 180
  : process.env.CREST_TEST_CHECKED_REPORTS_EXPORT === '1' ? 179
  : process.env.CREST_TEST_CONTINUITY_EXPORT === '1' ? 178
  : process.env.CREST_TEST_OWNER_OPERATIONS_EXPORT === '1' ? 177
  : process.env.CREST_TEST_RESOLUTION176_EXPORT === '1' ? 176
  : process.env.CREST_TEST_CURRENT_ACCOUNTING175 === '1' ? 175
  : process.env.CREST_TEST_CLOSING_EXPORT173 === '1' ? 173
  : 170);
const nativeStorage = process.env.CREST_TEST_NATIVE_STORAGE === '1';
if (registry) assert(Array.isArray(history) && includesFieldRecords(schema));
assert(!(schema===175&&process.env.CREST_TEST_CLOSING_EXPORT173==='1'));
assert(!nativeStorage || [173, 175, 176, 177].includes(schema) || isVolumeEdition(schema));

async function prepareEdition(sandbox, target, admin) {
  if (registry) {
    await sandbox.apply(target);
    return {
      migrationRegistrySha256: sha(registry),
      migrationIdentity: history.map(({ version, file }) => ({ version, name: file.slice(15, -4) })),
    };
  }

  // Older qualification cases start immediately before the edition under test.
  const historical = {
    170: [169, stageCurrentBusinessExport170],
    173: [172, stageCurrentClosingExport173],
    175: [173, stageCurrentAccounting175],
    176: [173, stageResolutionReference176],
  };
  if (historical[schema]) {
    const [prefix, stage] = historical[schema];
    await sandbox.apply(target, await sandbox.prefix(prefix));
    const candidate = await stage(sandbox);
    await sandbox.apply(target, candidate.directory);
    return candidate;
  }

  await sandbox.apply(target, await sandbox.prefix(176));
  let edition = await stageOwnerOperations177(sandbox, admin);
  if (schema >= 178) edition = await stageOperationalContinuity178(sandbox, admin);
  if (schema >= 179) edition = await stageCheckedReports179(sandbox, admin);
  if (schema === 180) edition = await stageFieldService180(sandbox, admin);
  return { migrationIdentity: edition.history, migrationRegistrySha256: edition.registrySha256 };
}

test(schema>=178?'operational MFA export delivers individually verified ZIPs, CSVs and workbook controls':schema===177?'owner operations MFA export includes deposits, decisions, reviews and original inventory':schema===176?'held176 genuine MFA caller queues and downloads complete accounting components':schema===175?'held175 genuine MFA caller queues and downloads complete accounting components':schema===173?(nativeStorage?'held173 genuine MFA caller uses actual native Storage authority':'held173 genuine MFA caller queues and downloads complete closing components'):'held170 genuine MFA caller queues and downloads encrypted customer exports without financial access',{timeout:includesFieldRecords(schema)?300000:180000},async()=>{
 let cluster,sandbox,service,custody,runtime,server,credentialHash,sessionStore;const logins=[],diagnostic=sourceExportHttpDiagnostic();
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  const candidate = await prepareEdition(sandbox, target, admin);
  const login=async role=>{const name='crest_export170_http_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');await sandbox.admin.query('CREATE ROLE '+quote(name)+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+password+"'");logins.push(name);await sandbox.admin.query('GRANT '+role+' TO '+quote(name)+' WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=name;url.password=password;return url.toString();};
  const config={connectionString:await login('crest_web'),environment:'test',testDiagnostic:diagnostic.observe},exportUrl=await login('crest_export');service=await startRealAuthService(target);const provider=createProviderBoundary({issuer:service.issuer,publicKey:service.publicKey,environment:'test',testDiagnostic:diagnostic.observe},createLiveProviderSessionLookup(config)),tokens=await createProviderTokenStore('export170-test',[{id:'export170-test',key:randomBytes(32)}]),lifecycle=createSessionLifecycle(config,provider,tokens);
  const email='synthetic-export170-'+randomUUID()+'@example.com',password=randomBytes(32).toString('base64url'),user=authResult(await service.admin.admin.createUser({email,password,email_confirm:true}),'export170_user').user;assert(user?.id);const sdk=service.sdk();await sdk.initialize();authResult(await sdk.signInWithPassword({email,password}),'export170_password');const factor=authResult(await sdk.mfa.enroll({factorType:'totp',friendlyName:'Synthetic export MFA'}),'export170_enroll'),totp=URI.parse(factor.totp.uri);assert(totp instanceof TOTP);authResult(await sdk.mfa.challengeAndVerify({factorId:factor.id,code:totp.generate()}),'export170_verify');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id,principal=await transaction(admin,async()=>{
   const actor=(await admin.query("INSERT INTO crest_private.actors(kind,display_label,auth_provider_issuer,auth_user_id,created_by,updated_by,origin) VALUES('owner','Synthetic export owner',$1,$2,$3,$3,'manual') RETURNING id",[service.issuer,user.id,bootstrap])).rows[0].id,business=(await admin.query("INSERT INTO crest.businesses(legal_name,timezone,created_by,updated_by,origin) VALUES('Synthetic export business','UTC',$1,$1,'manual') RETURNING id",[actor])).rows[0].id;await admin.query("INSERT INTO crest.memberships(business_id,actor_id,role,created_by,updated_by,origin) VALUES($1,$2,'owner',$2,$2,'manual')",[business,actor]);const epoch=(await admin.query("INSERT INTO crest_private.business_recovery_authorities(business_id,writes_enabled,created_by,updated_by,origin) VALUES($1,true,$2,$2,'manual') RETURNING active_epoch",[business,actor])).rows[0].active_epoch;return {actor,business,epoch,subject:user.id};
  });
  const issued=await lifecycle.login({email,password,factorId:factor.id,code:totp.generate()},{subject:user.id},false,new AbortController().signal),credential=issued.cookieValueForResponse(),verified=await lifecycle.verify(credential,new AbortController().signal,'background',true);credentialHash=sessionCredentialHash(credential);
  const web=await sandbox.connect(target);await web.query('SET ROLE crest_web');const serviceId=randomUUID(),seed=createConfirmedBookingFixture({client:admin,web,bootstrap}),owner=await seed({...principal,hash:credentialHash,session:verified.sessionId,provider:verified.provider.sessionId,issuer:service.issuer,deadline:new Date(verified.provider.expiresAt)},{serviceVersionFor:async(p,auth)=>{
   await transaction(web,()=>command(web,'save_service',[...auth(),p.epoch,randomUUID(),1,serviceId,'0',{code:'synthetic-export170',active:true,definition:{name:'Synthetic service',inclusions:'Interior',exclusions:'',internalGuidance:null,rangeLowCents:null,rangeHighCents:null,estimatedSeconds:null}}]));return (await admin.query('SELECT id FROM crest.service_versions WHERE business_id=$1 AND service_id=$2',[p.business,serviceId])).rows[0].id;
  }});
  const photos=includesFieldRecords(schema)?await fieldRecords({admin,web,owner,sandbox,target}):null;
  custody=nativeStorage?await nativeExportCustody({target,admin,service,lifecycle,credential,businessId:owner.business,actorId:owner.actor,sourceSchemaVersion:schema}):await custodyFixture(async()=>{});const release='b'.repeat(40),loginKey=randomBytes(32),authentication={configuration:{...config,ingress:{kind:'direct'},loginKey,owner:{subject:user.id,factorId:factor.id}},provider,tokens};sessionStore=process.env.CREST_TEST_SESSION_EXPORT_STORE==='1'?sessionExportCustody(custody.store,credential,owner.actor):undefined;runtime=(schema>=178?openTestVolumeSourceExportRuntime:schema===177?openCandidate177SourceExportRuntime:schema===176?openCandidate176SourceExportRuntime:schema===175?openCandidate175SourceExportRuntime:schema===173?openCandidate173SourceExportRuntime:openCandidate170SourceExportRuntime)({environment:'test',connectionString:exportUrl,migrationRegistrySha256:candidate.migrationRegistrySha256,migrationIdentity:candidate.migrationIdentity,appReleaseId:release},owner.business,authentication,sessionStore??custody.store,process.env.CREST_TEST_REGISTERED_CLOSING_EXPORT173==='1');
  server=createBoundedNodeServer();await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});const origin='http://127.0.0.1:'+server.address().port,httpConfig={...config,origin,ingress:{kind:'direct'},businessId:owner.business,appReleaseId:release},handler=createSourceExportHttp(httpConfig,provider,tokens,true,runtime),download=createSourceExportDownloadHttp(httpConfig,provider,tokens,runtime.forDownloads(),true),csrfToken=createCsrfToken(verified.sessionId),csrfHash=csrfToken.hashForDatabase();try{await admin.query('INSERT INTO crest_private.session_csrf_tokens(session_id,token_hash) VALUES($1,$2)',[verified.sessionId,csrfHash]);}finally{csrfHash.fill(0);}const csrf=csrfToken.tokenForResponse();
  const originals=photos?fieldOriginalFixture(httpConfig,provider,tokens,photos):null;
  server.on('request',async(message,outgoing)=>{const controller=new AbortController(),abort=()=>{if(!outgoing.writableFinished)controller.abort();};message.once('aborted',abort);outgoing.once('close',abort);try{const request=new Request(origin+message.url,{method:message.method,headers:message.headers,body:Readable.toWeb(message),duplex:'half',signal:controller.signal}),response=await (originals&&message.url==='/api/business/exports/original-file'?originals.handler:message.url==='/api/business/exports/file'||message.url==='/api/business/exports/downloads'?download:handler)(request,transportFromIncomingMessage(message));if(isReceiptDownloadResponse(response))await writeReceiptDownloadResponse(outgoing,response,controller.signal);else if(isSourceExportDownloadResponse(response))await writeSourceExportDownloadResponse(outgoing,response,controller.signal);else await writeOriginalOperationResponse(outgoing,response,controller.signal);}catch{outgoing.destroy();}finally{message.off('aborted',abort);outgoing.off('close',abort);}});
  const post=(route,body,extra={})=>fetch(origin+'/api/business/exports/'+route,{method:'POST',headers:{origin,'content-type':'application/json','sec-fetch-site':'same-origin',cookie:'__Host-crest_session='+credential,'x-crest-csrf':csrf,...extra},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
  const context=await post('context',{});assert.equal(context.status,200);assert.equal((await context.json()).sourceSchemaVersion,schema);const request={schemaVersion:1,businessId:owner.business,commandType:'export.request',reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,exportJobId:randomUUID(),appReleaseId:release,profile:'crest.current-business-source-bundle.v1',sourceSchemaVersion:schema}},wire={originalJson:JSON.stringify(request)};
  assert.equal((await post('request',wire,{'x-crest-csrf':''})).status,400);const response=await post('request',wire);assert.equal(response.status,200);const receipt=await response.json();assert.equal(receipt.receipt.job.source_schema_version,schema);const jobId=request.reference.exportJobId,deadline=Date.now()+90000;let state;do{state=(await admin.query('SELECT state FROM crest_private.export_jobs WHERE id=$1',[jobId])).rows[0].state;if(state==='Ready')break;await delay(100);}while(Date.now()<deadline);assert.equal(state,'Ready',JSON.stringify({state,encryptedObjects:custody.objects.size,sdkRequests:custody.requests.length,planRecorded:(await admin.query('SELECT count(*)::int AS n FROM crest_private.export_job_snapshots WHERE export_job_id=$1',[jobId])).rows[0].n}));
  const objectCount=custody.objects.size,replay=await post('request',wire);assert.equal(replay.status,200);assert.deepEqual(await replay.json(),receipt);assert.equal(custody.objects.size,objectCount);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.export_job_attempts WHERE export_job_id=$1',[jobId])).rows[0].n,1);
  const plan=JSON.parse((await admin.query('SELECT request_text FROM crest_private.export_job_snapshots WHERE export_job_id=$1',[jobId])).rows[0].request_text).plan,inventory=[];let afterOrdinal=0;do{const result=await post('downloads',{exportJobId:jobId,generationId:plan.generationId,afterOrdinal});assert.equal(result.status,200,JSON.stringify({stage:'export-catalogue',diagnostics:diagnostic.snapshot()}));const page=await result.json();assert.equal(page.sourceSchemaVersion,schema);inventory.push(...page.files);afterOrdinal=page.nextOrdinal??0;}while(afterOrdinal);
  const receive=async part=>{const result=await post('file',{exportJobId:jobId,generationId:plan.generationId,partId:part.partId});assert.equal(result.status,200,JSON.stringify({stage:'original-export-part',diagnostics:diagnostic.snapshot()}));const bytes=Buffer.from(await result.arrayBuffer());assert.equal(sha(bytes),part.sha256);return {name:part.fileName,bytes};},manifestPart=inventory.find(part=>part.fileName==='source_manifest.json');assert(manifestPart);const manifest=await receive(manifestPart),binding={businessId:owner.business,generationId:plan.generationId,appReleaseId:release,sourceSchemaVersion:schema},signal=new AbortController().signal;
  if(originals)await originals.verify(post,jobId,plan.generationId);
  if(schema>=178)await verifyCurrentVolumes({plan,inventory,manifest,receive,binding,signal});
  else{
  const descriptors=await describeCurrentSourceLogicalFiles(manifest.bytes.toString(),binding,signal),names=schema===177?['crest_customers.csv','business_records.xlsx','crest_accounting_period_closes.csv','crest_private_operations.csv','crest_private_actors.csv','crest_private_app_sessions.csv','attachment_inventory.json','current_business_source_manifest.json','crest_clearing_decisions.csv','crest_unclassified_inflow_returns.csv']:schema===173?['crest_customers.csv','business_records.xlsx','crest_accounting_period_closes.csv','crest_private_actors.csv','crest_private_app_sessions.csv','attachment_inventory.json','current_business_source_manifest.json']:['crest_customers.csv','business_records.xlsx'],required=new Set(descriptors.filter(file=>names.includes(file.name)).flatMap(file=>file.parts.map(part=>part.name))),parts=[];for(const part of inventory)if(required.has(part.fileName))parts.push(await receive(part));const files=await readCurrentSourceLogicalSelection(manifest.bytes.toString(),parts,binding,names,signal);assert.equal(files.length,names.length);assert(files.find(file=>file.name==='crest_customers.csv').bytes.length>0);assert(files.find(file=>file.name==='business_records.xlsx').bytes.length>0);if(schema===177){
    const components=JSON.parse(Buffer.from(files.find(file=>file.name==='current_business_source_manifest.json').bytes).toString());
    assert.equal(components.normalRuntimeAdmission,ownerOperations177SourceProfile.registered);
    assert.equal(components.sourceSchemaVersion,177);
    assert.equal(components.businessSourceCount,232);
    assert(components.financialHistoryVerified);
    for(const file of files){
      if(file.name==='current_business_source_manifest.json')continue;
      assert.equal(sha(file.bytes),components.files.find(entry=>entry.name===file.name).sha256);
    }
  }
  if(schema===173)assert.equal(JSON.parse(Buffer.from(files.find(file=>file.name==='current_business_source_manifest.json').bytes).toString()).normalRuntimeAdmission,process.env.CREST_TEST_REGISTERED_CLOSING_EXPORT173==='1');
  }
  assert.notEqual((await post('file',{exportJobId:randomUUID(),generationId:plan.generationId,partId:manifestPart.partId})).status,200);assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n,0);if(nativeStorage)await custody.verifyProviderProtection();await admin.query('DELETE FROM auth.sessions WHERE id=$1',[verified.provider.sessionId]);assert.notEqual((await post('downloads',{exportJobId:jobId,generationId:plan.generationId,afterOrdinal:0})).status,200);
  if(originals)await originals.verifyStopped();
 if(nativeStorage){await custody.verifyRevoked();if(process.env.CREST_TEST_NATIVE_CLEANUP==='1'){
  const fresh=await lifecycle.login({email,password,factorId:factor.id,code:totp.generate()},{subject:user.id},false,new AbortController().signal),access=await lifecycle.privateExportStorageAccess(fresh.cookieValueForResponse(),new AbortController().signal);assert.equal(access.evidenceForServer().actorId,owner.actor);await custody.verifyExpiredCleanup(access.takeTokenForStorageRequest());
 }};
 if(sessionStore)console.log(JSON.stringify(sessionStore.verify()));
 }finally{await runtime?.close();sessionStore?.close();if(server){server.closeAllConnections();await new Promise(ok=>server.close(ok));}await custody?.close();credentialHash?.fill(0);await service?.close();for(const name of logins)await sandbox?.admin.query('DROP ROLE '+quote(name));await sandbox?.close();await cluster?.close();}
});
