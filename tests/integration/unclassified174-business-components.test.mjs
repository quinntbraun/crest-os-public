import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash,randomBytes} from 'node:crypto';
import pg from 'pg';
import {createCandidateUnclassifiedBusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {captureUnclassifiedBusinessExportComponents} from '../../src/security/unclassified-business-export-components.ts';
import {captureHeldOwnerCandidateSource} from '../../src/bookkeeping/held-owner-source.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';

assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);assert.equal(process.env.CREST_TEST_UNCLASSIFIED_FORWARD,undefined);process.env.CREST_TEST_UNCLASSIFIED_FORWARD='174';
const {exerciseUnclassifiedMoneyWorkflow}=await import('../support/unclassified-money-workflow.mjs');
const signature='crest_commands.business_source_page_unclassified(uuid,text,text,text[],integer)';

test('held174 composes all posted business records, security metadata and original inventory through an actual export login',{timeout:300000},async()=>{
 let baseline;
 const permissionsSql="SELECT p.oid::regprocedure::text AS signature,has_function_privilege('crest_finance_preview',p.oid,'EXECUTE') AS allowed FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') ORDER BY p.oid::regprocedure::text COLLATE \"C\"";
 await exerciseUnclassifiedMoneyWorkflow({installed174:true,afterBaseInstalled:async({admin})=>{baseline=new Map((await admin.query(permissionsSql)).rows.map(row=>[row.signature,row.allowed]));},afterWorkflow:async({admin,target,owner,sandbox})=>{
  const permissions=(await admin.query(permissionsSql)).rows;assert.equal(permissions.length,baseline.size);for(const row of permissions){assert(baseline.has(row.signature));if(!baseline.get(row.signature)&&row.allowed)await admin.query('REVOKE EXECUTE ON FUNCTION '+row.signature+' FROM crest_finance_preview');}
  const login='business174_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');
  await admin.query('CREATE ROLE "'+login+'" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD \''+password+'\'');
  await admin.query('GRANT crest_export TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');
  const connection=new URL(target);assert.equal(connection.hostname,'127.0.0.1');assert.match(connection.pathname,/^\/crest_migrate_[a-f0-9]{16}$/);connection.username=login;connection.password=password;
  const history=(await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows;
  const config={connectionString:connection.toString(),environment:'test',businessId:owner.business,appReleaseId:'a'.repeat(40),migrationIdentity:history},collector=createCandidateUnclassifiedBusinessSourceCollector(config);
  const makeClient=()=>new pg.Client({connectionString:connection.toString(),options:'-c role=crest_export'});
  let phase='baseline-denial';
  try{
   assert.equal((await admin.query("SELECT has_function_privilege('crest_export',$1,'EXECUTE') AS allowed",[signature])).rows[0].allowed,false);
   await assert.rejects(collector(AbortSignal.timeout(120000)));
   // This explicit grant exists only in this disposable qualification database.
   await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_export');
   const reader=makeClient();await reader.connect();let expected;
   try{
    await assert.rejects(reader.query('UPDATE crest.customers SET id=id WHERE false'),{code:'42501'});await assert.rejects(reader.query('SET ROLE pg_read_all_data'),{code:'42501'});
    await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');expected=(await captureHeldOwnerCandidateSource('unclassified',owner.business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{})).forRecoveryTools();await reader.query('ROLLBACK');
   }finally{await reader.end();}
   phase='complete-capture';const pending=collector(AbortSignal.timeout(120000));await assert.rejects(collector(AbortSignal.timeout(120000)));const capture=await pending;
   assert.throws(()=>JSON.stringify(capture),{message:'UNCLASSIFIED_BUSINESS_EXPORT_COMPONENTS_PRIVATE'});
   const data=capture.forUnclassifiedBusinessServer(),manifest=JSON.parse(data.manifest);assert.equal(manifest.businessSourceCount,230);assert.equal(manifest.financialHistoryVerified,true);assert.equal(manifest.normalRuntimeAdmission,false);assert.equal(manifest.completeBackup,false);
   assert.equal(data.proof.originals.items,2);assert.equal(data.proof.classifications.classifications,30);assert.equal(data.proof.capital.recognitionEvents,6);assert.equal(data.proof.payables.datedCapacityVerified,true);
   assert.equal(data.proof.eventClosure.events,42);assert.equal(data.proof.eventClosure.lines,84);
   const dictionary=JSON.parse(Buffer.from(data.files['source_dictionary.json']).toString()),escapes=JSON.parse(Buffer.from(data.files['source_escape_map.json']).toString());assert.equal(Object.keys(dictionary).length,230);
   for(const file of manifest.files){assert.equal(data.files[file.name].byteLength,file.bytes);assert.equal(createHash('sha256').update(data.files[file.name]).digest('hex'),file.sha256);}
   for(const source of expected.sources){const name=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(data.files[name]).toString(),source.columns,escapes[name]),source.rows,source.source);}
   for(const name of ['crest_private_actors.csv','crest_private_app_sessions.csv','attachment_inventory.json','neutral_reimport.txt'])assert(data.files[name]);assert.equal(Object.hasOwn(data.files,'neutral_reimport.sql'),false);assert(manifest.providerSources.length>0&&data.originalIndex);
   phase='neutral-reimport';const neutral=await sandbox.connect(await sandbox.database());
   try{await neutral.query(Buffer.from(data.files['neutral_reimport.txt']).toString());for(const source of expected.sources){const rows=(await neutral.query('SELECT * FROM crest_unclassified_candidate_source."'+source.source.replace('.','_')+'"')).rows;rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));assert.deepEqual(rows,source.rows,source.source);}}finally{await neutral.end();}
   phase='damaged-source';const original=(await admin.query('SELECT id,reason FROM crest.unclassified_money_items ORDER BY id LIMIT 1')).rows[0];assert(original);
   const replaceReason=async reason=>{await admin.query('BEGIN');try{await admin.query("SET LOCAL session_replication_role='replica'");await admin.query('UPDATE crest.unclassified_money_items SET reason=$1 WHERE id=$2',[reason,original.id]);await admin.query('COMMIT');}catch(error){await admin.query('ROLLBACK');throw error;}};
   try{await replaceReason('Deliberately corrupted synthetic reason');await assert.rejects(collector(AbortSignal.timeout(120000)));}finally{await replaceReason(original.reason);}
   assert.equal((await collector(AbortSignal.timeout(120000))).forUnclassifiedBusinessServer().proof.originals.items,2);
   phase='unsafe-membership';await admin.query('GRANT crest_export TO "'+login+'" WITH ADMIN TRUE,INHERIT FALSE,SET TRUE');try{await assert.rejects(collector(AbortSignal.timeout(120000)));}finally{await admin.query('GRANT crest_export TO "'+login+'" WITH ADMIN FALSE,INHERIT FALSE,SET TRUE');}
   phase='revoked-page';await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_export');await assert.rejects(collector(AbortSignal.timeout(120000)));
   assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events')).rows[0].count,51);assert.equal((await admin.query('SELECT count(*)::integer AS count FROM pg_stat_activity WHERE usename=$1',[login])).rows[0].count,0);
   console.log(JSON.stringify({businessSources:230,postedEvents:51,newEventsVerified:42,newPostingLinesVerified:84,identitySessionProviderIncluded:true,originalMetadataIncluded:true,exactCsvAndNeutralRows:true,damagedSourceRefused:true,validSourceRecovers:true,unsafeMembershipRefused:true,revokedReadRefused:true,overlapRefused:true,ownedConnectionsClosed:true,normalAdmission:false,completeBackup:false,productionActivation:false}));
  }catch(error){
   console.log(JSON.stringify({unclassifiedBusinessPhase:phase}));
   if(phase==='complete-capture'){
    const diagnostic=makeClient();try{await diagnostic.connect();await diagnostic.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');await captureUnclassifiedBusinessExportComponents(owner.business,config.appReleaseId,async(sql,args)=>(await diagnostic.query(sql,args)).rows,()=>{});}catch(failure){console.log(JSON.stringify({componentStage:failure.stage??null}));}finally{await diagnostic.end().catch(()=>{});}
   }
   throw error;
  }finally{await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_export');await admin.query('DROP ROLE "'+login+'"');}
 }});
});
