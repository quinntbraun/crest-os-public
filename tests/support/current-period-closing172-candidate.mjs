import {currentPeriodClosing172SourceProfile} from '../../src/tooling/current-period-closing172-identity.ts';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {assemblePeriodClosing172Runtime} from '../../scripts/assemble-period-closing172-runtime.mjs';

export async function stageCurrentPeriodClosing172(sandbox){
 const assembly=await assemblePeriodClosing172Runtime(),sql=await readFile(new URL('../../'+assembly.proposal,import.meta.url));
 assert.equal(createHash('sha256').update(sql).digest('hex'),assembly.sha256);
 const directory=await sandbox.prefix(171),frozen=await readFile(new URL('./registered171-migration-checksums.json',import.meta.url));
 const actual=await readFile(join(directory,'supabase/migration-checksums.json'));assert.deepEqual(JSON.parse(actual),JSON.parse(frozen));
 const registry=JSON.parse(frozen),file=assembly.migrationVersion+'_'+assembly.migrationName+'.sql';
 registry.migrations.push({version:assembly.migrationVersion,file,sha256:assembly.sha256});
 const bytes=Buffer.from(JSON.stringify(registry,null,2)+'\n');
 await writeFile(join(directory,'supabase/migrations',file),sql);
 await writeFile(join(directory,'supabase/migration-checksums.json'),bytes);
 return {directory,assembly,registrySha256:createHash('sha256').update(bytes).digest('hex'),history:registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),registered:currentPeriodClosing172SourceProfile.registered,productionActivation:false};
}
