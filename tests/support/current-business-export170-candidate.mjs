import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {currentBusinessExport170Identity,currentBusinessExport170SourceProfile} from '../../src/tooling/current-business-export170-identity.ts';
const hash=value=>createHash('sha256').update(value).digest('hex');
export async function stageCurrentBusinessExport170(sandbox){
 const root=new URL('../../',import.meta.url),original=await readFile(new URL('tests/support/registered169-migration-checksums.json',root));assert.equal(hash(original),'64f142235fe6916735d5bd2f7b40aed48c1761f5c916b52e43517a44ce0072dc');
 const registry=JSON.parse(original),sql=await readFile(new URL('planning/proposals/current-business-export170.sql',root));assert.equal(registry.migrations.length,169);assert.equal(hash(sql),currentBusinessExport170SourceProfile.migrationSha256);
 const directory=await sandbox.prefix(169),file=currentBusinessExport170Identity.version+'_'+currentBusinessExport170Identity.name+'.sql';registry.migrations.push({version:currentBusinessExport170Identity.version,file,sha256:hash(sql)});
 const bytes=JSON.stringify(registry,null,2)+'\n';assert.equal(hash(bytes),currentBusinessExport170SourceProfile.migrationRegistrySha256);await writeFile(join(directory,'supabase/migrations',file),sql);await writeFile(join(directory,'supabase/migration-checksums.json'),bytes);
 return {directory,migrationIdentity:registry.migrations.map(entry=>({version:entry.version,name:entry.file.slice(15,-4)})),migrationRegistrySha256:hash(bytes)};
}
