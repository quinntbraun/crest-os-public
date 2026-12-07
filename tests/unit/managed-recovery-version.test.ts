import {expect,it,vi} from 'vitest';
import {readFile,mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {currentBackupReaderSchemaAllowed} from '../support/recovery-drill.mjs';
import {openingFunds139Candidate} from '../support/opening-funds139-candidate.mjs';

it('keeps the current declared recovery coverage aligned with actual registered history and retains all167 columns',async()=>{
 const read=async(path:string)=>JSON.parse(await readFile(new URL('../../'+path,import.meta.url),'utf8'));
 const registry=await read('supabase/migration-checksums.json'),current=await read('planning/SECURITY_EXPORT_COVERAGE.json'),previous=await read('tests/support/registered167-export-coverage.json');
 expect(current.migrationCount).toBe(registry.migrations.length);expect(previous.migrationCount).toBe(167);expect(current.tables.filter((row:{table:string})=>row.table!=='crest.accounting_period_closes')).toEqual(previous.tables);
 const closing=current.tables.filter((row:{table:string})=>row.table==='crest.accounting_period_closes');expect(closing).toEqual([{table:'crest.accounting_period_closes',scope:'business',required:['id','business_id','period_id','lock_id','expected_generation','locked_generation','kind','source_snapshot','source_snapshot_sha256','plan_material','plan_sha256','report_original','report_sha256','reconciliation_ids','exception_register','source_confirmation','reason','operation_id','recovery_epoch','created_by','created_at'],excluded:[],partialEvidenceGroup:null}]);
});
it('admits only the reviewed backup-reader versions and refuses unknown future schemas',()=>{
 for(const version of [138,167,168,169,170,171,172,173])expect(currentBackupReaderSchemaAllowed(version)).toBe(true);
 for(const version of [137,174,169.5,Number.NaN])expect(currentBackupReaderSchemaAllowed(version)).toBe(false);
});
it.each(['changedRoot','future171'])('refuses unreviewed139 packaging roots before any prefix dispatch: %s',async kind=>{
 const directory=await mkdtemp(join(tmpdir(),'crest-139-root-'));try{
  await mkdir(join(directory,'supabase'));const registry=JSON.parse(await readFile(new URL('../../supabase/migration-checksums.json',import.meta.url),'utf8'));
  if(kind==='changedRoot')registry.migrations[0].sha256='a'.repeat(64);else registry.migrations.push({version:'20270529185200',file:'20270529185200_unreviewed.sql',sha256:'b'.repeat(64)});
  await writeFile(join(directory,'supabase/migration-checksums.json'),JSON.stringify(registry)+'\n');const prefix=vi.fn();await expect(openingFunds139Candidate({root:directory,prefix})).rejects.toThrow();expect(prefix).not.toHaveBeenCalled();
 }finally{await rm(directory,{recursive:true,force:true});}
});
