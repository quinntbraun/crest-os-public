// Exact held migration on a disposable147 prefix; no root registration.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {businessTransferSourceAdditions,businessTransferSourceExtensions} from '../../src/bookkeeping/business-transfer-source-columns.ts';
import {openingTransferSourceAdditions,openingTransferSourceExtensions} from '../../src/bookkeeping/opening-transfer-source-columns.ts';
export const openingTransfer148Parts=Object.freeze([
 '20270424180000_opening_transfer_settlement_storage.sql','20270425180000_opening_transfer_settlement_posting.sql',
 '20270426180000_opening_transfer_settlement_commands.sql','20270427180000_opening_transfer_settlement_recovery.sql',
 '20270428180000_opening_transfer_settlement_reads.sql','20270429180000_opening_transfer_settlement_sources.sql',
 '20270430180000_opening_transfer_settlement_runtime_grants.sql','20270501180000_opening_transfer_settlement_export_delivery.sql',
].map(name=>'planning/proposals/'+name));
export async function openingTransfer148Candidate(sandbox){
 const root=JSON.parse(await readFile(join(sandbox.root,'supabase/migration-checksums.json'),'utf8'));
 if(root.migrations.length>=148){const directory=await sandbox.prefix(148),adoption=JSON.parse(await readFile(join(sandbox.root,'planning/OPENING_TRANSFER148_ADOPTION.json'),'utf8')),bytes=await readFile(join(sandbox.root,adoption.migration.file));assert.equal(createHash('sha256').update(bytes).digest('hex'),adoption.migration.sha256);for(const part of adoption.parts){const original=await readFile(join(sandbox.root,part.path));assert(bytes.subarray(part.offset,part.offset+part.bytes).equals(original));}return Object.freeze({directory,sha256:adoption.migration.sha256,registry:JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'),'utf8')),coverage:JSON.parse(await readFile(join(sandbox.root,root.migrations.length===148?'planning/SECURITY_EXPORT_COVERAGE.json':'tests/support/registered148-security-export-coverage.json'),'utf8')),parts:adoption.parts,registered:true,productionActivation:'blocked'});}

 const directory=await sandbox.prefix(147),registry=JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'),'utf8'));assert.equal(registry.migrations.length,147);
 let sql='-- Held opening transfer settlement candidate; no production adoption.\n';const parts=[];
 for(const path of openingTransfer148Parts){const bytes=await readFile(join(sandbox.root,path));parts.push({path,sha256:createHash('sha256').update(bytes).digest('hex')});sql+='\nRESET ROLE;\n'+bytes.toString('utf8')+'\n';}
 const file='20270429185000_opening_transfer_settlements.sql',sha256=createHash('sha256').update(sql).digest('hex');registry.migrations.push({version:'20270429185000',file,sha256});
 await writeFile(join(directory,'supabase/migrations',file),sql,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),JSON.stringify(registry,null,2)+'\n');
 let coverage=JSON.parse(await readFile(join(sandbox.root,'tests/support/registered146-security-export-coverage.json'),'utf8'));assert.equal(coverage.migrationCount,146);
 for(const[version,additions,extensions]of[[147,businessTransferSourceAdditions,businessTransferSourceExtensions],[148,openingTransferSourceAdditions,openingTransferSourceExtensions]])coverage={...coverage,migrationCount:version,tables:[...coverage.tables.map(row=>{const extension=extensions.find(entry=>entry.source===row.table);return extension?{...row,required:[...row.required,...extension.columns]}:row;}),...additions.map(row=>({table:row.source,scope:'business',required:row.columns,excluded:[],partialEvidenceGroup:null}))]};
 return Object.freeze({directory,sha256,registry,coverage,parts,registered:false,productionActivation:'blocked'});
}
