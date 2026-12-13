import {stageOwnerOperations177} from '../../scripts/assemble-owner-operations177.mjs';
import {exerciseOwnerActivityBrowser} from '../support/owner-activity177-browser.mjs';
import {exerciseClearingBrowser} from '../support/clearing177-browser.mjs';
import {formatMoney} from '../../src/reports/owner-metrics.ts';
import {seedOpeningPayableWithdrawal176,verifyOpeningPayableWithdrawal176} from '../support/opening-payable-withdrawal176.mjs';
import {seedCloseTaxSupplier167} from '../support/period-close-tax-supplier167.mjs';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
import {waitForSessionAdmissionCapacity} from '../support/session-admission-capacity.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomBytes,randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {mkdir,writeFile} from 'node:fs/promises';
import {TOTP,URI} from 'otpauth';
import {request as browserRequest} from '@playwright/test';
import {startRealAuthService,authResult} from '../support/real-auth-service.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {browserTestTls} from '../support/browser-test-tls.mjs';
import {financeRuntimeFeatureNames} from '../support/registered171-finance-features.ts';
import {createProviderBoundary} from '../../src/security/provider-auth.ts';
import {createLiveProviderSessionLookup} from '../../src/security/provider-session-db.ts';
import {createProviderTokenStore} from '../../src/security/provider-token-store.ts';
import {createSessionLifecycle} from '../../src/security/session-lifecycle.ts';
import {sessionCredentialHash} from '../../src/security/session-credential.ts';
import {createCsrfToken} from '../../src/security/request-protection.ts';
import {transportFromIncomingMessage} from '../../src/security/trusted-transport.ts';
import {createBoundedNodeServer} from '../../src/server/node-server.ts';
import {createFinanceAccountHttp,financeAccountPrefix} from '../../src/bookkeeping/finance-account-http.ts';
import {createAuthenticationHttp,settleAuthenticationResponse} from '../../src/security/authentication-http.ts';
import {buildUnclassified174Browser,exerciseUnclassified174Browser} from '../support/unclassified174-browser.mjs';
import {readFile} from 'node:fs/promises';
import {assembleCurrentAccounting175} from '../../scripts/assemble-current-accounting175.mjs';
import {exerciseUnclassifiedReports176} from '../support/unclassified-report-browser176.mjs';
import {assembleResolutionReference176} from '../../scripts/assemble-resolution-reference176.mjs';

assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);assert.equal(process.env.CREST_TEST_UNCLASSIFIED_FORWARD,undefined);
process.env.CREST_TEST_UNCLASSIFIED_FORWARD='174';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');
assert(process.env.CREST_TEST_ACCOUNTING175_HTTP===undefined||process.env.CREST_TEST_ACCOUNTING175_HTTP==='1');
assert(process.env.CREST_TEST_RESOLUTION176_HTTP===undefined||process.env.CREST_TEST_RESOLUTION176_HTTP==='1');
assert(process.env.CREST_TEST_BANK_RETURN176_HTTP===undefined||process.env.CREST_TEST_BANK_RETURN176_HTTP==='1');
assert(process.env.CREST_TEST_REPORTS176_HTTP===undefined||process.env.CREST_TEST_REPORTS176_HTTP==='1');
assert(process.env.CREST_TEST_COMPLETE_JOURNAL176_HTTP===undefined||process.env.CREST_TEST_COMPLETE_JOURNAL176_HTTP==='1');
const completeJournal176=process.env.CREST_TEST_COMPLETE_JOURNAL176_HTTP==='1';
const reports176=process.env.CREST_TEST_REPORTS176_HTTP==='1';
assert(process.env.CREST_TEST_CAPITAL176_HTTP===undefined||process.env.CREST_TEST_CAPITAL176_HTTP==='1');
assert(process.env.CREST_TEST_PAYABLE176_HTTP===undefined||process.env.CREST_TEST_PAYABLE176_HTTP==='1');
assert(process.env.CREST_TEST_TRANSFER176_HTTP===undefined||process.env.CREST_TEST_TRANSFER176_HTTP==='1');
const transferMode=process.env.CREST_TEST_TRANSFER176_HTTP==='1';
const payableMode=process.env.CREST_TEST_PAYABLE176_HTTP==='1';
assert(process.env.CREST_TEST_OPENING_PAYABLE176_HTTP===undefined||process.env.CREST_TEST_OPENING_PAYABLE176_HTTP==='1');const openingPayableMode=process.env.CREST_TEST_OPENING_PAYABLE176_HTTP==='1';assert(!openingPayableMode||payableMode);
assert(process.env.CREST_TEST_CAPITAL_CORRECTION176_HTTP===undefined||process.env.CREST_TEST_CAPITAL_CORRECTION176_HTTP==='1');
const capitalCorrectionMode=process.env.CREST_TEST_CAPITAL_CORRECTION176_HTTP==='1';
assert(process.env.CREST_TEST_DISTRIBUTION_CORRECTION176_HTTP===undefined||process.env.CREST_TEST_DISTRIBUTION_CORRECTION176_HTTP==='1');
const distributionCorrectionMode=process.env.CREST_TEST_DISTRIBUTION_CORRECTION176_HTTP==='1';
assert(process.env.CREST_TEST_EXPENSE_CORRECTION176_HTTP===undefined||process.env.CREST_TEST_EXPENSE_CORRECTION176_HTTP==='1');
const expenseCorrectionMode=process.env.CREST_TEST_EXPENSE_CORRECTION176_HTTP==='1';
assert(process.env.CREST_TEST_PAYABLE_CORRECTION176_HTTP===undefined||process.env.CREST_TEST_PAYABLE_CORRECTION176_HTTP==='1');
const payableCorrectionMode=process.env.CREST_TEST_PAYABLE_CORRECTION176_HTTP==='1';
assert(process.env.CREST_TEST_TRANSFER_CORRECTION176_HTTP===undefined||process.env.CREST_TEST_TRANSFER_CORRECTION176_HTTP==='1');
const transferCorrectionMode=process.env.CREST_TEST_TRANSFER_CORRECTION176_HTTP==='1';
assert(process.env.CREST_TEST_BANK_REVERSAL176_HTTP===undefined||process.env.CREST_TEST_BANK_REVERSAL176_HTTP==='1');
const bankReversalMode=process.env.CREST_TEST_BANK_REVERSAL176_HTTP==='1';
assert(process.env.CREST_TEST_RECOGNITION176_HTTP===undefined||process.env.CREST_TEST_RECOGNITION176_HTTP==='1');const recognitionMode=process.env.CREST_TEST_RECOGNITION176_HTTP==='1';
const capitalMode=process.env.CREST_TEST_CAPITAL176_HTTP==='1';
const bankReturnMode=process.env.CREST_TEST_BANK_RETURN176_HTTP==='1';
const resolution176=process.env.CREST_TEST_RESOLUTION176_HTTP==='1',current175=resolution176||process.env.CREST_TEST_ACCOUNTING175_HTTP==='1';
assert([undefined,'1'].includes(process.env.CREST_TEST_OWNER_ACTIVITY177_HTTP));
const activity177=process.env.CREST_TEST_OWNER_ACTIVITY177_HTTP==='1';
assert(!activity177||resolution176&&reports176&&!completeJournal176);

test(activity177?'owner 177 reports reconcile sources via MFA, HTTPS, Chromium and WebKit':'genuine MFA and HTTPS on'+(resolution176?176:current175?175:174)+' record one outgoing movement, recover a lost committed response and preserve paused originals',{timeout:activity177?900000:recognitionMode||capitalCorrectionMode||distributionCorrectionMode||expenseCorrectionMode||payableCorrectionMode||transferCorrectionMode||bankReversalMode?600000:300000},async()=>{
 let service,server,http,credentialHash,webIdentity,financeIdentity,provider,tokens,config,credential,verified,requestCsrf,sandboxOwner;
 const logins=[];
 let baselinePermissions;
 const permissionsSql="SELECT p.oid::regprocedure::text AS signature,has_function_privilege('crest_finance_preview',p.oid,'EXECUTE') AS allowed FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY p.oid::regprocedure::text COLLATE \"C\"";
 async function transaction(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
 try{
  await exerciseUnclassifiedMoneyWorkflow({installed174:true,afterBaseInstalled:async({admin})=>{if(current175)baselinePermissions=new Map((await admin.query(permissionsSql)).rows.map(row=>[row.signature,row.allowed]));},createOwner:async({sandbox,target,admin,web,bootstrap})=>{
   sandboxOwner=sandbox;
   async function loginFor(role,prefix){const name=prefix+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');await sandbox.admin.query('CREATE ROLE "'+name+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');logins.push(name);await sandbox.admin.query('GRANT '+role+' TO "'+name+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=name;url.password=password;return url.toString();}
   webIdentity=await loginFor('crest_web','crest_http174_web_0');financeIdentity=await loginFor('crest_finance_preview','crest_http174_finance_0');
   config={connectionString:webIdentity,environment:'test'};service=await startRealAuthService(target);
   provider=createProviderBoundary({issuer:service.issuer,publicKey:service.publicKey,environment:'test'},createLiveProviderSessionLookup(config));tokens=await createProviderTokenStore('synthetic-http174',[{id:'synthetic-http174',key:randomBytes(32)}]);
   const lifecycle=createSessionLifecycle(config,provider,tokens),email='synthetic-http174-'+randomUUID()+'@example.com',password=randomBytes(32).toString('base64url');
   const user=authResult(await service.admin.admin.createUser({email,password,email_confirm:true}),'http174_user').user;assert(user?.id);
   const sdk=service.sdk();await sdk.initialize();authResult(await sdk.signInWithPassword({email,password}),'http174_password');
   const factor=authResult(await sdk.mfa.enroll({factorType:'totp',friendlyName:'Synthetic current accounting MFA'}),'http174_enroll'),totp=URI.parse(factor.totp.uri);assert(totp instanceof TOTP);
   authResult(await sdk.mfa.challengeAndVerify({factorId:factor.id,code:totp.generate()}),'http174_enroll_verify');
   config={...config,loginKey:randomBytes(32),owner:{subject:user.id,factorId:factor.id}};
   const principal=await transaction(admin,async()=>{
    const actor=(await admin.query("INSERT INTO crest_private.actors(kind,display_label,auth_provider_issuer,auth_user_id,created_by,updated_by,origin) VALUES('owner','Synthetic current accounting owner',$1,$2,$3,$3,'manual') RETURNING id",[service.issuer,user.id,bootstrap])).rows[0].id;
    const business=(await admin.query("INSERT INTO crest.businesses(legal_name,timezone,created_by,updated_by,origin) VALUES('Synthetic current accounting business','UTC',$1,$1,'manual') RETURNING id",[actor])).rows[0].id;
    await admin.query("INSERT INTO crest.memberships(business_id,actor_id,role,created_by,updated_by,origin) VALUES($1,$2,'owner',$2,$2,'manual')",[business,actor]);
    const epoch=(await admin.query("INSERT INTO crest_private.business_recovery_authorities(business_id,writes_enabled,created_by,updated_by,origin) VALUES($1,true,$2,$2,'manual') RETURNING active_epoch",[business,actor])).rows[0].active_epoch;
    return {actor,business,epoch,subject:user.id};
   });
   const issued=await lifecycle.login({email,password,factorId:factor.id,code:totp.generate()},{subject:user.id},false,new AbortController().signal);
   credential=issued.cookieValueForResponse();verified=await lifecycle.verify(credential,new AbortController().signal,'background',true);credentialHash=sessionCredentialHash(credential);
   const csrf=createCsrfToken(verified.sessionId),hash=csrf.hashForDatabase();try{await admin.query('INSERT INTO crest_private.session_csrf_tokens(session_id,token_hash) VALUES($1,$2)',[verified.sessionId,hash]);}finally{hash.fill(0);}requestCsrf=csrf.tokenForResponse();
   return createConfirmedBookingFixture({client:admin,web,bootstrap})({...principal,hash:credentialHash,session:verified.sessionId,provider:verified.provider.sessionId,issuer:service.issuer,deadline:new Date(verified.provider.expiresAt)});
  },afterWorkflow:async({sandbox,target,admin,finance,web,owner})=>{
   try{
   if(openingPayableMode)owner=await seedOpeningPayableWithdrawal176({admin,finance,web,owner});
   if(payableMode&&!openingPayableMode){const requestedOn=(await admin.query('SELECT min(effective_on)::text AS date FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].date;await seedCloseTaxSupplier167({sandbox,target,admin,finance,owner,directory:sandbox.workspace,requestedOn,imageBackground:'#5a7842',evidenceName:'synthetic-unpaid-bill.png'});}
   if(current175){const permissions=(await admin.query(permissionsSql)).rows;assert.equal(permissions.length,baselinePermissions.size);for(const row of permissions){assert(baselinePermissions.has(row.signature));if(!baselinePermissions.get(row.signature)&&row.allowed)await admin.query('REVOKE EXECUTE ON FUNCTION '+row.signature+' FROM crest_finance_preview');}const next=await assembleCurrentAccounting175();await sandboxOwner.applyHeldSql(admin,next.sql+"\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES('"+next.migrationVersion+"','"+next.migrationName+"');");}
   if(resolution176){const next=await assembleResolutionReference176();await sandboxOwner.applyHeldSql(admin,next.sql+"\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES('"+next.migrationVersion+"','"+next.migrationName+"');" );}
   if(activity177)await stageOwnerOperations177(sandboxOwner,admin);
   const browserDirectory='.local/unclassified174-browser-'+randomUUID(),assets=await buildUnclassified174Browser(browserDirectory,{reports176,ownerActivity:activity177});
   server=createBoundedNodeServer(await browserTestTls());await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
   const origin='https://127.0.0.1:'+server.address().port;
   const handler=createFinanceAccountHttp({...config,origin,businessId:owner.business,ingress:{kind:'direct'}},financeIdentity,provider,tokens,{...Object.fromEntries(financeRuntimeFeatureNames.map(name=>[name,true])),syntheticOwnerWorkspace167:true,syntheticUnclassified174:true,...(completeJournal176?{syntheticReportPdfDownloads:true}:{}),...(reports176||payableCorrectionMode?{diagnostic:detail=>console.log(JSON.stringify({financeHttpDiagnostic:detail}))}:{})});
   const authentication=createAuthenticationHttp({...config,origin,ingress:{kind:'direct'}},provider,tokens);
   let dropCommittedReply=false,dropped=0,saveRequests=0,classificationRequests=0,classificationRepliesLost=0;
   server.on('request',(incoming,outgoing)=>{void(async()=>{
    try{
     const assetPath=new URL(incoming.url,origin).pathname;
     if(incoming.method==='GET'){
      const content=(assetPath==='/accounting-acceptance'||activity177&&['/reports/review','/settings/accounts/clearing'].includes(assetPath))?assets.html:assetPath==='/workspace.js'?assets.js:assetPath==='/workspace.css'?assets.css:assets.chunks.has(assetPath)?assets.chunks.get(assetPath):assetPath==='/fonts/CrestReportSans-Regular.ttf'||assetPath==='/fonts/CrestReportSans-SemiBold.ttf'||assetPath==='/fonts/IBMPlexSans-Regular.woff2'||assetPath==='/fonts/IBMPlexSans-SemiBold.woff2'?await readFile('public'+assetPath):null;
      if(!content){outgoing.writeHead(404);outgoing.end();return;}
      outgoing.writeHead(200,{'content-type':assetPath.endsWith('.js')?'text/javascript; charset=utf-8':assetPath.endsWith('.css')?'text/css; charset=utf-8':assetPath.endsWith('.ttf')?'font/ttf':assetPath.endsWith('.woff2')?'font/woff2':'text/html; charset=utf-8','cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'});outgoing.end(content);return;
     }
     const controller=new AbortController();incoming.once('aborted',()=>controller.abort());const headers=new Headers();for(let i=0;i<incoming.rawHeaders.length;i+=2)headers.append(incoming.rawHeaders[i],incoming.rawHeaders[i+1]);
     const path=new URL(incoming.url,origin),request=new Request(path,{method:incoming.method,headers,signal:controller.signal,...(!['GET','HEAD'].includes(incoming.method)?{body:Readable.toWeb(incoming),duplex:'half'}:{})});
     if(path.pathname===financeAccountPrefix+'unclassified-outflow-save')saveRequests++;
     if(path.pathname===financeAccountPrefix+'unclassified-resolution-save'||path.pathname===financeAccountPrefix+'unclassified-capital-recognition-save')classificationRequests++;
     const authRequest=path.pathname.startsWith('/api/auth/'),response=await(authRequest?authentication:handler)(request,transportFromIncomingMessage(incoming)),bytes=Buffer.from(await response.arrayBuffer());assert(bytes.length<=8388608);
     if(dropCommittedReply&&path.pathname===financeAccountPrefix+'unclassified-outflow-save'&&response.status===200&&JSON.parse(bytes).state==='committed'){dropCommittedReply=false;dropped++;outgoing.destroy();return;}
     if(resolution176&&(path.pathname===financeAccountPrefix+'unclassified-resolution-save'||path.pathname===financeAccountPrefix+'unclassified-capital-recognition-save')&&response.status===200&&JSON.parse(bytes).state==='committed'){classificationRepliesLost++;outgoing.writeHead(200,{...Object.fromEntries(response.headers),'content-length':bytes.length,connection:'close'});outgoing.end(bytes.subarray(0,bytes.length-1));return;}
     if(authRequest){outgoing.once('finish',()=>{void settleAuthenticationResponse(response,true);});outgoing.once('close',()=>{if(!outgoing.writableFinished)void settleAuthenticationResponse(response,false);});}
     outgoing.writeHead(response.status,Object.fromEntries(response.headers));outgoing.end(bytes);
    }catch{outgoing.destroy();}
   })();});
   http=await browserRequest.newContext({ignoreHTTPSErrors:true});
   const headers=()=>({'content-type':'application/json',origin,'sec-fetch-site':'same-origin',cookie:'__Host-crest_session='+credential,'x-crest-csrf':requestCsrf});
   async function post(route,body,binding,extra={}){
    try{return await http.post(origin+financeAccountPrefix+route,{headers:{...headers(),...(binding?{'x-crest-edit-binding':binding}:{}),...extra},data:JSON.stringify(body),maxRetries:0});}
    // Playwright's raw network error can echo credential-bearing request headers.
    catch{throw Error('SYNTHETIC_HTTP_RESPONSE_UNAVAILABLE');}
   }
   const context=await post('context',{});assert.equal(context.status(),200);assert.equal(context.headers()['x-crest-unclassified-outflows-174'],'1');if(reports176)assert.equal(context.headers()['x-crest-unclassified-reports-176'],'1');const binding=context.headers()['x-crest-edit-binding'];assert(binding);
   if(activity177){
    assert.equal(context.headers()['x-crest-owner-activity'],'1');
    assert.equal(context.headers()['x-crest-clearing'],'1');
    const {first,last}= (await admin.query("SELECT min(effective_on)::text AS first,(clock_timestamp() AT TIME ZONE 'UTC')::date::text AS last FROM crest.financial_events WHERE business_id=$1",[owner.business])).rows[0];
    const filter={fromOn:first,throughOn:last,metric:null,dimension:null,group:null,offset:0,snapshot:null};
    const combined=await post('owner-activity',filter,binding);
    assert.equal(combined.status(),200);
    const report=await combined.json();
    const statement=await post('opening-report-income',{fromOn:first,throughOn:last},binding);
    assert.equal(statement.status(),200);
    assert.equal(report.totals.incomeCents,(await statement.json()).netIncomeCents);
    assert(BigInt(report.totals.expenseCents)>0n);
    assert.equal(BigInt(report.totals.heldCents),BigInt(report.totals.receivedCents));
    assert.equal(report.totals.unknownOutCents,'2');
    assert.equal((await post('owner-activity',{...filter,metric:'expenseCents',snapshot:'a'.repeat(64)},binding)).status(),409);
    assert.notEqual((await post('owner-activity',filter,'invalid-binding')).status(),200);
    assert.notEqual((await post('owner-activity',filter,binding,{origin:'https://other.example.test'})).status(),200);
    const list={reviewEpoch:owner.epoch,intent:'list',payload:{kind:'inflow',section:'directory',itemId:null,cause:null,offset:0,filter:''}};
    assert.equal((await post('unclassified-incoming-read',list,binding)).status(),200);
    assert.notEqual((await post('unclassified-incoming-read',list,binding,{origin:'https://other.example.test'})).status(),200);
    assert.notEqual((await post('unclassified-incoming-save',list,'invalid-binding')).status(),200);
    assert.notEqual((await post('unclassified-incoming-read',{...list,reviewEpoch:randomUUID()},binding)).status(),200);
    if(process.env.CREST_TEST_CLEARING_ONLY!=='1')await exerciseOwnerActivityBrowser({origin,credential,owner,admin,firstOn:first,lastOn:last,expected:formatMoney(BigInt(report.totals.incomeCents))});
    await exerciseClearingBrowser({origin,credential,owner,admin,firstOn:first});
    return;
   }
   const options=await post('unclassified-outflow-options',{},binding);assert.equal(options.status(),200);assert.equal((await options.json()).ownerActorId,owner.actor);
   const original=(await admin.query('SELECT request FROM crest.unclassified_money_items WHERE business_id=$1 ORDER BY id LIMIT 1',[owner.business])).rows[0].request;
   const counts=async()=>(await admin.query('SELECT (SELECT count(*)::integer FROM crest.financial_events WHERE business_id=$1) AS events,(SELECT count(*)::integer FROM crest.money_movements WHERE business_id=$1) AS movements,(SELECT coalesce(sum(debit_cents),0)::text FROM crest.journal_lines WHERE business_id=$1) AS debits,(SELECT coalesce(sum(credit_cents),0)::text FROM crest.journal_lines WHERE business_id=$1) AS credits,(SELECT coalesce(sum(signed_cents),0)::text FROM crest.money_movements WHERE business_id=$1) AS cash_cents',[owner.business])).rows[0],before=await counts();assert.equal(before.events,openingPayableMode?2:payableMode?52:51);
   const draft={...structuredClone(original),reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,itemId:randomUUID(),fundingOriginId:null},externalEvidence:{...original.externalEvidence,envelopeId:randomUUID(),identity:{...original.externalEvidence.identity,id:'HTTP-'+randomUUID()},rawReference:'Synthetic genuinely observed bank movement'},resolutionTask:{...original.resolutionTask,taskId:randomUUID()},reason:'Synthetic current workspace outgoing movement; classification remains open'};delete draft.sourceSha256;
   const review=await post('unclassified-outflow-review',{reviewEpoch:owner.epoch,request:draft},binding);assert.equal(review.status(),200);const reviewed=await review.json();assert.equal(reviewed.review.postingAuthorized,false);assert.equal(reviewed.request.kind,'outflow');assert.equal(reviewed.request.reference.itemId,draft.reference.itemId);
   dropCommittedReply=true;await assert.rejects(()=>post('unclassified-outflow-save',{reviewEpoch:owner.epoch,save:reviewed.request},binding),{message:'SYNTHETIC_HTTP_RESPONSE_UNAVAILABLE'});assert.equal(dropped,1);assert.equal(saveRequests,1);
   const lookup=await post('unclassified-outflow-lookup',{reviewEpoch:owner.epoch,reference:draft.reference},binding);assert.equal(lookup.status(),200);const saved=await lookup.json();assert.equal(saved.state,'committed');assert.deepEqual(saved.receipt.body,reviewed.request);
   const after=await counts();assert.equal(after.events,before.events+1);assert.equal(after.movements,before.movements+1);
   const replay=await post('unclassified-outflow-save',{reviewEpoch:owner.epoch,save:reviewed.request},binding);assert.equal(replay.status(),200);assert.deepEqual(await replay.json(),saved);assert.deepEqual(await counts(),after);assert.equal(saveRequests,2);
   const badCsrf=await post('unclassified-outflow-lookup',{reviewEpoch:owner.epoch,reference:draft.reference},binding,{'x-crest-csrf':randomBytes(32).toString('base64url')});assert.equal(badCsrf.status(),400);
   const foreign=await post('unclassified-outflow-lookup',{reviewEpoch:owner.epoch,reference:draft.reference},binding,{origin:'https://foreign.invalid'});assert.equal(foreign.status(),400);
   await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business]);
   const paused=await post('unclassified-outflow-lookup',{reviewEpoch:owner.epoch,reference:draft.reference},binding);assert.equal(paused.status(),200);assert.deepEqual(await paused.json(),saved);
   const blocked=await post('unclassified-outflow-save',{reviewEpoch:owner.epoch,save:reviewed.request},binding);assert.equal(blocked.status(),409);assert.deepEqual(await blocked.json(),{state:'recovery_paused'});assert.deepEqual(await counts(),after);
   await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[owner.business]);
   const reportDates=reports176?(await admin.query('SELECT min(effective_on)::text AS first,max(effective_on)::text AS last FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0]:null;
   const browserResults=await exerciseUnclassified174Browser({...(reports176?{verifyReports:args=>exerciseUnclassifiedReports176({...args,dates:reportDates,...(completeJournal176?{expectedJournalIds:async()=>(await admin.query('SELECT l.id::text FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id WHERE l.business_id=$1 AND e.effective_on<=$2::date ORDER BY l.id',[owner.business,reportDates.last])).rows.map(row=>row.id)}:{})})}:{}),origin,credential,original,directory:browserDirectory,counts,classifyOwnerDistribution:resolution176&&!bankReturnMode&&!capitalMode&&!payableMode&&!transferMode,classifyPayable:resolution176&&payableMode,openingPayable:openingPayableMode,classifyTransfer:resolution176&&transferMode,classifyCapital:resolution176&&capitalMode,recognizeCapital:recognitionMode,correctCapital:resolution176&&capitalCorrectionMode,correctDistribution:resolution176&&distributionCorrectionMode,correctExpense:resolution176&&expenseCorrectionMode,correctPayable:resolution176&&payableCorrectionMode,correctTransfer:resolution176&&transferCorrectionMode,reverseBankReturn:resolution176&&bankReversalMode,classifyBankReturn:resolution176&&bankReturnMode,classificationDropCount:()=>classificationRepliesLost,prepareOwnerAccess:()=>waitForSessionAdmissionCapacity({client:admin,actor:owner.auth()[2]},{reserve:80}),prepareExpenseAccess:()=>waitForSessionAdmissionCapacity({client:admin,actor:owner.auth()[2]},{reserve:40}),prepareCorrectionAccess:()=>waitForSessionAdmissionCapacity({client:admin,actor:owner.auth()[2]},{reserve:120})});
   if(openingPayableMode)console.log(JSON.stringify(await verifyOpeningPayableWithdrawal176({admin,owner})));
   if(resolution176){const expectedClassifications=recognitionMode?6:payableCorrectionMode||transferCorrectionMode||bankReversalMode?4:expenseCorrectionMode?8:capitalCorrectionMode?10:bankReturnMode||payableMode||transferMode?2:4;assert.equal(classificationRequests,expectedClassifications);assert.equal(classificationRepliesLost,expectedClassifications);}
   const directory='.local/unclassified174-genuine-http-'+randomUUID();await mkdir(directory);assert.equal(Number((await admin.query('SELECT count(*) AS n FROM supabase_migrations.schema_migrations')).rows[0].n),resolution176?176:current175?175:174);const proof={candidateRevision:resolution176?resolutionReference176SourceProfile.candidateRevision:4,schemaVersion:resolution176?176:current175?175:174,genuineLocalMfa:true,actualHttpsAndSocketTransport:true,freshProviderVerification:true,actualNewSaveAfterReview:true,oneNewCashMovement:true,actualCommittedReplyLost:true,noAutomaticRetry:true,originalLookupAndExplicitReplay:true,invalidCsrfAndOriginRefused:true,pausedOriginalLookup:true,pausedWritesRefused:true,postedEvents:after.events,browserDirectory,browserResults,fullNodeComposition:false,screenAcceptance:true,normalRuntimeAdmission:false,productionActivation:false};await writeFile(directory+'/result.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,...proof}));
   }catch(error){
    if(payableCorrectionMode)try{const observed=(await admin.query("SELECT count(*) FILTER(WHERE a.admitted_at>clock_timestamp()-interval '1 minute')::integer AS recent,count(*) FILTER(WHERE a.admitted_at>clock_timestamp()-interval '70 seconds')::integer AS last70Seconds FROM crest_private.session_request_admissions a JOIN crest_private.app_sessions s ON s.id=a.session_id WHERE s.actor_id=$1 AND a.bucket='ordinary'",[owner.auth()[2]])).rows[0];console.log(JSON.stringify({payableCorrectionAdmissions:observed}));}catch{/* Preserve the original failure if its optional diagnostic is unavailable. */}
    console.log(JSON.stringify({genuineHttpFailure:error.name,operator:error.operator??null,actualNumber:typeof error.actual==='number'?error.actual:null,expectedNumber:typeof error.expected==='number'?error.expected:null,sourceFrames:[...String(error.stack??'').matchAll(/([a-z0-9-]+\.mjs):(\d+):(\d+)/g)].map(match=>({file:match[1],line:Number(match[2]),column:Number(match[3])}))}));throw error;
   }finally{
    await http?.dispose();http=undefined;if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));server=undefined;}await service?.close();service=undefined;
    for(const name of logins)await sandboxOwner.admin.query('DROP ROLE "'+name+'"');logins.length=0;
   }
  }});
 }finally{
  await http?.dispose();if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await service?.close();credentialHash?.fill(0);config?.loginKey?.fill(0);
 }
});
