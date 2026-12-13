import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {zipSync} from 'fflate';
import {captureInstanceSources160,formatInstanceSourceExport160,formatInstanceSourceExport159} from '../../src/tooling/operator-source-export.ts';
import {ownerExternalMatch160SourceProfile as profile} from '../../src/tooling/owner-external-match160-catalog.ts';
import {ownerExternalMatchInstanceSourceInventory} from '../../src/tooling/owner-external-match-source-inventory.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {captureExternalMatchCorrectionControls160} from './owner-external-match-correction-controls160.mjs';
export async function captureExternalMatchInstance160({admin,target,business,expectedActions=8}){
 const registry=JSON.parse(await readFile('tests/support/registered160-migration-checksums.json')),migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),login='crest_matching_instance_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');assert.equal(migrations.length,160);assert.equal(profile.registered,true);
 await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
 const url=new URL(target);url.username=login;url.password=password;let client;
 try{
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:10000});await client.connect();const envelope=await captureInstanceSources160({client,leaseBusinessId:business,migrations},new AbortController().signal);client=undefined;
  const capture=envelope.forRecoveryTools(),files=formatInstanceSourceExport160(envelope),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString()),escapes=JSON.parse(Buffer.from(files['instance_escape_map.json']).toString());
  assert.equal(capture.profile,'crest.private-instance-source160.v1');assert.equal(manifest.profile,'crest.private-instance-csv160.v1');assert.equal(manifest.catalogRegistered,true);assert.equal(manifest.sourceSchemaVersion,160);assert.equal(manifest.migrationSha256,profile.migrationSha256);assert.equal(capture.sources.length,236);assert.equal(Object.keys(files).length,240);assert.throws(()=>formatInstanceSourceExport159(envelope));
  for(const[index,source]of capture.sources.entries()){const descriptor=ownerExternalMatchInstanceSourceInventory[index];assert.deepEqual(source.columns,descriptor.columns);assert.deepEqual(source.excluded,descriptor.excluded);const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(files[name]).toString(),source.columns,escapes[name]),source.rows,source.source);}
  assert.equal(capture.sources.find(source=>source.source==='crest.owner_external_match_actions').rows.length,expectedActions);
  const controls=await captureExternalMatchCorrectionControls160({admin,target,business,registered:true,expectedActions});assert.equal(controls.routines.sha256,profile.routineSha256);assert.equal(controls.schema.sha256,profile.schemaSha256);
  return {capture,files,manifest,controls};
 }finally{await client?.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
}
export async function exerciseExternalMatchInstance160({sandbox,admin,target,business,directory}){
 const result=await captureExternalMatchInstance160({admin,target,business}),neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(result.files['instance_reimport.sql']).toString());
 for(const source of result.capture.sources){const rows=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}
 await assert.rejects(neutral.query(Buffer.from(result.files['instance_reimport.sql']).toString()),error=>error.code==='42P06');await neutral.query('ROLLBACK');
 await writeFile(directory+'/registered-instance-source236.zip',zipSync(result.files));await writeFile(directory+'/registered-default-controls.json',JSON.stringify(result.controls,null,2)+'\n');return result;
}
