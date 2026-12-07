import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {assembleCurrentPeriodClosing171} from '../../scripts/assemble-current-period-closing171.mjs';

export async function stageCurrentPeriodClosing171(sandbox){
 const assembly=await assembleCurrentPeriodClosing171(),sql=await readFile(new URL('../../'+assembly.proposal,import.meta.url));assert.equal(createHash('sha256').update(sql).digest('hex'),assembly.sha256);
 const directory=await sandbox.prefix(170),registry=JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json'),'utf8')),file=assembly.migrationVersion+'_'+assembly.migrationName+'.sql';
 assert.equal(registry.migrations.length,170);registry.migrations.push({version:assembly.migrationVersion,file,sha256:assembly.sha256});
 await writeFile(join(directory,'supabase/migrations',file),sql);await writeFile(join(directory,'supabase/migration-checksums.json'),JSON.stringify(registry,null,2)+'\n');
 return {directory,assembly,registered:false,normalRuntimeAdmission:false};
}
