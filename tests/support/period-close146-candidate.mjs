// Assemble the next count-workspace cohort only in an owned disposable fixture.
// Root145 and its existing source/export bindings are never rewritten here.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {periodCloseSourceAdditions} from '../../src/bookkeeping/period-close-source-columns.ts';
export const periodClose146Parts=[
 'planning/proposals/20270406180000_period_close_workflow_inventory.sql',
 'planning/proposals/20270407180000_period_close_reconciliation_inventory.sql',
 'planning/proposals/20270408180000_period_close_balance_controls.sql',
 'planning/proposals/20270409180000_period_close_physical_counts.sql',
 'planning/proposals/20270410180000_period_close_physical_count_reads.sql',
 'planning/proposals/20270411180000_period_close_count_retirement.sql',
 'planning/proposals/20270412180000_period_close_business_sources.sql',
 'planning/proposals/20270413180000_period_close_export_delivery.sql',
];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function periodClose146Candidate(sandbox){
 const previous=await readFile(join(sandbox.root,'tests/support/registered145-migration-checksums.json')),registry=JSON.parse(previous);assert.equal(registry.migrations.length,145);
 const frozen=await sandbox.prefix(145);for(const row of registry.migrations)assert.equal(hash(await readFile(join(frozen,'supabase/migrations',row.file))),row.sha256);
 const directory=join(sandbox.workspace,'period-close146-candidate');await cp(join(frozen,'supabase'),join(directory,'supabase'),{recursive:true,force:false,errorOnExist:true});
 let source='-- Held candidate146 count workspace and complete count-source rows; no production activation.\n';const parts=[];
 for(const path of periodClose146Parts){const original=await readFile(join(sandbox.root,path)),bytes=Buffer.from(original.toString('utf8').replaceAll('\r\n','\n'));source+='\nRESET ROLE;\n-- BEGIN REVIEWED '+path+'\n';const offset=Buffer.byteLength(source);source+=bytes.toString();parts.push({path,offset,bytes:bytes.length,sha256:hash(bytes)});assert(Buffer.from(source).subarray(offset).equals(bytes));source+='\nRESET ROLE;\n-- END REVIEWED '+path+'\n';}
 const file='20270413185000_period_close_count_workspace.sql',sha256=hash(source);registry.migrations.push({version:'20270413185000',file,sha256});const registryBytes=JSON.stringify(registry,null,2)+'\n';
 await writeFile(join(directory,'supabase/migrations',file),source,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),registryBytes);
 const baseline=JSON.parse(await readFile(join(sandbox.root,'tests/support/registered145-security-export-coverage.json'),'utf8'));assert.equal(baseline.migrationCount,145);assert.equal(baseline.tables.length,209);
 const coverage={...baseline,migrationCount:146,tables:[...baseline.tables,...periodCloseSourceAdditions.map(row=>({table:row.source,scope:'business',required:row.columns,excluded:[],partialEvidenceGroup:null}))]};assert.equal(coverage.tables.length,212);
 return Object.freeze({directory,registry,file,sha256,registrySha256:hash(registryBytes),previousRegistrySha256:hash(previous),parts,coverage,registered:false,productionActivation:'blocked'});
}
