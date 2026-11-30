import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {ownerExternalEvidence158SourceProfile} from '../../src/tooling/owner-external-evidence158-catalog.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
export async function captureOwnerExternalEvidenceRuntimeCatalog({sandbox,target,directory,registered=false}){
 const registry=JSON.parse(await readFile(registered?'tests/support/registered158-migration-checksums.json':'tests/support/registered157-migration-checksums.json')),plan=JSON.parse(await readFile('planning/OWNER_EXTERNAL_EVIDENCE158_PLAN.json')),login='crest_evidence_catalog_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
 await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
 let client;try{
  const url=new URL(target);url.username=login;url.password=password;client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:10000});await client.connect();
  await verifyRecoveryBackupReader(client,registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})));
  const result=await withRecoveryBackupLease(client,randomUUID(),new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})));client=undefined;
  assert.equal(result.value.routines.routineCount,1707);
  if(registered){assert.equal(result.value.routines.sha256,ownerExternalEvidence158SourceProfile.routineSha256);assert.equal(result.value.schema.sha256,ownerExternalEvidence158SourceProfile.schemaSha256);}
  const proof={registered,productionActivation:false,sourceSchemaVersion:registered?158:157,migrationSha256:plan.sha256,restrictedReader:true,...result.value};
  await writeFile(directory+'/runtime-catalog.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }finally{await client?.end().catch(()=>{});await sandbox.admin.query('DROP ROLE "'+login+'"');}
}
