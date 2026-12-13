import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import pg from 'pg';
import {captureInstanceSources157,formatInstanceSourceExport157,formatInstanceSourceExport156} from '../../src/tooling/operator-source-export.ts';
import {ownerActualReturn157SourceProfile} from '../../src/tooling/owner-actual-return157-catalog.ts';
import {ownerActualReturnInstanceSourceInventory} from '../../src/tooling/owner-actual-return-source-inventory.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';

export async function captureActualReturnInstance157({admin,target,business,registry}){
 const login='crest_actual_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let reader;
 try{
  await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
  const url=new URL(target);url.username=login;url.password=password;reader=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader'});await reader.connect();
  const envelope=await captureInstanceSources157({client:reader,leaseBusinessId:business,migrations:registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))},new AbortController().signal);reader=undefined;
  const capture=envelope.forRecoveryTools(),files=formatInstanceSourceExport157(envelope),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString()),escapes=JSON.parse(Buffer.from(files['instance_escape_map.json']).toString());
  assert.equal(capture.profile,'crest.private-instance-source157.v1');assert.equal(manifest.profile,'crest.private-instance-csv157.v1');assert.equal(manifest.catalogRegistered,true);assert.equal(manifest.sourceSchemaVersion,157);assert.equal(manifest.sourceCount,233);assert.equal(manifest.migrationSha256,ownerActualReturn157SourceProfile.migrationSha256);assert.equal(capture.sources.length,233);assert.equal(Object.keys(files).length,237);assert.throws(()=>formatInstanceSourceExport156(envelope));
  for(const [index,source]of capture.sources.entries()){const descriptor=ownerActualReturnInstanceSourceInventory[index];assert.deepEqual(source.columns,descriptor.columns);assert.deepEqual(source.excluded,descriptor.excluded);const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(files[name]).toString(),source.columns,escapes[name]),source.rows,source.source);}
  return {capture,files,manifest};
 }finally{await reader?.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
}

export async function exerciseActualReturnInstance157Neutral(sandbox,{capture,files}){
 const neutral=await sandbox.connect(await sandbox.database()),sql=Buffer.from(files['instance_reimport.sql']).toString();await neutral.query(sql);
 for(const source of capture.sources){const rows=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}
 await assert.rejects(neutral.query(sql),error=>error.code==='42P06');await neutral.query('ROLLBACK');
}
