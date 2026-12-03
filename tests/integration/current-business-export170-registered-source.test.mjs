import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {captureInstanceSources170,captureCandidateInstanceSources170,formatInstanceSourceExport170,formatCandidateInstanceSourceExport170} from '../../src/tooling/operator-source-export.ts';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry.ts';
import {recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile.ts';

test('registered170 normal instance export retains separate candidate custody and exact root identity',{timeout:180000},async()=>{
 let cluster,sandbox,admin,login;const clients=[];
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database();admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(170));
  const bytes=await readFile(new URL('../support/current170-frozen-migration-checksums.json',import.meta.url)),root=readRecoveryCaptureRegistry(bytes);assert.equal(root.sourceSchemaVersion,170);
  login='registered170_reader_'+randomBytes(8).toString('hex');const password=randomBytes(32).toString('hex');await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  async function client(){const url=new URL(target);url.username=login;url.password=password;const c=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',statement_timeout:30000});await c.connect();clients.push(c);return c;}
  const input={leaseBusinessId:randomUUID(),migrations:root.migrations},signal=AbortSignal.timeout(90000),normal=await captureInstanceSources170({...input,client:await client()},signal),held=await captureCandidateInstanceSources170({...input,client:await client()},signal);
  const manifest=JSON.parse(Buffer.from(formatInstanceSourceExport170(normal)['instance_manifest.json']).toString());
  assert.equal(manifest.profile,'crest.private-instance-csv170.v1');assert.equal(manifest.sourceSchemaVersion,170);assert.equal(manifest.catalogRegistered,true);assert.equal(manifest.sourceCount,242);assert.equal(manifest.migrationRegistrySha256,root.registrySha256);
  assert.equal(normal.forManagedProviderRecoveryTools().normalRecoveryAdmission,true);assert.equal(held.forManagedProviderRecoveryTools().normalRecoveryAdmission,false);
  assert.equal(recoveryCanonicalSourceProfile(170,root.registrySha256).registered,true);assert.equal(manifest.completePortableExport,false);assert.equal(manifest.completeBackup,false);
  assert.throws(()=>formatInstanceSourceExport170(held));assert.throws(()=>formatCandidateInstanceSourceExport170(normal));assert.throws(()=>formatInstanceSourceExport170({forRecoveryTools:normal.forRecoveryTools}));
  const changed=JSON.parse(bytes);changed.migrations[0].sha256='0'.repeat(64);assert.throws(()=>readRecoveryCaptureRegistry(Buffer.from(JSON.stringify(changed,null,2)+'\n')));
 }finally{for(const c of clients)await c.end().catch(()=>{});if(login)await admin.query('DROP ROLE "'+login+'"');await sandbox?.close();await cluster?.close();}
});
