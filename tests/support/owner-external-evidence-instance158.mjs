import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {zipSync} from 'fflate';
import {captureInstanceSources158,formatInstanceSourceExport158,formatInstanceSourceExport157} from '../../src/tooling/operator-source-export.ts';
import {ownerExternalEvidence158SourceProfile as profile} from '../../src/tooling/owner-external-evidence158-catalog.ts';
import {ownerExternalEvidenceInstanceSourceInventory} from '../../src/tooling/owner-external-evidence-source-inventory.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory.ts';

export async function captureExternalEvidenceInstance158({admin,target,business,expectedEvidence={envelopes:42,revisions:53,investigationItems:3}}){
 const registry=JSON.parse(await readFile('tests/support/registered158-migration-checksums.json')),migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),login='crest_evidence_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
 assert.equal(registry.migrations.length,158);assert.equal(profile.registered,true);
 await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
 const url=new URL(target);url.username=login;url.password=password;let reader;
 const connectReader=async()=>{const client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:10000});await client.connect();return client;};
 try{
  reader=await connectReader();const envelope=await captureInstanceSources158({client:reader,leaseBusinessId:business,migrations},new AbortController().signal);reader=undefined;
  const capture=envelope.forRecoveryTools(),files=formatInstanceSourceExport158(envelope),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString()),escapes=JSON.parse(Buffer.from(files['instance_escape_map.json']).toString());
  assert.equal(capture.profile,'crest.private-instance-source158.v1');assert.equal(manifest.profile,'crest.private-instance-csv158.v1');assert.equal(manifest.catalogRegistered,true);assert.equal(manifest.sourceSchemaVersion,158);assert.equal(manifest.migrationSha256,profile.migrationSha256);assert.equal(capture.sources.length,235);assert.equal(Object.keys(files).length,239);
  assert.throws(()=>formatInstanceSourceExport157(envelope));
  for(const[index,source]of capture.sources.entries()){
   const descriptor=ownerExternalEvidenceInstanceSourceInventory[index];assert.deepEqual(source.columns,descriptor.columns);assert.deepEqual(source.excluded,descriptor.excluded);
   const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(files[file]).toString(),source.columns,escapes[file]),source.rows,source.source);
  }
  reader=await connectReader();await verifyRecoveryBackupReader(reader,migrations);
  const captured=await withRecoveryBackupLease(reader,business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({financial:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools(),originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools()})));reader=undefined;
  const {snapshotId,...financial}=captured.value.financial,{snapshotId:originalSnapshotId,...originals}=captured.value.originals;assert(snapshotId);assert.equal(originalSnapshotId,snapshotId);
  assert.equal(financial.journalBalanced,true);assert.equal(financial.fullBusinessReconciliationVerified,false);assert.equal(financial.completeBackup,false);
  const source=financial.ownerExternalEvidenceSourceConsistency;assert.equal(source.businesses,1);assert.equal(source.proofs[0].evidence.envelopes,expectedEvidence.envelopes);assert.equal(source.proofs[0].evidence.revisions,expectedEvidence.revisions);assert.equal(source.proofs[0].evidence.investigationItems,expectedEvidence.investigationItems);assert.equal(source.proofs[0].financial.sourceConsistencyVerified,true);assert.equal(source.proofs[0].externalCoverageVerified,false);
  return {capture,files,manifest,controlSnapshotId:snapshotId,controls:{financial,originals}};
 }finally{await reader?.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
}
export async function exerciseExternalEvidenceInstance158({sandbox,admin,target,business,directory}){
 const result=await captureExternalEvidenceInstance158({admin,target,business});
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(result.files['instance_reimport.sql']).toString());
 for(const source of result.capture.sources){
  const rows=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);
 }
 await assert.rejects(neutral.query(Buffer.from(result.files['instance_reimport.sql']).toString()),error=>error.code==='42P06');await neutral.query('ROLLBACK');
 await writeFile(directory+'/registered-instance-source235.zip',zipSync(result.files));
 await writeFile(directory+'/registered-default-controls.json',JSON.stringify({snapshotId:result.controlSnapshotId,...result.controls},null,2)+'\n');
 await writeFile(directory+'/registered-instance-proof.json',JSON.stringify({sourceSchemaVersion:158,profile:result.manifest.profile,sourceCount:235,allCsvAndNeutralRowsExact:true,defaultFinancialAndOriginalControls:true,olderFormatterRefused:true,restrictedBackupReader:true,completeBackup:false},null,2)+'\n');
 return result;
}
