import {captureInstanceSources166,formatInstanceSourceExport166} from '../../src/tooling/operator-source-export.ts';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import pg from 'pg';
import {captureInstanceSources165,formatInstanceSourceExport165} from '../../src/tooling/operator-source-export.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {captureRecoveryDatabaseInventory} from '../../src/tooling/recovery-database-inventory.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {postgresTool} from './recovery-drill.mjs';
import {readCustodyIntervalState165,restoreCustodyIntervalDatabase165} from './owner-custody-interval-database-restore165.mjs';
export async function exerciseRegisteredCustodyIntervalRecovery165({sandbox,target,admin,owner,directory,migrations,sourceSchemaVersion=165}){
 const login='crest_registered165_backup_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');const url=new URL(target);url.username=login;url.password=password;let client,dump,controls,expectedState;
 try{
  client=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000});await client.connect();const envelope=await(sourceSchemaVersion===166?captureInstanceSources166:captureInstanceSources165)({client,leaseBusinessId:owner.business,migrations,captureArtifact:async(snapshot,signal)=>{controls={financial:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools(),database:(await captureRecoveryDatabaseInventory(snapshot,signal)).forRecoveryTools(),routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)};dump=await postgresTool('pg_dump',url.toString(),['--format=custom','--snapshot='+snapshot.id,'--role=crest_backup_reader']);expectedState=await readCustodyIntervalState165(admin,owner.business,snapshot.id);}},new AbortController().signal);client=undefined;
  const rows=envelope.forRecoveryTools(),source={...rows,...controls,references:rows.foreignKeys};assert.equal(rows.profile,'crest.private-instance-source'+sourceSchemaVersion+'.v1');assert.equal(rows.sources.length,238);const files=(sourceSchemaVersion===166?formatInstanceSourceExport166:formatInstanceSourceExport165)(envelope),escapes=JSON.parse(Buffer.from(files['instance_escape_map.json']).toString());for(const row of rows.sources){const name=row.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(files[name]).toString(),row.columns,escapes[name]),row.rows);}
  const neutral=await sandbox.connect(await sandbox.database());try{await neutral.query(Buffer.from(files['instance_reimport.sql']).toString());for(const source of rows.sources){const actual=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;actual.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(actual,source.rows);}}finally{await neutral.end();}
  const restored=await restoreCustodyIntervalDatabase165({dump,source,expectedState,business:owner.business,migrations,directory,minimumReviews:1,minimumRetirements:1});await writeFile(directory+'/registered'+sourceSchemaVersion+'-instance.json',JSON.stringify(source)+'\n');const proof={registered:true,sourceSchemaVersion,normalPinnedInstanceCollectorVerified:true,instanceSources:238,normalInstanceCsvAndNeutralReimportExact:true,sameSnapshotFinancialInventoryAndEncryptedDump:true,...restored,applicationImageRestoreVerified:false,productionWriteFenceVerified:false,completeBackup:false,productionActivation:false};await writeFile(directory+'/registered'+sourceSchemaVersion+'-instance-recovery-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }finally{dump?.fill(0);await client?.end().catch(()=>{});await admin.query('DROP ROLE "'+login+'"');}
}
