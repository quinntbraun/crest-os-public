// Assemble only in the disposable fixture. Never changes registered143 files.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,cp} from 'node:fs/promises';
import {join} from 'node:path';
import {openingPostedParts} from './opening-posted-parts.mjs';
import {openingPostedSourceAdditions,openingPostedSourceExtensions} from '../../src/bookkeeping/opening-posted-source-columns.ts';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function openingPosted144Candidate(sandbox){
 const previous=await readFile(join(sandbox.root,'tests/support/registered143-migration-checksums.json'));
 assert.equal(hash(previous),'8ec16eed3608061baa7c51fd880f2fd6b0eb4eb25d0a1b7aa4a9dd53971caa44');
 const registry=JSON.parse(previous);assert.equal(registry.migrations.length,143);
 const frozen=await sandbox.prefix(143);for(const row of registry.migrations)assert.equal(hash(await readFile(join(frozen,'supabase/migrations',row.file))),row.sha256);
 const directory=join(sandbox.workspace,'opening-posted144-candidate');await cp(join(frozen,'supabase'),join(directory,'supabase'),{recursive:true,force:false,errorOnExist:true});
 let source='-- Held candidate144 posted opening and statement reconciliation; no activation.\n';const parts=[];
 for(const path of openingPostedParts){const bytes=await readFile(join(sandbox.root,path));assert(!bytes.includes(13));source+='\nRESET ROLE;\n-- BEGIN REVIEWED '+path+'\n';const offset=Buffer.byteLength(source);source+=bytes.toString();parts.push({path,offset,bytes:bytes.length,sha256:hash(bytes)});assert(Buffer.from(source).subarray(offset).equals(bytes));source+='\nRESET ROLE;\n-- END REVIEWED '+path+'\n';}
 const file='20270401185000_opening_posted_workspace.sql',sha256=hash(source);registry.migrations.push({version:'20270401185000',file,sha256});
 const registryBytes=JSON.stringify(registry,null,2)+'\n';await writeFile(join(directory,'supabase/migrations',file),source,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),registryBytes);
 const previousCoverage=await readFile(join(sandbox.root,'tests/support/registered143-security-export-coverage.json')),baseline=JSON.parse(previousCoverage);assert.equal(baseline.migrationCount,143);assert.equal(baseline.tables.length,202);
 const coverage={...baseline,migrationCount:144,tables:[...baseline.tables.map(row=>{const extension=openingPostedSourceExtensions.find(item=>item.source===row.table);return extension?{...row,required:[...row.required,...extension.columns]}:row;}),...openingPostedSourceAdditions.map(row=>({table:row.source,scope:'business',required:row.columns,excluded:[],partialEvidenceGroup:null}))]};
 assert.equal(coverage.tables.length,209);assert.equal(new Set(coverage.tables.map(row=>row.table)).size,209);
 return Object.freeze({directory,registry,file,sha256,registrySha256:hash(registryBytes),previousRegistrySha256:hash(previous),previousCoverageSha256:hash(previousCoverage),parts,coverage,registered:false,postingAuthorized:false});
}
