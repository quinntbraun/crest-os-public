// Source145 acceptance after historical144 export and restore checks.
// Candidate and registered capture brands remain distinct and independently checked.
import assert from 'node:assert/strict';
import {writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {parseOpeningJournalOperation,parseOpeningJournalRecovery} from '../../src/bookkeeping/opening-journal-command-contract.ts';
import {approveOpeningJournal,postOpeningJournal,recoverOpeningJournal,readOpeningJournalStatus} from '../../src/bookkeeping/opening-journal-command.ts';
import {openingJournal145Candidate,openingJournal145Parts} from './opening-journal145-candidate.mjs';
import {exerciseOpeningFundsCandidateRestore} from './opening-funds-candidate-restore.mjs';
import {openingPostedParts} from './opening-posted-parts.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {captureCurrentBusinessRows144} from '../../src/security/current-business-source.ts';
import {formatOpeningJournalFinanceSource145,formatOpeningPostedFinanceSource} from '../../src/bookkeeping/opening-posted-finance-source.ts';
import {verifyFinanceSourceExport} from '../../src/tooling/verify-finance-source-export.ts';
import {captureOpeningJournal145CandidateSources,formatOpeningJournal145CandidateSourceExport,captureInstanceSources145,formatInstanceSourceExport145,captureInstanceSources144,formatInstanceSourceExport144} from '../../src/tooling/operator-source-export.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {captureRecoveryOriginalInventory} from '../../src/tooling/recovery-original-inventory.ts';
import {captureRecoveryFinancialControls} from '../../src/tooling/recovery-financial-controls.ts';
import {createOpeningPostedFinanceSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {exerciseOpeningJournal145OwnerExport} from './opening-journal145-owner-export.mjs';
import {runHistoricalOperatorCommand} from './historical-operator-command.mjs';
async function command(client,name,args){return(await client.query('SELECT crest_commands.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') AS value',args.map(v=>Array.isArray(v)?JSON.stringify(v):v))).rows[0].value;}
async function transaction(client,work,isolation='READ COMMITTED'){await client.query('BEGIN ISOLATION LEVEL '+isolation);try{const value=await work();await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOpeningJournalOriginalRecovery({sandbox,target,readerTarget,exportTarget,admin,finance,web,contender,owner,other,approved,posted,approvalArgs,postArgs}){
 const writerIdentity=async()=>(await admin.query("SELECT pg_get_functiondef(p.oid) AS definition,p.proacl::text AS acl,pg_get_userbyid(p.proowner) AS owner FROM pg_proc p WHERE p.oid='crest_commands.request_current_source_export_v10_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text)'::regprocedure")).rows[0];
 const previousWriter=await writerIdentity();
 const candidate=await openingJournal145Candidate(sandbox);await sandbox.apply(target,candidate.directory);
 assert.deepEqual(await writerIdentity(),previousWriter,'prior144 writer definition, owner and grants stay exact');
 assert.equal((await admin.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,145);
 const auth=()=>[...owner.auth(),owner.epoch],lookup='lookup_fictional_opening_journal_original',retire='retire_fictional_opening_journal_original';
 const operation=(kind,receipt)=>parseOpeningJournalOperation({kind,reference:{operationId:receipt.operationId,recoveryEpoch:receipt.recoveryEpoch,...(kind==='approval'?{cutoverId:receipt.cutoverId}:{approvalId:receipt.approvalId})}});
 const args=o=>[...auth(),o.reference.operationId,o.reference.recoveryEpoch,o.kind,o.kind==='approval'?o.reference.cutoverId:null,o.kind==='posting'?o.reference.approvalId:null];
 const run=(name,values)=>transaction(finance,()=>command(finance,name,values));
 const snapshots=async()=>(await admin.query('SELECT (SELECT count(*)::text FROM crest.financial_events) AS events,(SELECT count(*)::text FROM crest.journal_entries) AS entries,(SELECT count(*)::text FROM crest.journal_lines) AS lines,(SELECT count(*)::text FROM crest.opening_journal_approvals) AS approvals,(SELECT count(*)::text FROM crest.opening_cutovers) AS cutovers')).rows[0];
 const before=await snapshots(),retained=[];
 const legacy=(await admin.query("SELECT request_operation_id,id,app_release_id FROM crest_private.export_jobs WHERE business_id=$1 AND source_schema_version=144 AND state='Ready' ORDER BY id LIMIT 1",[owner.business])).rows[0];assert(legacy);
 const replayLegacy=await transaction(web,()=>command(web,'request_current_source_export_v10_for_execution',[...auth(),legacy.request_operation_id,legacy.id,legacy.app_release_id]));
 assert.equal(replayLegacy.state,'recorded');assert.equal(replayLegacy.result.receipt.job.source_schema_version,144);
 const nextExport={operationId:randomUUID(),jobId:randomUUID(),release:legacy.app_release_id};
 const nextArgs=[...auth(),nextExport.operationId,nextExport.jobId,nextExport.release];
 const next=await transaction(web,()=>command(web,'request_current_source_export_v11_for_execution',nextArgs));
 assert.equal(next.state,'created');assert.equal(next.result.receipt.job.source_schema_version,145);assert.equal(next.result.receipt.command.reference.sourceSchemaVersion,145);
 const nextReplay=await transaction(web,()=>command(web,'request_current_source_export_v11_for_execution',nextArgs));assert.equal(nextReplay.state,'recorded');assert.deepEqual(nextReplay.result,next.result);
 assert.equal((await transaction(web,()=>command(web,'request_current_source_export_v11_for_execution',[...auth(),legacy.request_operation_id,legacy.id,legacy.app_release_id]))).state,'conflict');
 const observedAt=(await admin.query("SELECT to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD\"T\"HH24:MI:SS.US\"+00:00\"') AS value")).rows[0].value;
 const access=await transaction(web,()=>command(web,'record_posted_finance_export_access',[...auth(),145,legacy.app_release_id,observedAt,'a'.repeat(64),'b'.repeat(64),1]));
 assert.equal(access.scope.sourceSchemaVersion,145);assert.equal(access.scope.profile,'crest.posted-finance-source.v24');
 const query=async(sql,values)=>(await finance.query(sql,values)).rows[0].result;
 const status=await transaction(finance,()=>readOpeningJournalStatus(query,owner.auth(),owner.business));
 assert.deepEqual(status,{schemaVersion:1,businessId:owner.business,state:'recorded',receipt:posted.receipt});
 await assert.rejects(transaction(web,()=>command(web,'read_fictional_opening_journal_status',owner.auth())),{code:'42501'});
 await assert.rejects(transaction(finance,()=>command(finance,'read_fictional_opening_journal_status',[...other.auth().slice(0,7),owner.business])),{code:'42501'});
 const a=approvalArgs(),p=postArgs(),versions=Object.fromEntries(['worksheet','receivables','funds','payables','allocations','details'].map((key,index)=>[key,a[index+10]]));
 const replayApproval=await transaction(finance,()=>approveOpeningJournal(query,owner.auth(),owner.business,owner.epoch,{operation:operation('approval',approved.receipt),preparation:{versions,cutoverId:a[16],reviews:a[17]},sourceMaterialSha256:a[18],planSha256:a[19],decision:a[20]}));
 assert.equal(replayApproval.state,'committed');assert.equal(replayApproval.receipt.approvalId,approved.receipt.approvalId);
 const replayPosting=await transaction(finance,()=>postOpeningJournal(query,owner.auth(),owner.business,owner.epoch,{operation:operation('posting',posted.receipt),sourceMaterialSha256:p[11],planSha256:p[12],periodId:p[13],periodGeneration:p[14],reason:p[15]}));
 assert.equal(replayPosting.state,'committed');assert.equal(replayPosting.receipt.cutoverId,posted.receipt.cutoverId);
 for(const[kind,original]of[['approval',approved],['posting',posted]]){
  const committed=operation(kind,original.receipt);
  assert.deepEqual(await run(lookup,args(committed)),original);
  assert.deepEqual(await run(retire,[...args(committed),'Recover a completed synthetic original']),original);
  assert.equal(parseOpeningJournalRecovery(original,owner.business,committed,owner.epoch,true).state,'committed');
  const pending=parseOpeningJournalOperation({kind,reference:{...committed.reference,operationId:randomUUID()}});
  assert.equal((await run(lookup,args(pending))).state,'absent');
  const retired=await run(retire,[...args(pending),'Retire synthetic opening review é 😀 "quoted" \\ path']);
  assert.equal(retired.state,'retired');assert.equal(parseOpeningJournalRecovery(retired,owner.business,pending,owner.epoch,true).state,'retired');
  retained.push({operation:pending,outcome:retired});
  assert.equal((await transaction(finance,()=>recoverOpeningJournal(query,owner.auth(),owner.business,owner.epoch,pending))).state,'retired');
  assert.equal((await transaction(finance,()=>recoverOpeningJournal(query,owner.auth(),owner.business,owner.epoch,pending,'Retry the same original retirement'))).state,'retired');
  assert.deepEqual(await run(lookup,args(pending)),retired);assert.deepEqual(await run(retire,[...args(pending),'Replay retains the original immutable receipt']),retired);
  const replay=await run(kind==='approval'?'approve_fictional_opening_journal':'post_fictional_opening_journal',kind==='approval'?approvalArgs(pending.reference.operationId):postArgs(pending.reference.operationId));
  assert.equal(replay.state,'conflict');
  const wrong={...pending,reference:{...pending.reference,...(kind==='approval'?{cutoverId:randomUUID()}:{approvalId:randomUUID()})}};
  assert.equal((await run(lookup,args(wrong))).state,'conflict');assert.equal((await run(retire,[...args(wrong),'Wrong source cannot inherit this retirement'])).state,'conflict');
  const old={...pending,reference:{...pending.reference,operationId:randomUUID(),recoveryEpoch:randomUUID()}};
  assert.equal((await run(lookup,args(old))).state,'review_required');
  const oldRetired=await run(retire,[...args(old),'Retire a request retained from an earlier recovery epoch']);assert.equal(oldRetired.state,'retired');assert.equal(oldRetired.receipt.operation.reference.recoveryEpoch,old.reference.recoveryEpoch);assert.equal(oldRetired.receipt.reviewEpoch,owner.epoch);
  await assert.rejects(transaction(web,()=>command(web,retire,[...args(pending),'Web role cannot retire'])),{code:'42501'});
  const foreign=[...other.auth().slice(0,7),owner.business,owner.epoch,...args(pending).slice(9)];
  await assert.rejects(run(retire,foreign.concat('Other business cannot retire this request')),{code:'42501'});
  assert.deepEqual(await run(lookup,args(pending)),retired);
 }
 // Hold a retirement uncommitted while the original write reaches the SAME
 // operation UUID. Its unique-key claim must wait; after commit it must refuse.
 const racing=parseOpeningJournalOperation({kind:'posting',reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,approvalId:approved.receipt.approvalId}});
 await finance.query('BEGIN');let raceRetired;
 try{
  raceRetired=await command(finance,retire,[...args(racing),'Retire before the delayed original can arrive']);
  await assert.rejects(transaction(contender,async()=>{await contender.query("SET LOCAL lock_timeout='100ms'");return command(contender,'post_fictional_opening_journal',postArgs(racing.reference.operationId));}),{code:'55P03'});
  await finance.query('COMMIT');
 }catch(error){await finance.query('ROLLBACK');throw error;}
 assert.equal((await transaction(contender,()=>command(contender,'post_fictional_opening_journal',postArgs(racing.reference.operationId)))).state,'conflict');
 assert.deepEqual(await run(lookup,args(racing)),raceRetired);
 await assert.rejects(transaction(admin,async()=>{
  await admin.query("INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES($1,$2,$3,'finance.opening_journal.retire',1,$4,$5,$3,'manual')",[owner.business,randomUUID(),owner.actor,owner.epoch,'a'.repeat(64)]);
 }),error=>['22023','23514'].includes(error.code));
 assert.deepEqual(await snapshots(),before);
 const ownerExport=await exerciseOpeningJournal145OwnerExport({sandbox,target,admin,finance,web,owner,candidate,exportTarget,job:nextExport});
 if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'opening145-owner-export-result.json'),JSON.stringify(ownerExport,null,2)+'\n');
 assert.deepEqual(await snapshots(),before);
 const exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');
 const capture=client=>transaction(client,()=>captureCurrentBusinessRows144(owner.business,async(sql,args)=>(await client.query(sql,args)).rows,()=>{}),'REPEATABLE READ READ ONLY');
 const financialRows=await capture(exporter),packet=formatOpeningJournalFinanceSource145(financialRows).forServer();
 const checked=verifyFinanceSourceExport(packet.manifest,packet.files,owner.business);assert.equal(checked.verified,true);assert.equal(JSON.parse(packet.manifest).sourceSchemaVersion,145);assert.equal(checked.profile,'crest.posted-finance-source.v24');
 const normalFinance=await createOpeningPostedFinanceSourceCollector({businessId:owner.business,environment:'test',connectionString:exportTarget,migrationIdentity:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))})(new AbortController().signal);
 const normalPacket=normalFinance.forFinanceServer();assert.equal(JSON.parse(normalPacket.manifest).sourceSchemaVersion,145);assert.deepEqual(normalPacket.files,packet.files);
 assert.throws(()=>formatOpeningPostedFinanceSource(financialRows),'a144 manifest cannot claim the new opening retirement vocabulary');
 for(const mutate of[
  source=>{source.sources.find(row=>row.source==='crest_private.operations').rows.find(row=>row.command_type==='finance.opening_journal.retire').payload_hash='a'.repeat(64);},
  source=>{const op=source.sources.find(row=>row.source==='crest_private.operations').rows.find(row=>row.command_type==='finance.opening_journal.retire'),decision=JSON.parse(op.result);source.sources.find(row=>row.source==='crest_private.audit_events').rows.find(row=>row.id===decision.auditEventId).reason='Changed synthetic retirement reason';},
  source=>{const op=source.sources.find(row=>row.source==='crest_private.operations').rows.find(row=>row.command_type==='finance.opening_journal.retire'),decision=JSON.parse(op.result);decision.reviewEpoch=randomUUID();op.result=JSON.stringify(decision);},
 ]){const corrupted=structuredClone(financialRows);mutate(corrupted);assert.throws(()=>formatOpeningJournalFinanceSource145(corrupted));}
 const backupClient=async()=>{const client=new pg.Client({connectionString:readerTarget,options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,query_timeout:6000});await client.connect();return client;};
 const instanceInput=client=>({client,leaseBusinessId:owner.business,migrations:candidate.registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}))});
 const instance=await captureOpeningJournal145CandidateSources(instanceInput(await backupClient()),new AbortController().signal);
 const instanceFiles=formatOpeningJournal145CandidateSourceExport(instance),instanceManifest=JSON.parse(Buffer.from(instanceFiles['instance_manifest.json']).toString());
 assert.equal(instanceManifest.sourceSchemaVersion,145);assert.equal(instanceManifest.sourceCount,209);assert.equal(instanceManifest.catalogRegistered,false);assert.equal(instanceManifest.candidateMigrationSha256,candidate.sha256);assert.equal(Object.keys(instanceFiles).length,213);
 assert.throws(()=>formatInstanceSourceExport144(instance));assert.throws(()=>formatInstanceSourceExport145(instance));assert.throws(()=>formatOpeningJournal145CandidateSourceExport({forRecoveryTools:instance.forRecoveryTools}));
 const registered=await captureInstanceSources145(instanceInput(await backupClient()),new AbortController().signal);
 const registeredFiles=formatInstanceSourceExport145(registered),registeredManifest=JSON.parse(Buffer.from(registeredFiles['instance_manifest.json']).toString());
 assert.equal(registeredManifest.sourceSchemaVersion,145);assert.equal(registeredManifest.catalogRegistered,true);assert.equal(registeredManifest.sourceCount,209);assert.equal(Object.keys(registeredFiles).length,213);
 for(const [name,bytes]of Object.entries(instanceFiles).filter(([name])=>name.endsWith('.csv')))assert(Buffer.from(registeredFiles[name]).equals(Buffer.from(bytes)));
 assert.throws(()=>formatOpeningJournal145CandidateSourceExport(registered));assert.throws(()=>formatInstanceSourceExport145({forRecoveryTools:registered.forRecoveryTools}));
 const cliRequest=join(sandbox.workspace,'registered145-instance-request.json');await writeFile(cliRequest,JSON.stringify({schemaVersion:2,sourceSet:'instance_sources',leaseBusinessId:owner.business,databaseUrl:readerTarget,rootCertificateFile:null,outputParent:sandbox.workspace}),{flag:'wx',mode:0o600});
 const delivery=await runHistoricalOperatorCommand(sandbox,145,cliRequest,new AbortController().signal);assert.equal(delivery.profile,'crest.private-instance145-export-delivery.v1');assert.equal(delivery.sourceSchemaVersion,145);assert.equal(delivery.catalogRegistered,true);assert.equal(delivery.fileCount,213);
 for(const [name,bytes]of Object.entries(registeredFiles).filter(([name])=>name.endsWith('.csv')))assert((await readFile(join(delivery.directory,name))).equals(Buffer.from(bytes)));
 await assert.rejects(captureInstanceSources144(instanceInput(await backupClient()),new AbortController().signal));
 const escaped=JSON.parse(Buffer.from(instanceFiles['instance_escape_map.json']).toString());
 for(const source of instance.forRecoveryTools().sources){const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(instanceFiles[name]).toString(),source.columns,escaped[name]??[]),source.rows);}
 const neutral=await sandbox.connect(await sandbox.database());await neutral.query(Buffer.from(instanceFiles['instance_reimport.sql']).toString());
 assert.equal((await neutral.query('SELECT count(*)::int AS n FROM crest_instance_source._crest_export')).rows[0].n,209);
 for(const source of instance.forRecoveryTools().sources){const rows=(await neutral.query('SELECT * FROM crest_instance_source."'+source.source.replace('.','_')+'"')).rows;assert.deepEqual(rows.map(row=>JSON.stringify(source.columns.map(column=>row[column]))).sort(),source.rows.map(row=>JSON.stringify(source.columns.map(column=>row[column]))).sort());}
 const reader=new pg.Client({connectionString:readerTarget,options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,query_timeout:6000});await reader.connect();
 const recoverControls=async(snapshot,signal)=>({originals:(await captureRecoveryOriginalInventory(snapshot,signal)).forRecoveryTools(),financial:(await captureRecoveryFinancialControls(snapshot,signal)).forRecoveryTools()});
 const observed=await withRecoveryBackupLease(reader,owner.business,new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal),...await recoverControls(snapshot,signal)})));
 assert.equal(observed.value.financial.journalBalanced,true);assert(BigInt(observed.value.financial.journalDebitCents)>9007199254740991n);
 if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'opening145-catalog-observation.json'),JSON.stringify({registered:false,migrationFile:candidate.file,migrationSha256:candidate.sha256,migrationRegistrySha256:candidate.registrySha256,parts:candidate.parts,routineCount:observed.value.routines.routineCount,routineSha256:observed.value.routines.sha256,schemaObjectCount:observed.value.schema.objectCount,schemaSha256:observed.value.schema.sha256},null,2)+'\n');
 const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async client=>{
  await client.query('SET ROLE crest_finance_preview');
  const restoredQuery=async(sql,values)=>(await client.query(sql,values)).rows[0].result;
  assert.deepEqual(await transaction(client,()=>readOpeningJournalStatus(restoredQuery,owner.auth(),owner.business)),status);
  for(const item of retained){assert.deepEqual(await transaction(client,()=>command(client,lookup,args(item.operation))),item.outcome);assert.equal((await transaction(client,()=>command(client,item.operation.kind==='approval'?'approve_fictional_opening_journal':'post_fictional_opening_journal',item.operation.kind==='approval'?approvalArgs(item.operation.reference.operationId):postArgs(item.operation.reference.operationId)))).state,'conflict');}
  await client.query('RESET ROLE');await client.query('SET ROLE crest_web');
  assert.equal((await transaction(client,()=>command(client,'request_current_source_export_v10_for_execution',[...auth(),legacy.request_operation_id,legacy.id,legacy.app_release_id]))).state,'recorded');
  const recoveredExport=await transaction(client,()=>command(client,'request_current_source_export_v11_for_execution',nextArgs));assert.equal(recoveredExport.state,'recorded');assert.deepEqual(recoveredExport.result,next.result);
  await client.query('RESET ROLE');await client.query('SET ROLE crest_export');
  const recoveredRows=await capture(client);assert.deepEqual(recoveredRows.sources,financialRows.sources);
  const recoveredPacket=formatOpeningJournalFinanceSource145(recoveredRows).forServer();assert.equal(verifyFinanceSourceExport(recoveredPacket.manifest,recoveredPacket.files,owner.business).debitCents,checked.debitCents);
  await client.query('RESET ROLE');
  const throughOn=(await client.query("SELECT (clock_timestamp() AT TIME ZONE $1)::date::text AS value",[status.receipt.timeZone])).rows[0].value;
  const count=(await client.query('SELECT count(*)::text AS value FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].value;
  await client.query('SET ROLE crest_finance_account_owner');
  const report=await transaction(client,async()=>{await client.query("SELECT set_config('crest.business_id',$1,true)",[owner.business]);return(await client.query('SELECT crest_private.fictional_opening_report_context($1::uuid,$2::date,$3::text) AS report',[owner.business,throughOn,status.receipt.timeZone])).rows[0].report;},'REPEATABLE READ READ ONLY');
  assert.equal(report.schemaVersion,12);assert.equal(report.postedEventCount,count);assert.equal(report.coverage.openingBalancesIncluded,true);
  for(const key of['ledgerBalanced','receivablesTie','moneyMovementsTie','customerFundsTie','taxPayableTie','supplierPayablesTie','openingSourcesTie'])assert.equal(report.controls[key],true,key);
  await client.query('RESET ROLE');
  // A genuine restricted restored reader, with the same single-role admission
  // as the normal tool. This creates no authority on the owner's machine.
  const login='crest_restored_reader_'+randomUUID().replaceAll('-',''),password=randomUUID().replaceAll('-','');
  await client.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '+"'"+password+"'");
  await client.query('GRANT crest_backup_reader TO "'+login+'" WITH INHERIT FALSE,SET TRUE');
  const connection=client.connectionParameters,restoredReader=new pg.Client({host:connection.host,port:connection.port,database:connection.database,user:login,password,options:'-c role=crest_backup_reader',connectionTimeoutMillis:5000,query_timeout:6000});await restoredReader.connect();
  const recovered=await withRecoveryBackupLease(restoredReader,owner.business,new AbortController().signal,lease=>lease.capture(recoverControls));
  const withoutSnapshot=value=>Object.fromEntries(Object.entries(value).filter(([key])=>key!=='snapshotId'));
  assert.deepEqual(withoutSnapshot(recovered.value.originals),withoutSnapshot(observed.value.originals));assert.deepEqual(withoutSnapshot(recovered.value.financial),withoutSnapshot(observed.value.financial));
  await client.query('DROP ROLE "'+login+'"');
 },{schemaVersion:145,openingBalanceDetails:true,additionalProposals:[...openingPostedParts,...openingJournal145Parts]});
 assert.equal(restored.independentCluster,true);assert.equal(restored.completeBackup,false);
 if(process.env.CREST_TEST_EVIDENCE_DIRECTORY)await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'opening145-restore-result.json'),JSON.stringify(restored,null,2)+'\n');
 console.log('Candidate opening original recovery: committed lookup, immutable retirement/replay, delayed-write exclusion, business/role/source/epoch scope and deferred proof checks passed; ledger unchanged.');
}
