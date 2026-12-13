// Observe the candidate before fixture-only finance grants alter its ACL catalog.
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import pg from 'pg';
import {verifyExportCoverage} from '../../src/tooling/export-coverage.ts';
import {fee150SourceInventory} from '../../src/tooling/fee150-source-inventory.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
export async function observeFee150Catalog({sandbox,target,owner,registry,migrationSha256,directory}){
 const coverage=JSON.parse(await readFile('planning/proposals/FEE150_SECURITY_EXPORT_COVERAGE.json','utf8'));assert.equal(coverage.tables.length,218);assert.equal(fee150SourceInventory.length,218);
 for(const source of fee150SourceInventory){const entry=coverage.tables.find(row=>row.table===source.source);assert(entry);assert.deepEqual([...source.columns].sort(),[...entry.required].sort());assert.deepEqual([...source.excluded].sort(),entry.excluded.map(row=>row.column).sort());}
 const login='crest_fee_backup_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let client;
 await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 try{
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=login;url.password=password;
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await client.connect();
  const reader=await verifyRecoveryBackupReader(client,registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})));assert.equal(reader.sourceSchemaVersion,150);
  const observed=await withRecoveryBackupLease(client,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>{
   const columns=(await snapshot.query("SELECT n.nspname||'.'||c.relname AS \"table\",a.attname AS \"column\" FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2")).rows;
   const proof=verifyExportCoverage(coverage,columns,150);assert.equal(proof.tables,218);
   return{coverage:proof,routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)};
  }));client=undefined;
  const profile={sourceSchemaVersion:150,registered:false,migrationRegistrySha256:createHash('sha256').update(JSON.stringify(registry,null,2)+'\n').digest('hex'),migrationSha256,routineCount:observed.value.routines.routineCount,routineSha256:observed.value.routines.sha256,schemaObjectCount:observed.value.schema.objectCount,schemaSha256:observed.value.schema.sha256};
  await writeFile(directory+'/catalog-proof.json',JSON.stringify(profile,null,2)+'\n');await writeFile(directory+'/private-column-proof.json',JSON.stringify(observed.value.coverage,null,2)+'\n');
  return{feeCandidateCatalog:profile,feePrivateSourceInventory:218,feePrivateColumnCoverageVerified:true,feeCatalogActualLimitedBackupLogin:true,feeCatalogObservedBeforeFixtureGrants:true,feePrivateRowsCaptured:false};
 }finally{await client?.end();await sandbox.admin.query('DROP ROLE "'+login+'"');}
}
