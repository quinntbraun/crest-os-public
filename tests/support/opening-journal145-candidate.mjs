// Reconstruct the observed145 package inside the disposable migration fixture.
// Frozen144 files and all historical migration bytes remain untouched.
import assert from 'node:assert/strict';
import {readFile,writeFile,cp} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
export const openingJournal145Parts=['planning/proposals/20270402180000_opening_journal_original_recovery.sql','planning/proposals/20270403180000_opening_journal_status.sql','planning/proposals/20270404180000_opening_journal_workspace_delivery.sql','planning/proposals/20270405180000_opening_journal_finance_delivery.sql'];
const hash=value=>createHash('sha256').update(value).digest('hex');
export async function openingJournal145Candidate(sandbox){
 const previous=await readFile(join(sandbox.root,'tests/support/registered144-migration-checksums.json'));
 assert.equal(hash(previous),'29d425d40e4765052dc03151316bd9a0b7779d7de05d0f5def2bdcb71a91a9db');
 const registry=JSON.parse(previous);assert.equal(registry.migrations.length,144);
 const frozen=await sandbox.prefix(144);for(const row of registry.migrations)assert.equal(hash(await readFile(join(frozen,'supabase/migrations',row.file))),row.sha256);
 const directory=join(sandbox.workspace,'opening-journal145-candidate');await cp(join(frozen,'supabase'),join(directory,'supabase'),{recursive:true,force:false,errorOnExist:true});
 let source='-- Held candidate145 opening command recovery and primary status; no activation.\n';const parts=[];
 for(const path of openingJournal145Parts){const bytes=await readFile(join(sandbox.root,path));assert(!bytes.includes(13));source+='\nRESET ROLE;\n-- BEGIN REVIEWED '+path+'\n';const offset=Buffer.byteLength(source);source+=bytes.toString();parts.push({path,offset,bytes:bytes.length,sha256:hash(bytes)});assert(Buffer.from(source).subarray(offset).equals(bytes));source+='\nRESET ROLE;\n-- END REVIEWED '+path+'\n';}
 const file='20270405185000_opening_journal_commands.sql',sha256=hash(source);registry.migrations.push({version:'20270405185000',file,sha256});
 const registryBytes=JSON.stringify(registry,null,2)+'\n';await writeFile(join(directory,'supabase/migrations',file),source,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),registryBytes);
 const baseline=JSON.parse(await readFile(join(sandbox.root,'tests/support/registered144-security-export-coverage.json')));assert.equal(baseline.migrationCount,144);assert.equal(baseline.tables.length,209);
 return Object.freeze({directory,file,registry,sha256,registrySha256:hash(registryBytes),parts,coverage:{...baseline,migrationCount:145},registered:false,postingAuthorized:false});
}
