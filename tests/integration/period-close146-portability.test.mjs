// Explicit test-only candidate146 installed by the real migration coordinator.
// SQL authority fixtures exercise portability; this is not genuine MFA or launch.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {unzipSync,strFromU8} from 'fflate';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {exerciseOpeningFundsCandidateRestore} from '../support/opening-funds-candidate-restore.mjs';
import {periodClose146Parts,periodClose146Candidate} from '../support/period-close146-candidate.mjs';
import {createConfirmedBookingFixture} from '../support/confirmed-booking-fixture.mjs';
import {seedPostedOpeningRecovery} from '../support/posted-opening-recovery-fixture.mjs';
import {command} from '../support/invoice-outstanding-fixture.mjs';
import {createPeriodCloseBusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {createCurrentBusinessExportWorker} from '../../src/security/business-source-export-worker.ts';
import {parseSourceExportDownloadPermit} from '../../src/security/source-export-download-permit.ts';
import {readCurrentSourceLogicalFiles} from '../../src/client/current-source-logical-files.ts';
import {exercisePeriodClose146InstanceSources} from '../support/period-close146-instance-sources.mjs';
import {publishPeriodClose146Original,downloadPeriodClose146Original,recoverPeriodClose146Originals} from '../support/period-close146-originals.mjs';
import {periodClose146SourceProfile} from '../../src/tooling/period-close146-catalog.ts';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {custodyFixture} from '../support/source-export-custody-fixture.mjs';
import {formatPeriodCloseFinanceSource146,formatOpeningJournalFinanceSource145} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {capturePeriodCloseBusinessRows} from '../../src/security/current-business-source.ts';
import {formatCurrentBusinessWorkbook,workbookColumn} from '../../src/security/current-business-source-workbook.ts';
import {formatCurrentBusinessReimport} from '../../src/security/current-business-source-reimport.ts';
import {formatCurrentBusinessCsv,readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {formatCurrentBusinessPortableSource} from '../../src/security/current-business-portable-source.ts';
import {captureCurrentIdentitySource} from '../../src/security/current-business-identity-source.ts';
import {captureCurrentSessionSource} from '../../src/security/current-business-session-source.ts';
import {captureCurrentProviderSource} from '../../src/security/current-business-provider-source.ts';
import {readCurrentBusinessCsvSource} from '../../src/security/current-business-csv-source-reader.ts';
async function transaction(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
const decode=value=>value.replace(/&(?:amp|lt|gt|quot|#13);/g,token=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#13;':'\r'}[token])).replace(/_x([0-9a-f]{4})_/gi,(_match,hex)=>String.fromCharCode(parseInt(hex,16)));
function sheetRows(xml,width){
 assert(!/<f(?: |>)/.test(xml));const matrix=[];
 for(const match of xml.matchAll(/<row\b[^>]*\br="([0-9]+)"[^>]*>([\s\S]*?)<\/row>/g)){
  const index=Number(match[1])-1;assert.equal(index,matrix.length);const row=Array(width).fill(null),seen=new Set();
  for(const cell of match[2].matchAll(/<c\b([^>]*)><is><t\b[^>]*>([\s\S]*?)<\/t><\/is><\/c>/g)){
   assert(cell[1].includes('t="inlineStr"'));const ref=/\br="([A-Z]+)([0-9]+)"/.exec(cell[1]);assert(ref);assert.equal(Number(ref[2]),index+1);let column=0;for(const letter of ref[1])column=column*26+letter.charCodeAt(0)-64;column--;assert(column>=0&&column<width&&!seen.has(column));seen.add(column);row[column]=decode(cell[2]);
  }
  matrix.push(row);
 }
 return matrix;
}
test('candidate146 coordinated count cohort preserves all190 sources in workbook and neutral reimport',{timeout:240000},async()=>{
 const sandbox=await migrationSandbox();let exportLogin,custody;
 try{
  const target=await sandbox.database(),admin=await sandbox.connect(target);await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);
  const candidate=await periodClose146Candidate(sandbox);await sandbox.apply(target,candidate.directory);
  const migrations=(await admin.query('SELECT version FROM supabase_migrations.schema_migrations ORDER BY version')).rows;assert.equal(migrations.length,146);assert.equal(migrations.at(-1).version,'20270413185000');
  const web=await sandbox.connect(target),finance=await sandbox.connect(target),exporter=await sandbox.connect(target);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');await exporter.query('SET ROLE crest_export');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id;
  const seed=createConfirmedBookingFixture({client:admin,web,bootstrap}),owner=await seed();await seedPostedOpeningRecovery({admin,web,finance,owner});
  const run=(name,args)=>transaction(finance,()=>command(finance,name,args)),setup=await run('read_fictional_invoice_setup',[...owner.auth(),'2026-06-30']),p=setup.period,inventory=await run('read_fictional_period_close_balance_controls',[...owner.auth(),p.id,p.generation]);
  const cash=inventory.rows.find(row=>row.controlKind==='cash'),checks=inventory.rows.find(row=>row.controlKind==='checks');assert(cash&&checks);assert(BigInt(cash.bookCents)>0n&&BigInt(checks.bookCents)>0n);
  const original=await publishPeriodClose146Original({sandbox,target,finance,owner}),evidence={reference:original.reference,sha256:original.sha256};
  const body=account=>({schemaVersion:1,businessId:owner.business,periodId:p.id,periodGeneration:p.generation,accountId:account.accountId,sourceSha256:inventory.sourceSha256,asOfOn:'2026-06-30',observedAt:'2026-06-30T14:00:00.000000Z',reason:'Synthetic candidate146 portability count',evidence});
  const save=(revision,count)=>run('save_fictional_period_close_physical_count',[...owner.auth(),owner.epoch,randomUUID(),revision,count]);
  const firstAmount=BigInt(cash.bookCents)/2n,locations=[{itemId:randomUUID(),location:'Synthetic cash box one',amountCents:firstAmount.toString()},{itemId:randomUUID(),location:'Synthetic cash box two',amountCents:(BigInt(cash.bookCents)-firstAmount).toString()}];
  const cashBody={...body(cash),detail:{kind:'cash_count',locations}};assert.equal((await save('0',cashBody)).receipt.reviewState,'review_ready');
  const discrepancy=structuredClone(cashBody);discrepancy.detail.locations[0].amountCents=(firstAmount+1n).toString();assert.equal((await save('1',discrepancy)).receipt.differenceCents,'1');
  const checkBody={...body(checks),detail:{kind:'check_inventory',checks:[{itemId:randomUUID(),sourceNamespace:'synthetic.coordinated',externalId:'CHECK-146',payer:'=Synthetic candidate payer',receivedOn:'2026-06-29',datedOn:'2026-06-30',amountCents:checks.bookCents,evidence}]}};assert.equal((await save('0',checkBody)).receipt.reviewState,'review_ready');
  assert.equal((await run('retire_fictional_period_close_physical_count',[...owner.auth(),owner.epoch,randomUUID(),owner.epoch,p.id,cash.accountId,'Synthetic retired unconfirmed count'])).state,'retired');
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');let capture,identity,sessions,provider;try{const query=async(sql,args)=>(await exporter.query(sql,args)).rows;capture=await capturePeriodCloseBusinessRows(owner.business,query,()=>{});identity=await captureCurrentIdentitySource(capture,query,()=>{});sessions=await captureCurrentSessionSource(identity,capture,query,()=>{});provider=await captureCurrentProviderSource(identity,capture,query,()=>{});await exporter.query('COMMIT');}catch(error){await exporter.query('ROLLBACK');throw error;}
  const binding={appReleaseId:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceSchemaVersion:146};
  const csv=formatCurrentBusinessCsv(capture),decoded=readCurrentBusinessCsvSource(csv.manifest,csv.files,{profile:capture.profile,businessId:owner.business,snapshotToken:capture.snapshotToken,observedAt:capture.observedAt});assert.deepEqual(decoded,capture);
  const financial=formatPeriodCloseFinanceSource146(decoded).forServer();assert.equal(JSON.parse(financial.manifest).sourceSchemaVersion,146);assert.equal(financial.files.length,193);assert.equal(verifyFinanceSourceExport(financial.manifest,financial.files,owner.business).verified,true);assert.throws(()=>formatOpeningJournalFinanceSource145(decoded));
  const workbook=formatCurrentBusinessWorkbook(decoded,binding),parts=unzipSync(workbook.bytes),escapeMap=JSON.parse(Buffer.from(csv.files['current_business_escape_map.json']).toString('utf8'));assert.equal(workbook.sheets.length,193);
  for(const [index,source]of decoded.sources.entries()){
   const xml=strFromU8(parts['xl/worksheets/sheet'+(index+4)+'.xml']);assert(xml.includes('state="frozen"')&&xml.includes('<autoFilter '));const matrix=sheetRows(xml,source.columns.length);assert.deepEqual(matrix[0],source.columns);assert.equal(matrix.length,source.rows.length+1);
   for(const sidecar of workbook.sidecarReferences.filter(ref=>ref.sheet===workbook.sheets[index+3])){
    const rowIndex=sidecar.csvDataRow,columnIndex=source.columns.indexOf(sidecar.column);assert.equal(sidecar.csv,source.source.replace('.','_')+'.csv');assert.equal(sidecar.cell,workbookColumn(columnIndex)+(rowIndex+1));assert(matrix[rowIndex][columnIndex].startsWith('Full value in '));const csvRows=readCurrentBusinessCsv(Buffer.from(csv.files[sidecar.csv]).toString(),source.columns,escapeMap[sidecar.csv]);assert.equal(csvRows[rowIndex-1][sidecar.column].length,sidecar.characters);matrix[rowIndex][columnIndex]=csvRows[rowIndex-1][sidecar.column];
   }
   assert.deepEqual(matrix.slice(1),source.rows.map(row=>source.columns.map(column=>row[column])));
  }
  assert(!Object.values(parts).some(bytes=>strFromU8(bytes).includes('TargetMode="External"')));
  assert.throws(()=>formatCurrentBusinessWorkbook(decoded,{...binding,sourceSchemaVersion:145}));assert.throws(()=>formatCurrentBusinessReimport(decoded,{...binding,sourceSchemaVersion:145}));
  const portable=formatCurrentBusinessPortableSource(decoded,binding,identity,sessions,provider),manifest=JSON.parse(portable.manifest);
  assert.equal(manifest.sourceSchemaVersion,146);assert.equal(manifest.identitySources.length,3);assert.equal(manifest.sessionSource,'crest_private.app_sessions');assert.equal(manifest.providerSources.length,8);
  assert.equal(manifest.identityRecordCount,identity.recordCount);assert.equal(manifest.sessionRecordCount,sessions.recordCount);assert.equal(manifest.providerRecordCount,provider.recordCount);assert(sessions.recordCount>0);
  assert.deepEqual(manifest.files.map(row=>row.name).sort(),Object.keys(portable.files).sort());
  for(const descriptor of manifest.files){const bytes=portable.files[descriptor.name];assert.equal(bytes.byteLength,descriptor.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),descriptor.sha256);}
  const attachments=JSON.parse(Buffer.from(portable.files['attachment_inventory.json']).toString());assert.equal(attachments.businessId,owner.business);assert.equal(attachments.snapshotToken,capture.snapshotToken);assert.equal(attachments.originalBytesIncluded,false);assert.equal(attachments.availableCount,1);assert.equal(attachments.attachments[0].original.sha256,original.sha256);assert.equal(manifest.completeBackup,false);
  assert.throws(()=>formatCurrentBusinessPortableSource(decoded,binding,{...identity,businessSnapshotToken:'0'.repeat(64)},sessions,provider));
  const neutral=await sandbox.connect(await sandbox.database()),sql=Buffer.from(portable.files['business_records_reimport.txt']).toString('utf8');await neutral.query(sql);
  const metadata=(await neutral.query('SELECT source_schema_version FROM crest_portable_source._crest_export')).rows;assert.equal(metadata.length,202);assert(metadata.every(row=>row.source_schema_version==='146'));
  for(const source of [...decoded.sources,...identity.sources,sessions.source,...provider.sources]){const table='crest_portable_source."'+source.source.replace('.','_')+'"',order=source.primaryKey.map(column=>'"'+column+'" COLLATE "C"').join(',');assert.deepEqual((await neutral.query('SELECT * FROM '+table+' ORDER BY '+order)).rows,source.rows);}
  await assert.rejects(neutral.query(sql),{code:'42P06'});await neutral.query('ROLLBACK');assert.equal((await neutral.query('SELECT count(*)::int AS n FROM crest_portable_source.crest_period_close_physical_counts')).rows[0].n,3);
  exportLogin='crest_count_export_0'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');
  await sandbox.admin.query('CREATE ROLE "'+exportLogin+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await sandbox.admin.query('GRANT crest_export TO "'+exportLogin+'" WITH INHERIT FALSE,SET TRUE');
  const endpoint=new URL(target);endpoint.username=exportLogin;endpoint.password=password;
  const collector=createPeriodCloseBusinessSourceCollector({environment:'test',connectionString:endpoint.toString(),businessId:owner.business,migrationIdentity:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))});
  const job=randomUUID(),operation=randomUUID(),release=binding.appReleaseId;
  const requested=await transaction(web,()=>command(web,'request_current_source_export_v12_for_execution',[...owner.auth(),owner.epoch,operation,job,release]));assert.equal(requested.result.receipt.job.source_schema_version,146);
  const leaseId=randomUUID(),claimed=await transaction(web,()=>command(web,'claim_source_export',[...owner.auth(),owner.epoch,randomUUID(),job,'1',leaseId])),readyOperation=randomUUID();custody=await custodyFixture(async()=>{});
  const stages={authorize:'authorize_source_export_worker',snapshot:'record_source_export_snapshot',intent:'record_source_export_part_intent',verified:'record_source_export_part_verified',ready:'record_source_export_ready'},jobs=Object.fromEntries(Object.entries(stages).map(([stage,name])=>[stage,value=>transaction(web,()=>command(web,name,[...owner.auth(),owner.epoch,...stage==='ready'?[readyOperation,claimed.receipt.job.version]:[],JSON.stringify(value)]))]));
  const delivered=(await createCurrentBusinessExportWorker({businessId:owner.business,appReleaseId:release,sourceSchemaVersion:146},collector,custody.store,jobs).run({formatVersion:1,profile:'crest.current-business-source-bundle.v1',businessId:owner.business,actorId:owner.actor,exportJobId:job,recoveryEpoch:owner.epoch,leaseId},new AbortController().signal)).forServer();
  assert.equal((await admin.query('SELECT state FROM crest_private.export_jobs WHERE id=$1',[job])).rows[0].state,'Ready');
  const physical=[];let next=0;
  do{const page=await transaction(web,()=>command(web,'read_source_export_download_page',[...owner.auth(),job,delivered.generationId,next]));assert.equal(page.sourceSchemaVersion,146);
   for(const part of page.files){const permit=parseSourceExportDownloadPermit(await transaction(web,()=>command(web,'read_source_export_download_part',[...owner.auth(),job,delivered.generationId,part.partId])),owner.business,owner.actor,{exportJobId:job,generationId:delivered.generationId,partId:part.partId}),opened=await custody.store.readVerified(permit.intent,permit.binding,new AbortController().signal);try{physical.push({name:part.fileName,bytes:Buffer.from(opened.forServer().bytes)});}finally{opened.dispose();}}
   next=page.nextOrdinal;
  }while(next!==null);
  assert.equal(physical.length,delivered.parts);assert.equal(custody.objects.size,physical.length);
  const root=physical.find(file=>file.name==='source_manifest.json'),logical=await readCurrentSourceLogicalFiles(root.bytes.toString(),physical.filter(file=>file!==root),{businessId:owner.business,generationId:delivered.generationId,appReleaseId:release,sourceSchemaVersion:146},new AbortController().signal),files=Object.fromEntries(logical.map(file=>[file.name,file.bytes]));
  const deliveredManifest=JSON.parse(Buffer.from(files['current_business_source_manifest.json']).toString()),csvManifest=Buffer.from(files['current_business_csv_manifest.json']).toString(),csvFiles=Object.fromEntries(JSON.parse(csvManifest).files.map(file=>[file.name,files[file.name]]));
  const deliveredRows=readCurrentBusinessCsvSource(csvManifest,csvFiles,{profile:'crest.current-business-rows.v7',businessId:owner.business,snapshotToken:deliveredManifest.snapshotToken,observedAt:deliveredManifest.observedAt});assert.equal(deliveredRows.sources.length,190);assert.equal(deliveredRows.sources.find(source=>source.source==='crest.period_close_physical_counts').rows.length,3);
  const originalDownload=await downloadPeriodClose146Original({web,admin,owner,job,generationId:delivered.generationId,original});
  for(const file of physical)file.bytes.fill(0);for(const file of logical)file.bytes.fill(0);await custody.close();custody=undefined;
  await sandbox.admin.query('DROP ROLE "'+exportLogin+'"');exportLogin=undefined;
  const instanceSources=await exercisePeriodClose146InstanceSources({sandbox,target,owner,candidate});
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');let backupCapture;try{backupCapture=await capturePeriodCloseBusinessRows(owner.business,async(sql,args)=>(await exporter.query(sql,args)).rows,()=>{});await exporter.query('COMMIT');}catch(error){await exporter.query('ROLLBACK');throw error;}
  const backup=await sandbox.connect(target);await backup.query('SET ROLE crest_backup_reader');
  const catalogObservation=await withRecoveryBackupLease(backup,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal),originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools(),financial:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools()})));
  const catalogs=catalogObservation.value;assert.equal(catalogs.financial.journalBalanced,true);assert.equal(catalogs.financial.centTotals.filter(row=>row.table.startsWith('period_close_')).length,3);assert.equal(catalogs.originals.objects.length,2);assert.equal(catalogs.originals.pendingCount,0);for(const object of catalogs.originals.objects){assert.equal(object.attachmentId,original.id);assert.equal(object.sha256,createHash('sha256').update(original.files.get(object.key)).digest('hex'));}
  assert.equal(candidate.registrySha256,periodClose146SourceProfile.migrationRegistrySha256);assert.equal(candidate.sha256,periodClose146SourceProfile.migrationSha256);
  assert.equal(catalogs.routines.sha256,periodClose146SourceProfile.routineSha256);assert.equal(catalogs.routines.routineCount,periodClose146SourceProfile.routineCount);assert.equal(catalogs.schema.sha256,periodClose146SourceProfile.schemaSha256);assert.equal(catalogs.schema.objectCount,periodClose146SourceProfile.schemaObjectCount);
  assert.equal(recoveryCanonicalSourceProfile(146,candidate.registrySha256).registered,true);assert.equal(recoverySourceProfileMatches(146,'0'.repeat(64)),false);assert.equal(recoverySourceProfileMatches(145,candidate.registrySha256),false);
  const originalRecovery=await recoverPeriodClose146Originals({inventory:catalogs.originals,original,registrySha256:candidate.registrySha256});
  const encryptedRestore=await exerciseOpeningFundsCandidateRestore(admin,target,async restored=>{
   await restored.query('SET ROLE crest_export');await restored.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');let restoredCapture;
   try{restoredCapture=await capturePeriodCloseBusinessRows(owner.business,async(sql,args)=>(await restored.query(sql,args)).rows,()=>{});await restored.query('COMMIT');}catch(error){await restored.query('ROLLBACK');throw error;}
   assert.deepEqual(restoredCapture.sources,backupCapture.sources);assert.equal(restoredCapture.recordCount,backupCapture.recordCount);
   await restored.query('RESET ROLE');await restored.query('SET ROLE crest_finance_preview');
   const restoredInventory=await transaction(restored,()=>command(restored,'read_fictional_period_close_balance_controls',[...owner.auth(),p.id,p.generation]));assert.deepEqual(restoredInventory,inventory);
   await restored.query('RESET ROLE');await restored.query('SET ROLE crest_backup_reader');
   const restoredCatalogs=await withRecoveryBackupLease(restored,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal),originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools(),financial:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools()})));
   assert.deepEqual({...restoredCatalogs.value.financial,snapshotId:catalogs.financial.snapshotId},catalogs.financial);
   assert.deepEqual(restoredCatalogs.value.routines,catalogs.routines);assert.deepEqual(restoredCatalogs.value.schema,catalogs.schema);assert.deepEqual(restoredCatalogs.value.originals.objects,catalogs.originals.objects);assert.deepEqual(restoredCatalogs.value.originals.stagingReservations,catalogs.originals.stagingReservations);
  },{schemaVersion:146,openingBalanceDetails:true,additionalProposals:periodClose146Parts});
  assert.equal(encryptedRestore.independentCluster,true);assert.equal(encryptedRestore.registered,false);
  if(process.env.CREST_TEST_EVIDENCE_DIRECTORY){const directory=process.env.CREST_TEST_EVIDENCE_DIRECTORY;await writeFile(join(directory,'business_records146.xlsx'),workbook.bytes);await writeFile(join(directory,'business_records146_reimport.txt'),sql);await writeFile(join(directory,'portable146_manifest.json'),portable.manifest);await writeFile(join(directory,'instance146_manifest.json'),instanceSources.manifest);await writeFile(join(directory,'catalogs146.json'),JSON.stringify(catalogs,null,2)+'\n');await writeFile(join(directory,'candidate146.json'),JSON.stringify({...candidate,directory:undefined},null,2)+'\n');await writeFile(join(directory,'period-close146-portability.json'),JSON.stringify({registered:false,rootSourceRegistered:true,actualCoordinatedCandidateMigrations:146,actualMigrationHead:candidate.file,candidateSha256:candidate.sha256,authority:'disposable SQL fixture; not genuine MFA',businessSources:190,countRecords:3,workbookSheets:193,allWorkbookTextValuesOrExplicitCsvSidecarsEqual:true,noWorkbookFormulaOrExternalLinks:true,actualNeutralPostgresReimportAllSourcesEqual:true,portableSourceTables:202,financialSource146WithCountProofsVerified:true,identitySessionProviderSameSnapshot:true,portableManifestFilesVerified:manifest.files.length,originalBytesIncluded:false,originalDownload,originalRecovery,privateInstanceSources:instanceSources.summary,actualEncryptedWorkerReadyAndOwnerSqlDownload:true,downloadedEncryptedParts:physical.length,encryptedDatabaseRestore:encryptedRestore,allFinancialControlValuesRestored:true,retainedCountMoneyTablesCompared:3,existingSchemaRefusedWithoutOverwrite:true,oldSchemaBindingRefused:true,applicationRestore:false,productionActivation:false},null,2)+'\n');}
 }finally{try{if(custody)await custody.close();if(exportLogin)await sandbox.admin.query('DROP ROLE "'+exportLogin+'"');}finally{await sandbox.close();}}
});
