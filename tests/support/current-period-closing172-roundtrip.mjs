import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {writeFile,mkdir} from 'node:fs/promises';
import {inventory,postgresTool} from './recovery-drill.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {periodClosing168RecoveryInventory as sources} from '../../src/tooling/period-closing168-recovery-inventory.ts';
import {normalizeHeld172SchemaPresentation,normalizeCurrentClosing173SchemaPresentation} from '../../src/tooling/current172-schema-normalization.ts';
import {exerciseMinimalCleanClose168} from './period-close-clean168.mjs';
const digest=value=>createHash('sha256').update(value).digest('hex');
const quote=value=>'"'+value.replaceAll('"','""')+'"';
export async function verifyHeld172RoundTrip({sandbox,target,currentClosing173=false}){
 assert.equal(typeof currentClosing173,'boolean');const version=currentClosing173?173:172,normalizer=currentClosing173?normalizeCurrentClosing173SchemaPresentation:normalizeHeld172SchemaPresentation;
 let stage='source';
 async function observe(url,createDump){
  const client=await sandbox.connect(url);let rawSchema;
  const query=client.query.bind(client);client.query=async(...args)=>{const result=await query(...args);if(String(args[0]).startsWith('WITH namespaces AS'))rawSchema=structuredClone(result.rows);return result;};
  return (await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>{
   const history=(await snapshot.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
   assert.equal(history.length,version);assert.equal(history.at(-1).name,currentClosing173?'current_closing_private_exports':'period_closing_runtime_permissions');
   const actual=(await snapshot.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);
   assert.equal(sources.length,243);assert.deepEqual(actual,sources.map(row=>row.source));
   const fingerprints=[];let totalRows=0,totalBytes=0;
   for(const source of sources){
    signal.throwIfAborted();const columns=(await snapshot.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attname COLLATE "C"',[source.source])).rows.map(row=>row.attname);
    assert.deepEqual(columns,[...source.columns,...source.excluded].sort());
    const projection=source.columns.map(name=>quote(name)+'::text AS '+quote(name)).join(','),relation=source.source.split('.').map(quote).join('.');
    const rows=(await snapshot.query('SELECT '+projection+' FROM ONLY '+relation+' LIMIT 10001')).rows;
    assert(rows.length<=10000);totalRows+=rows.length;assert(totalRows<=100000);
    const strings=rows.map(row=>JSON.stringify(row)).sort();totalBytes+=strings.reduce((n,row)=>n+Buffer.byteLength(row),0);assert(totalBytes<=67108864);
    fingerprints.push({source:source.source,columns:source.columns,excluded:source.excluded,rows:rows.length,sha256:digest(strings.join('\n'))});
   }
   assert(fingerprints.find(row=>row.source==='crest.accounting_period_closes').rows>=2);
   const routines=await captureRecoveryRoutineCatalog(snapshot,signal),rawCatalog=await captureRecoverySchemaCatalog(snapshot,signal),schema=await normalizer(snapshot,rawSchema,signal),allTables=await inventory(snapshot);
   assert.equal(schema.objectCount,currentClosing173?20008:19998);
   if(createDump){
    const changedPolicy=structuredClone(rawSchema);changedPolicy.find(row=>row.kind==='policy'&&row.name==='crest.owner_external_alias_actions.external_alias_append').definition.check='true';
    await assert.rejects(()=>normalizer(snapshot,changedPolicy,signal));
    const changedConstraint=structuredClone(rawSchema),constraint=changedConstraint.find(row=>row.kind==='constraint'&&row.name.startsWith('crest.accounting_period_closes.accounting_period_closes_reason_'));
    constraint.definition.definition=constraint.definition.definition.replace('1000','1001');await assert.rejects(()=>normalizer(snapshot,changedConstraint,signal));
    const changedRoles=structuredClone(rawSchema);changedRoles.find(row=>row.kind==='policy'&&row.name==='crest.owner_external_alias_actions.external_alias_append').definition.roles=['crest_web'];
    assert.notEqual((await normalizer(snapshot,changedRoles,signal)).sha256,schema.sha256,'unrelated grants must remain visible to catalog comparison');
   }
   const dump=createDump?await postgresTool('pg_dump',url,['--format=custom','--no-tablespaces','--snapshot',snapshot.id]):null;
   return {history,fingerprints,routines,schema,rawCatalog,rawSchema,allTables,dump};
  }))).value;
 }
 try{
  const before=await observe(target,true);assert.equal(before.routines.routineCount,currentClosing173?1964:1960);
  stage='restore';const destination=await sandbox.database();await postgresTool('pg_restore',destination,['--clean','--if-exists','--exit-on-error','--single-transaction'],before.dump);
  stage='compare';const after=await observe(destination,false);
  assert.deepEqual(after.history,before.history);assert.deepEqual(after.fingerprints,before.fingerprints);assert.deepEqual(after.allTables,before.allTables);assert.deepEqual(after.routines,before.routines);
  assert.equal(before.schema.sha256,after.schema.sha256,'HELD172_SCHEMA_NORMALIZATION_REQUIRED');
  stage='restored_workflow';const admin=await sandbox.connect(destination),web=await sandbox.connect(destination),finance=await sandbox.connect(destination);await web.query('SET ROLE crest_web');await finance.query('SET ROLE crest_finance_preview');
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")).rows[0].month;
  const restored=await exerciseMinimalCleanClose168({sandbox,target:destination,admin,web,finance,month,postedActivity:true});
  for(const key of ['cleanCloseCommitted','qualifiedCloseCommitted','freshConnectionOriginalRecovered','duplicateSaveReturnsOriginal','twoOriginalClosesRetained','nonzeroPostedActivityCloseProven','reopenRelockProven','lockedSourceCreationAndMoveRefused','refusedSourceCreatesNoOperation','absentCloseRetirementAndIdReuseFenceVerified'])assert.equal(restored[key],true,key);
  const result={sourceSchemaVersion:version,declaredSources:243,allDeclaredRowsPreserved:true,originalMigrationHistoryPreserved:true,allDatabaseTableRowsPreserved:true,routinesPreserved:true,restoredPostedCloseReopenRelockRetirementProven:true,alteredDefinitionsRefused:true,unrelatedGrantsRemainCompared:true,beforeSchema:before.schema,restoredSchema:after.schema,beforeRawSchema:before.rawCatalog,restoredRawSchema:after.rawCatalog,schemaEqual:before.schema.sha256===after.schema.sha256,normalRecoveryAdmission:false,completeBackup:false,productionActivation:false};
  const multiset=rows=>{const counts=new Map();for(const row of rows){const key=JSON.stringify(row);counts.set(key,(counts.get(key)??0)+1);}return counts;};
  const left=multiset(before.rawSchema),right=multiset(after.rawSchema),removed=[],added=[];
  for(const [row,count]of left)for(let n=right.get(row)??0;n<count;n++)removed.push(JSON.parse(row));
  for(const [row,count]of right)for(let n=left.get(row)??0;n<count;n++)added.push(JSON.parse(row));
  const id=randomUUID(),directory='.local/current172-roundtrip-'+id;await mkdir(directory,{mode:0o700});await writeFile(directory+'/result.json',JSON.stringify({...result,rawSchemaDifferences:{removed,added}},null,2)+'\n',{flag:'wx',mode:0o600});

  console.log(JSON.stringify({directory,...result}));
  assert.equal(result.schemaEqual,true,'HELD172_SCHEMA_NORMALIZATION_REQUIRED');
 }catch(error){console.error(JSON.stringify({held172RoundtripStage:stage,code:error.code??null}));throw error;}
}
