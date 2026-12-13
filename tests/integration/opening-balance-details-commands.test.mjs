// Disposable authority fixture through actual restricted command functions.
// No genuine MFA, browser, registered source, recovery or production acceptance.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import pg from 'pg';
import {unzipSync,strFromU8} from 'fflate';
import {setTimeout as delay} from 'node:timers/promises';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {normalizeOpeningBalanceDetails} from '../../src/bookkeeping/opening-balance-details-contract.ts';
import {fixture,doc,boundary} from '../support/opening-balance-details-fixture.mjs';
import {buildOpeningBalanceDetailsSourceFiles} from '../../src/bookkeeping/opening-balance-details-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {exerciseOpeningFundsCandidateRestore} from '../support/opening-funds-candidate-restore.mjs';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryDatabaseInventory} from '../../src/tooling/recovery-database-inventory.ts';
import {captureCurrentBusinessRows143,captureCurrentBusinessRows142} from '../../src/security/current-business-source.ts';
import {formatCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {formatCurrentBusinessWorkbook} from '../../src/security/current-business-source-workbook.ts';
import {formatCurrentBusinessReimport} from '../../src/security/current-business-source-reimport.ts';
import {openingBalanceDetailsSourceCoverage} from '../../src/bookkeeping/opening-balance-details-source-columns.ts';
import {openingBalanceDetails143Candidate} from '../support/opening-balance-details143-candidate.mjs';
import {captureInstanceSources143,formatInstanceSourceExport143} from '../../src/tooling/operator-source-export.ts';
import {runOperatorSourceCommand} from '../../src/tooling/operator-source-command.ts';
import {createCurrentBusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {createCurrentBusinessExportWorker} from '../../src/security/business-source-export-worker.ts';
import {parseSourceExportDownloadCatalogue} from '../../src/security/source-export-download-contract.ts';
import {custodyFixture} from '../support/source-export-custody-fixture.mjs';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {captureOpeningBalanceDetails143CandidateSources,formatOpeningBalanceDetails143CandidateSourceExport,formatInstanceSourceExport142} from '../../src/tooling/operator-source-export.ts';
async function transaction(client,fn){await client.query('BEGIN');try{const result=await fn();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
async function command(client,name,args){return(await client.query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS value',args)).rows[0].value;}
test('all thirteen opening detail classes save through restricted authority with retained history, replay and retirement',{timeout:180000},async()=>{
 const sandbox=await migrationSandbox();let reader,backupLogin,exportLogin,custody;
 try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  assert.equal((await sandbox.apply(target,await sandbox.prefix(142))).history.length,142);
  const candidate=await openingBalanceDetails143Candidate(sandbox);assert.equal((await sandbox.apply(target,candidate.directory)).history.length,143);
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const makeOwner=createConfirmedBookingFixture({client:admin,web,bootstrap}),owner=await makeOwner(),other=await makeOwner();
  await admin.query("INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin) SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1",[owner.business,owner.actor]);
  const auth=()=>[...owner.auth(),owner.epoch],run=(name,args)=>transaction(finance,()=>command(finance,name,args));
  const f=fixture(),codes=['1030','1010','1020','1060','1070','2200','2500','2300','1500','1590','1200','1990','2990'];
  for(const [i,a]of f.accounts.entries()){
   a.code=codes[i];if(['wallet','cash','checks','transfer_transit'].includes(f.input.items[i].kind))a.reportRole='money';
   const {code,accountType,normalSide,controlKind,reportRole}=a;
   await run('save_finance_account',[...auth(),randomUUID(),1,a.id,'0',{identity:{code,accountType,normalSide,controlKind,reportRole},name:a.name,active:true,reason:null}]);
  }
  const source=kind=>f.input.items.find(i=>i.kind===kind);
  source('cash').externalId="=SUM(1,2) \\N ' é 😀";source('wallet').amountCents='-9007199254740993';
  source('transfer_transit').amountCents='600';source('transfer_transit').detail.feesBeforeCutover=Array.from({length:100},(_,i)=>({reference:'Fee '+i+' '+ 'x'.repeat(180),occurredAt:'2026-05-31T17:00:00.000000Z',amountCents:'1',evidence:{reference:'Retained fee evidence '+ 'y'.repeat(175),sha256:'b'.repeat(64)}}));
  source('owner_custody').detail.ownerId=owner.actor;source('due_owner').detail.ownerId=owner.actor;
  for(const [kind,scope,channelKind]of [['wallet','dedicated_business','wallet'],['owner_custody','mixed_personal','bank']]){
   const item=source(kind);await run('save_money_channel',[...auth(),randomUUID(),item.detail.channelId,'0',{
    identity:{accountId:item.accountId,kind:channelKind,ownershipScope:scope,providerNamespace:'fictional',maskedSuffix:'1234'},label:'Fictional channel '+kind,effectiveFrom:'2026-01-01',ownershipEvidence:'Retained fictional ownership',openingState:'unknown',openingOn:null,openingCents:null,openingEvidence:null,active:true,reason:'Retain identity only',
   }]);
  }
  await run('approve_finance_tax_profile',[...auth(),randomUUID(),'Fictional jurisdiction','tip',null,'0','2026-01-01','non_taxable',null,'Fictional classification','Retain actual profile']);
  const profile=(await admin.query('SELECT id,version::text FROM crest.tax_profiles WHERE business_id=$1',[owner.business])).rows[0];Object.assign(source('tax_liability').detail,{profileId:profile.id,profileVersion:profile.version});
  const bankIds=[randomUUID(),randomUUID()];
  for(const [i,id]of bankIds.entries())await run('save_finance_account',[...auth(),randomUUID(),1,id,'0',{identity:{code:'100'+i,accountType:'asset',normalSide:'debit',controlKind:'bank',reportRole:'money'},name:'Fictional bank '+i,active:true,reason:null}]);
  Object.assign(source('transfer_transit').detail,{originAccountId:bankIds[0],destinationAccountId:bankIds[1]});
  const unknown={state:'unknown',evidence:null,note:'Not approved'};
  await run('save_fictional_opening_worksheet',[...auth(),randomUUID(),'0',{cutoverOn:boundary.cutoverOn,cutoverAt:'2026-06-01T00:00:00Z',source:doc,equityBasis:'Fictional evidence only',banks:[],controls:Object.fromEntries(['receivables','customerFunds','supplierPayables','taxLiabilities','otherLiabilities','cashAndChecks','wallets','otherAssets'].map(k=>[k,unknown]))}]);
  const evidence=()=>normalizeOpeningBalanceDetails(f.input,boundary,f.accounts);
  const before=(await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events')).rows[0].count;
  const operation=randomUUID(),args=[...auth(),operation,'1','0',evidence()];
  const first=await run('save_fictional_opening_balance_details_schedule',args);
  assert.equal(first.state,'committed');assert.equal(first.receipt.revision,'1');assert(!Object.hasOwn(first.receipt,'evidence'));assert(Buffer.byteLength(JSON.stringify(first.receipt))<2048);assert(Buffer.byteLength(JSON.stringify(evidence()))>65536);
  assert.deepEqual(await run('save_fictional_opening_balance_details_schedule',args),first);
  assert.deepEqual(await run('lookup_fictional_opening_balance_details_save',[...auth(),operation,owner.epoch]),first);
  const changed=structuredClone(args.at(-1));changed.reason='Changed reason';
  assert.deepEqual(await run('save_fictional_opening_balance_details_schedule',[...auth(),operation,'1','0',changed]),{state:'conflict',reason:'operation'});
  source('cash').amountCents='200';
  const second=await run('save_fictional_opening_balance_details_schedule',[...auth(),randomUUID(),'1','1',evidence()]);assert.equal(second.receipt.revision,'2');
  assert.deepEqual(await run('save_fictional_opening_balance_details_schedule',args),first);
  assert.deepEqual((await run('read_fictional_opening_balance_details_schedule',[...auth(),'1'])).schedule,{...second.receipt,evidence:evidence(),accounts:f.accounts});
  assert.deepEqual(await run('read_fictional_opening_balance_details_revision',[...auth(),'1','1']),{...first.receipt,evidence:args.at(-1),accounts:f.accounts});
  await assert.rejects(run('read_fictional_opening_balance_details_revision',[...auth(),'1','3']),/OPENING_BALANCE_DETAILS_REVISION_CONFLICT/);
  const page=await run('read_fictional_opening_balance_details_history',[...auth(),'1',null,1]);assert.deepEqual(page.rows,[second.receipt]);assert.equal(page.hasMore,true);
  const old=await run('read_fictional_opening_balance_details_history',[...auth(),'1','2',1]);assert.deepEqual(old.rows,[first.receipt]);assert.equal(old.hasMore,false);
  await assert.rejects(run('save_fictional_opening_balance_details_schedule',[...auth(),randomUUID(),'1','0',evidence()]),/OPENING_BALANCE_DETAILS_REVISION_CONFLICT/);
  const pending=async()=>(await admin.query("SELECT count(*)::integer AS count FROM crest_private.operations WHERE business_id=$1 AND command_type='finance.opening_balance_details.save' AND state='pending'",[owner.business])).rows[0].count;
  assert.equal(await pending(),0);
  const identity=structuredClone(evidence());identity.items.find(i=>i.kind==='cash').externalId='Cannot replace retained item origin';
  await assert.rejects(run('save_fictional_opening_balance_details_schedule',[...auth(),randomUUID(),'1','2',identity]),/OPENING_BALANCE_DETAILS_ITEM_IDENTITY_CONFLICT/);
  assert.equal(await pending(),0);
  const retired=randomUUID();assert.equal((await run('lookup_fictional_opening_balance_details_save',[...auth(),retired,owner.epoch])).state,'absent');
  assert.equal((await run('retire_fictional_opening_balance_details_save',[...auth(),retired,owner.epoch,'Close an absent fictional attempt'])).state,'retired');
  assert.equal((await run('save_fictional_opening_balance_details_schedule',[...auth(),retired,'1','2',evidence()])).state,'retired');
  assert.deepEqual(await run('retire_fictional_opening_balance_details_save',[...auth(),operation,owner.epoch,'Resolve the already committed save']),first);
  await assert.rejects(run('read_fictional_opening_balance_details_history',[...other.auth().slice(0,-1),owner.business,owner.epoch,'1',null,10]),{code:'42501'});
  await assert.rejects(run('save_fictional_opening_balance_details_schedule',[...owner.auth(),randomUUID(),randomUUID(),'1','2',evidence()]),/RECOVERY_REVIEW_REQUIRED/);
  const malformed=structuredClone(evidence());malformed.items[0].detail.channelVersion='2';
  await assert.rejects(run('save_fictional_opening_balance_details_schedule',[...auth(),randomUUID(),'1','2',malformed]),/OPENING_BALANCE_DETAILS_CHANNEL_REQUIRED/);
  assert.equal(await pending(),0);
  assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events')).rows[0].count,before);
  assert.deepEqual((await admin.query('SELECT (SELECT count(*)::integer FROM crest.opening_balance_details_origins) AS origins,(SELECT count(*)::integer FROM crest.opening_balance_details_items) AS items,(SELECT count(*)::integer FROM crest.opening_balance_details_item_revisions) AS revisions')).rows[0],{origins:12,items:13,revisions:26});
  assert.equal((await admin.query("SELECT has_table_privilege('crest_finance_preview','crest.opening_balance_details_schedule_revisions','INSERT') AS allowed")).rows[0].allowed,false);
  await assert.rejects(finance.query('SELECT crest_private.resolve_opening_balance_details($1,$2,$3::jsonb)',[owner.business,first.receipt.worksheetRevisionId,JSON.stringify(evidence())]),{code:'42501'});
  const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');
  await assert.rejects(command(exporter,'opening_balance_details_source_snapshot',[owner.business]),/OPENING_BALANCE_DETAILS_SOURCE_SNAPSHOT_REQUIRED/);
  let fullSnapshot,sourceFiles;const sourceParents={worksheets:new Map([[first.receipt.worksheetRevisionId,boundary]]),accountVersions:new Map(f.accounts.map(a=>[a.id+':'+a.version,a]))};
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{
   const snapshot=await command(exporter,'opening_balance_details_source_snapshot',[owner.business]);
   const parents={worksheets:new Map([[first.receipt.worksheetRevisionId,boundary]]),accountVersions:new Map(f.accounts.map(a=>[a.id+':'+a.version,a]))};
   const files=buildOpeningBalanceDetailsSourceFiles(snapshot,owner.business,parents),manifest=JSON.parse(Buffer.from(files['manifest.json']).toString('utf8'));
   fullSnapshot=snapshot;sourceFiles=files;
   assert.equal(manifest.completeBackup,false);assert.equal(manifest.completeBusinessExport,false);assert.equal(manifest.catalogRegistered,false);
   for(const file of manifest.files)assert.equal(createHash('sha256').update(files[file.name]).digest('hex'),file.sha256);
   const neutral=await sandbox.connect(await sandbox.database());assert.equal((await neutral.query("SELECT count(*)::integer AS count FROM pg_namespace WHERE nspname IN('crest','crest_private','crest_commands','auth')")).rows[0].count,0);
   await neutral.query(Buffer.from(files['reimport.sql']).toString('utf8'));
   const dictionary=JSON.parse(Buffer.from(files['dictionary.json']).toString('utf8')),escapes=JSON.parse(Buffer.from(files['escape_map.json']).toString('utf8'));
   for(const name of ['origins','items','revisions','item_revisions','operations','audits']){
    const imported=(await neutral.query('SELECT * FROM crest_opening_balance_details_source.'+name+' ORDER BY id')).rows;
    const decoded=readCurrentBusinessCsv(Buffer.from(files[name+'.csv']).toString('utf8'),dictionary[name+'.csv'].columns,escapes[name+'.csv']);
    assert.deepEqual(imported,decoded.slice().sort((a,b)=>a.id.localeCompare(b.id)));
   }
   assert(escapes['origins.csv'].some(entry=>entry.column==='external_id'));
   assert(escapes['item_revisions.csv'].some(entry=>entry.column==='amount_cents'));
   assert.equal((await neutral.query("SELECT amount_cents FROM crest_opening_balance_details_source.item_revisions WHERE source_kind='wallet' LIMIT 1")).rows[0].amount_cents,'-9007199254740993');
   assert.equal((await neutral.query("SELECT external_id FROM crest_opening_balance_details_source.origins WHERE source_namespace='fixture.cash'")).rows[0].external_id,source('cash').externalId);
   await assert.rejects(neutral.query(Buffer.from(files['reimport.sql']).toString('utf8')),{code:'42P06'});await neutral.query('ROLLBACK');
   for(const mutate of [s=>{s.audits.pop();},s=>{s.itemRevisions.pop();},s=>{s.revisions[0].row.evidence+=' ';},s=>{s.itemRevisions[0].amount_cents='1';},s=>{s.items[0].origin_id=randomUUID();},s=>{s.audits[0].event_hash='0'.repeat(64);},s=>{s.audits[0].reason='Changed without updating retained audit hash';},s=>{s.operations[0].created_at='2026-02-30T00:00:00.000000Z';}]){
    const changed=structuredClone(snapshot);mutate(changed);assert.throws(()=>buildOpeningBalanceDetailsSourceFiles(changed,owner.business,parents));
   }
   assert.throws(()=>buildOpeningBalanceDetailsSourceFiles(snapshot,owner.business,{...parents,accountVersions:new Map()}));
   const empty=await command(exporter,'opening_balance_details_source_snapshot',[other.business]);
   for(const field of ['origins','items','revisions','itemRevisions','operations','audits'])assert.deepEqual(empty[field],[]);
   assert(buildOpeningBalanceDetailsSourceFiles(empty,other.business,{worksheets:new Map(),accountVersions:new Map()})['reimport.sql']);
   const captured=await captureCurrentBusinessRows143(owner.business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});
   assert.equal(captured.profile,'crest.current-business-rows.v5');assert.equal(captured.sources.length,180);
   const csv=formatCurrentBusinessCsv(captured),escapeMap=JSON.parse(Buffer.from(csv.files['current_business_escape_map.json']).toString('utf8'));
   for(const entry of openingBalanceDetailsSourceCoverage){
    const selected=captured.sources.find(s=>s.source===entry.table),name=entry.table.replace('.','_')+'.csv';
    assert.deepEqual(selected.columns,entry.required);assert.deepEqual(readCurrentBusinessCsv(Buffer.from(csv.files[name]).toString('utf8'),selected.columns,escapeMap[name]),selected.rows);
   }
   const binding={appReleaseId:'a'.repeat(40),sourceSchemaVersion:143},workbook=formatCurrentBusinessWorkbook(captured,binding),parts=unzipSync(workbook.bytes);
   assert.equal(workbook.sheets.length,183);assert(workbook.sidecarReferences.some(ref=>ref.csv==='crest_opening_balance_details_item_revisions.csv'&&ref.column==='detail'&&ref.characters>32767));
   for(const source of openingBalanceDetailsSourceCoverage){
    const index=captured.sources.findIndex(s=>s.source===source.table),xml=strFromU8(parts['xl/worksheets/sheet'+(index+4)+'.xml']);
    assert(xml.includes('state="frozen"'));assert(xml.includes('<autoFilter '));assert(!/<f(?: |>)/.test(xml));
    if(source.table.endsWith('_item_revisions')){assert(xml.includes('-9007199254740993'));assert(xml.includes('Full value in crest_opening_balance_details_item_revisions.csv'));}
   }
   assert.throws(()=>formatCurrentBusinessWorkbook(captured,{...binding,sourceSchemaVersion:142}));
   const old=await captureCurrentBusinessRows142(owner.business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});assert.equal(old.sources.length,176);assert.equal(old.profile,'crest.current-business-rows.v4');assert(!old.sources.some(s=>s.source.startsWith('crest.opening_balance_details_')));
   const ownerNeutral=await sandbox.connect(await sandbox.database());await ownerNeutral.query(Buffer.from(formatCurrentBusinessReimport(captured,binding)).toString('utf8'));
   for(const source of openingBalanceDetailsSourceCoverage){
    const selected=captured.sources.find(s=>s.source===source.table),imported=(await ownerNeutral.query('SELECT * FROM crest_portable_source.'+source.table.replace('.','_')+' ORDER BY id')).rows;
    assert.deepEqual(imported,selected.rows.slice().sort((a,b)=>a.id.localeCompare(b.id)));
   }
  }finally{await exporter.query('ROLLBACK');}
  await assert.rejects(command(finance,'opening_balance_details_source_snapshot',[owner.business]),{code:'42501'});
  const password=randomBytes(32).toString('hex');backupLogin='crest_details_backup_test_0'+randomBytes(8).toString('hex');
  await sandbox.admin.query('CREATE ROLE '+backupLogin+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+password+"'");
  await sandbox.admin.query('GRANT crest_backup_reader TO '+backupLogin+' WITH INHERIT FALSE,SET TRUE');
  const readerTarget=new URL(target);readerTarget.username=backupLogin;readerTarget.password=password;
  reader=new pg.Client({connectionString:readerTarget.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,query_timeout:6000});await reader.connect();
  const registry=candidate.registry;
  assert.equal((await verifyRecoveryBackupReader(reader,registry.migrations.map(m=>({version:m.version,name:m.file.slice(15,-4)})))).sourceSchemaVersion,143);
  await assert.rejects(reader.query('DELETE FROM crest.opening_balance_details_items WHERE false'),{code:'42501'});
  await assert.rejects(command(reader,'opening_balance_details_source_snapshot',[owner.business]),{code:'42501'});
  const captured=await withRecoveryBackupLease(reader,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({inventory:await captureRecoveryDatabaseInventory(snapshot,signal),routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})));
  const observed={registered:false,observedSchemaVersion:143,migrationFile:candidate.file,migrationSha256:candidate.sha256,migrationRegistrySha256:candidate.registrySha256,parts:candidate.parts,routineCount:captured.value.routines.routineCount,routineSha256:captured.value.routines.sha256,schemaObjectCount:captured.value.schema.objectCount,schemaSha256:captured.value.schema.sha256};
  if(process.env.CREST_TEST_EVIDENCE_DIRECTORY){await mkdir(process.env.CREST_TEST_EVIDENCE_DIRECTORY,{recursive:true});await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'opening143-catalog-observation.json'),JSON.stringify(observed,null,2)+'\n');}
  for(const[name,count]of [['origins','12'],['items','13'],['schedule_revisions','2'],['item_revisions','26']]){
   const table=captured.value.inventory.forRecoveryTools().tables.find(t=>t.schema==='crest'&&t.name==='opening_balance_details_'+name);
   assert(table);assert.equal(table.rowCount,count);assert.equal(table.forced_rls,true);assert.match(table.rowMultisetSha256,/^[a-f0-9]{64}$/);
  }
  // Each lease owns and closes its client; a new capture needs a fresh login.
  await reader.end();reader=new pg.Client({connectionString:readerTarget.toString(),options:'-c role=crest_backup_reader'});await reader.connect();
  const instance=await captureOpeningBalanceDetails143CandidateSources({client:reader,leaseBusinessId:owner.business,migrations:registry.migrations.map(m=>({version:m.version,name:m.file.slice(15,-4)}))},new AbortController().signal);reader=null;
  const instanceFiles=formatOpeningBalanceDetails143CandidateSourceExport(instance),instanceManifest=JSON.parse(Buffer.from(instanceFiles['instance_manifest.json']).toString('utf8'));
  assert.equal(instanceManifest.sourceCount,202);assert.equal(instanceManifest.sourceSchemaVersion,143);assert.equal(instanceManifest.catalogRegistered,false);assert.equal(instanceManifest.completeBackup,false);
  assert.throws(()=>formatInstanceSourceExport142(instance));assert.throws(()=>formatOpeningBalanceDetails143CandidateSourceExport({forRecoveryTools:instance.forRecoveryTools}));
  const registeredReader=new pg.Client({connectionString:readerTarget.toString(),options:'-c role=crest_backup_reader'});await registeredReader.connect();
  const registered=await captureInstanceSources143({client:registeredReader,leaseBusinessId:owner.business,migrations:registry.migrations.map(m=>({version:m.version,name:m.file.slice(15,-4)}))},new AbortController().signal),registeredFiles=formatInstanceSourceExport143(registered),registeredManifest=JSON.parse(Buffer.from(registeredFiles['instance_manifest.json']).toString());
  assert.equal(registeredManifest.profile,'crest.private-instance-csv143.v1');assert.equal(registeredManifest.catalogRegistered,true);assert.equal(registeredManifest.sourceCount,202);assert.equal(Object.keys(registeredFiles).length,206);assert.throws(()=>formatOpeningBalanceDetails143CandidateSourceExport(registered));assert.throws(()=>formatInstanceSourceExport143(instance));
  const requestPath=join(sandbox.workspace,'registered143-instance-request.json');await writeFile(requestPath,JSON.stringify({schemaVersion:2,sourceSet:'instance_sources',leaseBusinessId:owner.business,databaseUrl:readerTarget.toString(),rootCertificateFile:null,outputParent:sandbox.workspace}),{flag:'wx',mode:0o600});
  // Current CLI is bound to registered144; use the matching143 distribution for this historical database.
  await assert.rejects(runOperatorSourceCommand([requestPath],new AbortController().signal),/OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED/);
  const instanceDictionary=JSON.parse(Buffer.from(instanceFiles['instance_dictionary.json']).toString('utf8')),instanceEscapes=JSON.parse(Buffer.from(instanceFiles['instance_escape_map.json']).toString('utf8'));
  const instanceNeutral=await sandbox.connect(await sandbox.database());await instanceNeutral.query(Buffer.from(instanceFiles['instance_reimport.sql']).toString('utf8'));
  for(const source of openingBalanceDetailsSourceCoverage){
   const table=source.table.replace('.','_'),name=table+'.csv',decoded=readCurrentBusinessCsv(Buffer.from(instanceFiles[name]).toString('utf8'),instanceDictionary[name].columns,instanceEscapes[name]);
   assert.deepEqual((await instanceNeutral.query('SELECT * FROM crest_instance_source.'+table+' ORDER BY id')).rows,decoded.slice().sort((a,b)=>a.id.localeCompare(b.id)));
  }
  assert.equal((await admin.query("SELECT has_function_privilege('crest_web','crest_commands.opening_balance_details_source_snapshot(uuid)','EXECUTE') AS allowed")).rows[0].allowed,false);
  await admin.query('GRANT EXECUTE ON FUNCTION crest_commands.opening_balance_details_source_snapshot(uuid) TO crest_web');
  try{
   const changedReader=new pg.Client({connectionString:readerTarget.toString(),options:'-c role=crest_backup_reader'});await changedReader.connect();
   await assert.rejects(captureOpeningBalanceDetails143CandidateSources({client:changedReader,leaseBusinessId:owner.business,migrations:registry.migrations.map(m=>({version:m.version,name:m.file.slice(15,-4)}))},new AbortController().signal),/OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED/);
  }finally{await admin.query('REVOKE EXECUTE ON FUNCTION crest_commands.opening_balance_details_source_snapshot(uuid) FROM crest_web');}
  const drill=await exerciseOpeningFundsCandidateRestore(admin,target,async restored=>{
   await restored.query('SET ROLE crest_export');await restored.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
   try{
    const recovered=await command(restored,'opening_balance_details_source_snapshot',[owner.business]);assert.deepEqual(recovered,fullSnapshot);
    const files=buildOpeningBalanceDetailsSourceFiles(recovered,owner.business,sourceParents);
    assert.deepEqual(Object.keys(files),Object.keys(sourceFiles));for(const name of Object.keys(files))assert.deepEqual(files[name],sourceFiles[name]);
   }finally{await restored.query('ROLLBACK');await restored.query('RESET ROLE');}
   await assert.rejects(restored.query('UPDATE crest.opening_balance_details_item_revisions SET amount_cents=1 WHERE false'),{code:'55000'});
   await restored.query('BEGIN');try{await restored.query('SET LOCAL ROLE crest_web');await assert.rejects(restored.query('SELECT * FROM crest.opening_balance_details_items'),{code:'42501'});}finally{await restored.query('ROLLBACK');}
  },{schemaVersion:143,openingBalanceDetails:true});
  assert.equal(drill.profile,'crest.held-opening-balance-details-restore-rehearsal.v1');assert.equal(drill.independentCluster,true);assert.equal(drill.registered,false);assert.equal(drill.completeBackup,false);assert.equal(drill.productionReopenAccepted,false);assert.equal(drill.proposals.length,9);
  const exportPassword=randomBytes(32).toString('hex');exportLogin='crest_details_export_0'+randomBytes(8).toString('hex');
  await sandbox.admin.query('CREATE ROLE '+exportLogin+" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '"+exportPassword+"'");await sandbox.admin.query('GRANT crest_export TO '+exportLogin+' WITH INHERIT FALSE,SET TRUE');
  const endpoint=new URL(target);endpoint.username=exportLogin;endpoint.password=exportPassword;
  const migrations=candidate.registry.migrations.map(m=>({version:m.version,name:m.file.slice(15,-4)}));
  const collector=createCurrentBusinessSourceCollector({environment:'test',connectionString:endpoint.toString(),businessId:owner.business,migrationIdentity:migrations});
  const collected=await collector(new AbortController().signal);assert.equal(collected.forCurrentBusinessServer().profile,'crest.current-business-rows.v5');assert.equal(collected.forCurrentBusinessServer().sources.length,180);assert(collected.forCurrentBusinessProviderServer());
  const jobId=randomUUID(),requestOperation=randomUUID(),release='a'.repeat(40);
  const requested=await transaction(web,()=>command(web,'request_current_source_export_v9_for_execution',[...auth(),requestOperation,jobId,release]));
  assert.equal(requested.state,'created');assert.equal(requested.result.receipt.job.source_schema_version,143);
  const replay=await transaction(web,()=>command(web,'request_current_source_export_v9_for_execution',[...auth(),requestOperation,jobId,release]));assert.deepEqual(replay.result,requested.result);
  const legacy=await transaction(web,()=>command(web,'request_current_source_export_v8_for_execution',[...other.auth(),other.epoch,randomUUID(),randomUUID(),release]));assert.equal(legacy.state,'created');assert.equal(legacy.result.receipt.job.source_schema_version,142);
  const leaseId=randomUUID(),claimed=await command(web,'claim_source_export',[...auth(),randomUUID(),jobId,'1',leaseId]);
  custody=await custodyFixture(async()=>{});
  const stages={authorize:'authorize_source_export_worker',snapshot:'record_source_export_snapshot',intent:'record_source_export_part_intent',verified:'record_source_export_part_verified',ready:'record_source_export_ready'},readyOperation=randomUUID();
  const jobs=Object.fromEntries(Object.entries(stages).map(([stage,name])=>[stage,value=>command(web,name,[...auth(),...stage==='ready'?[readyOperation,claimed.receipt.job.version]:[],JSON.stringify(value)])]));
  const worker=createCurrentBusinessExportWorker({businessId:owner.business,appReleaseId:release,sourceSchemaVersion:143},collector,custody.store,jobs);
  const delivered=(await worker.run({formatVersion:1,profile:'crest.current-business-source-bundle.v1',businessId:owner.business,actorId:owner.actor,exportJobId:jobId,recoveryEpoch:owner.epoch,leaseId},new AbortController().signal)).forServer();
  const catalogue=await command(web,'read_source_export_download_page',[...owner.auth(),jobId,delivered.generationId,0]);
  const downloads=parseSourceExportDownloadCatalogue(catalogue,owner.business,{exportJobId:jobId,generationId:delivered.generationId,afterOrdinal:0});
  assert.equal(downloads.sourceSchemaVersion,143);assert(custody.requests.some(r=>r.method==='PUT'));assert(custody.requests.some(r=>r.method==='GET'));
  assert.equal((await admin.query('SELECT state FROM crest_private.export_jobs WHERE id=$1',[jobId])).rows[0].state,'Ready');
  await finance.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
  try{await assert.rejects(command(finance,'read_fictional_opening_balance_details_history',[...auth(),'1',null,10]),/CREST_MUTATION_FRESH_READ_REQUIRED/);}finally{await finance.query('ROLLBACK');}
  const blocker=await sandbox.connect(target),blockedOperation=randomUUID();
  const blockerPid=(await blocker.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  const financePid=(await finance.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  await blocker.query('BEGIN');await blocker.query('SELECT id FROM crest_private.finance_controls WHERE business_id=$1 FOR UPDATE',[owner.business]);
  // Attach rejection handling immediately; the writer must finish rollback even
  // when an assertion in the observation path fails.
  const pendingSave=run('save_fictional_opening_balance_details_schedule',[...auth(),blockedOperation,'1','2',evidence()]).then(value=>({value}),error=>({error}));
  let outcome;
  try{
   let blocked=false;
   for(let attempt=0;attempt<100;attempt++){
    blocked=(await admin.query('SELECT $2::integer=ANY(pg_blocking_pids($1)) AS blocked',[financePid,blockerPid])).rows[0].blocked;
    if(blocked)break;await delay(20);
   }
   assert.equal(blocked,true,'Save must actually wait on the finance row before access is revoked');
   await admin.query('DELETE FROM auth.sessions WHERE id=$1',[owner.auth()[5]]);
  }finally{await blocker.query('ROLLBACK');outcome=await pendingSave;}
  assert.equal(outcome.error?.code,'42501');
  assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest_private.operations WHERE business_id=$1 AND operation_id=$2',[owner.business,blockedOperation])).rows[0].count,0);
  assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.opening_balance_details_schedule_revisions')).rows[0].count,2);
 }finally{try{if(reader)await reader.end();if(custody)await custody.close();if(backupLogin)await sandbox.admin.query('DROP ROLE IF EXISTS '+backupLogin);if(exportLogin)await sandbox.admin.query('DROP ROLE IF EXISTS '+exportLogin);}finally{await sandbox.close();}}
});

test('candidate143 preserves exact frozen142 history and applies the nine-part opening workspace atomically',{timeout:180000},async()=>{
 const sandbox=await migrationSandbox();
 try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  const before=await sandbox.apply(target,await sandbox.prefix(142)),candidate=await openingBalanceDetails143Candidate(sandbox);
  const after=await sandbox.apply(target,candidate.directory);assert.equal(after.history.length,143);assert.deepEqual(after.history.slice(0,142),before.history);
  assert.deepEqual((await sandbox.apply(target,candidate.directory)).history,after.history);assert.equal(candidate.registered,false);assert.equal(candidate.postingAuthorized,false);assert.equal(candidate.parts.length,9);assert.equal(candidate.coverage.tables.length,202);
  assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest_private.business_source_dictionary_v5()')).rows[0].count,180);
  assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest_private.business_source_dictionary_v4()')).rows[0].count,176);
  assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.opening_balance_details_schedule_revisions')).rows[0].count,0);
  const registry=JSON.parse(await readFile(new URL('../../supabase/migration-checksums.json',import.meta.url),'utf8'));assert.equal(registry.migrations.length,142);
 }finally{await sandbox.close();}
});
