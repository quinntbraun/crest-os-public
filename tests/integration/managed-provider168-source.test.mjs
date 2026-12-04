import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import pg from 'pg';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {captureInstanceSources168,formatInstanceSourceExport168} from '../../src/tooling/operator-source-export.ts';
import {managedProvider168SourceProfile as profile} from '../../src/tooling/managed-provider168-catalog.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';

test('registered168 captures every reviewed source through an actual restricted reader and exports its exact identity',{timeout:180000},async()=>{
 const sandbox=await migrationSandbox();let admin,reader,login,owned=false;
 try{
  const target=await sandbox.database();admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(168));
  login='managed168_backup_'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');
  await admin.query(`CREATE ROLE "${login}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);owned=true;
  await admin.query(`GRANT crest_backup_reader TO "${login}" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE`);
  const url=new URL(target);url.username=login;url.password=password;
  reader=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',statement_timeout:30000});await reader.connect();
  const registry=JSON.parse(await readFile(new URL('../support/registered168-migration-checksums.json',import.meta.url),'utf8'));
  const migrations=registry.migrations.map(m=>({version:m.version,name:m.file.slice(15,-4)}));
  const captured=await captureInstanceSources168({client:reader,leaseBusinessId:randomUUID(),migrations},AbortSignal.timeout(120000));
  const data=captured.forRecoveryTools(),files=formatInstanceSourceExport168(captured),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString());
  assert.equal(data.sourceSchemaVersion,168);assert.equal(data.sources.length,242);assert.equal(Object.keys(files).length,246);
  assert.equal(manifest.sourceSchemaVersion,168);assert.equal(manifest.sourceCount,242);assert.equal(manifest.catalogRegistered,true);
  assert.equal(manifest.migrationSha256,profile.migrationSha256);assert.equal(manifest.migrationRegistrySha256,profile.migrationRegistrySha256);
  const escapes=JSON.parse(Buffer.from(files['instance_escape_map.json']).toString());
  for(const source of data.sources){const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(files[name]).toString(),source.columns,escapes[name]??[]),source.rows);}
  assert.throws(()=>formatInstanceSourceExport168({forRecoveryTools:captured.forRecoveryTools}));
  assert.equal(data.completeBackup,false);
 }finally{
  await reader?.end().catch(()=>{});if(owned)await admin.query(`DROP ROLE "${login}"`);await sandbox.close();
 }
});
