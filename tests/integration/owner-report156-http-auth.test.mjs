import {exerciseAuthenticatedFinance156Reports} from '../support/authenticated-finance156-reports.mjs';
import {exerciseAuthenticatedMonthEnd156} from '../support/authenticated-month-end156.mjs';
import {exerciseAuthenticatedStatementReconciliation} from '../support/authenticated-statement-reconciliation.mjs';
import {createSyntheticCurrentFinancePreview} from '../../src/server/synthetic-current-finance.ts';
import {exerciseAuthenticatedOwnerActions} from '../support/owner-money-authenticated-actions.mjs';
import {exerciseAuthenticatedOwnerRetirement} from '../support/owner-money-authenticated-retirement.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {TOTP,URI} from 'otpauth';
import {request} from '@playwright/test';
import {preparePostedFinanceLiveBrowser153} from '../support/posted-finance-live-browser153.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {startRealAuthService,authResult} from '../support/real-auth-service.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {command} from '../support/invoice-outstanding-fixture.mjs';
import {createProviderBoundary} from '../../src/security/provider-auth.ts';
import {createLiveProviderSessionLookup} from '../../src/security/provider-session-db.ts';
import {createProviderTokenStore} from '../../src/security/provider-token-store.ts';
import {createSessionLifecycle} from '../../src/security/session-lifecycle.ts';
import {sessionCredentialHash} from '../../src/security/session-credential.ts';
import {createCsrfToken} from '../../src/security/request-protection.ts';
import {createBoundedNodeServer,bindApplicationHandler} from '../../src/server/node-server.ts';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {seedPostedOpeningRecovery} from '../support/posted-opening-recovery-fixture.mjs';
import {selectOwnerRepaymentSources} from '../../src/bookkeeping/owner-repayment-selection.ts';
import {saveOwnerRepayment,recoverOwnerRepayment} from '../../src/bookkeeping/owner-repayment-command.ts';
import {createOwnerMoney156FinanceSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {readCurrentBusinessCsv,formatSourceCsvRows} from '../../src/security/current-business-source-csv.ts';
import pg from 'pg';
import {captureOwnerMoneyFinanceSource156} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {formatOwnerMoneyFinanceWorkbook156} from '../../src/bookkeeping/owner-money-finance-workbook.ts';
import {unzipSync,strFromU8} from 'fflate';
async function transaction(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
test('registered156 genuine MFA owner repayment uses private runtime configuration and recovers original outcome',{timeout:240000},async()=>{
 const cluster=await recoveryCluster(),sandbox=await migrationSandbox(cluster.testDatabaseUrl);let service,server,webLogin,exportLogin,financeLogin,credentialHash,http,browserBoundary;
 try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(156));
  const passwordFor=async(role,prefix)=>{const name=prefix+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');await sandbox.admin.query('CREATE ROLE "'+name+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await sandbox.admin.query('GRANT '+role+' TO "'+name+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=name;url.password=password;return {name,url:url.toString()};};
  const webIdentity=await passwordFor('crest_web','crest_finance_auth_0');webLogin=webIdentity.name;const exportIdentity=await passwordFor('crest_export','crest_finance_export_0');exportLogin=exportIdentity.name;const financeIdentity=await passwordFor('crest_finance_preview','crest_finance_runtime_0');financeLogin=financeIdentity.name;
  const config={connectionString:webIdentity.url,environment:'test'};service=await startRealAuthService(target);const provider=createProviderBoundary({issuer:service.issuer,publicKey:service.publicKey,environment:'test'},createLiveProviderSessionLookup(config)),tokens=await createProviderTokenStore('synthetic-finance24',[{id:'synthetic-finance24',key:randomBytes(32)}]),lifecycle=createSessionLifecycle(config,provider,tokens);
  const email='synthetic-finance24-'+randomUUID()+'@example.com',password=randomBytes(32).toString('base64url'),user=authResult(await service.admin.admin.createUser({email,password,email_confirm:true}),'finance24_user').user;assert(user?.id);const sdk=service.sdk();await sdk.initialize();authResult(await sdk.signInWithPassword({email,password}),'finance24_password');const factor=authResult(await sdk.mfa.enroll({factorType:'totp',friendlyName:'Synthetic finance MFA'}),'finance24_enroll'),totp=URI.parse(factor.totp.uri);assert(totp instanceof TOTP);authResult(await sdk.mfa.challengeAndVerify({factorId:factor.id,code:totp.generate()}),'finance24_enroll_verify');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const principal=await transaction(admin,async()=>{const actor=(await admin.query("INSERT INTO crest_private.actors(kind,display_label,auth_provider_issuer,auth_user_id,created_by,updated_by,origin) VALUES('owner','Synthetic finance24 owner',$1,$2,$3,$3,'manual') RETURNING id",[service.issuer,user.id,bootstrap])).rows[0].id,business=(await admin.query("INSERT INTO crest.businesses(legal_name,timezone,created_by,updated_by,origin) VALUES('Synthetic finance24 business','UTC',$1,$1,'manual') RETURNING id",[actor])).rows[0].id;await admin.query("INSERT INTO crest.memberships(business_id,actor_id,role,created_by,updated_by,origin) VALUES($1,$2,'owner',$2,$2,'manual')",[business,actor]);const epoch=(await admin.query("INSERT INTO crest_private.business_recovery_authorities(business_id,writes_enabled,created_by,updated_by,origin) VALUES($1,true,$2,$2,'manual') RETURNING active_epoch",[business,actor])).rows[0].active_epoch;return {actor,business,epoch,subject:user.id};});
  const issued=await lifecycle.login({email,password,factorId:factor.id,code:totp.generate()},{subject:user.id},false,new AbortController().signal),credential=issued.cookieValueForResponse(),verified=await lifecycle.verify(credential,new AbortController().signal,'background',true);credentialHash=sessionCredentialHash(credential);
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');const seed=createConfirmedBookingFixture({client:admin,web,bootstrap}),serviceId=randomUUID();
  const owner=await seed({...principal,hash:credentialHash,session:verified.sessionId,provider:verified.provider.sessionId,issuer:service.issuer,deadline:new Date(verified.provider.expiresAt)},{serviceVersionFor:async(p,auth)=>{await transaction(web,()=>command(web,'save_service',[...auth(),p.epoch,randomUUID(),1,serviceId,'0',{code:'finance24-auth-service',active:true,definition:{name:'Synthetic finance service',inclusions:'Interior',exclusions:'',internalGuidance:null,rangeLowCents:null,rangeHighCents:null,estimatedSeconds:null}}]));return(await admin.query('SELECT id FROM crest.service_versions WHERE business_id=$1 AND service_id=$2',[p.business,serviceId])).rows[0].id;}});
  await seedPostedOpeningRecovery({admin,web,finance,owner});

  await transaction(finance,()=>command(finance,'configure_fictional_invoice_setup',[...owner.auth(),owner.epoch,randomUUID(),{kind:'accounting_period',startsOn:'2026-07-01',reason:'Synthetic owner workspace period'}]));
  const csrf=createCsrfToken(verified.sessionId),csrfHash=csrf.hashForDatabase();try{await admin.query('INSERT INTO crest_private.session_csrf_tokens(session_id,token_hash) VALUES($1,$2)',[verified.sessionId,csrfHash]);}finally{csrfHash.fill(0);}
  let requestCsrf=csrf.tokenForResponse(),requestCredential=credential;http=await request.newContext({ignoreHTTPSErrors:true});browserBoundary=await preparePostedFinanceLiveBrowser153(156);server=createBoundedNodeServer(browserBoundary.tls);
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='https://127.0.0.1:'+server.address().port;
  const registryForServer=JSON.parse(await readFile('tests/support/registered156-migration-checksums.json','utf8'));
  bindApplicationHandler(server,{origin,environment:'test',authentication:{configuration:{...config,ingress:{kind:'direct'},loginKey:randomBytes(32),owner:{subject:user.id,factorId:factor.id}},provider,tokens},business:{businessId:owner.business},customers:true,vehicles:true,associations:true,operationResolution:true,syntheticCatalog:true,syntheticQuotes:true,syntheticQuoteReview:true,syntheticQuoteCommercial:true,syntheticQuoteAmendments:true,syntheticQuoteAmendmentAcceptance:true,syntheticScheduling:true,syntheticFieldSessions:true,syntheticJobCompletion:true,syntheticExpenses:true,syntheticPostedFinanceExport:{connectionString:exportIdentity.url,appReleaseId:'a'.repeat(40),sourceSchemaVersion:156,syntheticMigrationIdentity:registryForServer.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},syntheticFinanceAccounts:createSyntheticCurrentFinancePreview(webIdentity.url,financeIdentity.url,{appReleaseId:'a'.repeat(40),sourceSchemaVersion:156,syntheticMigrationIdentity:registryForServer.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},true)},browserBoundary.pages);
  const headers=()=>({'content-type':'application/json',origin,'sec-fetch-site':'same-origin',cookie:'__Host-crest_session='+requestCredential,'x-crest-csrf':requestCsrf});
  const post=async(path,data,extra={})=>{const response=await http.post(origin+'/api/business/finance-accounts/'+path,{headers:{...headers(),...extra},data:JSON.stringify(data)});return {status:response.status(),headers:response.headers(),json:()=>response.json()};};
  // The registered migration supplies all private owner permissions; no fixture grants.
  const context=await post('context',{});assert.equal(context.status,200);assert.equal(context.headers['x-crest-owner-money'],'1');assert.equal(context.headers['x-crest-owner-repayments'],'1');
  const binding={'x-crest-edit-binding':context.headers['x-crest-edit-binding']},call=(route,data,extra={})=>post(route,data,{...binding,...extra});
  const statementProof=await exerciseAuthenticatedStatementReconciliation({admin,owner,call});
  const read=async kind=>{const response=await call('owner-money-directory',{kind,actualOn:'2026-07-01',afterId:null});assert.equal(response.status,200);return response.json();};
  const before=await read('obligation'),funds=await read('custody'),optionsResponse=await call('owner-money-options',{actualOn:'2026-07-01'});assert.equal(optionsResponse.status,200);const options=await optionsResponse.json();
  const root=before.rows.find(row=>row.sourceKind==='approved_opening'&&BigInt(row.availableCents)>0n),channel=options.channels.find(channel=>channel.ownerId===root.ownerId&&funds.rows.some(row=>row.channelId===channel.id&&BigInt(row.availableCents)>0n));assert(root&&channel);
  const selected=selectOwnerRepaymentSources(root,funds.rows,channel,'1'),reference={operationId:randomUUID(),recoveryEpoch:owner.epoch,settlementId:randomUUID()},save={reference,channelId:channel.id,channelVersion:channel.version,actualOn:'2026-07-01',flow:'external',...selected,evidence:{reference:'Synthetic genuine HTTPS owner repayment',sha256:'e'.repeat(64)},reason:'Synthetic reviewed owner reimbursement',externalIdentity:{namespace:'OwnerRepayment',id:randomUUID(),rawReference:'Synthetic verified transfer'}};
  const events=async()=>(await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n,initial=await events(),payload={reviewEpoch:owner.epoch,save};
  const invalidCsrf=await call('owner-money-repayment-save',payload,{'x-crest-csrf':'invalid'});assert.notEqual(invalidCsrf.status,200);assert.equal(await events(),initial);
  assert.equal(options.payableMappingId,null);
  const incomplete=await call('owner-money-repayment-save',payload);assert.equal(incomplete.status,409);assert.deepEqual(await incomplete.json(),{error:'OWNER_REPAYMENT_SETUP_REQUIRED'});assert.equal(await events(),initial);
  await transaction(finance,()=>command(finance,'approve_fixed_finance_mapping',[...owner.auth(),owner.epoch,randomUUID(),'due_owner','0',root.accountId,'2026-01-01','Synthetic owner-approved repayment classification']));
  const response=await call('owner-money-repayment-save',payload);
  if(response.status!==200){
   const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
   const found=await transaction(finance,()=>recoverOwnerRepayment(query,owner.auth(),owner.business,owner.epoch,reference));
   const diagnosis={status:response.status,originalState:found.state,eventDelta:(await events())-initial};
   // Disposable diagnostic only: reproduce the preparation failure under an
   // explicit rollback after original lookup. No second outcome is committed.
   if(found.state==='absent'){await finance.query('BEGIN');try{await saveOwnerRepayment(query,owner.auth(),owner.business,owner.epoch,save);}catch(error){diagnosis.code=error.code??null;diagnosis.boundary=/^[A-Z][A-Z0-9_]+$/.test(error.message)?error.message:null;diagnosis.frames=error.stack?.split('\n').filter(line=>line.trimStart().startsWith('at ')).slice(0,3);}finally{await finance.query('ROLLBACK');}}
   const directory='.local/owner-money156-auth-diagnostic-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(diagnosis,null,2)+'\n');console.log(JSON.stringify({diagnosticDirectory:directory}));
  }
  assert.equal(response.status,200);const saved=await response.json();assert.equal(saved.state,'committed');assert.equal(saved.receipt.cents,'1');assert.equal(await events(),initial+1);
  const lookup=await call('owner-money-repayment-lookup',{reviewEpoch:owner.epoch,reference});assert.equal(lookup.status,200);assert.deepEqual(await lookup.json(),saved);
  const replay=await call('owner-money-repayment-save',payload);assert.equal(replay.status,200);assert.deepEqual(await replay.json(),saved);assert.equal(await events(),initial+1);
  const after=await read('obligation');assert.equal(BigInt(before.summary.owedToOwnerCents)-BigInt(after.summary.owedToOwnerCents),1n);assert.equal(BigInt(before.summary.businessCustodyCents)-BigInt(after.summary.businessCustodyCents),1n);
  const registry=JSON.parse(await readFile('tests/support/registered156-migration-checksums.json','utf8')),migrationIdentity=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
  const collect=createOwnerMoney156FinanceSourceCollector({businessId:owner.business,environment:'test',connectionString:exportIdentity.url,migrationIdentity});let exported;
  try{exported=(await collect(new AbortController().signal)).forFinanceServer();}catch(error){
   const client=new pg.Client({connectionString:exportIdentity.url,options:'-c role=crest_export'});let source=null;const diagnosis={};
   try{await client.connect();await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');await captureOwnerMoneyFinanceSource156(owner.business,async(sql,args)=>{if(typeof args[1]==='string')source=args[1];return(await client.query(sql,args)).rows;});}catch(cause){diagnosis.source=source;diagnosis.code=cause.code??null;diagnosis.boundary=/^[A-Z][A-Z0-9_]+$/.test(cause.message)?cause.message:null;diagnosis.frames=cause.stack?.split('\n').filter(line=>line.trimStart().startsWith('at ')).slice(0,5);}finally{await client.query('ROLLBACK').catch(()=>{});await client.end();}
   const directory='.local/owner-money156-export-diagnostic-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify(diagnosis,null,2)+'\n');console.log(JSON.stringify({diagnosticDirectory:directory}));throw error;
  }
  const verifiedExport=verifyFinanceSourceExport(exported.manifest,exported.files,owner.business);assert.equal(verifiedExport.profile,'crest.posted-finance-source.v28');assert.equal(verifiedExport.verified,true);
  const manifest=JSON.parse(exported.manifest);assert.equal(manifest.sourceSchemaVersion,156);assert.equal(manifest.schemaVersion,28);assert.equal(exported.files.length,213);
  const dictionary=JSON.parse(exported.files.find(file=>file.name==='current_business_dictionary.json').content),escapes=JSON.parse(exported.files.find(file=>file.name==='current_business_escape_map.json').content);
  const settlementFile='crest_owner_settlements.csv',descriptor=dictionary[settlementFile],settlements=readCurrentBusinessCsv(exported.files.find(file=>file.name===settlementFile).content,descriptor.columns,escapes[settlementFile]);
  assert.equal(settlements.length,1);assert.equal(settlements[0].cents,'1');assert.equal(settlements[0].id,saved.receipt.settlementId);assert.equal(Object.keys(dictionary).length,210);
  // Rehash a forged amount so the rejection proves source consistency, not just
  // file checksums. No database row is edited by this adversarial offline check.
  const forged=formatSourceCsvRows(descriptor.columns,[{...settlements[0],cents:'2'}]),changedFiles=exported.files.map(file=>file.name===settlementFile?{...file,content:Buffer.from(forged.bytes).toString()}:file.name==='current_business_escape_map.json'?{...file,content:JSON.stringify({...escapes,[settlementFile]:forged.escapes})+'\n'}:file),changedManifest={...manifest,files:changedFiles.map(file=>({name:file.name,bytes:Buffer.byteLength(file.content),sha256:createHash('sha256').update(file.content).digest('hex')}))};
  assert.throws(()=>verifyFinanceSourceExport(JSON.stringify(changedManifest),changedFiles,owner.business));
  const workbook=formatOwnerMoneyFinanceWorkbook156(exported.manifest,exported.files,owner.business,'a'.repeat(40)),workbookParts=unzipSync(workbook.bytes),settlementSheet=Object.keys(dictionary).indexOf(settlementFile)+4;
  assert.equal(workbook.sheets.length,213);assert.equal(new Set(workbook.sheets).size,213);assert(workbook.sheets.every(name=>name.length<=31));
  const settlementXml=strFromU8(workbookParts['xl/worksheets/sheet'+settlementSheet+'.xml']);assert(settlementXml.includes(saved.receipt.settlementId));
  assert(!Object.values(workbookParts).map(bytes=>strFromU8(bytes)).join('').match(/<f[ >]|TargetMode="External"/));
  assert.throws(()=>formatOwnerMoneyFinanceWorkbook156(JSON.stringify(changedManifest),changedFiles,owner.business,'a'.repeat(40)));
  const exportHeaders=headers(),exportContext=await http.post(origin+'/api/business/exports/posted-finance/context',{headers:exportHeaders,data:'{}'});assert.equal(exportContext.status(),200);assert.deepEqual(await exportContext.json(),{profile:'crest.posted-finance-source.v28'});
  const exportResponse=await http.post(origin+'/api/business/exports/posted-finance',{headers:exportHeaders,data:'{}'});assert.equal(exportResponse.status(),200);assert.equal(exportResponse.headers()['content-type'],'application/zip');
  const archive=await exportResponse.body();assert.equal(createHash('sha256').update(archive).digest('hex'),exportResponse.headers()['x-crest-sha256']);const downloaded=unzipSync(archive),downloadManifest=JSON.parse(strFromU8(downloaded['manifest.json']));
  assert.equal(downloadManifest.schemaVersion,28);assert.equal(downloadManifest.sourceSchemaVersion,156);assert.equal(Object.keys(downloaded).length,217);assert(downloaded['business_records.xlsx']&&downloaded['workbook_coverage.json']);
  const downloadedParts=downloadManifest.files.map(file=>({name:file.name,content:strFromU8(downloaded[file.name])}));assert.equal(verifyFinanceSourceExport(strFromU8(downloaded['manifest.json']),downloadedParts,owner.business).profile,'crest.posted-finance-source.v28');
  const accesses=(await admin.query("SELECT result FROM crest_private.operations WHERE business_id=$1 AND command_type='finance.export_access'",[owner.business])).rows;assert.equal(accesses.length,1);const access=accesses[0].result;
  assert.equal(access.state,'authorized_handoff');assert.equal(access.scope.sourceSchemaVersion,156);assert.equal(access.scope.profile,'crest.posted-finance-source.v28');assert.equal(access.scope.archiveSha256,createHash('sha256').update(archive).digest('hex'));assert.equal(access.scope.archiveBytes,archive.length);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest_private.audit_events WHERE business_id=$1 AND id=$2 AND operation_id=$3 AND action=$4',[owner.business,access.auditEventId,access.operationId,'authorized_handoff'])).rows[0].n,1);
  const auditSignature='crest_commands.record_posted_finance_export_access_v156(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)';
  await admin.query('REVOKE EXECUTE ON FUNCTION '+auditSignature+' FROM crest_web');
  try{const unavailable=await http.post(origin+'/api/business/exports/posted-finance',{headers:headers(),data:'{}'});assert.equal(unavailable.status(),503);assert.notEqual(unavailable.headers()['content-type'],'application/zip');assert.equal((await admin.query("SELECT count(*)::int AS n FROM crest_private.operations WHERE business_id=$1 AND command_type='finance.export_access'",[owner.business])).rows[0].n,1);}finally{await admin.query('GRANT EXECUTE ON FUNCTION '+auditSignature+' TO crest_web');}
  const forgedScope=await http.post(origin+'/api/business/exports/posted-finance',{headers:headers(),data:JSON.stringify({sourceSchemaVersion:150})});assert.notEqual(forgedScope.status(),200);
  const ownerActions=await exerciseAuthenticatedOwnerActions({admin,finance,owner,call,registeredPermissions:true});
  const reportProof=await exerciseAuthenticatedFinance156Reports({call,context,diagnose:async route=>{
   // Test-only diagnosis under the same private role and authenticated session.
   // Retain a fixed database marker, never credentials or raw exception details.
   const directory='.local/finance156-report-diagnostic-'+randomUUID();await mkdir(directory);
   const diagnosis={route};
   try{await transaction(finance,()=>command(finance,'read_fictional_trial_balance_v13',[...owner.auth(),'2026-07-31']));}
   catch(error){diagnosis.code=error.code??null;diagnosis.boundary=/^[A-Z][A-Z0-9_]+$/.test(error.message)?error.message:null;}
   await writeFile(directory+'/result.json',JSON.stringify(diagnosis,null,2)+'\n');console.log(JSON.stringify({diagnosticDirectory:directory}));
  }});
  const updatedExport=(await collect(new AbortController().signal)).forFinanceServer();assert.equal(verifyFinanceSourceExport(updatedExport.manifest,updatedExport.files,owner.business).profile,'crest.posted-finance-source.v28');
  const browserProof=await browserBoundary.exercise(origin,credential);assert.equal((await admin.query("SELECT count(*)::int AS n FROM crest_private.operations WHERE business_id=$1 AND command_type='finance.export_access'",[owner.business])).rows[0].n,2);
  // The actual clients obtain fresh session proofs. After more than eight such
  // reads, the retained proof window correctly retires this test's old token.
  const retiredProof=await call('owner-money-options',{actualOn:'2026-07-01'});assert.equal(retiredProof.status,400);
  // Use a genuine new owner sign-in for the separate recovery journey. The
  // previous browser/API journey keeps its real 120-per-minute admission limit.
  const reissued=await lifecycle.login({email,password,factorId:factor.id,code:totp.generate()},{subject:user.id},false,new AbortController().signal);
  requestCredential=reissued.cookieValueForResponse();
  const signedInAgain=await lifecycle.verify(requestCredential,new AbortController().signal,'background',true);assert.equal(signedInAgain.actorId,verified.actorId);assert.notEqual(signedInAgain.sessionId,verified.sessionId);
  const refreshed=await http.post(origin+'/api/auth/session',{headers:headers(),data:'{}'});assert.equal(refreshed.status(),200);
  const refreshedProof=await refreshed.json();assert.match(refreshedProof.csrfToken,/^[A-Za-z0-9_-]{43}$/);assert(refreshedProof.expiresAt>Date.now());requestCsrf=refreshedProof.csrfToken;
  const rebound=await post('context',{});assert.equal(rebound.status,200);binding['x-crest-edit-binding']=rebound.headers['x-crest-edit-binding'];
  const beforePauseEvents=await events();await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business]);
  for(const original of ownerActions.references){const result=await call('owner-money-'+original.family+'-lookup',{reviewEpoch:owner.epoch,reference:original.reference});assert.equal(result.status,200);assert.deepEqual(await result.json(),original.saved);}
  const pausedLookup=await call('owner-money-repayment-lookup',{reviewEpoch:owner.epoch,reference});assert.equal(pausedLookup.status,200);assert.deepEqual(await pausedLookup.json(),saved);
  const retirementProof=await exerciseAuthenticatedOwnerRetirement({admin,owner,call,committed:[{family:'repayment',reference,saved},...ownerActions.references]});
  const blocked=await call('owner-money-repayment-save',{reviewEpoch:owner.epoch,save:{...save,reference:{...reference,operationId:randomUUID(),settlementId:randomUUID()}}});assert.notEqual(blocked.status,200);assert.equal(await events(),beforePauseEvents);
  await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[owner.business]);
  const activeRetirement=await exerciseAuthenticatedOwnerRetirement({admin,owner,call,committed:[{family:'repayment',reference,saved},...ownerActions.references],paused:false,absentReferences:retirementProof.absentReferences});
  const monthEndProof=await exerciseAuthenticatedMonthEnd156({admin,owner,call});
  const reviewedExport=(await collect(new AbortController().signal)).forFinanceServer();assert.equal(verifyFinanceSourceExport(reviewedExport.manifest,reviewedExport.files,owner.business).profile,'crest.posted-finance-source.v28');
  const directory='.local/owner-money156-auth-'+randomUUID();await mkdir(directory);await writeFile(directory+'/result.json',JSON.stringify({genuineLocalMfa:true,ordinaryHttps:true,registeredSchemaVersion:156,privateRuntimeOptionReached:true,...statementProof.proof,...reportProof.proof,...monthEndProof.proof,registeredOwnerRuntimePermissions:true,temporaryOwnerMoneyGrants:false,postedOnce:true,replayAndOriginalLookupVerified:true,invalidCsrfRefused:true,pausedLookupVerified:true,pausedWriteRefused:true,owedAndCustodyReducedByExactCent:true,financeExportProfile:verifiedExport.profile,businessSources:210,exportFiles:213,sourceRows:verifiedExport.sourceRows,ownerRepaymentIncluded:true,rehashedForgedAmountRefused:true,matchingWorkbookSheets:workbook.sheets.length,workbookUsesTextCells:true,genuineAuditedDownload:true,downloadIncludesCsvAndWorkbook:true,archiveHashMatchesAudit:true,...ownerActions.proof,...retirementProof.proof,...activeRetirement.proof,allOwnerOriginalLookupsWhilePaused:true,genuineReactDownload:true,browserDirectory:browserProof.directory,realUseReady:false,productionActivation:false},null,2)+'\n');await writeFile(directory+'/fee-reports-and-month-end.json',JSON.stringify(reportProof,null,2)+'\n');await writeFile(directory+'/month-end-writes.json',JSON.stringify(monthEndProof,null,2)+'\n');await writeFile(directory+'/finance-export-manifest.json',exported.manifest);await writeFile(directory+'/business_records.xlsx',workbook.bytes);await writeFile(directory+'/workbook_coverage.json',JSON.stringify({sheets:workbook.sheets,sidecarReferences:workbook.sidecarReferences})+'\n');console.log(JSON.stringify({directory}));
 }finally{await browserBoundary?.close();await http?.dispose();credentialHash?.fill(0);if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await service?.close();for(const name of[webLogin,exportLogin,financeLogin])if(name)await sandbox.admin.query('DROP ROLE "'+name+'"');await sandbox.close();await cluster.close();}
});
