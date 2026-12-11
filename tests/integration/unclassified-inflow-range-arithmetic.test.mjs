import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {assembleUnclassifiedInflow} from '../../scripts/assemble-unclassified-inflow.mjs';

assert.equal(process.env.CREST_ENV,'test');
test('held P35 range arithmetic preserves exact root portions under PostgreSQL with no posting authority',{timeout:180000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);await sandbox.applyHeldSql(admin,(await assembleUnclassifiedInflow()).sql);
  const sql=await readFile(new URL('../../planning/proposals/unclassified_inflow_ranges.sql',import.meta.url),'utf8'),signature='crest_private.unclassified_inflow_ranges(bigint,jsonb)';
  await assert.rejects(sandbox.applyHeldSql(admin,sql+"\nDO $abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='INFLOW_RANGE_ROLLBACK';END $abort$;"),{code:'P0001',message:'INFLOW_RANGE_ROLLBACK'});
  assert.equal((await admin.query('SELECT to_regprocedure($1) IS NULL AS absent',[signature])).rows[0].absent,true);
  await sandbox.applyHeldSql(admin,sql);
  for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);
  assert.deepEqual((await admin.query("SELECT pg_get_userbyid(proowner) AS owner,prosecdef AS definer,provolatile AS volatility FROM pg_proc WHERE oid=$1::regprocedure",[signature])).rows[0],{owner:'crest_finance_integrity_owner',definer:false,volatility:'i'});
  await admin.query('SET ROLE crest_finance_account_owner');let checks=0;
  const ranges=async(root,value)=>(await admin.query('SELECT crest_private.unclassified_inflow_ranges($1::bigint,$2::jsonb)::text AS ranges',[root,JSON.stringify(value)])).rows[0].ranges;
  assert.equal(await ranges('1000',[]),'{}');checks++;
  const available=[{offsetCents:'0',cents:'100'},{offsetCents:'200',cents:'300'}];assert.equal(await ranges('1000',available),'{[0,100),[200,500)}');checks++;
  assert.equal(await ranges('1000',[{offsetCents:'0',cents:'100'},{offsetCents:'100',cents:'100'}]),'{[0,200)}');checks++;
  assert.equal(await ranges('9223372036854775807',[{offsetCents:'9223372036854775806',cents:'1'}]),'{[9223372036854775806,9223372036854775807)}');checks++;
  const inside=(await admin.query('SELECT crest_private.unclassified_inflow_ranges($1,$2::jsonb) <@ crest_private.unclassified_inflow_ranges($1,$3::jsonb) AS valid',['1000',JSON.stringify([{offsetCents:'0',cents:'50'},{offsetCents:'300',cents:'100'}]),JSON.stringify(available)])).rows[0].valid;assert.equal(inside,true);checks++;
  const outside=(await admin.query('SELECT crest_private.unclassified_inflow_ranges($1,$2::jsonb) <@ crest_private.unclassified_inflow_ranges($1,$3::jsonb) AS valid',['1000',JSON.stringify([{offsetCents:'50',cents:'200'}]),JSON.stringify(available)])).rows[0].valid;assert.equal(outside,false);checks++;
  const invalid=[['0',[]],['1000',null],['1000',{}],['1000',[null]],['1000',[{offsetCents:'0',cents:'1',extra:true}]],['1000',[{offsetCents:0,cents:'1'}]],['1000',[{offsetCents:'0',cents:'0'}]],['1000',[{offsetCents:'0',cents:'1.0'}]],['1000',[{offsetCents:'0',cents:'1e2'}]],['1000',[{offsetCents:'-1',cents:'1'}]],['1000',[{offsetCents:'999',cents:'2'}]],['1000',[{offsetCents:'0',cents:'100'},{offsetCents:'50',cents:'100'}]],['1000',[{offsetCents:'100',cents:'50'},{offsetCents:'0',cents:'50'}]],['9223372036854775807',[{offsetCents:'9223372036854775807',cents:'1'}]]];
  for(const [root,value]of invalid){await assert.rejects(ranges(root,value),{code:'23514',message:'UNCLASSIFIED_INFLOW_RANGES_REQUIRED'});checks++;}
  const fragmented=Array.from({length:5000},(_,position)=>({offsetCents:String(position*2),cents:'1'})),started=performance.now();
  const capacity=(await admin.query('SELECT count(*)::int AS portions,sum(upper(part)-lower(part))::text AS cents FROM unnest(crest_private.unclassified_inflow_ranges($1::bigint,$2::jsonb)) part',['10000',JSON.stringify(fragmented)])).rows[0];
  assert.deepEqual(capacity,{portions:5000,cents:'5000'});checks++;const fragmentedMilliseconds=Math.round(performance.now()-started);
  await admin.query('RESET ROLE');
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.financial_events')).rows[0].n,0);assert.equal((await admin.query('SELECT count(*)::int AS n FROM supabase_migrations.schema_migrations')).rows[0].n,173);
  console.log(JSON.stringify({nativeRangeChecks:checks,maximumInt64Preserved:true,invalidPortionsRefused:true,fragmentedPortions:5000,fragmentedMilliseconds,normalRoleExecutionDenied:true,definer:false,rollbackVerified:true,pureRangeArithmeticOnly:true,actualReturnPosting:false,normalRuntimeEnabled:false,completeBackup:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
