import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
export async function observeFeeOriginal162Catalog({admin,target,owner,directory}){
 const registry=JSON.parse(await readFile('tests/support/registered162-migration-checksums.json','utf8'));assert.equal(registry.migrations.length,162);const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),login='crest_original_catalog_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let client;
 await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
 try{const url=new URL(target);url.username=login;url.password=password;client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000});await client.connect();await verifyRecoveryBackupReader(client,migrations);const capture=await withRecoveryBackupLease(client,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})));client=undefined;await writeFile(directory+'/registered162-catalog.json',JSON.stringify(capture.value,null,2)+'\n');return capture.value;}finally{await client?.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
}
