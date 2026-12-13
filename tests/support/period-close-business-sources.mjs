import {readCurrentBusinessCsvSource} from '../../src/security/current-business-csv-source-reader.ts';
import {formatCurrentBusinessCsv,readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {verifyPeriodCloseSourceIntegrity} from '../../src/bookkeeping/period-close-source-integrity.ts';
// Held v7 projection through the existing restricted export login. Full current
// row inventory is read in one actual read-only repeatable-read transaction.
import assert from 'node:assert/strict';
import pg from 'pg';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {capturePeriodCloseBusinessRows} from '../../src/security/current-business-source.ts';
import {periodCloseSourceAdditions} from '../../src/bookkeeping/period-close-source-columns.ts';
export async function exercisePeriodCloseBusinessSources({sandbox,admin,exportUrl,web,finance,businessId}){
 await sandbox.applyHeldSql(admin,await readFile(new URL('../../planning/proposals/20270412180000_period_close_business_sources.sql',import.meta.url),'utf8'));
 const client=new pg.Client({connectionString:exportUrl,options:'-c role=crest_export',connectionTimeoutMillis:5000,query_timeout:10000});await client.connect();
 const pageArgs=[businessId,'crest.period_close_physical_counts',null,null,100],sql='SELECT crest_commands.business_source_page_v7($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page';
 try{
  await assert.rejects(client.query('SELECT id FROM crest.period_close_physical_counts'),{code:'42501'});
  await assert.rejects(web.query(sql,pageArgs),{code:'42501'});await assert.rejects(finance.query(sql,pageArgs),{code:'42501'});
  await client.query('BEGIN READ ONLY');await assert.rejects(client.query(sql,pageArgs),{code:'25001'});await client.query('ROLLBACK');
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  const capture=await capturePeriodCloseBusinessRows(businessId,async(statement,args)=>(await client.query(statement,args)).rows,()=>{});
  assert.equal(capture.profile,'crest.current-business-rows.v7');assert.equal(capture.sources.length,190);assert.equal(new Set(capture.sources.map(row=>row.source)).size,190);assert.equal(capture.completePortableExport,false);assert.equal(capture.completeBackup,false);
  for(const source of capture.sources)for(const row of source.rows)assert.equal(source.source==='crest.businesses'?row.id:row.business_id,businessId);
  const sources=new Map(capture.sources.map(source=>[source.source,source])),headers=sources.get('crest.period_close_physical_counts').rows,cash=sources.get('crest.period_close_cash_count_locations').rows,checks=sources.get('crest.period_close_check_count_items').rows;
  const actual=(await admin.query('SELECT count(*)::int AS n FROM crest.period_close_physical_counts WHERE business_id=$1',[businessId])).rows[0].n;assert.equal(headers.length,actual);assert.equal(actual,3);
  const operations=sources.get('crest_private.operations').rows,audits=sources.get('crest_private.audit_events').rows;
  for(const header of headers){
   const operation=operations.find(row=>row.operation_id===header.operation_id),audit=audits.find(row=>row.id===header.audit_event_id);assert(operation);assert(audit);assert.equal(operation.command_type,'finance.period_close_count.save');assert.equal(operation.recovery_epoch,header.recovery_epoch);assert.equal(operation.state,'committed');assert.equal(audit.entity_id,header.id);
   const items=(header.kind==='cash_count'?cash:checks).filter(row=>row.count_id===header.id);assert.equal(items.reduce((sum,row)=>sum+BigInt(row.amount_cents),0n).toString(),header.counted_cents);assert.equal((BigInt(header.counted_cents)-BigInt(header.book_cents)).toString(),header.difference_cents);assert.equal(JSON.parse(operation.result).countId,header.id);
  }
  assert(operations.some(row=>row.command_type==='finance.period_close_count.retire'));assert(checks.some(row=>row.amount_cents==='100'&&row.payer==='=Synthetic browser payer'));
  for(const descriptor of periodCloseSourceAdditions){const source=sources.get(descriptor.source);assert.deepEqual(source.columns,descriptor.columns);assert(source.rows.every(row=>Object.values(row).every(value=>value===null||typeof value==='string')));}
  const verified=verifyPeriodCloseSourceIntegrity(capture);assert.equal(verified.countRecords,3);assert.equal(verified.retirements,1);
  const csv=formatCurrentBusinessCsv(capture),escapeMap=JSON.parse(Buffer.from(csv.files['current_business_escape_map.json']).toString('utf8'));assert.equal(Object.keys(csv.files).length,192);
  for(const source of capture.sources){const file=source.source.replace('.','_')+'.csv';assert.deepEqual(readCurrentBusinessCsv(Buffer.from(csv.files[file]).toString('utf8'),source.columns,escapeMap[file]),source.rows);}
  const expectedCsv={profile:capture.profile,businessId:capture.businessId,snapshotToken:capture.snapshotToken,observedAt:capture.observedAt};assert.deepEqual(readCurrentBusinessCsvSource(csv.manifest,csv.files,expectedCsv),capture);
  const missingCsv={...csv.files};delete missingCsv['crest_period_close_check_count_items.csv'];assert.throws(()=>readCurrentBusinessCsvSource(csv.manifest,missingCsv,expectedCsv));assert.throws(()=>readCurrentBusinessCsvSource(csv.manifest,csv.files,{...expectedCsv,profile:'crest.current-business-rows.v6'}));
  const mutations=[
   value=>{value.sources.find(source=>source.source==='crest.period_close_check_count_items').rows=[];},
   value=>{const row=value.sources.find(source=>source.source==='crest.period_close_check_count_items').rows[0];row.amount_cents='101';},
   value=>{value.sources.find(source=>source.source==='crest_private.operations').rows=value.sources.find(source=>source.source==='crest_private.operations').rows.filter(row=>row.command_type!=='finance.period_close_count.retire');},
   value=>{const op=value.sources.find(source=>source.source==='crest_private.operations').rows.find(row=>row.command_type==='finance.period_close_count.save');const result=JSON.parse(op.result);result.operationId='00000000-0000-4000-8000-000000000000';op.result=JSON.stringify(result);},
   value=>{const row=value.sources.find(source=>source.source==='crest.period_close_check_count_items').rows[0];row.amount_cents='101';const header=value.sources.find(source=>source.source==='crest.period_close_physical_counts').rows.find(count=>count.id===row.count_id);header.counted_cents='101';header.difference_cents='101';const op=value.sources.find(source=>source.source==='crest_private.operations').rows.find(op=>op.operation_id===header.operation_id);const receipt=JSON.parse(op.result);receipt.countedCents='101';receipt.differenceCents='101';op.result=JSON.stringify(receipt);},
  ];
  for(const mutate of mutations){const changed=structuredClone(capture);mutate(changed);assert.throws(()=>formatCurrentBusinessCsv(changed));}
  const first=(await client.query(sql,pageArgs)).rows[0].page;assert.equal(first.snapshotToken,capture.snapshotToken);
  await client.query('SAVEPOINT changed_snapshot');await assert.rejects(client.query(sql,[businessId,pageArgs[1],'0'.repeat(64),null,100]),{code:'22023'});await client.query('ROLLBACK TO SAVEPOINT changed_snapshot');
  await client.query('SAVEPOINT unknown_source');await assert.rejects(client.query(sql,[businessId,'pg_catalog.pg_authid',null,null,100]),{code:'22023'});await client.query('ROLLBACK TO SAVEPOINT unknown_source');
  await client.query('COMMIT');
  if(process.env.CREST_TEST_EVIDENCE_DIRECTORY){for(const [name,bytes]of Object.entries(csv.files))await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,name),bytes);await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-full-csv-manifest.json'),csv.manifest);await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-business-rows-full.json'),JSON.stringify(capture,null,2)+'\n');await writeFile(join(process.env.CREST_TEST_EVIDENCE_DIRECTORY,'period-close-business-sources.json'),JSON.stringify({held:true,registered:false,actualRestrictedExportLogin:true,singleReadOnlyRepeatableSnapshot:true,totalBusinessSources:190,retainedCountHeaders:headers.length,cashItems:cash.length,checkItems:checks.length,operationsAndAuditsIncluded:true,exactScalarAmounts:true,originalCommandPayloadsVerified:true,full190CsvRoundTrip:true,independentWholeFileDecode:true,csvFiles:192,sourceCorruptionsRefused:mutations.length,webFinanceAndDirectTableReadsRefused:true,wrongIsolationTokenAndUnknownSourceRefused:true,ownerExportCompositionEnabled:false,completePortableExport:false,completeBackup:false},null,2)+'\n');}
 }finally{await client.query('ROLLBACK').catch(()=>{});await client.end();}
}
