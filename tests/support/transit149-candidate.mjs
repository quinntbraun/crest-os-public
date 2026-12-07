// Coherent read-only report correction on a disposable registered148 prefix.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export const transit149Parts=Object.freeze(['20270502170000_transfer_report_kernel.sql','20270502180000_period_close_transit_balances.sql','20270502183000_transfer_report_export_delivery.sql'].map(name=>'planning/proposals/'+name));
export async function transit149Candidate(sandbox){
 const root=JSON.parse(await readFile(join(sandbox.root,'supabase/migration-checksums.json'),'utf8'));
 if(root.migrations.length>=149){const directory=await sandbox.prefix(149),adoption=JSON.parse(await readFile(join(sandbox.root,'planning/TRANSFER_REPORT149_ADOPTION.json'),'utf8')),bytes=await readFile(join(sandbox.root,adoption.migration.file));assert.equal(createHash('sha256').update(bytes).digest('hex'),adoption.migration.sha256);for(const part of adoption.parts){const original=await readFile(join(sandbox.root,part.path));assert(bytes.subarray(part.offset,part.offset+part.bytes).equals(original));}return Object.freeze({directory,registry:JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'),'utf8')),sha256:adoption.migration.sha256,parts:adoption.parts,coverage:JSON.parse(await readFile(join(sandbox.root,'tests/support/registered149-security-export-coverage.json'),'utf8')),registered:true,productionActivation:'blocked'});}
 const directory=await sandbox.prefix(148),registry=JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'),'utf8'));assert.equal(registry.migrations.length,148);
 let sql='-- Held transfer report/transit control candidate; no production adoption.\n';const parts=[];
 for(const path of transit149Parts){const bytes=await readFile(join(sandbox.root,path));parts.push({path,offset:Buffer.byteLength(sql+'\nRESET ROLE;\n'),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});sql+='\nRESET ROLE;\n'+bytes.toString('utf8')+'\n';}
 const file='20270502185000_transfer_report_transit_controls.sql',sha256=createHash('sha256').update(sql).digest('hex');registry.migrations.push({version:'20270502185000',file,sha256});
 await writeFile(join(directory,'supabase/migrations',file),sql,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),JSON.stringify(registry,null,2)+'\n');
 const prior=JSON.parse(await readFile(join(sandbox.root,'planning/SECURITY_EXPORT_COVERAGE.json'),'utf8'));assert.equal(prior.migrationCount,148);
 return Object.freeze({directory,registry,sha256,parts,coverage:{...prior,migrationCount:149},registered:false,productionActivation:'blocked'});
}
