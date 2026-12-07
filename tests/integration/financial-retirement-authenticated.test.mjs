import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {TOTP,URI} from 'otpauth';
import {request} from '@playwright/test';
import {createSyntheticCurrentFinancePreview} from '../../src/server/synthetic-current-finance.ts';
import {browserTestTls} from '../support/browser-test-tls.mjs';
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
import {exerciseAuthenticatedFinancialRetirement} from '../support/financial-retirement-authenticated.mjs';
async function transaction(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
test('registered155 genuine MFA retirement recovery preserves original outcomes over HTTPS',{timeout:240000},async()=>{
 const cluster=await recoveryCluster(),sandbox=await migrationSandbox(cluster.testDatabaseUrl);let service,server,webLogin,exportLogin,financeLogin,credentialHash,http;let phase='setup';
 try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(155));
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
  const requestCsrf=csrf.tokenForResponse();http=await request.newContext({ignoreHTTPSErrors:true});server=createBoundedNodeServer(await browserTestTls());
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='https://127.0.0.1:'+server.address().port;
  const registryForServer=JSON.parse(await readFile('tests/support/registered155-migration-checksums.json','utf8'));
  bindApplicationHandler(server,{origin,environment:'test',authentication:{configuration:{...config,ingress:{kind:'direct'},loginKey:randomBytes(32),owner:{subject:user.id,factorId:factor.id}},provider,tokens},business:{businessId:owner.business},customers:true,vehicles:true,associations:true,operationResolution:true,syntheticCatalog:true,syntheticQuotes:true,syntheticQuoteReview:true,syntheticQuoteCommercial:true,syntheticQuoteAmendments:true,syntheticQuoteAmendmentAcceptance:true,syntheticScheduling:true,syntheticFieldSessions:true,syntheticJobCompletion:true,syntheticExpenses:true,syntheticPostedFinanceExport:{connectionString:exportIdentity.url,appReleaseId:'a'.repeat(40),sourceSchemaVersion:155,syntheticMigrationIdentity:registryForServer.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},syntheticFinanceAccounts:createSyntheticCurrentFinancePreview(webIdentity.url,financeIdentity.url,{appReleaseId:'a'.repeat(40),sourceSchemaVersion:155,syntheticMigrationIdentity:registryForServer.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},true)},(_request,response)=>{response.writeHead(404);response.end();});
  const headers=()=>({'content-type':'application/json',origin,'sec-fetch-site':'same-origin',cookie:'__Host-crest_session='+credential,'x-crest-csrf':requestCsrf});
  const post=async(path,data,extra={})=>{const response=await http.post(origin+'/api/business/finance-accounts/'+path,{headers:{...headers(),...extra},data:JSON.stringify(data)});return {status:response.status(),headers:response.headers(),json:()=>response.json()};};
  // The registered migration supplies all private owner permissions; no fixture grants.
  const context=await post('context',{});assert.equal(context.status,200);assert.equal(context.headers['x-crest-owner-money'],'1');assert.equal(context.headers['x-crest-owner-repayments'],'1');
  const binding={'x-crest-edit-binding':context.headers['x-crest-edit-binding']},call=(route,data,extra={})=>post(route,data,{...binding,...extra});
  phase='exercise';await exerciseAuthenticatedFinancialRetirement({admin,owner,call});
 // eslint-disable-next-line preserve-caught-error -- Provider/database failures can contain private credentials or records.
 }catch(error){console.log(JSON.stringify({phase,messageSha256:createHash('sha256').update(String(error.message??'')).digest('hex'),sqlState:/^[A-Z0-9]{5}$/.test(error.code??'')?error.code:null}));throw Error('AUTHENTICATED_RETIREMENT_REVIEW_REQUIRED');}
 finally{await http?.dispose();credentialHash?.fill(0);if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await service?.close();for(const name of[webLogin,exportLogin,financeLogin])if(name)await sandbox.admin.query('DROP ROLE "'+name+'"');await sandbox.close();await cluster.close();}
});
