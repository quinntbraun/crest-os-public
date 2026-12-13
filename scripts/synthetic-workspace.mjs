import {financePostingSchema} from '../src/bookkeeping/finance-posting-schema.ts';
import {syntheticLeadFollowUpsAvailable,syntheticLeadMatchReviewAvailable,syntheticRecordJobHistoryAvailable,syntheticCustomerProfileAvailable,syntheticInvoiceOutstandingAvailable,syntheticLegacyContactBatchesAvailable,syntheticLegacyContactEffectsAvailable,syntheticLegacyContactTargetsAvailable,syntheticLegacyContactDecisionsAvailable,syntheticLegacyContactApprovalsAvailable,syntheticLegacyContactDownloadsAvailable} from './synthetic-migrations.mjs';
import {openSyntheticSupplierDocuments} from './synthetic-supplier-documents.mjs';
import {openSyntheticExpenseReceipts} from './synthetic-expense-receipts.mjs';
// Explicit, loopback-only development workspace. Never a production installer.
// Uses a separate persistent Docker cluster; never adopts CI or owner databases.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomBytes,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import pg from 'pg';
import {AuthClient} from '@supabase/auth-js';
import {exportJWK,generateKeyPair,SignJWT} from 'jose';
import {URI} from 'otpauth';
import {applySyntheticMigrations,requireSyntheticJobCompletion,requireSyntheticJobMileage,requireSyntheticSupportTrips,requireSyntheticUnfulfilledCancellation,requireSyntheticWorkTime,requireSyntheticWorkBoundary,requireSyntheticWorkStart,requireSyntheticWorkEnd,requireSyntheticMobileDeparture,requireSyntheticReviewOutcome,requireSyntheticReviewHistory,requireSyntheticMaintenanceFollowUp,requireSyntheticDropoffCustody,requireSyntheticDropoffPolicyRevision,requireSyntheticPickupCustody,requireSyntheticFinanceAccountConfiguration} from './synthetic-migrations.mjs';
import {readSyntheticFinancePreview} from './synthetic-finance-preview.mjs';
import {prepareSyntheticContactImportWorker,readSyntheticContactImportWorker} from './synthetic-contact-import-worker.mjs';
import {prepareSyntheticPostedFinancePreview,readSyntheticPostedFinancePreview} from './synthetic-posted-finance-preview.mjs';
import {importSyntheticSigningKey} from './synthetic-workspace-key.mjs';
import {readSyntheticTls} from './synthetic-workspace-tls.mjs';

const root=fileURLToPath(new URL('../',import.meta.url)),directory=join(root,'.local/synthetic-workspace'),statePath=join(directory,'state.json');
const origin='https://127.0.0.1:4319',issuer='http://127.0.0.1:54328/auth/v1';
const pins=JSON.parse(await readFile(join(root,'release/toolchain.json'),'utf8'));
const mode=process.argv[2];
assert(['init','start','stop','prepare-posted-finance-export','prepare-contact-import-worker'].includes(mode),'Unknown synthetic workspace command');
const options=process.argv.slice(3),jobCompletion=options.includes('--job-completion'),jobMileage=options.includes('--job-mileage'),supportTrips=options.includes('--support-trips'),unfulfilledCancellation=options.includes('--unfulfilled-cancellation'),workTime=options.includes('--work-time'),workBoundary=options.includes('--work-boundary'),workStart=options.includes('--work-start'),workEnd=options.includes('--work-end'),mobileDeparture=options.includes('--mobile-departure'),reviewOutcome=options.includes('--review-outcome'),reviewHistory=options.includes('--review-history'),maintenanceFollowUp=options.includes('--maintenance-follow-up'),dropoffCustody=options.includes('--dropoff-custody'),dropoffPolicyRevision=options.includes('--dropoff-policy-revision'),pickupCustody=options.includes('--pickup-custody'),financeAccounts=options.includes('--finance-accounts'),taxProfiles=options.includes('--tax-profiles'),categoryMappings=options.includes('--expense-category-mappings'),moneyChannels=options.includes('--money-channels'),invoicePreparation=options.includes('--invoice-preparation'),invoiceDrafts=options.includes('--invoice-drafts'),invoiceIssue=options.includes('--invoice-issue'),directReceipts=options.includes('--direct-receipts'),sameDayExpenses=options.includes('--same-day-expenses'),trialBalance=options.includes('--trial-balance'),paymentCorrections=options.includes('--payment-corrections'),fundApplications=options.includes('--fund-applications'),heldTips=options.includes('--held-tips'),invoiceCredits=options.includes('--invoice-credits'),paidInvoiceCredits=options.includes('--paid-invoice-credits'),serviceRefunds=options.includes('--service-refunds'),receivableAging=options.includes('--receivable-aging'),customerFundsReport=options.includes('--customer-funds-report'),postedFinanceExport=options.includes('--posted-finance-export'),excessReceipts=options.includes('--excess-receipts'),excessReturns=options.includes('--excess-returns'),tipReturns=options.includes('--tip-returns'),collectionFailures=options.includes('--collection-failures'),refundTransfers=options.includes('--refund-transfers'),directReceiptTips=options.includes('--direct-receipt-tips'),refundTransferFees=options.includes('--refund-transfer-fees'),collectionFailureRecredits=options.includes('--collection-failure-recredits'),collectionFailureGroupedRecredits=options.includes('--grouped-payment-recredits'),restoredTips=options.includes('--restored-original-tips'),openingWorksheet=options.includes('--opening-worksheet'),supplierPayables=options.includes('--supplier-payables'),expenseReceipts=options.includes('--expense-receipts');
 const contactImports=options.includes('--contact-imports');
 const currentFinance=options.includes('--current-finance');
 assert(!currentFinance||financeAccounts&&postedFinanceExport&&supplierPayables&&jobCompletion,'Current finance requires the registered export, supplier worker and completed-job configuration');
 assert(!supplierPayables||financeAccounts&&moneyChannels&&postedFinanceExport,'Supplier payables require verified finance and export setup');
 assert(!expenseReceipts||postedFinanceExport,'Receipt attachments require the verified fictional source export profile');
 assert(!directReceipts||invoiceIssue&&moneyChannels,'Invoice issue and reviewed money channels are required for direct receipts');
 assert(!sameDayExpenses||directReceipts&&categoryMappings,'Expense posting requires reviewed categories and direct receipts');
 assert(!fundApplications||paymentCorrections,'Fund applications require registered payment corrections');
 assert(!heldTips||fundApplications&&taxProfiles,'Held tips require registered fund applications and tax profiles');
 assert(!invoiceCredits||heldTips,'Invoice credits require registered held tips');
 assert(!paidInvoiceCredits||invoiceCredits,'Paid invoice credits require registered invoice credits');
 assert(!serviceRefunds||paidInvoiceCredits&&directReceipts,'Service refunds require registered paid invoice credits and direct receipts');
 assert(!excessReceipts||customerFundsReport&&postedFinanceExport,'Excess receipts require the registered customer funds report and private finance export');
 assert(!excessReturns||excessReceipts&&trialBalance,'Unused payment returns require held payments, posted reports and private finance export');
 assert(!refundTransfers||collectionFailures&&serviceRefunds&&postedFinanceExport,'Refund transfers require the payment adjustment, posted ledger and export capabilities');
 assert(!directReceiptTips||refundTransfers&&excessReceipts&&taxProfiles,'Direct tips require confirmed receipts, tax and source export');
 assert(!refundTransferFees||directReceiptTips&&refundTransfers,'Refund fees require verified returned-refund posting');
 assert(!collectionFailureRecredits||refundTransferFees&&fundApplications,'Payment recovery requires the verified finance source and customer funds');
 assert(!restoredTips||collectionFailureGroupedRecredits,'Restored tips require grouped payment recovery');
 assert(!openingWorksheet||postedFinanceExport&&restoredTips&&moneyChannels,'Opening worksheet requires the schema 102 private finance export');
 assert(!collectionFailureGroupedRecredits||collectionFailureRecredits,'Grouped payment recovery requires verified payment history');
 assert(!collectionFailures||tipReturns&&postedFinanceExport,'Payment adjustments require tip returns, the posted ledger and private finance export');
 assert(!tipReturns||excessReturns&&heldTips,'Tip returns require held tips, original payment returns, posted reports and private finance export');
 assert(!customerFundsReport||serviceRefunds,'Customer funds reporting requires the registered refund ledger');
 assert(!receivableAging||serviceRefunds,'Receivable aging requires the registered refund ledger');
 assert(!postedFinanceExport||serviceRefunds,'Posted finance export requires the registered refund ledger');
 assert(!paymentCorrections||trialBalance,'Payment corrections require the registered posted reports');
 assert(!trialBalance||sameDayExpenses,'The posted reports require the registered expense ledger');
 assert(!invoiceIssue||invoiceDrafts&&taxProfiles,'Invoice drafts and tax profiles are required for invoice issue');
 assert(!invoiceDrafts||invoicePreparation,'Invoice preparation setup is required for invoice drafts');
 assert(!invoicePreparation||financeAccounts&&jobCompletion,'Finance account and completed-job setup are required for invoice preparation');
 assert(!(taxProfiles||categoryMappings||moneyChannels)||financeAccounts,'Finance account setup is required for tax, category mappings and money channels');
 assert(!workBoundary||workTime,'Work-time review is required for corrections');
 assert(!workStart||workBoundary,'Work-time correction setup is required before first-start correction');
 assert(!workEnd||workStart&&jobCompletion,'First-start correction and completion setup are required before completion-time correction');
 assert(!mobileDeparture||workEnd&&jobMileage,'Completion-time correction and job mileage setup are required before departure correction');
 assert(!reviewOutcome||jobCompletion,'Job completion setup is required before recording a review outcome');
 assert(!reviewHistory||reviewOutcome,'Review outcome setup is required before opening message history');
 assert(!dropoffCustody||jobCompletion&&unfulfilledCancellation,'Completion and no-work cancellation setup are required before Drop-Off custody');
 assert(!dropoffPolicyRevision||dropoffCustody,'Drop-Off custody setup is required before policy revision');
 assert(!pickupCustody||dropoffPolicyRevision,'Drop-Off policy revision setup is required before pickup custody');
 assert(!maintenanceFollowUp||reviewHistory,'Review history setup is required before opening maintenance reminders');
assert(options.length===Number(jobCompletion)+Number(jobMileage)+Number(supportTrips)+Number(unfulfilledCancellation)+Number(workTime)+Number(workBoundary)+Number(workStart)+Number(workEnd)+Number(mobileDeparture)+Number(reviewOutcome)+Number(reviewHistory)+Number(maintenanceFollowUp)+Number(dropoffCustody)+Number(dropoffPolicyRevision)+Number(pickupCustody)+Number(financeAccounts)+Number(taxProfiles)+Number(categoryMappings)+Number(moneyChannels)+Number(invoicePreparation)+Number(invoiceDrafts)+Number(invoiceIssue)+Number(directReceipts)+Number(sameDayExpenses)+Number(trialBalance)+Number(paymentCorrections)+Number(fundApplications)+Number(heldTips)+Number(invoiceCredits)+Number(paidInvoiceCredits)+Number(serviceRefunds)+Number(receivableAging)+Number(customerFundsReport)+Number(excessReceipts)+Number(excessReturns)+Number(tipReturns)+Number(collectionFailures)+Number(refundTransfers)+Number(directReceiptTips)+Number(refundTransferFees)+Number(collectionFailureRecredits)+Number(collectionFailureGroupedRecredits)+Number(restoredTips)+Number(openingWorksheet)+Number(postedFinanceExport)+Number(supplierPayables)+Number(expenseReceipts)+Number(currentFinance)+Number(contactImports)&&(mode==='start'||options.length===0),'Unexpected synthetic workspace arguments');
function docker(args,env={}){try{return execFileSync('docker',args,{env:{...process.env,...env},stdio:['ignore','pipe','pipe'],timeout:120000,maxBuffer:2*1024*1024}).toString().trim();}catch{throw Error('SYNTHETIC_DOCKER_COMMAND_FAILED');}}
async function exists(path){try{await access(path);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
async function save(path,value){await writeFile(path,JSON.stringify(value)+'\n',{flag:'wx',mode:0o600});}
function validate(s){assert(s.schemaVersion===1&&/^[a-f0-9]{16}$/.test(s.id)&&s.databaseName===`crest_migrate_${s.id}`&&s.databaseContainer===`crest-synthetic-db-${s.id}`&&s.authContainer===`crest-synthetic-auth-${s.id}`&&s.volume===`crest-synthetic-data-${s.id}`&&s.issuer===issuer&&s.origin===origin,'SYNTHETIC_WORKSPACE_IDENTITY_REQUIRED');return s;}
function ownContainer(s,name){assert([s.databaseContainer,s.authContainer].includes(name));assert.equal(docker(['inspect','--format','{{index .Config.Labels "crest.synthetic-workspace"}}',name]),s.id,'SYNTHETIC_CONTAINER_OWNERSHIP_REQUIRED');}
function connection(s,web=false){return `postgresql://${web?s.login:'supabase_admin'}:${web?s.loginPassword:s.databasePassword}@127.0.0.1:54329/${s.databaseName}`;}
async function database(s){const client=new pg.Client({connectionString:connection(s),connectionTimeoutMillis:5000});await client.connect();return client;}
async function healthy(s){const deadline=Date.now()+90000;while(Date.now()<deadline){try{if(docker(['exec',s.databaseContainer,'pg_isready','-h','127.0.0.1','-U','supabase_admin','-d','crest_test']).includes('accepting connections'))return;}catch{/* bounded startup; ignore the initialization-only Unix socket */}await delay(500);}throw Error('SYNTHETIC_DATABASE_START_FAILED');}
async function bridge(){
 const server=createServer((request,response)=>{void(async()=>{
  const jwks=request.url==='/auth/v1/.well-known/jwks.json'&&request.method==='GET';
  if(!request.url?.startsWith('/auth/v1/')||!['GET','POST','PUT','DELETE'].includes(request.method)||!jwks&&request.headers.apikey!==state.publicKey){response.writeHead(404);response.end();return;}
  const chunks=[];let size=0;for await(const chunk of request){if((size+=chunk.length)>32768)throw Error();chunks.push(chunk);}
  const headers={'content-type':'application/json'};if(request.headers.authorization)headers.authorization=request.headers.authorization;
  const upstream=await fetch('http://127.0.0.1:54327'+request.url.slice('/auth/v1'.length),{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:Buffer.concat(chunks),redirect:'error',signal:AbortSignal.timeout(5000)});
  const bytes=Buffer.from(await upstream.arrayBuffer());if(bytes.length>1024*1024)throw Error();response.writeHead(upstream.status,{'content-type':upstream.headers.get('content-type')??'application/json','cache-control':'no-store'});response.end(bytes);
 })().catch(()=>{if(!response.headersSent)response.writeHead(503);response.end();});});
 await new Promise((ok,no)=>{server.once('error',no);server.listen(54328,'127.0.0.1',ok);});return server;
}
function client(authorization){return new AuthClient({url:issuer,headers:{apikey:state.publicKey,...authorization?{Authorization:`Bearer ${authorization}`}:{}} ,autoRefreshToken:false,persistSession:false,detectSessionInUrl:false,debug:false});}
function result(value){if(value.error)throw Error('SYNTHETIC_AUTH_SETUP_FAILED');return value.data;}
async function authHealthy(){const deadline=Date.now()+30000;while(Date.now()<deadline){try{const response=await fetch('http://127.0.0.1:54327/health',{signal:AbortSignal.timeout(1000)}),body=await response.json();if(response.ok&&body.name==='GoTrue'&&/^v?2\.197\.0$/.test(body.version))return;}catch{/* startup only */}await delay(250);}throw Error('SYNTHETIC_AUTH_START_FAILED');}
let state,server,app,supplierDocuments,expenseReceiptDocuments,stage='preflight';
try{
 if(mode==='init'){
  assert.equal(process.argv.length,3,'init accepts no target or production overrides');
  await mkdir(directory,{recursive:true,mode:0o700});
  assert(!await exists(statePath),'SYNTHETIC_SETUP_EXISTS_REVIEW_REQUIRED');
  assert(!await exists(join(directory,'initializing.json')),'SYNTHETIC_SETUP_EXISTS_REVIEW_REQUIRED');
  // Validate before creating a marker, container, volume, user or database.
  // Pinned PostgreSQL does not include an openssl executable.
  stage='local TLS preflight';const localTls=await readSyntheticTls(directory);
  const id=randomBytes(8).toString('hex'),{privateKey}=await generateKeyPair('ES256',{extractable:true});
  state=validate({schemaVersion:1,id,databaseName:`crest_migrate_${id}`,databaseContainer:`crest-synthetic-db-${id}`,authContainer:`crest-synthetic-auth-${id}`,volume:`crest-synthetic-data-${id}`,issuer,origin,databasePassword:randomBytes(32).toString('hex'),login:`crest_local_${id}`,loginPassword:randomBytes(32).toString('hex'),publicKey:`sb_publishable_${randomBytes(24).toString('base64url')}`,jwtSecret:randomBytes(48).toString('base64url'),jwk:{...await exportJWK(privateKey),kid:randomUUID(),alg:'ES256',use:'sig',key_ops:['sign','verify']},loginKey:randomBytes(32).toString('base64url'),tokenKey:randomBytes(32).toString('base64url')});
  await save(join(directory,'initializing.json'),{schemaVersion:1,id,startedAt:new Date().toISOString()});
  await save(join(directory,'provisioning-private.json'),state);
  stage='database container';
  assert.equal(docker(['volume','ls','--filter',`name=^${state.volume}$`,'--format','{{.Name}}']),'','SYNTHETIC_VOLUME_ALREADY_EXISTS');
  docker(['volume','create','--label',`crest.synthetic-workspace=${id}`,state.volume]);
  docker(['create','--name',state.databaseContainer,'--label',`crest.synthetic-workspace=${id}`,'--publish','127.0.0.1:54329:5432','--publish','127.0.0.1:54327:9999','--mount',`type=volume,source=${state.volume},target=/var/lib/postgresql/data`,'--env','POSTGRES_USER=supabase_admin','--env','POSTGRES_DB=crest_test','--env','POSTGRES_PASSWORD','--log-driver','none',pins.testDatabaseImage],{POSTGRES_PASSWORD:state.databasePassword});
  docker(['start',state.databaseContainer]);await healthy(state);
  stage='database connection';
  const admin=new pg.Client({connectionString:`postgresql://supabase_admin:${state.databasePassword}@127.0.0.1:54329/crest_test`});await admin.connect();
  try{await admin.query(`CREATE DATABASE "${state.databaseName}" TEMPLATE template0`);}finally{await admin.end();}
  stage='empty migration bootstrap';
  await applySyntheticMigrations({root,directory,state,bootstrap:true});
  const db=await database(state);
  try{
   await db.query('CREATE SCHEMA auth AUTHORIZATION supabase_auth_admin');await db.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');await db.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
   const providerDatabase=new URL(connection(state));providerDatabase.port='5432';providerDatabase.searchParams.set('options','-c role=supabase_auth_admin -c search_path=auth,public');
   const env={GOTRUE_DB_DATABASE_URL:providerDatabase.toString(),GOTRUE_DB_DRIVER:'postgres',GOTRUE_DB_NAMESPACE:'auth',GOTRUE_SITE_URL:origin,API_EXTERNAL_URL:issuer,GOTRUE_JWT_SECRET:state.jwtSecret,GOTRUE_LOG_LEVEL:'error'};
   stage='provider migrations';
   docker(['run','--rm','--network',`container:${state.databaseContainer}`,...Object.keys(env).flatMap(key=>['--env',key]),pins.testAuthImage,'auth','migrate'],env);
   assert.equal((await db.query('SELECT max(version) AS v FROM auth.schema_migrations')).rows[0].v,'20260831180000');
   stage='registered application migrations';
   await applySyntheticMigrations({root,directory,state});
   await db.query(`CREATE ROLE ${state.login} LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${state.loginPassword}'`);await db.query(`GRANT crest_web TO ${state.login}`);
   const authEnv={...env,GOTRUE_API_HOST:'0.0.0.0',GOTRUE_API_PORT:'9999',GOTRUE_JWT_KEYS:JSON.stringify([state.jwk]),GOTRUE_JWT_ISSUER:issuer,GOTRUE_JWT_AUD:'authenticated',GOTRUE_JWT_DEFAULT_GROUP_NAME:'authenticated',GOTRUE_JWT_EXP:'3600',GOTRUE_DISABLE_SIGNUP:'true',GOTRUE_EXTERNAL_EMAIL_ENABLED:'true',GOTRUE_MAILER_AUTOCONFIRM:'false',GOTRUE_MFA_TOTP_ENROLL_ENABLED:'true',GOTRUE_MFA_TOTP_VERIFY_ENABLED:'true',GOTRUE_SESSIONS_SINGLE_PER_USER:'false'};
   docker(['create','--name',state.authContainer,'--label',`crest.synthetic-workspace=${id}`,'--network',`container:${state.databaseContainer}`,'--read-only','--tmpfs','/tmp','--cap-drop','ALL','--security-opt','no-new-privileges','--log-driver','none',...Object.keys(authEnv).flatMap(key=>['--env',key]),pins.testAuthImage,'auth','serve'],authEnv);
   stage='provider startup';
   docker(['start',state.authContainer]);await authHealthy();server=await bridge();
   const signingKey=await importSyntheticSigningKey(state.jwk);
   const jwt=await new SignJWT({role:'service_role',aud:'authenticated',iss:issuer}).setProtectedHeader({alg:'ES256',kid:state.jwk.kid,typ:'JWT'}).setIssuedAt().setExpirationTime('5m').sign(signingKey);
   stage='synthetic owner enrollment';
   const adminSdk=client(jwt),sdk=client();await adminSdk.initialize();await sdk.initialize();
   try{
    const email=`crest-synthetic-${id}@example.com`,password=randomBytes(24).toString('base64url');
    const user=result(await adminSdk.admin.createUser({email,password,email_confirm:true})).user;assert(user?.id);
    result(await sdk.signInWithPassword({email,password}));const factor=result(await sdk.mfa.enroll({factorType:'totp',friendlyName:'Crest local synthetic workspace'})),totp=URI.parse(factor.totp.uri);
    result(await sdk.mfa.challengeAndVerify({factorId:factor.id,code:totp.generate()}));
    state.owner={subject:user.id,factorId:factor.id};
    const bootstrap=(await db.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
    await db.query('BEGIN');try{
     const actor=(await db.query("INSERT INTO crest_private.actors(kind,display_label,auth_provider_issuer,auth_user_id,created_by,updated_by,origin) VALUES('owner','Synthetic workspace owner',$1,$2,$3,$3,'manual') RETURNING id",[issuer,user.id,bootstrap])).rows[0].id;
     state.businessId=(await db.query("INSERT INTO crest.businesses(legal_name,timezone,created_by,updated_by,origin) VALUES('Synthetic Crest workshop','America/Indianapolis',$1,$1,'manual') RETURNING id",[actor])).rows[0].id;
     await db.query("INSERT INTO crest.memberships(business_id,actor_id,role,created_by,updated_by,origin) VALUES($1,$2,'owner',$2,$2,'manual')",[state.businessId,actor]);
     await db.query("INSERT INTO crest_private.business_recovery_authorities(business_id,created_by,updated_by,origin) VALUES($1,$2,$2,'manual')",[state.businessId,actor]);
     // Explicitly enables ONLY this newly created synthetic business, not a real-use release.
     await db.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[state.businessId]);await db.query('COMMIT');
    }catch{await db.query('ROLLBACK');throw Error('SYNTHETIC_OWNER_BOOTSTRAP_FAILED');}
    await save(join(directory,'owner-credentials.json'),{purpose:'Fictional local testing only. Never use these credentials elsewhere.',email,password,totpUri:factor.totp.uri});
   }finally{await sdk.dispose();await adminSdk.dispose();}
   stage='local TLS';
   assert.equal((await readSyntheticTls(directory)).sha256,localTls.sha256,'SYNTHETIC_LOCAL_TLS_CHANGED');
   state.certificateSha256=localTls.sha256;await save(statePath,state);
  }finally{await db.end();if(server){server.closeAllConnections();await new Promise(ok=>server.close(ok));server=null;}}
  console.log('Synthetic workspace initialized. Private sign-in details are in .local/synthetic-workspace/owner-credentials.json. No credentials printed. Start explicitly with workspace:start.');
 }else{
  state=validate(JSON.parse(await readFile(statePath,'utf8')));ownContainer(state,state.databaseContainer);ownContainer(state,state.authContainer);
  if(mode==='stop'){docker(['stop','--time','10',state.authContainer,state.databaseContainer]);console.log('Owned synthetic services stopped. Persistent data retained.');}
  else if(mode==='prepare-contact-import-worker'){
   docker(['start',state.databaseContainer]);await healthy(state);
   await prepareSyntheticContactImportWorker(directory,state,connection(state));
   console.log('Fictional contact import worker prepared. Start the workspace with --contact-imports to enable it.');
  }else if(mode==='prepare-posted-finance-export'){
   stage='posted finance export setup';
   const db=await database(state);
   try{await prepareSyntheticPostedFinancePreview({root,directory,state,administrator:connection(state),db});}
   finally{await db.end();}
   console.log('Restricted fictional export login prepared. Enable it explicitly when starting the verified build.');
  }else{
   const tls=await readSyntheticTls(directory);assert.equal(tls.sha256,state.certificateSha256,'SYNTHETIC_LOCAL_TLS_CHANGED');
   docker(['start',state.databaseContainer]);await healthy(state);docker(['start',state.authContainer]);await authHealthy();server=await bridge();
   if(jobCompletion)await requireSyntheticJobCompletion(connection(state,true));
   if(jobMileage)await requireSyntheticJobMileage(connection(state,true));
   if(supportTrips)await requireSyntheticSupportTrips(connection(state,true));
   if(unfulfilledCancellation)await requireSyntheticUnfulfilledCancellation(connection(state,true));
   if(workTime)await requireSyntheticWorkTime(connection(state,true));
   if(workBoundary)await requireSyntheticWorkBoundary(connection(state,true));
   if(workStart)await requireSyntheticWorkStart(connection(state,true));
   if(workEnd)await requireSyntheticWorkEnd(connection(state,true));
   if(mobileDeparture)await requireSyntheticMobileDeparture(connection(state,true));
   if(reviewOutcome)await requireSyntheticReviewOutcome(connection(state,true));
   if(reviewHistory)await requireSyntheticReviewHistory(connection(state,true));
   if(maintenanceFollowUp)await requireSyntheticMaintenanceFollowUp(connection(state,true));
   if(dropoffCustody)await requireSyntheticDropoffCustody(connection(state,true));
   if(dropoffPolicyRevision)await requireSyntheticDropoffPolicyRevision(connection(state));
   if(pickupCustody)await requireSyntheticPickupCustody(connection(state));
   let financePreview;
   if(financeAccounts){
    await requireSyntheticFinanceAccountConfiguration(connection(state),state.businessId,taxProfiles,categoryMappings,moneyChannels,invoicePreparation,invoiceDrafts,invoiceIssue,directReceipts,sameDayExpenses,trialBalance,paymentCorrections,fundApplications,heldTips,invoiceCredits,paidInvoiceCredits,serviceRefunds,receivableAging,customerFundsReport,excessReceipts,excessReturns,tipReturns,collectionFailures,refundTransfers,directReceiptTips,refundTransferFees,collectionFailureRecredits,collectionFailureGroupedRecredits,restoredTips,openingWorksheet);
    financePreview=await readSyntheticFinancePreview(directory,state,taxProfiles,categoryMappings,moneyChannels,invoicePreparation,invoiceDrafts,invoiceIssue,directReceipts,sameDayExpenses,trialBalance,paymentCorrections,fundApplications,heldTips,invoiceCredits,paidInvoiceCredits,serviceRefunds,receivableAging,customerFundsReport,excessReceipts,excessReturns,tipReturns,collectionFailures,refundTransfers,directReceiptTips,refundTransferFees,collectionFailureRecredits,collectionFailureGroupedRecredits,restoredTips,openingWorksheet);
   }
   const exportPreview=postedFinanceExport?await readSyntheticPostedFinancePreview(root,directory,state,connection(state)):undefined;
   process.env.NODE_ENV='production';
   const {createCrestApplication,createAuthenticationRuntime,createSyntheticCurrentFinancePreview}=await import('../.local/server/application.mjs');
   const runtime=await createAuthenticationRuntime({database:{connectionString:connection(state,true),environment:'test'},provider:{issuer,publicKey:state.publicKey,environment:'test'},owner:state.owner,loginKey:Buffer.from(state.loginKey,'base64url'),ingress:{kind:'direct'},activeKeyId:'synthetic',keys:[{id:'synthetic',key:Buffer.from(state.tokenKey,'base64url')}]});
   assert(!currentFinance||exportPreview?.sourceSchemaVersion!==167||expenseReceipts,'Current167 finance requires the separate expense receipt worker');
 if(supplierPayables)supplierDocuments=await openSyntheticSupplierDocuments(directory,state,exportPreview?.sourceSchemaVersion);
   if(expenseReceipts)expenseReceiptDocuments=await openSyntheticExpenseReceipts(directory,state,exportPreview?.sourceSchemaVersion);
   const syntheticLegacyContactBatches=await syntheticLegacyContactBatchesAvailable(connection(state));
   const syntheticLegacyContactEffects=syntheticLegacyContactBatches&&await syntheticLegacyContactEffectsAvailable(connection(state));
   const syntheticLegacyContactTargets=syntheticLegacyContactEffects&&await syntheticLegacyContactTargetsAvailable(connection(state));
   const syntheticLegacyContactDecisions=syntheticLegacyContactTargets&&await syntheticLegacyContactDecisionsAvailable(connection(state));
   const syntheticLegacyContactApprovals=syntheticLegacyContactDecisions&&await syntheticLegacyContactApprovalsAvailable(connection(state));
   const contactWorker=contactImports?await readSyntheticContactImportWorker(directory,state,connection(state)):undefined;
   const syntheticLegacyContactDownloads=!!contactWorker&&await syntheticLegacyContactDownloadsAvailable(connection(state));
   const leadFollowUps=await syntheticLeadFollowUpsAvailable(connection(state));
   const leadMatchReview=await syntheticLeadMatchReviewAvailable(connection(state));
   const recordJobHistory=await syntheticRecordJobHistoryAvailable(connection(state));
   const customerProfile=recordJobHistory&&await syntheticCustomerProfileAvailable(connection(state));
   const invoiceOutstanding=!!financePreview?.invoiceIssue&&await syntheticInvoiceOutstandingAvailable(connection(state));
   const sourceSchema=exportPreview?.sourceSchemaVersion;
   const financeSchema=financePostingSchema(sourceSchema);
   const currentFinancePreview=currentFinance?createSyntheticCurrentFinancePreview(connection(state,true),financePreview.connectionString,exportPreview,!!supplierDocuments):undefined;

   app=await createCrestApplication({origin,environment:'test',tls:{key:tls.key,cert:tls.cert},authentication:runtime.forServer(),business:{businessId:state.businessId},customers:true,syntheticLegacyContactBatches,syntheticLegacyContactEffects,syntheticLegacyContactTargets,syntheticLegacyContactDecisions,syntheticLegacyContactApprovals,syntheticLegacyContactApplications:contactWorker?'background':undefined,syntheticLegacyContactImportWorker:contactWorker,syntheticLegacyContactDownloads,vehicles:true,associations:true,leads:true,leadFollowUps,leadMatchReview,leadConversions:true,operationResolution:true,syntheticCatalog:true,syntheticQuotes:true,syntheticQuoteReview:true,syntheticAppointmentHolds:true,syntheticQuoteCommercial:true,syntheticQuoteAmendments:true,syntheticQuoteAmendmentAcceptance:true,syntheticExpenses:true,syntheticExpenseReceipts:expenseReceiptDocuments?.runtime,syntheticSupplierOriginals:supplierDocuments?.runtime,syntheticFinanceAccounts:currentFinancePreview??(financePreview&&{...financePreview,invoiceOutstanding,supplierPayableReview:!!supplierDocuments,supplierPayablePosting:!!supplierDocuments,statementStaging:moneyChannels&&(financeSchema===103||financeSchema===104||financeSchema===105||financeSchema===106||financeSchema===107||financeSchema===108||financeSchema===109),statementMatchReview:moneyChannels&&(financeSchema===106||financeSchema===107||financeSchema===108||financeSchema===109),statementMatchDrafts:moneyChannels&&(financeSchema===107||financeSchema===108||financeSchema===109),supplierBillDrafts:moneyChannels&&(financeSchema===108||financeSchema===109),recordedIncomeStatement:financeSchema===104||financeSchema===105||financeSchema===106||financeSchema===107||financeSchema===108||financeSchema===109,openingArPreview:financeSchema===105||financeSchema===106||financeSchema===107||financeSchema===108||financeSchema===109}),syntheticPostedFinanceExport:exportPreview,syntheticScheduling:true,syntheticRecordJobHistory:recordJobHistory,syntheticCustomerProfile:customerProfile,syntheticFieldSessions:true,syntheticJobCompletion:jobCompletion,syntheticJobMileage:jobMileage,syntheticSupportTrips:supportTrips,syntheticUnfulfilledCancellation:unfulfilledCancellation,syntheticWorkTime:workTime,syntheticWorkBoundary:workBoundary,syntheticWorkStart:workStart,syntheticWorkEnd:workEnd,syntheticMobileDeparture:mobileDeparture,syntheticReviewOutcome:reviewOutcome,syntheticReviewHistory:reviewHistory,syntheticMaintenanceFollowUp:maintenanceFollowUp,syntheticDropoffCustody:dropoffCustody,syntheticDropoffPolicyRevision:dropoffPolicyRevision,syntheticPickupTrips:pickupCustody,syntheticPickupCollection:pickupCustody,syntheticPickupPolicy:pickupCustody});
   await new Promise((ok,no)=>{app.server.once('error',no);app.server.listen(4319,'127.0.0.1',ok);});
   console.log('Synthetic Crest workspace: '+origin+' . Genuine sign-in required; self-signed local TLS, no automatic browser exception. Data lives in the owned Docker volume.');
   const close=async()=>{expenseReceiptDocuments?.close();supplierDocuments?.close();await app.close();server.closeAllConnections();await new Promise(ok=>server.close(ok));process.exit(0);};process.once('SIGINT',close);process.once('SIGTERM',close);
  }
 }
}catch(error){
 // Child/provider/database messages and causes may contain private configuration.
 expenseReceiptDocuments?.close();supplierDocuments?.close();if(app)await app.close().catch(()=>undefined);if(server){server.closeAllConnections();server.close();}
 const code=typeof error.code==='string'&&/^(?:[A-Z_]{2,40}|[0-9A-Z]{5})$/.test(error.code)?error.code:typeof error.message==='string'&&/^[A-Z][A-Z_]{2,80}$/.test(error.message)?error.message:'unclassified';
 console.error('SYNTHETIC_WORKSPACE_FAILED at '+stage+' ('+code+'): '+(error instanceof assert.AssertionError?'precondition requires review':'setup/start requires review')+'. Existing data was not deleted or reset.');process.exitCode=1;
}
