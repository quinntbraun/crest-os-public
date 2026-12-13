import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {stageCurrentAccounting175} from './current-accounting175-candidate.mjs';
import {assembleResolutionReference176} from '../../scripts/assemble-resolution-reference176.mjs';
import {resolutionReference176History,resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
export async function stageResolutionReference176(sandbox){
 const predecessor=await stageCurrentAccounting175(sandbox),assembly=await assembleResolutionReference176(),registry=JSON.parse(await readFile(join(predecessor.directory,'supabase/migration-checksums.json')));assert.equal(registry.migrations.length,175);
 const file=assembly.migrationVersion+'_'+assembly.migrationName+'.sql';registry.migrations.push({version:assembly.migrationVersion,file,sha256:assembly.sha256});
 const bytes=Buffer.from(JSON.stringify(registry,null,2)+'\n'),migrationRegistrySha256=createHash('sha256').update(bytes).digest('hex'),history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));assert(resolutionReference176History(history));assert.equal(migrationRegistrySha256,resolutionReference176SourceProfile.migrationRegistrySha256);
 await writeFile(join(predecessor.directory,'supabase/migrations',file),assembly.sql,{flag:'wx'});await writeFile(join(predecessor.directory,'supabase/migration-checksums.json'),bytes);
 return Object.freeze({directory:predecessor.directory,assembly,file,history,registrySha256:migrationRegistrySha256,migrationIdentity:history,migrationRegistrySha256,registered:false,productionActivation:false});
}
