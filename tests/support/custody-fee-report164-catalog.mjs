import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
export async function captureRegisteredFeeReport164Catalog({admin,target,business,directory}){
 const raw=await readFile('tests/support/registered164-migration-checksums.json'),registry=JSON.parse(raw);assert.equal(registry.migrations.length,164);
 const login='crest_report164_backup_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
 const url=new URL(target);url.username=login;url.password=password;let client;
 try{client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000});await client.connect();await verifyRecoveryBackupReader(client,registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})));
  const captured=await withRecoveryBackupLease(client,business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})));client=undefined;const proof={sourceSchemaVersion:164,migrationRegistrySha256:createHash('sha256').update(raw).digest('hex'),restrictedBackupReader:true,...captured.value};await writeFile(directory+'/registered-report164-catalog.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }finally{await client?.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
}
