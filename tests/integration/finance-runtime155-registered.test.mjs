import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {rm} from 'node:fs/promises';
import {prepareCurrentOriginalSources} from '../support/current-original-sources.mjs';
import {publishPeriodClose146Original} from '../support/period-close146-originals.mjs';
import {exerciseRecoveryOriginalArchive} from '../support/recovery-original-archive-fixture.mjs';
import {privateWorkspace,keyPair,run} from '../support/recovery-drill.mjs';
import {createRecoveryFileEncryption} from '../../src/tooling/recovery-database-capture.ts';
import {captureInstanceSources155,formatInstanceSourceExport155,formatInstanceSourceExport150,formatInstanceSourceExport151} from '../../src/tooling/operator-source-export.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory.ts';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {ownerMoney155SourceProfile as ownerMoney155Identity} from '../../src/tooling/owner-money155-catalog.ts';
import {ownerOpeningInstanceSourceInventory} from '../../src/tooling/owner-opening-source-inventory.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {verifyExportCoverage} from '../../src/tooling/export-coverage.ts';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {seedPostedOpeningRecovery} from '../support/posted-opening-recovery-fixture.mjs';
import {exerciseOpeningFundsCandidateRestore} from '../support/opening-funds-candidate-restore.mjs';
test('registered155 upgrades existing custody openings and retains normal private exports and financial controls',async()=>{
 const directory='.local/owner-money155-catalog-'+randomUUID();await mkdir(directory);let cluster,sandbox,client,login;
 try{
  const registryBytes=await readFile('tests/support/registered155-migration-checksums.json'),registry=JSON.parse(registryBytes);assert.equal(registry.migrations.length,155);assert.equal(createHash('sha256').update(registryBytes).digest('hex'),ownerMoney155Identity.migrationRegistrySha256);
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(150));
  const web=await sandbox.connect(target),finance=await sandbox.connect(target);
  await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const createOwner=createConfirmedBookingFixture({client:admin,web,bootstrap});
  const existingOwner=await createOwner();await seedPostedOpeningRecovery({admin,web,finance,owner:existingOwner});
  const historyColumns=new Map();
  const originalHistory=async()=>{
   const rows=[];
   for(const table of ['financial_events','journal_entries','journal_lines','opening_posted_components']){
    const result=await admin.query('SELECT '+(historyColumns.get(table)??'*')+' FROM crest.'+table+' WHERE business_id=$1 ORDER BY id',[existingOwner.business]);
    if(!historyColumns.has(table))historyColumns.set(table,result.fields.map(field=>{assert.match(field.name,/^[a-z_]+$/);return '"'+field.name+'"';}).join(','));
    rows.push(result.rows);
   }
   return rows;
  };
  let priorHistory=await originalHistory();
  await sandbox.apply(target,await sandbox.prefix(151));
  assert.deepEqual(await originalHistory(),priorHistory);
  //151 adds nullable source-link columns. Preserve every original150 column,
  // then compare the entire151 row shape through the152 repair and155 permissions.
  historyColumns.clear();priorHistory=await originalHistory();
  // Regression:151 installs the future hook but does not derive existing custody.
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.owner_custody_lots WHERE business_id=$1',[existingOwner.business])).rows[0].n,0);
  const repair=await readFile('planning/proposals/20270512185000_existing_owner_custody_openings.sql','utf8');
  assert.equal(createHash('sha256').update(repair).digest('hex'),'53c976921051583386377f64dd743d51598d8f76e0111cc8632fd0c8e4763cbb');
  await sandbox.apply(target,await sandbox.prefix(155));
  const repairedRows=(await admin.query('SELECT * FROM crest.owner_custody_movements WHERE business_id=$1 ORDER BY id',[existingOwner.business])).rows;
  assert.equal(repairedRows.length,1);
  await sandbox.apply(target,await sandbox.prefix(155)); // Exact existing derivation is not duplicated.
  assert.deepEqual((await admin.query('SELECT * FROM crest.owner_custody_movements WHERE business_id=$1 ORDER BY id',[existingOwner.business])).rows,repairedRows);
  assert.deepEqual(await originalHistory(),priorHistory);
  const newOwner=await createOwner();await seedPostedOpeningRecovery({admin,web,finance,owner:newOwner});
  const originalFiles=await publishPeriodClose146Original({sandbox,target,finance,owner:existingOwner,pixelSize:1});
  await prepareCurrentOriginalSources({sandbox,database:target,admin,web,owner:existingOwner,bytes:originalFiles.bytes,preview:originalFiles.preview,financeConfigured:true,retainPending:true});
  for(const owner of [existingOwner,newOwner]){
   assert((await admin.query('SELECT count(*)::int AS n FROM crest.owner_custody_lots WHERE business_id=$1',[owner.business])).rows[0].n>0);
   assert((await admin.query('SELECT count(*)::int AS n FROM crest.owner_obligations WHERE business_id=$1 AND source_opening_component_id IS NOT NULL',[owner.business])).rows[0].n>0);
  }
  login='crest_owner_catalog_0'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+ "'"+password+"'");
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
  const url=new URL(target);url.username=login;url.password=password;client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();
  await verifyRecoveryBackupReader(client,registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})));
  const coverage=JSON.parse(await readFile('tests/support/registered155-security-export-coverage.json','utf8'));assert.equal(coverage.tables.length,232);
  for(const source of ownerOpeningInstanceSourceInventory){const row=coverage.tables.find(row=>row.table===source.source);assert(row);assert.deepEqual([...row.required].sort(),[...source.columns].sort());assert.deepEqual(row.excluded.map(row=>row.column).sort(),[...source.excluded].sort());}
  const result=await withRecoveryBackupLease(client,randomUUID(),new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>{
   const columns=(await snapshot.query("SELECT n.nspname||'.'||c.relname AS \"table\",a.attname AS \"column\" FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2")).rows;
   return {coverage:verifyExportCoverage(coverage,columns,155),routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)};
  }));client=undefined;

  const connectReader=async()=>{const c=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await c.connect();return c;},migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
  client=await connectReader();const exported=await captureInstanceSources155({client,leaseBusinessId:randomUUID(),migrations},new AbortController().signal);client=undefined;
  const files=formatInstanceSourceExport155(exported),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString('utf8'));
  assert.equal(manifest.profile,'crest.private-instance-csv155.v1');assert.equal(manifest.catalogRegistered,true);assert.equal(manifest.sourceSchemaVersion,155);assert.equal(manifest.migrationSha256,ownerMoney155Identity.migrationSha256);assert.equal(Object.keys(files).length,236);assert.throws(()=>formatInstanceSourceExport150(exported));assert.throws(()=>formatInstanceSourceExport151(exported));
  client=await connectReader();await verifyRecoveryBackupReader(client,migrations);const controls=await withRecoveryBackupLease(client,randomUUID(),new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({financial:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools(),originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools()})));client=undefined;
  assert.equal(controls.value.financial.journalBalanced,true);assert(controls.value.financial.ownerOpeningSourceConsistency);assert.equal('heldCandidate' in controls.value.originals,false);
  const workspace=await privateWorkspace(),keys=await keyPair(workspace),age=fileURLToPath(new URL('../../.local/tools/recovery/age/age'+(process.platform==='win32'?'.exe':''),import.meta.url)),pins=JSON.parse(await readFile('release/toolchain.json','utf8')),containers=new Set(),restoreClusters=[];
  const launch=(command,args,environment)=>{
   if(command==='age')return spawn(age,args,{env:environment,stdio:['pipe','pipe','pipe'],windowsHide:true});
   assert.equal(command,'pg_dump');const name='crest-owner-run-'+randomUUID();containers.add(name);const env={...environment,...(process.platform==='win32'?{PGHOST:'host.docker.internal'}:{})};
   return spawn('docker',['run','--rm','--name',name,...(process.platform==='win32'?[]:['--network','host']),...Object.keys(env).filter(key=>key.startsWith('PG')).flatMap(key=>['--env',key]),pins.testDatabaseImage,'pg_dump',...args],{env,stdio:['pipe','pipe','pipe'],windowsHide:true});
  };
  try{
   assert.equal(controls.value.originals.objects.length,8);assert.equal(controls.value.originals.pendingCount,1);
   const runProof=await exerciseRecoveryOriginalArchive({inventory:controls.value.originals,workspace,recipient:keys.recipient,bytes:originalFiles.bytes,preview:originalFiles.preview,encrypt:createRecoveryFileEncryption(launch),decrypt:cipher=>run(age,['--decrypt','--identity',keys.path],{input:cipher}),mode:'run',identityFile:keys.path,dataConfiguration:{launch,age,registeredSource:true,sourceSchemaVersion:155,registrySource:registryBytes.toString('utf8'),migrationRegistrySha256:ownerMoney155Identity.migrationRegistrySha256,migrations,expectedJournalDebitCents:controls.value.financial.journalDebitCents,expectedEventCount:2,expectedBusinessCount:2,connectionString:url.toString(),createReader:connectReader,async createRestoreDestination(){const cluster=await recoveryCluster();restoreClusters.push(cluster);return cluster.database();}}});
   assert(runProof?.normalRegisteredRecoveryPathVerified);await writeFile(directory+'/registered-coordinated-run-proof.json',JSON.stringify(runProof,null,2)+'\n');
  }finally{for(const cluster of restoreClusters)await cluster.close();for(const name of containers)await run('docker',['rm','--force',name]).catch(()=>{});await rm(workspace,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
  const restore=await exerciseOpeningFundsCandidateRestore(admin,target,async restored=>{
   const restoredLogin='crest_restore_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
   await restored.query('CREATE ROLE "'+restoredLogin+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
   await restored.query('GRANT crest_backup_reader TO "'+restoredLogin+'" WITH INHERIT FALSE,SET TRUE');
   const parameters=restored.connectionParameters;
   const connectRestoredReader=async()=>{const reader=new pg.Client({host:parameters.host,port:parameters.port,database:parameters.database,user:restoredLogin,password,options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await reader.connect();return reader;};
   let reader=await connectRestoredReader();
   try{
    const recovered=await captureInstanceSources155({client:reader,leaseBusinessId:randomUUID(),migrations},new AbortController().signal);reader=undefined;
    assert.deepEqual(recovered.forRecoveryTools().sources,exported.forRecoveryTools().sources);
    assert.deepEqual(recovered.forRecoveryTools().foreignKeys,exported.forRecoveryTools().foreignKeys);
    reader=await connectRestoredReader();await verifyRecoveryBackupReader(reader,migrations);
    const restoredControls=await withRecoveryBackupLease(reader,randomUUID(),new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({financial:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools(),originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools()})));reader=undefined;
    const withoutSnapshot=value=>{const {snapshotId,...facts}=value;assert.equal(typeof snapshotId,'string');return facts;};
    assert.deepEqual(withoutSnapshot(restoredControls.value.financial),withoutSnapshot(controls.value.financial));
    assert.deepEqual(withoutSnapshot(restoredControls.value.originals),withoutSnapshot(controls.value.originals));
   }finally{await reader?.end();await restored.query('DROP ROLE "'+restoredLogin+'"');}
  },{schemaVersion:155,openingBalanceDetails:true,diagnosticDirectory:directory});
  await writeFile(directory+'/registered-encrypted-database-restore-proof.json',JSON.stringify({...restore,sourceCount:232,sourceRows:exported.forRecoveryTools().recordCount,sourceGeometryAndRowsEqual:true,normalFinancialControlsEqual:true,normalOriginalInventoryEqual:true,normalRecoveryRunAdmitted:false,externalObjectsRestored:false,productionActivation:false},null,2)+'\n');
  await writeFile(directory+'/registered-private-export-proof.json',JSON.stringify({sourceCount:232,files:Object.keys(files).length,rows:exported.forRecoveryTools().recordCount,manifestProfile:manifest.profile,catalogRegistered:true,old150FormatterRefused:true,normalFinancialControlsReached:true,ownerSourceVerificationSelected:true,ordinaryOriginalInventory:true,populatedRegisteredOpeningAcceptance:true,existingOpeningRepairRequired:true,repairSha256:createHash('sha256').update(repair).digest('hex'),normalRegisteredUpgradeAccepted:true,productionActivation:false},null,2)+'\n');

  const proof={...ownerMoney155Identity,...result.value,registeredCatalog:true,heldDataRepair:false,observedWithoutFixtureGrants:true,populatedOpeningCandidateAcceptance:true,normalRegisteredUpgradeAccepted:true,normalRecoveryAccepted:false,installed:false};
  await writeFile(directory+'/catalog-proof.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify({directory,routineCount:proof.routines.routineCount,routineSha256:proof.routines.sha256,schemaSha256:proof.schema.sha256,privateSources:232}));
 }finally{await client?.end().catch(()=>{});if(login)await sandbox?.admin.query('DROP ROLE "'+login+'"');await sandbox?.close();await cluster?.close();}
});

