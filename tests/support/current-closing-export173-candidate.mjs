import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {assembleCurrentClosingExports173} from '../../scripts/assemble-current-closing-exports173.mjs';
import {currentClosingExport173SourceProfile as profile} from '../../src/tooling/current-closing-export173-identity.ts';
export async function stageCurrentClosingExport173(sandbox){
 const assembly=await assembleCurrentClosingExports173(),sql=await readFile(new URL('../../'+assembly.proposal,import.meta.url));assert.equal(createHash('sha256').update(sql).digest('hex'),profile.migrationSha256);
 const directory=await sandbox.prefix(172),frozen=await readFile(new URL('./registered172-migration-checksums.json',import.meta.url));assert.deepEqual(JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'))),JSON.parse(frozen));
 const registry=JSON.parse(frozen),file=assembly.migrationVersion+'_'+assembly.migrationName+'.sql';registry.migrations.push({version:assembly.migrationVersion,file,sha256:assembly.sha256});const bytes=Buffer.from(JSON.stringify(registry,null,2)+'\n'),registrySha256=createHash('sha256').update(bytes).digest('hex');assert.equal(registrySha256,profile.migrationRegistrySha256);
 await writeFile(join(directory,'supabase/migrations',file),sql);await writeFile(join(directory,'supabase/migration-checksums.json'),bytes);
 const history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
 return{directory,assembly,registrySha256,history,migrationRegistrySha256:registrySha256,migrationIdentity:history,registered:profile.registered,productionActivation:false};
}
