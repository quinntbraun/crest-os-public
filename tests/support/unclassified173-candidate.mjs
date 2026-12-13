import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {assembleUnclassified173} from '../../scripts/assemble-unclassified173.mjs';
import {unclassified173History,unclassified173RegistryBytesMatch,unclassified173SourceProfile} from '../../src/tooling/unclassified173-identity.ts';

export async function stageUnclassified173(sandbox){
 const assembly=await assembleUnclassified173();assert.equal(assembly.sha256,unclassified173SourceProfile.migrationSha256);
 const frozen=await readFile(new URL('./registered172-migration-checksums.json',import.meta.url)),registry=JSON.parse(frozen),directory=await sandbox.prefix(172);
 assert.equal(createHash('sha256').update(frozen).digest('hex'),assembly.predecessorRegistrySha256);
 assert.deepEqual(JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'))),registry);
 const file=assembly.migrationVersion+'_'+assembly.migrationName+'.sql';registry.migrations.push({version:assembly.migrationVersion,file,sha256:assembly.sha256});
 const bytes=Buffer.from(JSON.stringify(registry,null,2)+'\n');assert.equal(unclassified173RegistryBytesMatch(bytes),true);
 const history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));assert.equal(unclassified173History(history),true);
 await writeFile(join(directory,'supabase/migrations',file),assembly.sql,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),bytes);
 return {directory,assembly,file,history,registrySha256:createHash('sha256').update(bytes).digest('hex'),sourceProfileRegistered:false,productionActivation:false};
}
