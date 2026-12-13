import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import {execFileSync,execFile} from 'node:child_process';
import pg from 'pg';
import {isDeepStrictEqual} from 'node:util';
/** @param {{atomic?:boolean,currentBusinessExport170?:boolean,currentPeriodClosing171?:boolean,currentPeriodClosing172?:boolean,currentClosingExport173?:boolean,currentUnclassified174?:boolean,currentAccounting175?:boolean,resolutionReference176?:boolean,ownerOperations177?:boolean,operations178?:boolean,checkedReports179?:boolean,fieldService180?:boolean,reviewedBooks181?:boolean,physicalMoney182?:boolean,settlementClose183?:boolean,statementCsv184?:boolean,install176?:null|((context:{client:import('pg').Client,database:string,scriptSha256:string,executeProgram:()=>Promise<unknown>})=>Promise<void>),prepare176?:null|((input:import('../../src/tooling/managed-install-script.ts').ManagedInstallScriptInput,source:{application:Buffer,history:Buffer,directory:string,emptyBusinessCount:number,historyRowsSha256:string,backupInventoryJson:string})=>Promise<{script:string,sha256:string,installerRole:string,productionReady:false,restoredSourceInventoryJson?:string}> )}} [options] */
export async function rehearseManagedBackup169Baseline({atomic=false,currentBusinessExport170=false,currentPeriodClosing171=false,currentPeriodClosing172=false,currentClosingExport173=false,currentUnclassified174=false,currentAccounting175=false,resolutionReference176=false,ownerOperations177=false,operations178=false,checkedReports179=false,fieldService180=false,reviewedBooks181=false,physicalMoney182=false,settlementClose183=false,statementCsv184=false,prepare176=null,install176=null}={}){
assert.equal(typeof statementCsv184,'boolean');
 if(statementCsv184)settlementClose183=true;
 assert.equal(typeof settlementClose183,'boolean');
 if(settlementClose183)physicalMoney182=true;
 assert.equal(typeof physicalMoney182,'boolean');
 if(physicalMoney182)reviewedBooks181=true;
 assert.equal(typeof reviewedBooks181,'boolean');
 if(reviewedBooks181)fieldService180=true;
 assert.equal(typeof fieldService180,'boolean');
 assert.equal(typeof checkedReports179,'boolean');
 if(fieldService180)checkedReports179=true;
assert.equal(typeof operations178,'boolean');
if(checkedReports179)operations178=true;
assert.equal(typeof ownerOperations177,'boolean');
if(operations178)ownerOperations177=true;
if(ownerOperations177)resolutionReference176=true;
assert(prepare176===null||typeof prepare176==='function'&&atomic&&resolutionReference176);
assert(install176===null||typeof install176==='function'&&atomic&&resolutionReference176);
assert.equal(process.env.CREST_ENV,'test');
assert.equal(typeof resolutionReference176,'boolean');if(resolutionReference176)currentAccounting175=true;
assert.equal(typeof currentAccounting175,'boolean');if(currentAccounting175)currentUnclassified174=true;
assert.equal(typeof currentUnclassified174,'boolean');if(currentUnclassified174)currentClosingExport173=true;
assert.equal(typeof atomic,'boolean');assert.equal(typeof currentClosingExport173,'boolean');if(currentClosingExport173)currentPeriodClosing172=true;
const {unclassified174Identity,unclassified174SourceProfile}=await import('../../src/tooling/unclassified174-identity.ts');
const {assembleUnclassified174}=await import('../../scripts/assemble-unclassified174.mjs');
const {currentAccounting175Identity,currentAccounting175SourceProfile}=await import('../../src/tooling/current-accounting175-identity.ts');
const {assembleCurrentAccounting175}=await import('../../scripts/assemble-current-accounting175.mjs');
const {resolutionReference176Identity,resolutionReference176SourceProfile}=await import('../../src/tooling/resolution-reference176-identity.ts');
const {assembleResolutionReference176}=await import('../../scripts/assemble-resolution-reference176.mjs');
const {currentClosingExport173Identity,currentClosingExport173SourceProfile}=await import('../../src/tooling/current-closing-export173-identity.ts');
const {assembleCurrentClosingExports173}=await import('../../scripts/assemble-current-closing-exports173.mjs');assert.equal(typeof currentPeriodClosing172,'boolean');if(currentPeriodClosing172)currentPeriodClosing171=true;
const {currentPeriodClosing172Identity,currentPeriodClosing172SourceProfile}=await import('../../src/tooling/current-period-closing172-identity.ts');
const {assemblePeriodClosing172Runtime}=await import('../../scripts/assemble-period-closing172-runtime.mjs');
assert.equal(typeof currentBusinessExport170,'boolean');assert.equal(typeof currentPeriodClosing171,'boolean');if(currentPeriodClosing171)currentBusinessExport170=true;
const {currentPeriodClosing171Identity,currentPeriodClosing171SourceProfile}=await import('../../src/tooling/current-period-closing171-identity.ts');
const {currentBusinessExport170Identity,currentBusinessExport170SourceProfile}=await import('../../src/tooling/current-business-export170-identity.ts');
const {Secret}=await import('otpauth');
const {recoveryCluster,postgresTool,hash}=await import('./recovery-drill.mjs');
const {applyTestMigrations}=await import('../../src/tooling/migration-coordinator.ts');
const {withRecoveryBackupLease}=await import('../../src/tooling/recovery-backup-lease.ts');
const {captureRecoveryRoutineCatalog}=await import('../../src/tooling/recovery-routine-catalog.ts');
const {captureRecoverySchemaCatalog}=await import('../../src/tooling/recovery-schema-catalog.ts');
const {ownerWorkspace167SourceProfile}=await import('../../src/tooling/owner-workspace167-catalog.ts');
const {installProviderSchema}=await import('./provider-schema.mjs');
const {checkBoundProviderReader}=await import('./managed-provider-session-checks.mjs');
// This rehearsal always restores the complete exact compatibility candidate.
// It has no hosted target, production mode or alternate schema option.
const candidate=true,full=true;
const {checkManagedStatementCsv184Reader,checkManagedSettlementClose183Reader,checkManagedPhysicalMoney182Reader,checkManagedReviewedBooks181Reader,checkManagedFieldService180Reader,checkManagedCheckedReports179Reader,checkManagedOperations178Reader,checkManagedOwnerOperations177Reader,checkManagedBackup169Reader,checkManagedCurrent170Reader,checkManagedCurrent171Reader,checkManagedCurrent172Reader,checkManagedCurrentClosing173Reader,checkManagedUnclassified174Reader,checkManagedCurrentAccounting175Reader,checkManagedResolutionReference176Reader}=await import('./managed-backup169-reader-checks.mjs');
const checkReader=statementCsv184?checkManagedStatementCsv184Reader:settlementClose183?checkManagedSettlementClose183Reader:physicalMoney182?checkManagedPhysicalMoney182Reader:reviewedBooks181?checkManagedReviewedBooks181Reader:fieldService180?checkManagedFieldService180Reader:checkedReports179?checkManagedCheckedReports179Reader:operations178?checkManagedOperations178Reader:ownerOperations177?checkManagedOwnerOperations177Reader:resolutionReference176?checkManagedResolutionReference176Reader:currentAccounting175?checkManagedCurrentAccounting175Reader:currentUnclassified174?checkManagedUnclassified174Reader:currentClosingExport173?checkManagedCurrentClosing173Reader:currentPeriodClosing172?checkManagedCurrent172Reader:currentPeriodClosing171?checkManagedCurrent171Reader:currentBusinessExport170?checkManagedCurrent170Reader:checkManagedBackup169Reader;
const {compileStatementCsv184ManagedInstallScript,compileSettlementClose183ManagedInstallScript,compilePhysicalMoney182ManagedInstallScript,compileReviewedBooks181ManagedInstallScript,compileFieldService180ManagedInstallScript,compileCheckedReports179ManagedInstallScript,compileOperations178ManagedInstallScript,compileOwnerOperations177ManagedInstallScript,compileManagedInstallScript:compile169,compileCurrentBusinessExport170ManagedInstallScript,compileCurrentPeriodClosing171ManagedInstallScript,compileCurrentPeriodClosing172ManagedInstallScript,compileCurrentClosingExport173ManagedInstallScript,compileUnclassified174ManagedInstallScript,compileCurrentAccounting175ManagedInstallScript,compileResolutionReference176ManagedInstallScript,managedInstallArchiveSelection,managedInstallPsqlArguments}=await import('../../src/tooling/managed-install-script.ts');
const compileManagedInstallScript=statementCsv184?compileStatementCsv184ManagedInstallScript:settlementClose183?compileSettlementClose183ManagedInstallScript:physicalMoney182?compilePhysicalMoney182ManagedInstallScript:reviewedBooks181?compileReviewedBooks181ManagedInstallScript:fieldService180?compileFieldService180ManagedInstallScript:checkedReports179?compileCheckedReports179ManagedInstallScript:operations178?compileOperations178ManagedInstallScript:ownerOperations177?compileOwnerOperations177ManagedInstallScript:resolutionReference176?compileResolutionReference176ManagedInstallScript:currentAccounting175?compileCurrentAccounting175ManagedInstallScript:currentUnclassified174?compileUnclassified174ManagedInstallScript:currentClosingExport173?compileCurrentClosingExport173ManagedInstallScript:currentPeriodClosing172?compileCurrentPeriodClosing172ManagedInstallScript:currentPeriodClosing171?compileCurrentPeriodClosing171ManagedInstallScript:currentBusinessExport170?compileCurrentBusinessExport170ManagedInstallScript:compile169;
let sourceBackupProof,targetBackupProof,restoredSourceInventoryJson=null;
const plan=JSON.parse(await readFile('planning/MANAGED_PROVIDER_COMPATIBILITY_CANDIDATE.json','utf8'));
assert.equal(hash(await readFile('tests/support/registered167-migration-checksums.json')),plan.priorRegistrySha256);
assert.equal(hash(await readFile(plan.candidateFile)),plan.candidateSha256);
let sourceCluster,targetCluster,source,target,managed,phase='prepare',restoreDiagnostic=null,currentDirectory,providerDefaultAclEntriesOmitted=0,installerPrivileges=null,catalogDifference=null,sourceProviderProof,targetProviderProof;
const restore=async(url,input,historyOnly=false,aclOnly=false)=>{
 const parsed=new URL(url),pins=JSON.parse(await readFile('release/toolchain.json','utf8'));
 let listMount=[],listArgs=[];
 if(!historyOnly){
  const listing=await new Promise((ok,no)=>{const p=execFile('docker',['run','--pull=never','--rm','--interactive',pins.testDatabaseImage,'pg_restore','--list'],{encoding:'utf8',timeout:30000,maxBuffer:4194304,windowsHide:true},(error,out)=>error?no(Error('ARCHIVE_LIST_REQUIRED')):ok(out));p.stdin.on('error',()=>{});p.stdin.end(input);});
  const lines=listing.split('\n'),kept=lines.filter(line=>!(/\bDEFAULT ACL\b/.test(line)&&/\bsupabase_auth_admin\s*$/.test(line))&&!(full&&/\bSCHEMA - (crest|crest_private|crest_commands) /.test(line)));
  providerDefaultAclEntriesOmitted=lines.length-kept.length;
  const selected=aclOnly?kept.filter(line=>line.startsWith(';')||/\b(?:DEFAULT ACL|ACL)\b/.test(line)):kept;
  if(providerDefaultAclEntriesOmitted||aclOnly){const path=join(currentDirectory,aclOnly?'application-acl-list.txt':'application-restore-list.txt');await writeFile(path,selected.join('\n'),{flag:'wx',mode:0o600});listMount=['--mount','type=bind,source='+path+',target=/restore-list.txt,readonly'];listArgs=['--use-list=/restore-list.txt'];}
 }
 await new Promise((ok,no)=>{
  const child=execFile('docker',['run','--pull=never','--rm','--interactive',...(process.platform==='win32'?[]:['--network','host']),...listMount,'--env','PGPASSWORD',pins.testDatabaseImage,'pg_restore','--host',process.platform==='win32'?'host.docker.internal':parsed.hostname,'--port',parsed.port,'--username',decodeURIComponent(parsed.username),'--no-password','--exit-on-error','--single-transaction',...listArgs,...(historyOnly?['--no-owner','--no-privileges']:!aclOnly?['--no-privileges']:[]),'--dbname',parsed.pathname.slice(1)],{env:{...process.env,PGPASSWORD:decodeURIComponent(parsed.password)},timeout:120000,maxBuffer:1048576,encoding:'utf8',windowsHide:true},(error,stdout,stderr)=>{
   if(error){restoreDiagnostic={cannotSetRole:/must be able to SET ROLE|permission denied to set role/.test(stderr),mustBeOwner:/must be owner/.test(stderr),permissionDenied:/permission denied/.test(stderr),permissionDeniedSchema:stderr.match(/permission denied for schema (auth|public|extensions|crest|crest_private|crest_commands)\b/)?.[1]??null,publicObject:stderr.match(/Command was: (?:CREATE(?: OR REPLACE)?|ALTER) (?:FUNCTION|TABLE|TYPE|SCHEMA|SEQUENCE) (crest(?:_commands|_private)?\.[a-z_]+)/)?.[1]??null,providerDefaultPrivilegeRefusal:/permission denied to change default privileges|must be member of role/.test(stderr),schemaAlreadyExists:/schema.*already exists/.test(stderr),missingRole:/role .*does not exist/.test(stderr),archiveInvalid:/does not appear to be a valid archive/.test(stderr),toolExitCode:typeof error.code==='number'?error.code:null};no(Error('RESTORE_DIAGNOSTIC_REQUIRED'));}else ok();
  });child.stdin.on('error',()=>{});child.stdin.end(input);
 });
};
const clients=[];
const connect=async url=>{const c=new pg.Client({connectionString:url,connectionTimeoutMillis:5000,statement_timeout:30000});c.on('error',()=>{});await c.connect();clients.push(c);return c;};
const catalogs=async(url,label)=>{const c=await connect(url),observations={};const query=c.query.bind(c);c.query=async(...args)=>{const result=await query(...args),sql=String(args[0]);if(sql.startsWith('SELECT n.nspname AS schema,p.proname AS name'))observations.routines=result.rows;if(sql.startsWith('WITH namespaces AS'))observations.schema=result.rows;return result;};const captured=(await withRecoveryBackupLease(c,randomUUID(),new AbortController().signal,lease=>lease.capture(async(snapshot,signal)=>({routines:await captureRecoveryRoutineCatalog(snapshot,signal),schema:await captureRecoverySchemaCatalog(snapshot,signal)})))).value;if(label)await writeFile(join(currentDirectory,label+'-catalog-rows.json'),JSON.stringify(observations)+'\n');return captured;};
try{
 await mkdir('.local/managed-baseline-probe',{recursive:true});const directory=await mkdtemp(resolve('.local/managed-baseline-probe/case-'));currentDirectory=directory;
 const registry=JSON.parse(await readFile('tests/support/registered167-migration-checksums.json','utf8'));if(!full)registry.migrations=registry.migrations.slice(0,1);else assert.equal(registry.migrations.length,167);
 const workspace=join(directory,'source');await mkdir(join(workspace,'supabase/migrations'),{recursive:true});
 for(const entry of registry.migrations){const bytes=await readFile(join('supabase/migrations',entry.file));assert.equal(hash(bytes),entry.sha256);await writeFile(join(workspace,'supabase/migrations',entry.file),bytes);}
 await writeFile(join(workspace,'supabase/migration-checksums.json'),JSON.stringify(registry)+'\n');
 phase='pinned_cli_source';sourceCluster=await recoveryCluster();const sourceUrl=await sourceCluster.database();
 const options={environment:'test',connectionString:sourceUrl,workspace,ledgerRoot:join(directory,'ledger'),cliPath:resolve('.local/tools/supabase/'+(process.platform==='win32'?'supabase.exe':'supabase')),sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()};
 if(full){
  const saved=[];for(const entry of registry.migrations){const path=join(workspace,'supabase/migrations',entry.file);saved.push([path,await readFile(path)]);await (await import('node:fs/promises')).unlink(path);}
  await writeFile(join(workspace,'supabase/migration-checksums.json'),JSON.stringify({schemaVersion:1,migrations:[]})+'\n');
  await applyTestMigrations({...options,bootstrapEmpty:true});
  const provider=await connect(sourceUrl);await installProviderSchema(provider,sourceUrl);
  for(const [path,bytes] of saved)await writeFile(path,bytes);
  await writeFile(join(workspace,'supabase/migration-checksums.json'),await readFile('tests/support/registered167-migration-checksums.json'));
  await applyTestMigrations(options);
 }else await applyTestMigrations({...options,bootstrapEmpty:true});
 source=await connect(sourceUrl);
 if(candidate){
  phase='verify_registered167_before_candidate';const before=await catalogs(sourceUrl);assert.equal(before.routines.sha256,ownerWorkspace167SourceProfile.routineSha256);assert.equal(before.schema.sha256,ownerWorkspace167SourceProfile.schemaSha256);
  const prefix=(await source.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  const bytes=await readFile('planning/proposals/managed_provider_compatibility.sql'),entry={version:'20270528185100',file:'20270528185100_managed_provider_compatibility.sql',sha256:hash(bytes)};
  registry.migrations.push(entry);await writeFile(join(workspace,'supabase/migrations',entry.file),bytes);await writeFile(join(workspace,'supabase/migration-checksums.json'),JSON.stringify(registry,null,2)+'\n');
  phase='ordinary_cli_candidate168';await applyTestMigrations(options);
  const after=(await source.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows;assert.equal(after.length,168);assert.deepEqual(after.slice(0,167),prefix);
  const compiled=await catalogs(sourceUrl);assert.equal(compiled.routines.routineCount,1931);
  assert.equal((await source.query("SELECT has_schema_privilege('crest_auth_reader','auth','USAGE') AS allowed")).rows[0].allowed,false);
  assert.equal((await source.query("SELECT count(*)::integer AS count FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner WHERE n.nspname IN('crest','crest_private','crest_commands') AND r.rolname NOT LIKE 'crest\\_%' ESCAPE '\\'")).rows[0].count,0);
  await writeFile(join(directory,'candidate-source-catalog.json'),JSON.stringify({registered:false,sourceSchemaVersion:168,routines:compiled.routines,schema:compiled.schema,root167PrefixUnchanged:true,sourceRegistrySha256:hash(await readFile(join(workspace,'supabase/migration-checksums.json')))},null,2)+'\n');
  phase='candidate_source_provider_boundary';sourceProviderProof=await checkBoundProviderReader(source,sourceUrl);
  await writeFile(join(directory,'candidate-source-provider-checks.json'),JSON.stringify(sourceProviderProof,null,2)+'\n');
 }
 phase='ordinary_cli_candidate169';
 const backupPlan=JSON.parse(await readFile('planning/MANAGED_BACKUP169_CANDIDATE.json','utf8')),backupSql=await readFile(backupPlan.candidateFile);
 assert.equal(hash(backupSql),backupPlan.candidateSha256);
 registry.migrations.push({version:backupPlan.migrationVersion,file:backupPlan.migrationFile,sha256:backupPlan.candidateSha256});
 const registry169=JSON.stringify(registry,null,2)+'\n';assert.equal(hash(registry169),backupPlan.predictedRegistrySha256);
 await writeFile(join(workspace,'supabase/migrations',backupPlan.migrationFile),backupSql);await writeFile(join(workspace,'supabase/migration-checksums.json'),registry169);
 await applyTestMigrations(options);
 if(currentBusinessExport170){
  phase='ordinary_cli_current170';const sql=await readFile('planning/proposals/current-business-export170.sql');assert.equal(hash(sql),currentBusinessExport170SourceProfile.migrationSha256);
  const entry={version:currentBusinessExport170Identity.version,file:currentBusinessExport170Identity.version+'_'+currentBusinessExport170Identity.name+'.sql',sha256:hash(sql)};registry.migrations.push(entry);
  const encoded=JSON.stringify(registry,null,2)+'\n';assert.equal(hash(encoded),currentBusinessExport170SourceProfile.migrationRegistrySha256);await writeFile(join(workspace,'supabase/migrations',entry.file),sql);await writeFile(join(workspace,'supabase/migration-checksums.json'),encoded);await applyTestMigrations(options);
 }
 if(currentPeriodClosing171){
  phase='ordinary_cli_current171';const sql=await readFile('supabase/migrations/20270528185400_period_closing_current.sql');assert.equal(hash(sql),currentPeriodClosing171SourceProfile.migrationSha256);
  const entry={version:currentPeriodClosing171Identity.version,file:currentPeriodClosing171Identity.version+'_'+currentPeriodClosing171Identity.name+'.sql',sha256:hash(sql)};registry.migrations.push(entry);
  const encoded=JSON.stringify(registry,null,2)+'\n';assert.equal(hash(encoded),currentPeriodClosing171SourceProfile.migrationRegistrySha256);await writeFile(join(workspace,'supabase/migrations',entry.file),sql);await writeFile(join(workspace,'supabase/migration-checksums.json'),encoded);await applyTestMigrations(options);
 }
 if(currentPeriodClosing172){
  phase='ordinary_cli_current172';const assembly=await assemblePeriodClosing172Runtime(),sql=await readFile(assembly.proposal);assert.equal(hash(sql),currentPeriodClosing172SourceProfile.migrationSha256);
  const entry={version:currentPeriodClosing172Identity.version,file:currentPeriodClosing172Identity.version+'_'+currentPeriodClosing172Identity.name+'.sql',sha256:hash(sql)};registry.migrations.push(entry);
  const encoded=JSON.stringify(registry,null,2)+'\n';assert.equal(hash(encoded),currentPeriodClosing172SourceProfile.migrationRegistrySha256);await writeFile(join(workspace,'supabase/migrations',entry.file),sql);await writeFile(join(workspace,'supabase/migration-checksums.json'),encoded);await applyTestMigrations(options);
 }
 if(currentClosingExport173){
  phase='ordinary_cli_closing_export173';const assembly=await assembleCurrentClosingExports173(),sql=await readFile(assembly.proposal);assert.equal(hash(sql),currentClosingExport173SourceProfile.migrationSha256);
  const entry={version:currentClosingExport173Identity.version,file:currentClosingExport173Identity.version+'_'+currentClosingExport173Identity.name+'.sql',sha256:hash(sql)};registry.migrations.push(entry);
  const encoded=JSON.stringify(registry,null,2)+'\n';assert.equal(hash(encoded),currentClosingExport173SourceProfile.migrationRegistrySha256);await writeFile(join(workspace,'supabase/migrations',entry.file),sql);await writeFile(join(workspace,'supabase/migration-checksums.json'),encoded);await applyTestMigrations(options);
 }
 if(currentUnclassified174){
  phase='ordinary_cli_unclassified174';const assembly=await assembleUnclassified174(),sql=Buffer.from(assembly.sql);assert.equal(hash(sql),unclassified174SourceProfile.migrationSha256);
  const entry={version:unclassified174Identity.version,file:unclassified174Identity.version+'_'+unclassified174Identity.name+'.sql',sha256:hash(sql)};registry.migrations.push(entry);
  const encoded=JSON.stringify(registry,null,2)+'\n';assert.equal(hash(encoded),unclassified174SourceProfile.migrationRegistrySha256);await writeFile(join(workspace,'supabase/migrations',entry.file),sql);await writeFile(join(workspace,'supabase/migration-checksums.json'),encoded);await applyTestMigrations(options);
 }
 if(currentAccounting175){
  phase='ordinary_cli_accounting175';const assembly=await assembleCurrentAccounting175(),sql=Buffer.from(assembly.sql);assert.equal(hash(sql),currentAccounting175SourceProfile.migrationSha256);
  const entry={version:currentAccounting175Identity.version,file:currentAccounting175Identity.version+'_'+currentAccounting175Identity.name+'.sql',sha256:hash(sql)};registry.migrations.push(entry);
  const encoded=JSON.stringify(registry,null,2)+'\n';assert.equal(hash(encoded),currentAccounting175SourceProfile.migrationRegistrySha256);await writeFile(join(workspace,'supabase/migrations',entry.file),sql);await writeFile(join(workspace,'supabase/migration-checksums.json'),encoded);await applyTestMigrations(options);
 }
 if(resolutionReference176){
  phase='ordinary_cli_resolution176';const assembly=await assembleResolutionReference176(),sql=Buffer.from(assembly.sql);assert.equal(hash(sql),resolutionReference176SourceProfile.migrationSha256);
  const entry={version:resolutionReference176Identity.version,file:resolutionReference176Identity.version+'_'+resolutionReference176Identity.name+'.sql',sha256:hash(sql)};registry.migrations.push(entry);
  const encoded=JSON.stringify(registry,null,2)+'\n';assert.equal(hash(encoded),resolutionReference176SourceProfile.migrationRegistrySha256);await writeFile(join(workspace,'supabase/migrations',entry.file),sql);await writeFile(join(workspace,'supabase/migration-checksums.json'),encoded);await applyTestMigrations(options);
 }
 if(ownerOperations177){
  const {ownerOperations177SourceProfile}=await import('../../src/tooling/owner-operations177-identity.ts');
  const {operations178SourceProfile}=await import('../../src/tooling/operations178-identity.ts');
  const {statementCsv184SourceProfile}=await import('../../src/tooling/statement-csv184-identity.ts');
  const {settlementClose183SourceProfile}=await import('../../src/tooling/settlement-close183-identity.ts');
  const {physicalMoney182SourceProfile}=await import('../../src/tooling/physical-money182-identity.ts');
  const {reviewedBooks181SourceProfile}=await import('../../src/tooling/reviewed-books181-identity.ts');
  const {fieldService180SourceProfile}=await import('../../src/tooling/field-service180-identity.ts');
    const {checkedReports179SourceProfile}=await import('../../src/tooling/checked-reports179-identity.ts');
  const editions=[ownerOperations177SourceProfile];
  if(operations178)editions.push(operations178SourceProfile);
  if(checkedReports179)editions.push(checkedReports179SourceProfile);
    if(fieldService180)editions.push(fieldService180SourceProfile);
  if(reviewedBooks181)editions.push(reviewedBooks181SourceProfile);
  if(physicalMoney182)editions.push(physicalMoney182SourceProfile);
  if(settlementClose183)editions.push(settlementClose183SourceProfile);
  if(statementCsv184)editions.push(statementCsv184SourceProfile);
  for(const reviewed of editions) {
  phase='ordinary_cli_'+reviewed.sourceSchemaVersion;
  const current=await readFile(reviewed.sourceSchemaVersion===184?'supabase/migration-checksums.json':`tests/support/registered${reviewed.sourceSchemaVersion}-migration-checksums.json`,'utf8');
  assert.equal(hash(current),reviewed.migrationRegistrySha256);
  const edition=JSON.parse(current);
  assert.deepEqual(edition.migrations.slice(0,-1),registry.migrations);
  const entry=edition.migrations.at(-1),sql=await readFile(join('supabase/migrations',entry.file));
  assert.equal(hash(sql),reviewed.migrationSha256);
  registry.migrations.push(entry);
  await writeFile(join(workspace,'supabase/migrations',entry.file),sql);
  await writeFile(join(workspace,'supabase/migration-checksums.json'),current);
  await applyTestMigrations(options);
  }
 }
 const migrationIdentity=registry.migrations.map(m=>({version:m.version,name:m.file.slice(15,-4)}));
 const catalog169=await catalogs(sourceUrl);await writeFile(join(directory,'candidate169-catalog.json'),JSON.stringify(catalog169,null,2)+'\n');
 phase='current_source_backup_reader';sourceBackupProof=await checkReader(source,sourceUrl,migrationIdentity,true);assert.equal(sourceBackupProof.roleOptionRefusals,true);
 sourceProviderProof=await checkBoundProviderReader(source,sourceUrl);
 const roleRows=(await source.query("SELECT rolname,rolbypassrls FROM pg_roles WHERE rolname LIKE 'crest\\_%' ESCAPE '\\' ORDER BY oid")).rows,roles=roleRows.map(row=>row.rolname);assert(roles.length>=5);
 const emptySource=(await source.query("SELECT NOT EXISTS(SELECT FROM crest.businesses) AND NOT EXISTS(SELECT FROM crest.customers) AND NOT EXISTS(SELECT FROM crest_private.actors WHERE kind='owner') AND NOT EXISTS(SELECT FROM auth.users) AS empty")).rows[0];assert.equal(emptySource.empty,true);
 const application=await postgresTool('pg_dump',sourceUrl,['--format=custom','--exclude-extension=pgcrypto','--exclude-extension=uuid-ossp','--exclude-extension=btree_gist','--exclude-schema=public','--exclude-schema=extensions','--exclude-schema=auth','--exclude-schema=supabase_migrations']);
 const history=await postgresTool('pg_dump',sourceUrl,['--format=custom','--schema=supabase_migrations','--no-owner','--no-privileges']);
 phase='managed_target_roles';targetCluster=await recoveryCluster(atomic?{maxConnections:60,maxLocksPerTransaction:64}:{});const targetUrl=await targetCluster.database();target=await connect(targetUrl);
 if(atomic)assert.deepEqual((await target.query("SELECT current_setting('max_connections') AS connections,current_setting('max_locks_per_transaction') AS locks,current_setting('max_prepared_transactions') AS prepared")).rows[0],{connections:'60',locks:'64',prepared:'0'});
 if(full)await installProviderSchema(target,targetUrl);
 const retainedOwner=randomUUID(),retainedFactor=randomUUID();await target.query("INSERT INTO auth.users(id,email,aud,role) VALUES($1,'retained-owner@example.invalid','authenticated','authenticated')",[retainedOwner]);
 await target.query("INSERT INTO auth.mfa_factors(id,user_id,factor_type,status,secret,created_at,updated_at) VALUES($1,$2,'totp','verified',$3,clock_timestamp(),clock_timestamp())",[retainedFactor,retainedOwner,new Secret({size:20}).base32]);
 const retainedOwnerDigest=async()=>(await target.query("SELECT encode(sha256(convert_to(row_to_json(u)::text||'|'||(SELECT row_to_json(f)::text FROM auth.mfa_factors f WHERE f.id=$2),'UTF8')),'hex') AS sha256 FROM auth.users u WHERE id=$1",[retainedOwner,retainedFactor])).rows[0]?.sha256;
 const originalOwnerDigest=await retainedOwnerDigest();assert.match(originalOwnerDigest,/^[a-f0-9]{64}$/);
 const login=atomic?'postgres':'managed_baseline_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
 if(atomic){
  // Use the provider image's actual nonsuperuser privileged administrator,
  // matching the independently observed hosted role and four grantable columns.
  // An arbitrary CREATEROLE login cannot create a policy on provider-owned Auth.
  const boundary=(await target.query("SELECT NOT rolsuper AND rolinherit AND rolcreaterole AND rolcreatedb AND rolbypassrls AND pg_has_role(rolname,'supabase_privileged_role','MEMBER') AS exact FROM pg_roles WHERE rolname='postgres'")).rows[0];assert.equal(boundary.exact,true);
  await target.query(`ALTER ROLE postgres PASSWORD '${password}'`);
  await target.query('GRANT SELECT(id,user_id,not_after,aal) ON auth.sessions TO postgres WITH GRANT OPTION');
  if(currentClosingExport173){await target.query('GRANT SELECT(factor_id) ON auth.sessions TO postgres WITH GRANT OPTION');await target.query('GRANT SELECT(id,user_id,status,factor_type) ON auth.mfa_factors TO postgres WITH GRANT OPTION');}
 }else await target.query(`CREATE ROLE "${login}" LOGIN INHERIT NOSUPERUSER CREATEDB CREATEROLE NOREPLICATION BYPASSRLS PASSWORD '${password}'`);
 await target.query(`ALTER DATABASE "${new URL(targetUrl).pathname.slice(1)}" OWNER TO "${login}"`);
 const parentUrl=new URL(targetUrl);parentUrl.username=login;parentUrl.password=password;const parent=await connect(parentUrl.toString());
 // Match the selected provider administrator's independently verified read-role authority.
 await target.query(`GRANT pg_read_all_data TO "${login}" WITH ADMIN TRUE,INHERIT TRUE,SET TRUE`);
 if(full){await parent.query('CREATE SCHEMA extensions');await parent.query('CREATE EXTENSION btree_gist WITH SCHEMA extensions');await target.query(`GRANT USAGE ON SCHEMA auth TO "${login}"`);}
 let membership=0;
 if(!atomic){
 const installer='baseline_installer_'+randomBytes(8).toString('hex'),installerPassword=randomBytes(32).toString('hex');
 await parent.query("SET createrole_self_grant='set, inherit'");
 await parent.query(`CREATE ROLE "${installer}" LOGIN INHERIT NOSUPERUSER NOCREATEDB CREATEROLE NOREPLICATION BYPASSRLS PASSWORD '${installerPassword}'`);
 await parent.query(`GRANT CREATE ON DATABASE "${new URL(targetUrl).pathname.slice(1)}" TO "${installer}"`);
 const managedUrl=new URL(targetUrl);managedUrl.username=installer;managedUrl.password=installerPassword;managed=await connect(managedUrl.toString());
 // Install-only access is explicit and removed before comparing the closed
 // role/namespace/default-privilege boundary. Runtime roles receive no grants.
 await managed.query("SET createrole_self_grant='set, inherit'");
 for(const row of roleRows){assert.match(row.rolname,/^crest_[a-z_]+$/);assert(!row.rolbypassrls||row.rolname==='crest_backup_reader');await managed.query(`CREATE ROLE "${row.rolname}" NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION ${row.rolbypassrls?'BYPASSRLS':'NOBYPASSRLS'}`);}
 installerPrivileges=(await managed.query("SELECT pg_has_role(current_user,'crest_schema_owner','USAGE') AS inherits_schema_owner,pg_has_role(current_user,'crest_schema_owner','SET') AS can_assume_schema_owner,(SELECT rolinherit FROM pg_roles WHERE rolname=current_user) AS inherits_memberships")).rows[0];
 if(full){
  await parent.query(`GRANT USAGE ON SCHEMA extensions TO "${installer}"`);
  const users=(await source.query("SELECT rolname FROM pg_roles WHERE rolname=ANY($1) AND has_schema_privilege(oid,'extensions','USAGE')",[roles])).rows;
  for(const row of users){assert.match(row.rolname,/^crest_[a-z_]+$/);await parent.query(`GRANT USAGE ON SCHEMA extensions TO "${row.rolname}"`);}
 }
 let temporaryCreates=[];
 if(full){
  const namespaces=(await source.query("SELECT n.nspname,r.rolname AS owner FROM pg_namespace n JOIN pg_roles r ON r.oid=n.nspowner WHERE n.nspname IN ('crest','crest_private','crest_commands') ORDER BY n.nspname")).rows;
  for(const row of namespaces){assert(['crest','crest_private','crest_commands'].includes(row.nspname));assert.match(row.owner,/^crest_[a-z_]+$/);await managed.query(`CREATE SCHEMA "${row.nspname}" AUTHORIZATION "${row.owner}"`);}
  temporaryCreates=(await source.query(`WITH owners AS (
   SELECT n.nspname,r.rolname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner
   UNION SELECT n.nspname,r.rolname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_roles r ON r.oid=c.relowner
   UNION SELECT n.nspname,r.rolname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace JOIN pg_roles r ON r.oid=t.typowner)
   SELECT nspname,rolname FROM owners WHERE nspname IN ('crest','crest_private','crest_commands') AND NOT has_schema_privilege(rolname,nspname,'CREATE') ORDER BY nspname,rolname`)).rows;
  for(const row of temporaryCreates){assert(['crest','crest_private','crest_commands'].includes(row.nspname));assert.match(row.rolname,/^crest_[a-z_]+$/);await managed.query(`GRANT CREATE ON SCHEMA "${row.nspname}" TO "${row.rolname}"`);}
 }
 phase='restore_application';await restore(full?parentUrl.toString():managedUrl.toString(),application);
 for(const row of temporaryCreates)await managed.query(`REVOKE CREATE ON SCHEMA "${row.nspname}" FROM "${row.rolname}"`);
 phase='restore_application_privileges';await restore(full?parentUrl.toString():managedUrl.toString(),application,false,true);
 phase='restore_original_cli_history';await restore(parentUrl.toString(),history,true);
 phase='close_administrator_memberships';
 await managed.end();
 if(full)await parent.query(`REVOKE USAGE ON SCHEMA extensions FROM "${installer}"`);
 await parent.query(`REVOKE CREATE ON DATABASE "${new URL(targetUrl).pathname.slice(1)}" FROM "${installer}"`);
 await parent.query(`DROP ROLE "${installer}"`);
 membership=(await target.query('SELECT count(*)::integer AS count FROM pg_auth_members WHERE roleid IN (SELECT oid FROM pg_roles WHERE rolname=ANY($1)) OR member IN (SELECT oid FROM pg_roles WHERE rolname=ANY($1))',[roles])).rows[0].count;
 phase='verify_closed_memberships_before_backup_grant';assert.equal(membership,0);
 await parent.query('GRANT pg_read_all_data TO crest_backup_reader WITH ADMIN FALSE,INHERIT TRUE,SET FALSE');
 const approved=(await target.query("SELECT count(*)::integer AS count FROM pg_auth_members WHERE member='crest_backup_reader'::regrole AND roleid='pg_read_all_data'::regrole AND NOT admin_option AND inherit_option AND NOT set_option")).rows[0].count;assert.equal(approved,1);
 }else{
  const pins=JSON.parse(await readFile('release/toolchain.json','utf8'));
  const tool=async(command,args,bytes,mount=[])=>new Promise((ok,no)=>{const child=execFile('docker',['run','--pull=never','--rm','--interactive',...(process.platform==='win32'?[]:['--network','host']),...mount,...(command==='psql'?['--env','PGPASSWORD']:[]),pins.testDatabaseImage,command,...args],{env:{...process.env,PGPASSWORD:password},encoding:'utf8',timeout:120000,maxBuffer:67108864,windowsHide:true},(error,out,err)=>{if(error){void writeFile(join(directory,phase+'-tool-error.txt'),err,{flag:'wx',mode:0o600}).catch(()=>{});restoreDiagnostic={atomicTool:command,sqlState:err.match(/(?:ERROR|FATAL):\s+([A-Z0-9]{5})\b/)?.[1]??null,scriptLine:err.match(/<stdin>:(\d+):/)?.[1]??null,permissionDenied:/42501/.test(err),duplicateObject:/42710/.test(err),missingObject:/42704|42P01/.test(err),divisionByZero:/22012/.test(err),dependency:/2BP01/.test(err)};no(Error('ATOMIC_INSTALL_TOOL_REVIEW_REQUIRED'));}else ok(out);});child.stdin.on('error',()=>{});child.stdin.end(bytes);});
  const sql=async(bytes,kind)=>{
   let selection=[],mount=[];
   if(kind!=='history'){const listing=await tool('pg_restore',['--list'],bytes),selected=managedInstallArchiveSelection(listing,kind,migrationIdentity.length),path=join(directory,'atomic-'+kind+'-list.txt');await writeFile(path,selected,{flag:'wx',mode:0o600});mount=['--mount','type=bind,source='+path+',target=/selection.txt,readonly'];selection=['--use-list=/selection.txt'];}
   return tool('pg_restore',['--file=-',...selection,...(kind==='history'?['--no-owner','--no-privileges']:kind==='application'?['--no-privileges']:[])],bytes,mount);
  };
  const namespaceRows=(await source.query("SELECT n.nspname AS name,r.rolname AS owner FROM pg_namespace n JOIN pg_roles r ON r.oid=n.nspowner WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY n.nspname")).rows;
  const createRows=(await source.query(`WITH owners AS (
   SELECT n.nspname,r.rolname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner
   UNION SELECT n.nspname,r.rolname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_roles r ON r.oid=c.relowner
   UNION SELECT n.nspname,r.rolname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace JOIN pg_roles r ON r.oid=t.typowner)
   SELECT nspname AS schema,rolname AS role FROM owners WHERE nspname IN('crest','crest_private','crest_commands') AND NOT has_schema_privilege(rolname,nspname,'CREATE') ORDER BY nspname,rolname`)).rows;
  const extensionRows=(await source.query("SELECT rolname FROM pg_roles WHERE rolname=ANY($1) AND has_schema_privilege(oid,'extensions','USAGE') ORDER BY rolname",[roles])).rows;
  phase='compile_atomic_install';const compilerInput={database:new URL(targetUrl).pathname.slice(1),roles:roleRows.map(row=>({name:row.rolname,bypassRls:row.rolbypassrls})),namespaces:namespaceRows,temporaryCreates:createRows,extensionUsers:extensionRows.map(row=>row.rolname),applicationSql:await sql(application,'application'),privilegesSql:await sql(application,'privileges'),historySql:await sql(history,'history')};
  const compiled=prepare176?await prepare176(compilerInput,{application,history,directory,backupInventoryJson:JSON.stringify(sourceBackupProof),emptyBusinessCount:(await source.query('SELECT count(*)::integer AS count FROM crest.businesses')).rows[0].count,historyRowsSha256:hash(JSON.stringify((await source.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows))}):compileManagedInstallScript(compilerInput);
  if('restoredSourceInventoryJson' in compiled){assert(install176);assert.equal(typeof compiled.restoredSourceInventoryJson,'string');restoredSourceInventoryJson=compiled.restoredSourceInventoryJson;}
  await writeFile(join(directory,'atomic-program.sql'),compiled.script,{flag:'wx',mode:0o600});await writeFile(join(directory,'application.dump'),application,{flag:'wx',mode:0o600});await writeFile(join(directory,'history.dump'),history,{flag:'wx',mode:0o600});
  const args=[...managedInstallPsqlArguments,'--host',process.platform==='win32'?'host.docker.internal':parentUrl.hostname,'--port',parentUrl.port,'--username',login,'--dbname',parentUrl.pathname.slice(1)];
  phase='atomic_late_failure_rollback';await assert.rejects(tool('psql',args,compiled.script+'\nSELECT 1/0;\n'));assert.equal(restoreDiagnostic.divisionByZero,true);restoreDiagnostic=null;
  assert.equal((await target.query("SELECT count(*)::integer AS count FROM pg_roles WHERE rolname LIKE 'crest\\_%' ESCAPE '\\' OR rolname=$1",[compiled.installerRole])).rows[0].count,0);
  assert.equal((await target.query("SELECT count(*)::integer AS count FROM pg_namespace WHERE nspname IN('crest','crest_private','crest_commands','supabase_migrations')")).rows[0].count,0);
  assert.equal((await target.query("SELECT count(*)::integer AS count FROM pg_policies WHERE schemaname='auth' AND policyname IN('crest_auth_reader_sessions','crest_native_export_factor_reader')")).rows[0].count,0);assert.equal(await retainedOwnerDigest(),originalOwnerDigest);
  phase='atomic_successful_install';if(install176){const client=await connect(parentUrl.toString());await install176(Object.freeze({client,database:compilerInput.database,scriptSha256:compiled.sha256,executeProgram:()=>tool('psql',args,compiled.script)}));}else await tool('psql',args,compiled.script);
  assert.equal((await target.query('SELECT count(*)::integer AS count FROM pg_roles WHERE rolname=$1',[compiled.installerRole])).rows[0].count,0);
 }
 const defaultSql="SELECT r.rolname,n.nspname,d.defaclobjtype,d.defaclacl::text AS acl FROM pg_default_acl d JOIN pg_roles r ON r.oid=d.defaclrole LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace WHERE r.rolname LIKE 'crest%' ORDER BY r.rolname,n.nspname,d.defaclobjtype";
 phase='verify_global_defaults';const defaults=(await source.query(defaultSql)).rows;assert(defaults.length>0);assert.deepEqual((await target.query(defaultSql)).rows,defaults);
 const historySql='SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version';
 phase='verify_original_cli_history';assert.deepEqual((await source.query(historySql)).rows,(await target.query(historySql)).rows);
 const namespaceSql="SELECT nspname,r.rolname AS owner,nspacl::text AS acl FROM pg_namespace n JOIN pg_roles r ON r.oid=n.nspowner WHERE nspname LIKE 'crest%' ORDER BY nspname";
 phase='verify_namespace_ownership';assert.deepEqual((await source.query(namespaceSql)).rows,(await target.query(namespaceSql)).rows);
 if(candidate){
  if(!atomic){
  phase='restore_provider_application_bridge';
  await target.query('GRANT SELECT(id,user_id,not_after,aal) ON auth.sessions TO crest_auth_reader');
  await target.query('CREATE POLICY crest_auth_reader_sessions ON auth.sessions FOR SELECT TO crest_auth_reader USING(true)');
  }
  phase='restored_provider_boundary';targetProviderProof=await checkBoundProviderReader(target,targetUrl,atomic?parent:target);
  await writeFile(join(directory,'candidate-restored-provider-checks.json'),JSON.stringify(targetProviderProof,null,2)+'\n');
 }
 phase='current_restored_backup_reader';targetBackupProof=await checkReader(target,targetUrl,migrationIdentity);
 // Application-only baseline keeps the target provider account intact. The
 // original CLI ledger is owned by each independently verified database owner.
 const appTables=(proof)=>proof.tables.filter(row=>['crest','crest_private','supabase_migrations'].includes(row.schema)).map(row=>{
  if(row.schema==='supabase_migrations'&&row.name==='schema_migrations'){
   assert.equal(row.owner,proof.databaseOwner);return {...row,owner:'verified_database_owner'};
  }return row;
 });
 phase='current_restored_application_inventory';
 // A retained baseline can originate in a different disposable source. Preserve
 // every structural/count assertion, then compare all fingerprints with that
 // original source instead of a new source's random bootstrap identifiers.
 const expectedInventory=restoredSourceInventoryJson===null?sourceBackupProof:JSON.parse(restoredSourceInventoryJson);
 if(restoredSourceInventoryJson!==null){const structure=proof=>appTables(proof).map(({rowMultisetSha256,...row})=>{assert.match(rowMultisetSha256,/^[a-f0-9]{64}$/);return row;});assert.deepEqual(structure(expectedInventory),structure(sourceBackupProof));}
 assert.deepEqual(appTables(targetBackupProof),appTables(expectedInventory));
 assert.equal(await retainedOwnerDigest(),originalOwnerDigest);
 let catalogProof;
 if(full){
  phase='source_registered_catalog';const sourceCatalog=await catalogs(sourceUrl,'source');if(!candidate){assert.equal(sourceCatalog.routines.sha256,ownerWorkspace167SourceProfile.routineSha256);assert.equal(sourceCatalog.schema.sha256,ownerWorkspace167SourceProfile.schemaSha256);}
  phase='target_registered_catalog';catalogProof=await catalogs(targetUrl,'target');
  if(!isDeepStrictEqual(catalogProof,sourceCatalog)){
   const a=JSON.parse(await readFile(join(directory,'source-catalog-rows.json'),'utf8')),b=JSON.parse(await readFile(join(directory,'target-catalog-rows.json'),'utf8'));
   catalogDifference={routineCountSource:a.routines?.length,routineCountTarget:b.routines?.length,schemaCountSource:a.schema?.length,schemaCountTarget:b.schema?.length,firstRoutineDifference:a.routines?.flatMap((row,index)=>isDeepStrictEqual(row,b.routines?.[index])?[]:[{schema:row.schema,name:row.name,changedFields:Object.keys(row).filter(key=>!isDeepStrictEqual(row[key],b.routines?.[index]?.[key]))}]).slice(0,5),firstSchemaDifference:a.schema?.flatMap((row,index)=>isDeepStrictEqual(row,b.schema?.[index])?[]:[{kind:row.kind,name:row.name,changedFields:Object.keys(row.definition??{}).filter(key=>!isDeepStrictEqual(row.definition[key],b.schema?.[index]?.definition?.[key]))}]).slice(0,5)};
  }
  assert.deepEqual(catalogProof,sourceCatalog);
 }
 const proof={schemaVersion:registry.migrations.length,candidateNotRegistered:candidate,disposableDatabasesOnly:true,originalMigrationBytesUnchanged:true,pinnedCliCreatedSourceHistory:true,restoredHistoryExact:true,globalDefaultPrivilegesExact:true,namespaceOwnersAndGrantsExact:true,closedRoleMemberships:membership,managedAdministratorSuperuser:false,hostedDatabaseChanged:false,productionReady:false,full167SchemaProven:full&&!candidate,candidate168SchemaProven:false,candidate169SchemaProven:true,predefinedBackupReadMemberships:1,restrictedBackupReaderProven:true,wholeDatabaseReadProven:true,applicationTableInventoryExact:true,providerAuthFixturePreserved:true,verifiedLedgerOwnerMapping:true,providerAuthBridgeProven:!!sourceProviderProof&&!!targetProviderProof,atomicInstallationProven:atomic,lateFailureRollsBackRolesSchemaHistoryAndPolicy:atomic,...catalogProof?{routines:catalogProof.routines.routineCount,schemaObjects:catalogProof.schema.objectCount}: {}};
 const result={...proof,...(currentPeriodClosing171?{candidate171SchemaProven:true}:{}),...(currentBusinessExport170?{candidateNotRegistered:false,candidate170SchemaProven:true,releaseAccepted:false}:{}),...(atomic?{providerCapacity:{maxConnections:60,maxLocksPerTransaction:64,maxPreparedTransactions:0}}:{}),providerMfaFixturePreserved:true,...(currentClosingExport173?{candidate173SchemaProven:true,candidateNotRegistered:!currentClosingExport173SourceProfile.registered}:{}),...(currentPeriodClosing172?{candidate172SchemaProven:true,candidateNotRegistered:!currentPeriodClosing172SourceProfile.registered}:{}),...(currentClosingExport173?{candidateNotRegistered:!currentClosingExport173SourceProfile.registered}:{})};
 if(currentUnclassified174)Object.assign(result,{candidate174SchemaProven:true,candidateNotRegistered:!unclassified174SourceProfile.registered});
 if(currentAccounting175)Object.assign(result,{candidate175SchemaProven:true,candidateNotRegistered:!currentAccounting175SourceProfile.registered});
 if(operations178)Object.assign(result,{operations178SchemaProven:true});
 if(checkedReports179)Object.assign(result,{checkedReports179SchemaProven:true});
   if(fieldService180)Object.assign(result,{fieldService180SchemaProven:true});
   if(reviewedBooks181)Object.assign(result,{reviewedBooks181SchemaProven:true});
   if(physicalMoney182)Object.assign(result,{physicalMoney182SchemaProven:true});
   if(settlementClose183)Object.assign(result,{settlementClose183SchemaProven:true});
   if(statementCsv184)Object.assign(result,{statementCsv184SchemaProven:true});
 if(ownerOperations177)Object.assign(result,{ownerOperations177SchemaProven:true,candidateNotRegistered:false});
 else if(resolutionReference176)Object.assign(result,{candidate176SchemaProven:true,candidateNotRegistered:!resolutionReference176SourceProfile.registered});
 await writeFile(join(directory,'result.json'),JSON.stringify(result,null,2)+'\n');return result;
}catch{
 if(currentDirectory)await writeFile(join(currentDirectory,'failure.json'),JSON.stringify({phase,restoreDiagnostic,installerPrivileges,catalogDifference})+'\n');
 // Tool output and generated credentials stay private; report only the phase.
 throw new Error('MANAGED_BASELINE_REHEARSAL_FAILED:'+phase);
}
finally{for(const c of clients.reverse())await c.end().catch(()=>{});await targetCluster?.close();await sourceCluster?.close();}

}
