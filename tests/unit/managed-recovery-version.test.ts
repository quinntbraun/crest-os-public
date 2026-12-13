import {expect,it,vi} from 'vitest';
import {readFile,mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {currentBackupReaderSchemaAllowed} from '../support/recovery-drill.mjs';
import {openingFunds139Candidate} from '../support/opening-funds139-candidate.mjs';

it('keeps the current declared recovery coverage aligned with actual registered history and retains all167 columns',async()=>{
 const read=async(path:string)=>JSON.parse(await readFile(new URL('../../'+path,import.meta.url),'utf8'));
 const registry=await read('supabase/migration-checksums.json'),live=await read('planning/SECURITY_EXPORT_COVERAGE.json'),updated=await read('tests/support/registered177-export-coverage.json'),current=await read('tests/support/registered176-export-coverage.json'),previous=await read('tests/support/registered167-export-coverage.json');
 const frozen=await read('tests/support/registered173-export-coverage.json');
 expect(live.migrationCount).toBe(registry.migrations.length);
 expect(live.migrationCount).toBe(184);
 expect(live.tables).toHaveLength(268);
 const settlement=await read('tests/support/registered183-export-coverage.json');
 expect(settlement.migrationCount).toBe(183);
 expect(settlement.tables).toHaveLength(266);
 expect(live.tables.slice(0,266)).toEqual(settlement.tables);
 const {statementCsvSources}=await import('../../src/bookkeeping/statement-csv-columns');
 expect(live.tables.slice(266)).toEqual(statementCsvSources.map(({source,columns})=>({
  table:source,scope:'business',required:columns,excluded:[],partialEvidenceGroup:null
 })));
 const physical=await read('tests/support/registered182-export-coverage.json');
 expect(physical.migrationCount).toBe(182);
 expect(physical.tables).toHaveLength(265);
 expect(settlement.tables.slice(0,265)).toEqual(physical.tables);
 const {settlementSources}=await import('../../src/bookkeeping/settlement-source-columns');
 expect(settlement.tables.slice(265)).toEqual(settlementSources.map(({source,columns})=>({
  table:source,scope:'business',required:columns,excluded:[],partialEvidenceGroup:null
 })));
 const ledger=await read('tests/support/registered181-export-coverage.json');
 expect(ledger.migrationCount).toBe(181);
 expect(ledger.tables).toHaveLength(264);
 expect(physical.tables.slice(0,264)).toEqual(ledger.tables);
 const {physicalSources}=await import('../../src/bookkeeping/physical-source-columns');
 expect(physical.tables.slice(264)).toEqual(physicalSources.map(({source,columns})=>({
  table:source,scope:'business',required:columns,excluded:[],partialEvidenceGroup:null
 })));
 const field=await read('tests/support/registered180-export-coverage.json');
 expect(field.migrationCount).toBe(180);
 expect(field.tables).toHaveLength(263);
 expect(ledger.tables.slice(0,263)).toEqual(field.tables);
 const {reviewedBookSources}=await import('../../src/bookkeeping/book-source-columns');
 expect(ledger.tables.slice(263)).toEqual(reviewedBookSources.map(({source,columns})=>({
  table:source,scope:'business',required:columns,excluded:[],partialEvidenceGroup:null
 })));
 const historical=await read('tests/support/registered179-export-coverage.json');
 expect(historical.migrationCount).toBe(179);
 expect(historical.tables).toHaveLength(255);
 expect(field.tables.slice(0,255)).toEqual(historical.tables);
 const {fieldSources}=await import('../../src/bookkeeping/field-source-columns');
 expect(field.tables.slice(255)).toEqual(fieldSources.map(({source,columns})=>({
   table:source,scope:'business',required:columns,excluded:[],partialEvidenceGroup:null
 })));
 const {backupRunSource}=await import('../../src/bookkeeping/operational-source-columns');
 expect(historical.tables.slice(0,-1)).toEqual(updated.tables.map((item:{table:string,required:string[]})=>
  item.table==='crest_private.export_job_snapshots'?{...item,required:[...item.required,'volume_parts']}:item));
 expect(historical.tables.at(-1)).toEqual({table:backupRunSource.source,scope:'business',required:backupRunSource.columns,excluded:[],partialEvidenceGroup:null});
 expect(updated.migrationCount).toBe(177);
 expect(updated.tables).toHaveLength(254);
 const {ownerSourceExtensions,ownerSourceAdditions}=await import('../../src/bookkeeping/owner-source-fields');
 expect(updated.tables.slice(0,252)).toEqual(current.tables.map((item:{table:string,required:string[]})=>{
  const added=ownerSourceExtensions[item.table];
  return added?{...item,required:[...item.required,added]}:item;
 }));
 expect(updated.tables.slice(252)).toEqual(ownerSourceAdditions.map(({source,columns})=>({
   table:source,scope:'business',required:columns,excluded:[],partialEvidenceGroup:null
 })));
 expect(current.migrationCount).toBe(176);expect(previous.migrationCount).toBe(167);expect(frozen.tables.filter((row:{table:string})=>row.table!=='crest.accounting_period_closes')).toEqual(previous.tables);
 const extensions:Record<string,string[]>={'crest.financial_events':['unclassified_money_item_id'],'crest.journal_lines':['unclassified_money_item_id'],'crest.money_movements':['unclassified_money_item_id'],'crest.business_transfer_legs':['unclassified_dispatch_resolution_id']};
 for(const row of frozen.tables)expect(current.tables.find((value:{table:string})=>value.table===row.table)).toEqual({...row,required:[...row.required,...extensions[row.table]??[]]});
 expect(current.tables).toHaveLength(252);expect(current.tables.filter((row:{table:string})=>!frozen.tables.some((previous:{table:string})=>previous.table===row.table)).map((row:{table:string})=>row.table)).toEqual(['crest.unclassified_money_items','crest.unclassified_outflow_resolutions','crest.unclassified_owner_distribution_resolutions','crest.unclassified_expense_resolutions','crest.unclassified_capital_resolutions','crest.unclassified_bank_returns','crest.unclassified_payable_resolutions','crest.unclassified_transfer_dispatch_resolutions','crest.capital_recognition_events']);
 const closing=current.tables.filter((row:{table:string})=>row.table==='crest.accounting_period_closes');expect(closing).toEqual([{table:'crest.accounting_period_closes',scope:'business',required:['id','business_id','period_id','lock_id','expected_generation','locked_generation','kind','source_snapshot','source_snapshot_sha256','plan_material','plan_sha256','report_original','report_sha256','reconciliation_ids','exception_register','source_confirmation','reason','operation_id','recovery_epoch','created_by','created_at'],excluded:[],partialEvidenceGroup:null}]);
});
it('admits only the reviewed backup-reader versions and refuses unknown future schemas',()=>{
 for(const version of [138,167,168,169,170,171,172,173,176,177,178,179,180,181,182,183,184])expect(currentBackupReaderSchemaAllowed(version)).toBe(true);
 for(const version of [137,174,175,185,169.5,Number.NaN])expect(currentBackupReaderSchemaAllowed(version)).toBe(false);
});
it.each(['changedRoot','future171'])('refuses unreviewed139 packaging roots before any prefix dispatch: %s',async kind=>{
 const directory=await mkdtemp(join(tmpdir(),'crest-139-root-'));try{
  await mkdir(join(directory,'supabase'));const registry=JSON.parse(await readFile(new URL('../../supabase/migration-checksums.json',import.meta.url),'utf8'));
  if(kind==='changedRoot')registry.migrations[0].sha256='a'.repeat(64);else registry.migrations.push({version:'20270529185200',file:'20270529185200_unreviewed.sql',sha256:'b'.repeat(64)});
  await writeFile(join(directory,'supabase/migration-checksums.json'),JSON.stringify(registry)+'\n');const prefix=vi.fn();await expect(openingFunds139Candidate({root:directory,prefix})).rejects.toThrow();expect(prefix).not.toHaveBeenCalled();
 }finally{await rm(directory,{recursive:true,force:true});}
});
