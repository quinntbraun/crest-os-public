// Historical view/context acceptance with actual private account versions.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import pg from 'pg';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {openingBalanceDetails143Candidate} from '../support/opening-balance-details143-candidate.mjs';
import {seedOpeningBalanceDetails} from '../support/opening-balance-details-seed.mjs';
import {parseOpeningBalanceDetailsContext,parseOpeningBalanceDetailsView,prepareOpeningBalanceDetailsSave} from '../../src/bookkeeping/opening-balance-details-schedule-contract.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
async function command(client,name,args){return(await client.query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS value',args)).rows[0].value;}
async function transaction(client,fn){await client.query('BEGIN');try{const result=await fn();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
test('opening setup reads actual current accounts while old saved views retain their historical account versions',{timeout:180000},async()=>{
 const sandbox=await migrationSandbox();let reader,login;
 try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  await sandbox.apply(target,await sandbox.prefix(142));const candidate=await openingBalanceDetails143Candidate(sandbox);await sandbox.apply(target,candidate.directory);
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const owner=await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  await admin.query("INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin) SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1",[owner.business,owner.actor]);
  const auth=()=>[...owner.auth(),owner.epoch],run=(name,args)=>transaction(finance,()=>command(finance,name,args));
  const unknown={state:'unknown',evidence:null,note:'Not approved'},doc={reference:'Fictional source',sha256:'a'.repeat(64)};
  await run('save_fictional_opening_worksheet',[...auth(),randomUUID(),'0',{cutoverOn:'2026-06-01',cutoverAt:'2026-06-01T00:00:00Z',source:doc,equityBasis:'Retain fictional evidence',banks:[],controls:Object.fromEntries(['receivables','customerFunds','supplierPayables','taxLiabilities','otherLiabilities','cashAndChecks','wallets','otherAssets'].map(k=>[k,unknown]))}]);
  const seeded=await seedOpeningBalanceDetails({finance,admin,owner}),context=parseOpeningBalanceDetailsContext(await run('read_fictional_opening_balance_details_context',[...auth(),'1']),owner.business);
  assert.equal(context.accounts.length,15);assert.equal(context.cutoverAt,'2026-06-01T00:00:00.000000Z');
  const initial=parseOpeningBalanceDetailsView(await run('read_fictional_opening_balance_details_revision',[...auth(),'1','1']),owner.business);assert.equal(initial.accounts.length,13);assert.deepEqual(initial.evidence,seeded.evidence);
  const cash=initial.accounts.find(a=>a.controlKind==='cash');assert(cash);
  await run('save_finance_account',[...auth(),randomUUID(),1,cash.id,'1',{identity:null,name:'Archived cash account',active:false,reason:'Retain a later inactive version'}]);
  const current=parseOpeningBalanceDetailsContext(await run('read_fictional_opening_balance_details_context',[...auth(),'1']),owner.business);
  assert.equal(current.accounts.find(a=>a.id===cash.id).version,'2');assert.equal(current.accounts.find(a=>a.id===cash.id).active,false);
  const old=parseOpeningBalanceDetailsView(await run('read_fictional_opening_balance_details_revision',[...auth(),'1','1']),owner.business);assert.deepEqual(old,initial);assert.equal(old.accounts.find(a=>a.id===cash.id).version,'1');assert.equal(old.accounts.find(a=>a.id===cash.id).active,true);
  assert.throws(()=>prepareOpeningBalanceDetailsSave({worksheetRevision:'1',expectedRevision:'1',input:{schemaVersion:1,reason:seeded.evidence.reason,items:seeded.evidence.items,reviews:seeded.evidence.reviews}},current));
  await assert.rejects(run('read_fictional_opening_balance_details_context',[...auth(),'2']),/OPENING_WORKSHEET_REVISION_CONFLICT/);
  await assert.rejects(command(web,'read_fictional_opening_balance_details_context',[...auth(),'1']),{code:'42501'});
  const password=randomBytes(32).toString('hex');login='crest_details_context_0'+randomBytes(8).toString('hex');await sandbox.admin.query('CREATE ROLE '+login+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+password+"'");await sandbox.admin.query('GRANT crest_backup_reader TO '+login+' WITH INHERIT FALSE,SET TRUE');
  const url=new URL(target);url.username=login;url.password=password;reader=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader'});await reader.connect();
  const observed=await withRecoveryBackupLease(reader,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})));reader=null;
  const record={registered:false,observedSchemaVersion:143,migrationFile:candidate.file,migrationSha256:candidate.sha256,migrationRegistrySha256:candidate.registrySha256,parts:candidate.parts,routineCount:observed.value.routines.routineCount,routineSha256:observed.value.routines.sha256,schemaObjectCount:observed.value.schema.objectCount,schemaSha256:observed.value.schema.sha256};
  if(process.env.CREST_TEST_EVIDENCE_DIRECTORY){await mkdir(process.env.CREST_TEST_EVIDENCE_DIRECTORY,{recursive:true});await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'opening143-context-catalog-observation.json'),JSON.stringify(record,null,2)+'\n');}
 }finally{try{if(reader)await reader.end();if(login)await sandbox.admin.query('DROP ROLE IF EXISTS '+login);}finally{await sandbox.close();}}
});
