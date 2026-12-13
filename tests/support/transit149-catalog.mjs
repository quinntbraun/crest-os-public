// Observe actual coherent149 structure through a dedicated limited backup login.
import {createHash,randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import pg from 'pg';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
export async function observeTransit149Catalog({sandbox,target,owner,candidate,directory}){
 const login='crest_transit_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let client;
 await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 try{
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=login;url.password=password;
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();await verifyRecoveryBackupReader(client,candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})));
  const observed=await withRecoveryBackupLease(client,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})));client=undefined;
  const p={sourceSchemaVersion:149,registered:candidate.registered,migrationRegistrySha256:createHash('sha256').update(JSON.stringify(candidate.registry,null,2)+'\n').digest('hex'),migrationSha256:candidate.sha256,routineCount:observed.value.routines.routineCount,routineSha256:observed.value.routines.sha256,schemaObjectCount:observed.value.schema.objectCount,schemaSha256:observed.value.schema.sha256};
  await writeFile(directory+'/catalog-proof.json',JSON.stringify(p,null,2)+'\n');return p;
 }finally{await client?.end();await sandbox.admin.query('DROP ROLE "'+login+'"');}
}
