// Held147 genuine local Auth/MFA, actual component/client and HTTPS routes.
// Synthetic data only; no owner balances, live provider or production activation.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {test} from 'node:test';
import {randomBytes,randomUUID} from 'node:crypto';
import {TOTP,URI} from 'otpauth';
import pg from 'pg';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory.ts';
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
async function transaction(client,run){await client.query('BEGIN');try{const value=await run();await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}}
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {businessTransfer147Candidate} from '../support/business-transfer147-candidate.mjs';
import {seedPostedOpeningRecovery} from '../support/posted-opening-recovery-fixture.mjs';
import {seedPeriodClose146RecoveryCounts} from '../support/period-close146-recovery-counts.mjs';
import {prepareBusinessTransferLiveBrowser} from '../support/business-transfer-live-browser.mjs';
import {exerciseBusinessTransferExportHttp} from '../support/business-transfer-export-http.mjs';
import {publishPeriodClose146Original} from '../support/period-close146-originals.mjs';
import {createBusinessTransferBusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {verifyBusinessTransferSourceIntegrity} from '../../src/bookkeeping/business-transfer-source-integrity.ts';
test('held147 genuine MFA transfer recovers a lost committed response without duplicate money',{timeout:240000},async()=>{
 const cluster=await recoveryCluster(),sandbox=await migrationSandbox(cluster.testDatabaseUrl);let service,server,webLogin,exportLogin,financeLogin,backupLogin,credentialHash,browserBoundary;
 const fetch=(url,options)=>browserBoundary?browserBoundary.fetch(url,options):globalThis.fetch(url,options);
 try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);const candidate=await businessTransfer147Candidate(sandbox);await sandbox.apply(target,candidate.directory);
  const passwordFor=async(role,prefix)=>{const name=prefix+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');await sandbox.admin.query('CREATE ROLE "'+name+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await sandbox.admin.query('GRANT '+role+' TO "'+name+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=name;url.password=password;return {name,url:url.toString()};};
  const webIdentity=await passwordFor('crest_web','crest_finance_auth_0');webLogin=webIdentity.name;const exportIdentity=await passwordFor('crest_export','crest_finance_export_0');exportLogin=exportIdentity.name;const financeIdentity=await passwordFor('crest_finance_preview','crest_finance_runtime_0');financeLogin=financeIdentity.name;
  const config={connectionString:webIdentity.url,environment:'test'};service=await startRealAuthService(target);const provider=createProviderBoundary({issuer:service.issuer,publicKey:service.publicKey,environment:'test'},createLiveProviderSessionLookup(config)),tokens=await createProviderTokenStore('synthetic-finance24',[{id:'synthetic-finance24',key:randomBytes(32)}]),lifecycle=createSessionLifecycle(config,provider,tokens);
  const email='synthetic-finance24-'+randomUUID()+'@example.com',password=randomBytes(32).toString('base64url'),user=authResult(await service.admin.admin.createUser({email,password,email_confirm:true}),'finance24_user').user;assert(user?.id);const sdk=service.sdk();await sdk.initialize();authResult(await sdk.signInWithPassword({email,password}),'finance24_password');const factor=authResult(await sdk.mfa.enroll({factorType:'totp',friendlyName:'Synthetic finance MFA'}),'finance24_enroll'),totp=URI.parse(factor.totp.uri);assert(totp instanceof TOTP);authResult(await sdk.mfa.challengeAndVerify({factorId:factor.id,code:totp.generate()}),'finance24_enroll_verify');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const principal=await transaction(admin,async()=>{const actor=(await admin.query("INSERT INTO crest_private.actors(kind,display_label,auth_provider_issuer,auth_user_id,created_by,updated_by,origin) VALUES('owner','Synthetic finance24 owner',$1,$2,$3,$3,'manual') RETURNING id",[service.issuer,user.id,bootstrap])).rows[0].id,business=(await admin.query("INSERT INTO crest.businesses(legal_name,timezone,created_by,updated_by,origin) VALUES('Synthetic finance24 business','UTC',$1,$1,'manual') RETURNING id",[actor])).rows[0].id;await admin.query("INSERT INTO crest.memberships(business_id,actor_id,role,created_by,updated_by,origin) VALUES($1,$2,'owner',$2,$2,'manual')",[business,actor]);const epoch=(await admin.query("INSERT INTO crest_private.business_recovery_authorities(business_id,writes_enabled,created_by,updated_by,origin) VALUES($1,true,$2,$2,'manual') RETURNING active_epoch",[business,actor])).rows[0].active_epoch;return {actor,business,epoch,subject:user.id};});
  const issued=await lifecycle.login({email,password,factorId:factor.id,code:totp.generate()},{subject:user.id},false,new AbortController().signal),credential=issued.cookieValueForResponse(),verified=await lifecycle.verify(credential,new AbortController().signal,'background',true);credentialHash=sessionCredentialHash(credential);
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');const seed=createConfirmedBookingFixture({client:admin,web,bootstrap}),serviceId=randomUUID();
  const owner=await seed({...principal,hash:credentialHash,session:verified.sessionId,provider:verified.provider.sessionId,issuer:service.issuer,deadline:new Date(verified.provider.expiresAt)},{serviceVersionFor:async(p,auth)=>{await transaction(web,()=>command(web,'save_service',[...auth(),p.epoch,randomUUID(),1,serviceId,'0',{code:'finance24-auth-service',active:true,definition:{name:'Synthetic finance service',inclusions:'Interior',exclusions:'',internalGuidance:null,rangeLowCents:null,rangeHighCents:null,estimatedSeconds:null}}]));return(await admin.query('SELECT id FROM crest.service_versions WHERE business_id=$1 AND service_id=$2',[p.business,serviceId])).rows[0].id;}});
  await seedPostedOpeningRecovery({admin,web,finance,owner});await seedPeriodClose146RecoveryCounts({admin,finance,owner});
  const auth=()=>[...owner.auth(),owner.epoch],run=(name,args)=>transaction(finance,()=>command(finance,name,args));
  const accounts=(await admin.query('SELECT id,code FROM crest.accounts WHERE business_id=$1',[owner.business])).rows,account=code=>accounts.find(row=>row.code===code).id;
  const originChannel=(await admin.query('SELECT channel_id FROM crest.money_channel_versions WHERE business_id=$1 AND account_id=$2 AND version=1',[owner.business,account('1000')])).rows[0].channel_id,destinationChannel=randomUUID();
  await run('save_money_channel',[...auth(),randomUUID(),destinationChannel,'0',{identity:{accountId:account('1001'),kind:'bank',ownershipScope:'dedicated_business',providerNamespace:'synthetic-transfer-destination',maskedSuffix:'1470'},label:'Synthetic transfer destination',effectiveFrom:'2026-06-01',ownershipEvidence:'Synthetic dedicated business account',openingState:'verified_zero',openingOn:'2026-06-01',openingCents:'0',openingEvidence:'Synthetic verified zero balance',active:true,reason:'Synthetic transfer HTTP acceptance'}]);
  const fee=randomUUID();await run('save_finance_account',[...auth(),randomUUID(),1,fee,'0',{identity:{code:'5300',accountType:'expense',normalSide:'debit',controlKind:null,reportRole:'expense'},name:'Synthetic transfer fees',active:true,reason:null}]);
  for(const[purpose,id]of[['transfer_transit',account('1060')],['fee',fee]])await run('approve_fixed_finance_mapping',[...auth(),randomUUID(),purpose,'0',id,'2026-06-01','Synthetic transfer HTTP mapping']);
  const csrf=createCsrfToken(verified.sessionId),csrfHash=csrf.hashForDatabase();try{await admin.query('INSERT INTO crest_private.session_csrf_tokens(session_id,token_hash) VALUES($1,$2)',[verified.sessionId,csrfHash]);}finally{csrfHash.fill(0);}
  let requestCsrf=csrf.tokenForResponse();browserBoundary=await prepareBusinessTransferLiveBrowser();
  server=createBoundedNodeServer(browserBoundary.tls);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='https://127.0.0.1:'+server.address().port;
  bindApplicationHandler(server,{origin,environment:'test',authentication:{configuration:{...config,ingress:{kind:'direct'},loginKey:randomBytes(32),owner:{subject:user.id,factorId:factor.id}},provider,tokens},business:{businessId:owner.business},
   customers:true,vehicles:true,associations:true,operationResolution:true,syntheticCatalog:true,syntheticQuotes:true,syntheticQuoteReview:true,syntheticQuoteCommercial:true,syntheticQuoteAmendments:true,syntheticQuoteAmendmentAcceptance:true,syntheticScheduling:true,syntheticFieldSessions:true,syntheticJobCompletion:true,syntheticExpenses:true,
   syntheticFinanceAccounts:{connectionString:financeIdentity.url,fixedMappings:true,moneyChannels:true,taxProfiles:true,invoicePreparation:true,invoiceDrafts:true,invoiceIssueTaxReview:true,invoiceIssue:true,businessTransfers:true},
  },browserBoundary.pages);
  const headers=()=>({'content-type':'application/json',origin,'sec-fetch-site':'same-origin',cookie:'__Host-crest_session='+credential,'x-crest-csrf':requestCsrf});
  const context=await fetch(origin+'/api/business/finance-accounts/context',{method:'POST',headers:headers(),body:'{}'});assert.equal(context.status,200);assert.equal(context.headers.get('x-crest-business-transfers'),'1');assert.equal((await context.json()).businessId,owner.business);
  const financeRequest=(route,data,extra={})=>fetch(origin+'/api/business/finance-accounts/'+route,{method:'POST',headers:{...headers(),'x-crest-edit-binding':context.headers.get('x-crest-edit-binding'),...extra},body:JSON.stringify(data)});
  const options=await financeRequest('business-transfer-options',{actualOn:'2026-06-01'});assert.equal(options.status,200);
  const {saved,submitted,operation,saveRequests}=await browserBoundary.exercise(origin,credential,{originChannel,destinationChannel});assert.equal(saveRequests,1);
  const session=await fetch(origin+'/api/auth/session',{method:'POST',headers:headers(),body:'{}'});assert.equal(session.status,200);requestCsrf=(await session.json()).csrfToken;
  const count=async()=>Number((await admin.query('SELECT count(*) AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n);assert.equal(await count(),2);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.period_close_physical_counts WHERE business_id=$1',[owner.business])).rows[0].n,3);
  const lookup=await financeRequest('business-transfer-lookup',{reviewEpoch:owner.epoch,operation});assert.equal(lookup.status,200);assert.deepEqual(await lookup.json(),saved);
  const pending={operationId:randomUUID(),recoveryEpoch:owner.epoch,transferId:randomUUID(),legId:randomUUID()},retirement={reviewEpoch:owner.epoch,operation:pending,reason:'Synthetic verified absent attempt will never be submitted'};
  assert.equal((await financeRequest('business-transfer-retire',retirement,{'x-crest-csrf':''})).status,400);
  const retired=await financeRequest('business-transfer-retire',retirement);assert.equal(retired.status,200);assert.equal((await retired.json()).state,'retired');
  const delayed=structuredClone(submitted);delayed.save.operation=pending;delayed.save.body.transferId=pending.transferId;delayed.save.body.legId=pending.legId;
  assert.equal((await financeRequest('business-transfer-save',delayed)).status,409);assert.equal(await count(),2);
  const retained=await financeRequest('business-transfer-retire',{reviewEpoch:owner.epoch,operation,reason:'Synthetic original already committed'});assert.equal(retained.status,200);assert.deepEqual(await retained.json(),saved);assert.equal(await count(),2);
  const original=await publishPeriodClose146Original({sandbox,target,finance,owner});
  const backup=await passwordFor('crest_backup_reader','crest_transfer_backup_0');backupLogin=backup.name;
  const reader=new pg.Client({connectionString:backup.url,options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await reader.connect();
  const inventory=await withRecoveryBackupLease(reader,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools()));
  assert.equal(inventory.value.objects.filter(object=>object.attachmentId===original.id).length,2);assert(inventory.value.objects.some(object=>object.attachmentId===original.id&&object.variant==='original'&&object.sha256===original.sha256));
  const collect=createBusinessTransferBusinessSourceCollector({connectionString:exportIdentity.url,environment:'test',businessId:owner.business,migrationIdentity:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))});
  const captured=await collect(new AbortController().signal),rows=captured.forCurrentBusinessServer();assert.equal(rows.profile,'crest.current-business-rows.v8');assert.equal(rows.sources.length,192);assert(captured.forCurrentBusinessIdentityServer());assert(captured.forCurrentBusinessSessionServer());assert(captured.forCurrentBusinessProviderServer());
  const proof=verifyBusinessTransferSourceIntegrity(rows);assert.equal(proof.transfers,1);assert.equal(proof.legs,1);assert.equal(proof.retirements,1);assert.equal(proof.remainingTransitCents,'0');
  const exported=await exerciseBusinessTransferExportHttp({config,provider,tokens,owner,subject:user.id,factorId:factor.id,exportUrl:exportIdentity.url,candidate,credential,csrfToken:requestCsrf,admin,original});assert.equal(exported.sourceSchemaVersion,147);
  await writeFile(browserBoundary.directory+'/export-http-result.json',JSON.stringify(exported,null,2)+'\n');
  await admin.query('DELETE FROM auth.sessions WHERE id=$1',[verified.provider.sessionId]);assert.notEqual((await financeRequest('business-transfer-directory',{status:'all',afterSequence:null})).status,200);assert.equal(await count(),2);
 }catch(error){
  const directory='.local/business-transfer-http-failure-'+randomUUID();await mkdir(directory,{recursive:false});
  await writeFile(directory+'/result.json',JSON.stringify({code:error.code??null,name:error.name??null,operator:error.operator??null,frames:typeof error.stack==='string'?error.stack.split('\n').filter(line=>line.trimStart().startsWith('at ')).slice(0,6):[],boundary:typeof error.message==='string'&&/^[A-Z][A-Z0-9_]+$/.test(error.message)?error.message:null},null,2)+'\n');
  // Raw causes can contain provider credentials or private source rows.
  // eslint-disable-next-line preserve-caught-error
  throw Error('BUSINESS_TRANSFER_HTTP_FAILED');
 }finally{await browserBoundary?.close();credentialHash?.fill(0);if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}await service?.close();for(const name of[webLogin,exportLogin,financeLogin,backupLogin])if(name)await sandbox.admin.query('DROP ROLE "'+name+'"');await sandbox.close();await cluster.close();}
});
