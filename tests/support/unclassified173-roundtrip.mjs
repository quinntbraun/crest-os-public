import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {mkdir,writeFile} from 'node:fs/promises';
import {inventory,postgresTool} from './recovery-drill.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
import {normalizeUnclassified173SchemaPresentation} from '../../src/tooling/unclassified173-schema-normalization.ts';
import {unclassified173RecoveryInventory as sources} from '../../src/tooling/unclassified173-recovery-inventory.ts';
import {unclassifiedSourceAdditions} from '../../src/bookkeeping/unclassified-source-columns.ts';
import {currentPeriodClosing172History} from '../../src/tooling/current-period-closing172-identity.ts';
import {unclassified174History} from '../../src/tooling/unclassified174-identity.ts';
import {currentAccounting175History} from '../../src/tooling/current-accounting175-identity.ts';
import {resolutionReference176History} from '../../src/tooling/resolution-reference176-identity.ts';

const digest=value=>createHash('sha256').update(value).digest('hex');
const quote=value=>'"'+value.replaceAll('"','""')+'"';

export async function verifyUnclassified173RoundTrip({sandbox,target,successor174=false,currentAccounting175=false,resolutionReference176=false,afterRestore}){
 assert.equal(typeof successor174,'boolean');
 assert.equal(typeof currentAccounting175,'boolean');assert.equal(typeof resolutionReference176,'boolean');assert([successor174,currentAccounting175,resolutionReference176].filter(Boolean).length<=1);
 assert(afterRestore===undefined||typeof afterRestore==='function');
 let phase='source';
 async function observe(url,createDump){
  const client=await sandbox.connect(url);let rawSchema;
  const query=client.query.bind(client);
  client.query=async(...args)=>{const result=await query(...args);if(String(args[0]).startsWith('WITH namespaces AS'))rawSchema=structuredClone(result.rows);return result;};
  return (await withRecoveryBackupLease(client,randomUUID(),AbortSignal.timeout(120000),lease=>lease.capture(async(snapshot,signal)=>{
   phase='observe_history';const history=(await snapshot.query('SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
   assert.equal(resolutionReference176?resolutionReference176History(history):currentAccounting175?currentAccounting175History(history):successor174?unclassified174History(history):currentPeriodClosing172History(history),true);assert.equal(sources.length,252);
   phase='observe_sources';const actual=(await snapshot.query("SELECT n.nspname||'.'||c.relname AS source FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('crest','crest_private') AND c.relkind IN('r','p') ORDER BY (n.nspname||'.'||c.relname) COLLATE \"C\"")).rows.map(row=>row.source);
   assert.deepEqual(actual,sources.map(row=>row.source));
   phase='observe_source_rows';const fingerprints=[];let totalRows=0,totalBytes=0;
   for(const source of sources){
    signal.throwIfAborted();
    const columns=(await snapshot.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attname COLLATE "C"',[source.source])).rows.map(row=>row.attname);
    assert.deepEqual(columns,[...source.columns,...source.excluded].sort());
    const projection=source.columns.map(name=>quote(name)+'::text AS '+quote(name)).join(','),relation=source.source.split('.').map(quote).join('.');
    const rows=(await snapshot.query('SELECT '+projection+' FROM ONLY '+relation+' LIMIT 10001')).rows;
    assert(rows.length<=10000);totalRows+=rows.length;assert(totalRows<=100000);
    const strings=rows.map(row=>JSON.stringify(row)).sort();totalBytes+=strings.reduce((count,row)=>count+Buffer.byteLength(row),0);assert(totalBytes<=67108864);
    fingerprints.push({source:source.source,columns:source.columns,excluded:source.excluded,rows:rows.length,sha256:digest(strings.join('\n'))});
   }
   for(const source of unclassifiedSourceAdditions)assert(fingerprints.find(row=>row.source===source.source).rows>0,'Every new source must contain genuinely posted workflow records');
   phase='observe_postings';const events=(await snapshot.query('SELECT business_id,id FROM crest.financial_events ORDER BY business_id,id')).rows;
   assert(events.length>0);for(const event of events){signal.throwIfAborted();await snapshot.query('SELECT crest_private.verify_finance_event_posting($1,$2)',[event.business_id,event.id]);}
   phase='observe_catalog';const routines=await captureRecoveryRoutineCatalog(snapshot,signal),rawCatalog=await captureRecoverySchemaCatalog(snapshot,signal);
   phase='observe_presentation';console.log(JSON.stringify({observedRoutineCount:routines.routineCount,observedRawSchemaObjects:rawSchema.length}));
   const schema=await normalizeUnclassified173SchemaPresentation(snapshot,rawSchema,signal,resolutionReference176?'resolutionReference176':currentAccounting175?'currentAccounting175':successor174?'unclassified174':undefined);
   assert.equal(schema.registeredHistoryVersion,resolutionReference176?176:currentAccounting175?175:successor174?174:172);assert.equal(schema.heldTargetVersion,resolutionReference176?176:currentAccounting175?175:successor174?174:173);
   phase='observe_inventory';const allTables=await inventory(snapshot);
   assert.equal(routines.routineCount,resolutionReference176?2100:currentAccounting175?2087:successor174?2085:2079);assert.equal(schema.objectCount,resolutionReference176?20813:currentAccounting175?20813:successor174?20813:20803);
   if(createDump){phase='observe_presentation_tampering';
    const targetConstraint=rows=>rows.find(row=>row.kind==='constraint'&&row.name.startsWith('crest.unclassified_expense_resolutions.')&&String(row.definition.definition).includes('char_length(description)'));
    const changedLimit=structuredClone(rawSchema);targetConstraint(changedLimit).definition.definition=targetConstraint(changedLimit).definition.definition.replace('500','501');
    await assert.rejects(()=>normalizeUnclassified173SchemaPresentation(snapshot,changedLimit,signal,resolutionReference176?'resolutionReference176':currentAccounting175?'currentAccounting175':successor174?'unclassified174':undefined));
    const changedValidation=structuredClone(rawSchema);targetConstraint(changedValidation).definition.validated=false;
    await assert.rejects(()=>normalizeUnclassified173SchemaPresentation(snapshot,changedValidation,signal,resolutionReference176?'resolutionReference176':currentAccounting175?'currentAccounting175':successor174?'unclassified174':undefined));
    const changedPolicy=structuredClone(rawSchema),policy=changedPolicy.find(row=>row.kind==='policy'&&row.name.startsWith('crest_private.audit_events.unclassified_outflow_retire_audit_ap'));
    assert(policy);policy.definition.roles=['crest_web'];await assert.rejects(()=>normalizeUnclassified173SchemaPresentation(snapshot,changedPolicy,signal,resolutionReference176?'resolutionReference176':currentAccounting175?'currentAccounting175':successor174?'unclassified174':undefined));
    const duplicate=structuredClone(rawSchema);duplicate[duplicate.length-1]=structuredClone(targetConstraint(duplicate));
    await assert.rejects(()=>normalizeUnclassified173SchemaPresentation(snapshot,duplicate,signal,resolutionReference176?'resolutionReference176':currentAccounting175?'currentAccounting175':successor174?'unclassified174':undefined));
    const unrelatedGrant=structuredClone(rawSchema),accountPolicy=unrelatedGrant.find(row=>row.kind==='policy'&&row.name.startsWith('crest.accounts.'));assert(accountPolicy);assert.notDeepEqual(accountPolicy.definition.roles,['PUBLIC']);accountPolicy.definition.roles=['PUBLIC'];
    assert.notEqual((await normalizeUnclassified173SchemaPresentation(snapshot,unrelatedGrant,signal,resolutionReference176?'resolutionReference176':currentAccounting175?'currentAccounting175':successor174?'unclassified174':undefined)).sha256,schema.sha256,'Unrelated permissions must remain compared');
   }
   const dump=createDump?await postgresTool('pg_dump',url,['--format=custom','--no-tablespaces','--snapshot',snapshot.id]):null;
   return {history,fingerprints,routines,schema,rawCatalog,rawSchema,allTables,dump,eventCount:events.length};
  }))).value;
 }
 try{
  const before=await observe(target,true);phase='restore';const destination=await sandbox.database();
  await postgresTool('pg_restore',destination,['--clean','--if-exists','--exit-on-error','--single-transaction'],before.dump);
  phase='compare';const after=await observe(destination,false);
  const comparisons=Object.fromEntries(['history','fingerprints','routines','schema','allTables','eventCount'].map(key=>[key,isDeepStrictEqual(after[key],before[key])]));
  const multiset=rows=>{const result=new Map();for(const row of rows){const key=JSON.stringify(row);result.set(key,(result.get(key)??0)+1);}return result;};
  const left=multiset(before.rawSchema),right=multiset(after.rawSchema),removed=[],added=[];
  for(const [row,count]of left)for(let i=right.get(row)??0;i<count;i++)removed.push(JSON.parse(row));
  for(const [row,count]of right)for(let i=left.get(row)??0;i<count;i++)added.push(JSON.parse(row));
  const evidenceDirectory='.local/unclassified173-restore-comparison-'+randomUUID();await mkdir(evidenceDirectory,{mode:0o700});await writeFile(evidenceDirectory+'/result.json',JSON.stringify({comparisons,beforeSchema:before.schema,restoredSchema:after.schema,rawSchemaDifferences:{removed,added}},null,2)+'\n',{flag:'wx',mode:0o600});console.log(JSON.stringify({evidenceDirectory,comparisons}));
  for(const key of Object.keys(comparisons)){phase='compare_'+key;assert.deepEqual(after[key],before[key],key+' must survive the actual restore');}
  if(afterRestore){phase='additional_restored_checks';await afterRestore(destination);}
  const proof={profile:resolutionReference176?'crest.held-resolution-reference176-populated-roundtrip.v1':currentAccounting175?'crest.held-accounting175-populated-roundtrip.v1':successor174?'crest.held-unclassified174-populated-roundtrip.v1':'crest.held-unclassified173-populated-roundtrip.v1',registeredHistoryVersion:resolutionReference176?176:currentAccounting175?175:successor174?174:172,heldTargetVersion:resolutionReference176?176:currentAccounting175?175:successor174?174:173,declaredSources:252,populatedNewSources:unclassifiedSourceAdditions.length,allDeclaredRowsPreserved:true,allDatabaseTablesPreserved:true,originalMigrationHistoryPreserved:true,routinesOwnersAndGrantsPreserved:true,databaseProtectionsPreserved:true,postedEventsRevalidated:after.eventCount,schema:after.schema,routines:after.routines,beforeRawCatalog:before.rawCatalog,restoredRawCatalog:after.rawCatalog,sameDatabaseCluster:true,closedRoleRecreationVerified:false,independentHostVerified:false,registered:false,normalRecoveryAdmission:false,completeBackup:false,productionActivation:false};
  const directory=(resolutionReference176?'.local/resolution-reference176-roundtrip-':currentAccounting175?'.local/accounting175-roundtrip-':successor174?'.local/unclassified174-roundtrip-':'.local/unclassified173-roundtrip-')+randomUUID();await mkdir(directory,{mode:0o700});await writeFile(directory+'/result.json',JSON.stringify(proof,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(JSON.stringify({directory,...proof}));return proof;
 }catch(error){console.error(JSON.stringify({unclassified173RoundtripPhase:phase,errorName:error.name,assertionOperator:error.operator??null,actualNumber:typeof error.actual==='number'?error.actual:null,expectedNumber:typeof error.expected==='number'?error.expected:null,code:/^[A-Z0-9]{5}$/.test(error.code??'')?error.code:null,sourceFrames:[...String(error.stack??'').matchAll(/([a-z0-9-]+\.(?:mjs|ts)):(\d+):(\d+)/g)].map(match=>({file:match[1],line:Number(match[2]),column:Number(match[3])}))}));throw error;}
}
