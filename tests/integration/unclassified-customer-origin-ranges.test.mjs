import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
import {stageUnclassified173} from '../support/unclassified173-candidate.mjs';
import {assembleUnclassifiedInflow} from '../../scripts/assemble-unclassified-inflow.mjs';
import {mapUnclassifiedCustomerOriginRanges} from '../../src/bookkeeping/unclassified-inflow-customer-lineage.ts';

assert.equal(process.env.CREST_ENV,'test');
test('customer lot coordinates map to the same original root portions in PostgreSQL without posting',{timeout:180000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(172));
  const staged=await stageUnclassified173(sandbox);await sandbox.apply(target,staged.directory);await sandbox.applyHeldSql(admin,(await assembleUnclassifiedInflow()).sql);
  await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/unclassified_inflow_ranges.sql',import.meta.url),'utf8'));
  const sql=await readFile(new URL('../../planning/proposals/unclassified_customer_origin_ranges.sql',import.meta.url),'utf8');
  const signature='crest_private.unclassified_customer_origin_ranges(bigint,jsonb,jsonb)';
  await assert.rejects(sandbox.applyHeldSql(admin,sql+"\nDO $abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='CUSTOMER_RANGE_ROLLBACK';END $abort$;"),{code:'P0001',message:'CUSTOMER_RANGE_ROLLBACK'});
  assert.equal((await admin.query('SELECT to_regprocedure($1) IS NULL AS absent',[signature])).rows[0].absent,true);
  await sandbox.applyHeldSql(admin,sql);
  for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);
  assert.deepEqual((await admin.query('SELECT pg_get_userbyid(proowner) AS owner,prosecdef AS definer,provolatile AS volatility FROM pg_proc WHERE oid=$1::regprocedure',[signature])).rows[0],{owner:'crest_finance_integrity_owner',definer:false,volatility:'i'});
  await admin.query('SET ROLE crest_finance_account_owner');
  const map=async(root,ranges,local)=>(await admin.query('SELECT crest_private.unclassified_customer_origin_ranges($1::bigint,$2::jsonb,$3::jsonb) AS result',[root,JSON.stringify(ranges),JSON.stringify(local)])).rows[0].result;
  const fragmented=[{offsetCents:'100',cents:'200'},{offsetCents:'700',cents:'300'}];let checks=0;
  for(const local of [[{firstCent:'1',lastCent:'500'}],[{firstCent:'151',lastCent:'250'}],[{firstCent:'1',lastCent:'1'},{firstCent:'500',lastCent:'500'}]]){
   assert.deepEqual(await map('1000',fragmented,local),mapUnclassifiedCustomerOriginRanges('1000',fragmented,local));checks++;
  }
  const many=Array.from({length:100},(_,index)=>({offsetCents:String(index*10),cents:'3'}));
  const oracle=many.flatMap(part=>Array.from({length:3},(_,index)=>Number(part.offsetCents)+index));
  for(let first=1;first<=290;first+=7){
   const last=Math.min(300,first+9),local=[{firstCent:String(first),lastCent:String(last)}],result=await map('1000',many,local);
   assert.deepEqual(result,mapUnclassifiedCustomerOriginRanges('1000',many,local));
   assert.deepEqual(result.flatMap(part=>Array.from({length:Number(part.cents)},(_,index)=>Number(part.offsetCents)+index)),oracle.slice(first-1,last));checks++;
  }
  assert.deepEqual(await map('9223372036854775807',[{offsetCents:'9223372036854775805',cents:'2'}],[{firstCent:'2',lastCent:'2'}]),[{offsetCents:'9223372036854775806',cents:'1'}]);checks++;
  const invalid=[['0',fragmented,[{firstCent:'1',lastCent:'1'}]],['1000',[],[{firstCent:'1',lastCent:'1'}]],['1000',fragmented,[]],['1000',fragmented,null],['1000',fragmented,{}],['1000',fragmented,[null]],['1000',fragmented,[{firstCent:1,lastCent:'1'}]],['1000',fragmented,[{firstCent:'01',lastCent:'1'}]],['1000',fragmented,[{firstCent:'0',lastCent:'1'}]],['1000',fragmented,[{firstCent:'1',lastCent:'501'}]],['1000',fragmented,[{firstCent:'2',lastCent:'1'}]],['1000',fragmented,[{firstCent:'1',lastCent:'1',extra:true}]],['1000',fragmented,[{firstCent:'1',lastCent:'2'},{firstCent:'2',lastCent:'3'}]],['1000',[{offsetCents:'999',cents:'2'}],[{firstCent:'1',lastCent:'1'}]]];
  for(const args of invalid){await assert.rejects(map(...args),{code:'23514'});checks++;}
  const capacity=Array.from({length:5000},(_,index)=>({offsetCents:String(index*2),cents:'1'})),started=performance.now();
  assert.deepEqual(await map('10000',capacity,[{firstCent:'1',lastCent:'5000'}]),capacity);checks++;const fragmentedMilliseconds=Math.round(performance.now()-started);
  await admin.query('RESET ROLE');assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.financial_events')).rows[0].n,0);
  console.log(JSON.stringify({nativeMappingChecks:checks,rootIdentityPreserved:true,maximumInt64Preserved:true,fragmentedPortions:5000,fragmentedMilliseconds,normalRoleExecutionDenied:true,definer:false,rollbackVerified:true,financialEventsCreated:0,customerPostingImplemented:false,normalRuntimeEnabled:false,completeBackup:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
