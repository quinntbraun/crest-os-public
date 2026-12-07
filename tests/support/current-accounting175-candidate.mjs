import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {stageUnclassified174} from './unclassified174-candidate.mjs';
import {assembleCurrentAccounting175} from '../../scripts/assemble-current-accounting175.mjs';
import {currentAccounting175History,currentAccounting175SourceProfile} from '../../src/tooling/current-accounting175-identity.ts';
import {unclassified174SourceProfile} from '../../src/tooling/unclassified174-identity.ts';

export async function stageCurrentAccounting175(sandbox){
 const predecessor=await stageUnclassified174(sandbox);assert.equal(predecessor.registrySha256,unclassified174SourceProfile.migrationRegistrySha256);
 const assembly=await assembleCurrentAccounting175(),registry=JSON.parse(await readFile(join(predecessor.directory,'supabase/migration-checksums.json')));
 assert.equal(registry.migrations.length,174);assert.equal(registry.migrations.at(-1).sha256,assembly.predecessorSha256);
 const file=assembly.migrationVersion+'_'+assembly.migrationName+'.sql';registry.migrations.push({version:assembly.migrationVersion,file,sha256:assembly.sha256});
 const bytes=Buffer.from(JSON.stringify(registry,null,2)+'\n'),history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));assert(currentAccounting175History(history));
 assert.equal(assembly.sha256,currentAccounting175SourceProfile.migrationSha256);assert.equal(createHash('sha256').update(bytes).digest('hex'),currentAccounting175SourceProfile.migrationRegistrySha256);
 await writeFile(join(predecessor.directory,'supabase/migrations',file),assembly.sql,{flag:'wx'});await writeFile(join(predecessor.directory,'supabase/migration-checksums.json'),bytes);
 const registrySha256=createHash('sha256').update(bytes).digest('hex');
 return Object.freeze({directory:predecessor.directory,assembly,file,history,registrySha256,migrationIdentity:history,migrationRegistrySha256:registrySha256,registered:false,productionActivation:false});
}
