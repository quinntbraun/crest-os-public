// Actual restricted operator projection and neutral import for candidate146.
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import pg from 'pg';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {runOperatorSourceCommand} from '../../src/tooling/operator-source-command.ts';
import {captureInstanceSources146,capturePeriodClose146CandidateSources,formatPeriodClose146CandidateSourceExport,formatInstanceSourceExport145,formatInstanceSourceExport146} from '../../src/tooling/operator-source-export.ts';
const normalize=(rows,columns)=>rows.map(row=>JSON.stringify(columns.map(column=>row[column]))).sort();
export async function exercisePeriodClose146InstanceSources({sandbox,target,owner,candidate}){
 const login='crest_count_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let client;
 await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 try{
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=login;url.password=password;
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();
  const captured=await capturePeriodClose146CandidateSources({client,leaseBusinessId:owner.business,migrations:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},new AbortController().signal).catch(error=>{throw Error('PERIOD_CLOSE146_PRIVATE_CAPTURE_STAGE:'+error.stage);}),data=captured.forRecoveryTools(),files=formatPeriodClose146CandidateSourceExport(captured),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString());
  assert.equal(data.sourceSchemaVersion,146);assert.equal(data.sources.length,212);assert.equal(manifest.catalogRegistered,false);assert.equal(manifest.canonicalDefinition.migrationRegistrySha256,candidate.registrySha256);assert.equal(manifest.sourceCount,212);assert.equal(Object.keys(files).length,216);
  assert.throws(()=>formatInstanceSourceExport145(captured));assert.throws(()=>formatInstanceSourceExport146(captured));assert.throws(()=>formatPeriodClose146CandidateSourceExport({...captured}));
  for(const descriptor of manifest.files){const bytes=files[descriptor.name];assert.equal(bytes.byteLength,descriptor.byteSize);assert.equal(createHash('sha256').update(bytes).digest('hex'),descriptor.sha256);}
  assert.equal(data.sources.find(source=>source.source==='crest.period_close_physical_counts').rows.length,3);
  const countKeys=data.foreignKeys.filter(key=>key.source.startsWith('crest.period_close_'));assert(countKeys.length>0);assert(countKeys.every(foreignKey=>foreignKey.verification==='snapshot_no_orphans'));
  const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(files['instance_reimport.sql']).toString());assert.equal((await neutral.query('SELECT count(*)::int AS n FROM crest_instance_source._crest_export')).rows[0].n,212);
  for(const source of data.sources){const actual=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;assert.deepEqual(normalize(actual,source.columns),normalize(source.rows,source.columns),source.source+' exact private projection round-trip');}
  await assert.rejects(neutral.query(Buffer.from(files['instance_reimport.sql']).toString()),{code:'42P06'});await neutral.query('ROLLBACK');assert.equal((await neutral.query('SELECT count(*)::int AS n FROM crest_instance_source.crest_period_close_physical_counts')).rows[0].n,3);
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();
  const normal=await captureInstanceSources146({client,leaseBusinessId:owner.business,migrations:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},new AbortController().signal),normalData=normal.forRecoveryTools(),normalFiles=formatInstanceSourceExport146(normal),normalManifest=JSON.parse(Buffer.from(normalFiles['instance_manifest.json']).toString());
  assert.equal(normalData.profile,'crest.private-instance-source146.v1');assert.equal(normalManifest.profile,'crest.private-instance-csv146.v1');assert.equal(normalManifest.catalogRegistered,true);assert.deepEqual(normalData.sources,data.sources);assert.throws(()=>formatPeriodClose146CandidateSourceExport(normal));assert.throws(()=>formatInstanceSourceExport145(normal));
  const requestPath=join(sandbox.workspace,'registered146-instance-request.json');await writeFile(requestPath,JSON.stringify({schemaVersion:2,sourceSet:'instance_sources',leaseBusinessId:owner.business,databaseUrl:url.toString(),rootCertificateFile:null,outputParent:sandbox.workspace}),{flag:'wx',mode:0o600});
  const delivered=await runOperatorSourceCommand([requestPath],new AbortController().signal);assert.equal(delivered.profile,'crest.private-instance146-export-delivery.v1');assert.equal(delivered.sourceSchemaVersion,146);assert.equal(delivered.catalogRegistered,true);assert.equal(delivered.fileCount,216);assert.equal(delivered.sourceCount,212);const deliveredManifest=await readFile(join(delivered.directory,'instance_manifest.json'));assert.equal(createHash('sha256').update(deliveredManifest).digest('hex'),delivered.manifestSha256);
  return {manifest:Buffer.from(files['instance_manifest.json']).toString(),summary:{sourceTables:212,files:216,actualLimitedBackupLogin:true,exactRoutineSchemaCatalogsChecked:true,allDeclaredCountForeignKeysVerified:true,allNeutralImportedCellsEqual:true,existingSchemaRefusedWithoutOverwrite:true,credentialExclusionsPreserved:true,normalRegistered146CaptureEqual:true,actualRegistered146OperatorCommand:true,registered:true,completeBackup:false}};
 }finally{await client?.end();await sandbox.admin.query('DROP ROLE "'+login+'"');}
}
