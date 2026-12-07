// Candidate-only private export and independent encrypted database restore.
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import pg from 'pg';
import {captureInstanceSources150,formatInstanceSourceExport150,captureFee150CandidateSources,formatFee150CandidateSourceExport,formatInstanceSourceExport149} from '../../src/tooling/operator-source-export.ts';
import {fee150SourceProfile} from '../../src/tooling/fee150-catalog.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {verifyRecoveryBackupReader} from '../../src/tooling/recovery-backup-reader.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {exerciseOpeningFundsCandidateRestore} from './opening-funds-candidate-restore.mjs';
const normalize=(rows,columns)=>rows.map(row=>JSON.stringify(columns.map(column=>row[column]))).sort();
export async function exerciseFee150Recovery({sandbox,target,admin,registry,directory,parts,registered=false,onStage}){
 const owner=(await admin.query('SELECT business_id FROM crest.fee_components ORDER BY business_id LIMIT 1')).rows[0].business_id;
 const login='crest_fee_restore_0'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex'),url=new URL(target);url.username=login;url.password=password;let client;
 const migrations=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 await sandbox.admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
 const connect=async()=>{const c=new pg.Client({connectionString:url.toString(),options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,statement_timeout:5000});await c.connect();return c;};
 try{
  await sandbox.admin.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');client=await connect();onStage('fee-private-capture');
  const capture=await (registered?captureInstanceSources150:captureFee150CandidateSources)({client,leaseBusinessId:owner,migrations},new AbortController().signal);client=undefined;
  const data=capture.forRecoveryTools(),files=(registered?formatInstanceSourceExport150:formatFee150CandidateSourceExport)(capture),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString('utf8'));
  assert.equal(data.profile,registered?'crest.private-instance-source150.v1':'crest.private-fee150-instance-candidate.v1');assert.equal(data.sourceSchemaVersion,150);assert.equal(data.sources.length,218);assert.equal(Object.keys(files).length,222);assert.equal(manifest.catalogRegistered,registered);assert.equal(manifest.sourceCount,218);
  assert.equal(registered?manifest.migrationSha256:manifest.candidateMigrationSha256,fee150SourceProfile.migrationSha256);assert.equal(manifest.canonicalDefinition.routineSha256,fee150SourceProfile.routineSha256);
  assert.throws(()=>formatInstanceSourceExport149(capture));if(registered)assert.throws(()=>formatFee150CandidateSourceExport(capture));assert.throws(()=>formatFee150CandidateSourceExport({...capture}));assert.throws(()=>JSON.stringify(capture));
  for(const descriptor of manifest.files){const bytes=files[descriptor.name];assert.equal(bytes.byteLength,descriptor.byteSize);assert.equal(createHash('sha256').update(bytes).digest('hex'),descriptor.sha256);}
  const feeKeys=data.foreignKeys.filter(key=>['crest.fee_components','crest.money_account_fees','crest.receipt_embedded_fees'].includes(key.source)||key.columns.some(column=>column==='money_account_fee_id'||column==='zero_net_receipt_payment_id'));assert(feeKeys.length>=16&&feeKeys.every(foreignKey=>foreignKey.verification==='snapshot_no_orphans'));
  const counts=Object.fromEntries(['crest.fee_components','crest.money_account_fees','crest.receipt_embedded_fees'].map(name=>[name,data.sources.find(source=>source.source===name).rows.length]));assert.equal(counts['crest.fee_components'],21);assert.equal(counts['crest.money_account_fees'],3);assert.equal(counts['crest.receipt_embedded_fees'],9);
  onStage('fee-private-neutral-import');const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(files['instance_reimport.sql']).toString('utf8'));
  for(const source of data.sources){const actual=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;assert.deepEqual(normalize(actual,source.columns),normalize(source.rows,source.columns));}
  await assert.rejects(neutral.query(Buffer.from(files['instance_reimport.sql']).toString('utf8')),{code:'42P06'});await neutral.query('ROLLBACK');assert.equal((await neutral.query('SELECT count(*)::int AS n FROM crest_instance_source.crest_fee_components')).rows[0].n,21);
  const observe=async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal),finance:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools()});
  client=await connect();await verifyRecoveryBackupReader(client,migrations);onStage('fee-recovery-source-controls');const before=await withRecoveryBackupLease(client,owner,new AbortController().signal,lease=>lease.capture(observe));client=undefined;
  assert.equal(before.value.routines.sha256,fee150SourceProfile.routineSha256);assert.equal(before.value.schema.sha256,fee150SourceProfile.schemaSha256);
  onStage('fee-encrypted-independent-restore');const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async destination=>{
   onStage('fee-restored-source-controls');await destination.query('SET ROLE crest_backup_reader');const after=await withRecoveryBackupLease(destination,owner,new AbortController().signal,lease=>lease.capture(observe));
   assert.deepEqual(after.value.routines,before.value.routines);assert.deepEqual(after.value.schema,before.value.schema);
   for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents'])assert.deepEqual(after.value.finance[key],before.value.finance[key]);
  },{schemaVersion:150,openingBalanceDetails:true,additionalProposals:parts,diagnosticDirectory:directory});
  const result={...restored,profile:registered?'crest.registered-fee150-private-restore-rehearsal.v1':'crest.held-fee150-private-restore-rehearsal.v1',actualLimitedBackupLogin:true,privateSourceCount:218,privateFileCount:222,privateRows:data.recordCount,privateFeeRows:counts,feeForeignKeysVerified:feeKeys.length,allPrivateRowsImportedExactly:true,existingNeutralImportRefusedWithoutOverwrite:true,restoredIndependentFeeSourceProofs:true,exactRoutineAndSchemaCatalogsEqual:true,financialControlsEqual:true,normalRecoveryAdmitted:false,applicationReopenAccepted:false};
  await writeFile(directory+'/private-source-proof.json',JSON.stringify(result,null,2)+'\n');await writeFile(directory+'/private-instance-manifest.json',files['instance_manifest.json']);return result;
 }catch(error){await writeFile(directory+'/private-recovery-failure.json',JSON.stringify({name:error.name??null,stage:typeof error.stage==='string'&&/^[a-z_]+$/.test(error.stage)?error.stage:null,code:error.code??null,frames:typeof error.stack==='string'?error.stack.split('\n').filter(line=>line.trimStart().startsWith('at ')).slice(0,6):[]},null,2)+'\n');throw error;}finally{await client?.end();await sandbox.admin.query('DROP ROLE "'+login+'"');}
}
