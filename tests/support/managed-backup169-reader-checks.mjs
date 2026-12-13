import {statementCsv184History} from '../../src/tooling/statement-csv184-identity.ts';
import {settlementClose183History} from '../../src/tooling/settlement-close183-identity.ts';
import {physicalMoney182History} from '../../src/tooling/physical-money182-identity.ts';
import {reviewedBooks181History} from '../../src/tooling/reviewed-books181-identity.ts';
import {fieldService180History} from '../../src/tooling/field-service180-identity.ts';
import {checkedReports179History} from '../../src/tooling/checked-reports179-identity.ts';
import {operations178History} from '../../src/tooling/operations178-identity.ts';
import {ownerOperations177History} from '../../src/tooling/owner-operations177-identity.ts';
import {currentClosingExport173History} from '../../src/tooling/current-closing-export173-identity.ts';
import {unclassified174History} from '../../src/tooling/unclassified174-identity.ts';
import {currentAccounting175History} from '../../src/tooling/current-accounting175-identity.ts';
import {resolutionReference176History} from '../../src/tooling/resolution-reference176-identity.ts';
import {currentPeriodClosing172History} from '../../src/tooling/current-period-closing172-identity.ts';
import {currentPeriodClosing171History} from '../../src/tooling/current-period-closing171-identity.ts';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import pg from 'pg';
import {migrationTestTarget} from '../../src/tooling/migration-coordinator.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {currentBusinessExport170History} from '../../src/tooling/current-business-export170-identity.ts';
import {captureRecoveryDatabaseInventory} from '../../src/tooling/recovery-database-inventory.ts';
async function checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions=false){
 migrationTestTarget('test',url);assert.equal(process.env.CREST_ENV,'test');assert(migrations.length===169||currentBusinessExport170History(migrations)||currentPeriodClosing171History(migrations)||currentPeriodClosing172History(migrations)||currentClosingExport173History(migrations)||unclassified174History(migrations)||currentAccounting175History(migrations)||resolutionReference176History(migrations)||ownerOperations177History(migrations)||operations178History(migrations)||checkedReports179History(migrations)||fieldService180History(migrations)||reviewedBooks181History(migrations)||physicalMoney182History(migrations)||settlementClose183History(migrations)||statementCsv184History(migrations));
 const login='backup169_probe_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');let owned=false,reader,phase='login';
 try{
  await admin.query(`CREATE ROLE "${login}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);owned=true;
  await admin.query(`GRANT crest_backup_reader TO "${login}" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE`);
  const u=new URL(url);u.username=login;u.password=password;
  reader=new pg.Client({connectionString:u.toString(),options:'-c role=crest_backup_reader',statement_timeout:30000});await reader.connect();
  phase='preflight';await verifyRecoveryBackupReader(reader,migrations);
  await assert.rejects(verifyRecoveryBackupReader(reader,migrations.slice(0,168)),{name:'RecoveryBackupReaderError'});
  if(exerciseRoleOptions){
   phase='role_option_refusals';
   const grantor=(await admin.query("SELECT g.rolname=current_user AS expected FROM pg_auth_members m JOIN pg_roles g ON g.oid=m.grantor WHERE m.member='crest_backup_reader'::regrole AND m.roleid='pg_read_all_data'::regrole")).rows;
   assert.equal(grantor.length,1);assert.equal(grantor[0].expected,true);
   for(const [unsafe,original]of [['ADMIN TRUE','ADMIN FALSE'],['SET TRUE','SET FALSE'],['INHERIT FALSE','INHERIT TRUE']]){
    await admin.query('GRANT pg_read_all_data TO crest_backup_reader WITH '+unsafe);
    try{await assert.rejects(verifyRecoveryBackupReader(reader,migrations),{name:'RecoveryBackupReaderError'});}
    finally{await admin.query('GRANT pg_read_all_data TO crest_backup_reader WITH '+original);}
    await verifyRecoveryBackupReader(reader,migrations);
   }
  }
  // Prove ACL denial before the backup lease makes this connection read-only.
  // A read-only-transaction error alone would not prove the role has no writes.
  phase='deny_create';await assert.rejects(reader.query('CREATE TABLE public.backup169_forbidden_write(id integer)'),{code:'42501'});
  phase='deny_auth_update';await assert.rejects(reader.query('UPDATE auth.users SET updated_at=updated_at WHERE false'),{code:'42501'});
  phase='deny_predefined_role_set';await assert.rejects(reader.query('SET ROLE pg_read_all_data'),{code:'42501'});
  const signal=AbortSignal.timeout(90000);
  phase='inventory';const captured=await withRecoveryBackupLease(reader,randomUUID(),signal,lease=>lease.capture(async(snapshot,active)=>(await captureRecoveryDatabaseInventory(snapshot,active)).forRecoveryTools()));
  assert(captured.value.tables.length>242);
  const databaseOwner=(await admin.query('SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname=current_database()')).rows[0].owner;
  return {tables:captured.value.tables,databaseOwner,tableCount:captured.value.tables.length,rowCount:captured.value.rowCount,actualRestrictedReader:true,wholeDatabaseInventory:true,createAndAuthUpdateDenied:true,predefinedRoleSetDenied:true,legacyProfileRefused:true,roleOptionRefusals:exerciseRoleOptions,completeBackup:false};
 }catch{throw new Error('MANAGED169_BACKUP_READER_CHECK_FAILED:'+phase);}
 finally{await reader?.end().catch(()=>{});if(owned)await admin.query(`DROP ROLE "${login}"`);}
}
export function checkManagedBackup169Reader(admin,url,migrations,exerciseRoleOptions=false){assert.equal(migrations.length,169);return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);}
export function checkManagedCurrent170Reader(admin,url,migrations,exerciseRoleOptions=false){assert(currentBusinessExport170History(migrations));return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);}

export function checkManagedCurrent171Reader(admin,url,migrations,exerciseRoleOptions=false){assert(currentPeriodClosing171History(migrations));return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);}

export function checkManagedCurrent172Reader(admin,url,migrations,exerciseRoleOptions=false){assert(currentPeriodClosing172History(migrations));return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);}

export function checkManagedCurrentClosing173Reader(admin,url,migrations,exerciseRoleOptions=false){assert(currentClosingExport173History(migrations));return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);}

export function checkManagedUnclassified174Reader(admin,url,migrations,exerciseRoleOptions=false){assert(unclassified174History(migrations));return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);}
export function checkManagedCurrentAccounting175Reader(admin,url,migrations,exerciseRoleOptions=false){assert(currentAccounting175History(migrations));return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);}
export function checkManagedResolutionReference176Reader(admin,url,migrations,exerciseRoleOptions=false){assert(resolutionReference176History(migrations));return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);}

export function checkManagedOwnerOperations177Reader(admin,url,migrations,exerciseRoleOptions=false){
 assert(ownerOperations177History(migrations));
 return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);
}

export function checkManagedFieldService180Reader(admin,url,migrations,exerciseRoleOptions=false){
 assert(fieldService180History(migrations));
 return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);
}

export function checkManagedCheckedReports179Reader(admin,url,migrations,exerciseRoleOptions=false){
 assert(checkedReports179History(migrations));
 return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);
}

export function checkManagedOperations178Reader(admin,url,migrations,exerciseRoleOptions=false){
 assert(operations178History(migrations));
 return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);
}

export function checkManagedReviewedBooks181Reader(admin,url,migrations,exerciseRoleOptions=false){
 assert(reviewedBooks181History(migrations));
 return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);
}

export function checkManagedPhysicalMoney182Reader(admin,url,migrations,exerciseRoleOptions=false){
 assert(physicalMoney182History(migrations));
 return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);
}

export function checkManagedSettlementClose183Reader(admin,url,migrations,exerciseRoleOptions=false){
 assert(settlementClose183History(migrations));
 return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);
}

export function checkManagedStatementCsv184Reader(admin,url,migrations,exerciseRoleOptions=false){
 assert(statementCsv184History(migrations));
 return checkManagedBackupReader(admin,url,migrations,exerciseRoleOptions);
}
