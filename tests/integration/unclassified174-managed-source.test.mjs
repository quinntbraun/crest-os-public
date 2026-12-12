import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash,randomBytes} from 'node:crypto';
import pg from 'pg';
import {captureManagedProviderInstanceSources} from '../../src/tooling/managed-provider-instance-source.ts';
import {captureInstanceSources176,formatInstanceSourceExport176,captureCandidateInstanceSources176,formatCandidateInstanceSourceExport176,captureCandidateInstanceSources175,formatCandidateInstanceSourceExport175,captureCandidateInstanceSources174,formatCandidateInstanceSourceExport174,formatInstanceSourceExport173} from '../../src/tooling/operator-source-export.ts';
import {assembleCurrentAccounting175} from '../../scripts/assemble-current-accounting175.mjs';
import {assembleResolutionReference176} from '../../scripts/assemble-resolution-reference176.mjs';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
import {populateResolutionReference176Attempts} from '../support/resolution-reference176-populated-attempts.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {verifyRecoveryFinancialSources} from '../../src/tooling/recovery-financial-sources.ts';
import {verifyUnclassified173Journal} from '../../src/tooling/recovery-unclassified-journal.ts';
import {captureUnclassifiedResolutionHistories} from '../../src/tooling/recovery-unclassified-resolution-history.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {verifyUnclassified173RoundTrip} from '../support/unclassified173-roundtrip.mjs';

assert.equal(process.env.CREST_ENV,'test');
assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);
assert.equal(process.env.CREST_TEST_UNCLASSIFIED_FORWARD,undefined);
process.env.CREST_TEST_UNCLASSIFIED_FORWARD='174';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');
assert(process.env.CREST_TEST_ACCOUNTING175_MANAGED===undefined||process.env.CREST_TEST_ACCOUNTING175_MANAGED==='1');
assert(process.env.CREST_TEST_RESOLUTION176_MANAGED===undefined||process.env.CREST_TEST_RESOLUTION176_MANAGED==='1');
const resolution176=process.env.CREST_TEST_RESOLUTION176_MANAGED==='1',current175=resolution176||process.env.CREST_TEST_ACCOUNTING175_MANAGED==='1',sourceVersion=resolution176?176:current175?175:174,captureCandidate=resolution176?captureCandidateInstanceSources176:current175?captureCandidateInstanceSources175:captureCandidateInstanceSources174,formatCandidate=resolution176?formatCandidateInstanceSourceExport176:current175?formatCandidateInstanceSourceExport175:formatCandidateInstanceSourceExport174;

test('the exact held'+sourceVersion+' managed collector preserves every source and financial/original/database check through restore',{timeout:300000},async()=>{
 let baseline;
 const permissionsSql="SELECT p.oid::regprocedure::text AS signature,has_function_privilege('crest_finance_preview',p.oid,'EXECUTE') AS allowed FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY p.oid::regprocedure::text COLLATE \"C\"";
 await exerciseUnclassifiedMoneyWorkflow({installed174:true,afterBaseInstalled:async({admin})=>{baseline=new Map((await admin.query(permissionsSql)).rows.map(row=>[row.signature,row.allowed]));},afterWorkflow:async({admin,target,owner,sandbox,finance})=>{
  const permissions=(await admin.query(permissionsSql)).rows;assert.equal(permissions.length,baseline.size);
  for(const row of permissions){assert(baseline.has(row.signature));if(!baseline.get(row.signature)&&row.allowed)await admin.query('REVOKE EXECUTE ON FUNCTION '+row.signature+' FROM crest_finance_preview');}
  assert.deepEqual((await admin.query(permissionsSql)).rows,permissions.map(row=>({...row,allowed:baseline.get(row.signature)})));
  if(current175){const next=await assembleCurrentAccounting175();await sandbox.applyHeldSql(admin,next.sql+"\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES('"+next.migrationVersion+"','"+next.migrationName+"');");}
  if(resolution176){const next=await assembleResolutionReference176();await sandbox.applyHeldSql(admin,next.sql+"\nINSERT INTO supabase_migrations.schema_migrations(version,name) VALUES('"+next.migrationVersion+"','"+next.migrationName+"');" );}
  const opaqueAttempts=resolution176?await populateResolutionReference176Attempts({admin,finance,owner}):[];
  const login='managed174_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
  await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');
  await admin.query('GRANT crest_backup_reader TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  const makeClient=destination=>{const connection=new URL(destination);assert.equal(connection.hostname,'127.0.0.1');assert.match(connection.pathname,/^\/crest_migrate_[a-f0-9]{16}$/);connection.username=login;connection.password=password;return new pg.Client({connectionString:connection.toString(),options:'-c role=crest_backup_reader'});};
  const history=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  async function collect(destination,checkNeutral=false){
   const client=makeClient(destination);await client.connect();
   await assert.rejects(client.query('UPDATE crest.customers SET id=id WHERE false'),{code:'42501'});
   let result;
   try{result=await captureCandidate({client,leaseBusinessId:owner.business,migrations:history},AbortSignal.timeout(120000));}
   catch(error){
    console.log(JSON.stringify({managedSourceStage:error.stage??null,financialStage:error.checkStage??null}));
    const diagnostic=makeClient(destination);await diagnostic.connect();let diagnosticStage='source';
    try{await withRecoveryBackupLease(diagnostic,owner.business,AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>{
     diagnosticStage='journal';await verifyUnclassified173Journal(snapshot,signal);diagnosticStage='resolution-history';await captureUnclassifiedResolutionHistories(snapshot,signal);diagnosticStage='source';try{await verifyRecoveryFinancialSources(snapshot,signal,'workspace167');}catch(failure){console.log(JSON.stringify({financialSourceStage:failure.stage??null,errorName:failure.name}));throw failure;}
    }));}catch(failure){console.log(JSON.stringify({managedDiagnostic:diagnosticStage,stage:failure.stage??null,name:failure.name}));}finally{await diagnostic.end().catch(()=>{});}
    throw error;
   }
   assert.throws(()=>JSON.stringify(result),{message:'OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED'});
   assert.throws(()=>formatCandidate({...result}),{message:'OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED'});
   assert.throws(()=>formatInstanceSourceExport173(result),{message:'OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED'});
   if(resolution176)assert.throws(()=>formatInstanceSourceExport176(result),{message:'OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED'});
   const data=result.forManagedProviderRecoveryTools();assert.equal(data.sourceSchemaVersion,sourceVersion);assert.equal(data.registered,false);assert.equal(data.normalRecoveryAdmission,false);assert.equal(data.completeBackup,false);
   assert.equal(data.sources.length,252);assert.equal(data.references.length,1085);assert(data.references.every(row=>row.verification==='snapshot_no_orphans'));
   assert.equal(data.routines.routineCount,resolution176?2100:current175?2087:2085);assert.equal(data.schema.objectCount,20813);assert(data.recordCount>0);if(resolution176){assert.equal(opaqueAttempts.length,7);const operations=data.sources.find(source=>source.source==='crest_private.operations');assert(operations);for(const original of opaqueAttempts){const row=operations.rows.find(row=>row.operation_id===original.reference.operationId);assert(row);assert.equal(row.command_type,'operation.retire');}};
   assert.equal(data.originals.originalBytesIncluded,false);assert.equal(data.database.completeBackup,false);
   const files=formatCandidate(result),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString());
   assert.equal(manifest.profile,'crest.private-instance-csv'+sourceVersion+'-candidate.v1');assert.equal(manifest.sourceSchemaVersion,sourceVersion);assert.equal(manifest.sourceCount,252);assert.equal(manifest.catalogRegistered,false);assert.equal(manifest.completeBackup,false);assert.equal(manifest.completePortableExport,false);
   const escapes=JSON.parse(Buffer.from(files['instance_escape_map.json']).toString()),dictionary=JSON.parse(Buffer.from(files['instance_dictionary.json']).toString());assert.equal(Object.keys(dictionary).length,252);
   for(const file of manifest.files){assert.equal(files[file.name].byteLength,file.byteSize);assert.equal(createHash('sha256').update(files[file.name]).digest('hex'),file.sha256);}
   for(const source of data.sources){const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(files[name]).toString(),source.columns,escapes[name]),source.rows,source.source);}
   if(checkNeutral){
    const neutral=await sandbox.connect(await sandbox.database());
    try{
     const sql=Buffer.from(files['instance_reimport.sql']).toString();await neutral.query(sql);
     for(const source of data.sources){const rows=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));const expected=[...source.rows].sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,expected,source.source);}
     assert.equal((await neutral.query('SELECT count(*)::integer AS count FROM crest_instance_source._crest_export')).rows[0].count,252);
     await assert.rejects(neutral.query(sql),{code:'42P06'});await neutral.query('ROLLBACK');
    }finally{await neutral.end();}
   }
   return data;
  }
  const normal176=resolution176&&resolutionReference176SourceProfile.registered;
  async function collectRegistered(destination,expected){
   const client=makeClient(destination);await client.connect();
   const owned=await captureInstanceSources176({client,leaseBusinessId:owner.business,migrations:history},AbortSignal.timeout(120000)),data=owned.forManagedProviderRecoveryTools();
   assert.equal(data.registered,true);assert.equal(data.normalRecoveryAdmission,true);assert.equal(data.completeBackup,false);
   assert.throws(()=>formatCandidateInstanceSourceExport176(owned),{message:'OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED'});
   const files=formatInstanceSourceExport176(owned),manifest=JSON.parse(Buffer.from(files['instance_manifest.json']).toString());assert.equal(manifest.profile,'crest.private-instance-csv176.v1');assert.equal(manifest.catalogRegistered,true);assert.equal(manifest.sourceCount,252);assert.equal(manifest.migrationRegistrySha256,resolutionReference176SourceProfile.migrationRegistrySha256);assert.equal(manifest.migrationSha256,resolutionReference176SourceProfile.migrationSha256);assert.equal(manifest.completeBackup,false);assert.equal(manifest.completePortableExport,false);assert(!Object.hasOwn(manifest,'candidateMigrationSha256'));
   for(const key of ['sources','recordCount','references','routines','schema'])assert.deepEqual(data[key],expected[key]);
   for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents'])assert.deepEqual(data.financial[key],expected.financial[key]);
   for(const key of ['objects','stagingReservations','pendingCount'])assert.deepEqual(data.originals[key],expected.originals[key]);
   return data;
  }
  try{
   if(!normal176)await assert.rejects(captureManagedProviderInstanceSources({client:makeClient(target),businessId:owner.business,migrations:history},AbortSignal.timeout(120000),sourceVersion),{message:'MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED',stage:'identity'});
   await assert.rejects(captureManagedProviderInstanceSources({client:makeClient(target),businessId:owner.business,migrations:[...history,{version:'20990101000000',name:'unknown_future'}]},AbortSignal.timeout(120000),sourceVersion,'candidate'),{message:'MANAGED_PROVIDER_INSTANCE_SOURCE_REQUIRED',stage:'identity'});
   const before=await collect(target,true);
   if(normal176)await collectRegistered(target,before);
   const proof=await verifyUnclassified173RoundTrip({sandbox,target,successor174:!current175,currentAccounting175:current175&&!resolution176,resolutionReference176:resolution176,afterRestore:async destination=>{
    const after=await collect(destination);
    for(const key of ['sources','recordCount','references','routines','schema'])assert.deepEqual(after[key],before[key]);
    for(const key of ['centTotals','entries','trialBalance','journalDebitCents','journalCreditCents'])assert.deepEqual(after.financial[key],before.financial[key]);
    for(const key of ['objects','stagingReservations','pendingCount'])assert.deepEqual(after.originals[key],before.originals[key]);
    for(const key of ['roles','roleCreationOrder','membershipReferences','extensions','tables','rowCount'])assert.deepEqual(after.database[key],before.database[key]);
    if(normal176)await collectRegistered(destination,after);
   }});
   assert.equal(proof.postedEventsRevalidated,51);
   console.log(JSON.stringify({managedSources:252,foreignKeys:1085,postedEvents:51,actualRestore:true,completeFinancialChecks:true,originalMetadataCoverage:true,allDatabaseRowsCompared:true,unknownSuccessorRefused:true,normalRegistrationRefused:!normal176,normalRegisteredCaptureVerified:normal176,completeBackup:false,productionActivation:false}));
  }finally{await admin.query('DROP ROLE "'+login+'"');}
 }});
});
