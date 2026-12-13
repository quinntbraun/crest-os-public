import {businessTransferSourceAdditions,businessTransferSourceExtensions} from '../../src/bookkeeping/business-transfer-source-columns.ts';
// Assemble exact held transfer SQL on root146 in an owned disposable workspace.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export const businessTransfer147Parts=Object.freeze([
 'planning/proposals/20270414180000_business_money_transfers.sql',
 'planning/proposals/20270415180000_business_transfer_posting.sql',
 'planning/proposals/20270416180000_business_transfer_commands.sql',
 'planning/proposals/20270417180000_business_transfer_dispatch.sql',
 'planning/proposals/20270418180000_business_transfer_history.sql',
 'planning/proposals/20270419180000_business_transfer_sources.sql',
 'planning/proposals/20270420180000_business_transfer_retirement.sql',
 'planning/proposals/20270421180000_business_transfer_workspace.sql',
 'planning/proposals/20270422180000_business_transfer_export_delivery.sql',
 'planning/proposals/20270423180000_business_transfer_runtime_grants.sql',
]);
export async function businessTransfer147Candidate(sandbox){
 const directory=await sandbox.prefix(146),registry=JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'),'utf8'));
 assert.equal(registry.migrations.length,146);let sql='-- Held business transfer candidate; no production adoption.\n';const parts=[];
 for(const path of businessTransfer147Parts){const bytes=await readFile(join(sandbox.root,path));parts.push({path,sha256:createHash('sha256').update(bytes).digest('hex')});sql+='\nRESET ROLE;\n'+bytes.toString('utf8')+'\n';}
 const file='20270419185000_business_money_transfers.sql',sha256=createHash('sha256').update(sql).digest('hex');
 registry.migrations.push({version:'20270419185000',file,sha256});
 await writeFile(join(directory,'supabase/migrations',file),sql,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),JSON.stringify(registry,null,2)+'\n');
 const prior=JSON.parse(await readFile(join(sandbox.root,'tests/support/registered146-security-export-coverage.json'),'utf8'));assert.equal(prior.migrationCount,146);assert.equal(prior.tables.length,212);
 const coverage={...prior,migrationCount:147,tables:[...prior.tables.map(row=>{const extension=businessTransferSourceExtensions.find(entry=>entry.source===row.table);return extension?{...row,required:[...row.required,...extension.columns]}:row;}),...businessTransferSourceAdditions.map(row=>({table:row.source,scope:'business',required:row.columns,excluded:[],partialEvidenceGroup:null}))]};
 return Object.freeze({directory,sha256,registry,coverage,parts,registered:false,productionActivation:'blocked'});
}
