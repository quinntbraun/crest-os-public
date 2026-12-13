import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assembleUnclassified174} from '../../scripts/assemble-unclassified174.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
export function currentUnclassified174Rehearsal(){
 const mode=process.env.CREST_TEST_UNCLASSIFIED_FORWARD;
 assert(mode===undefined||mode==='174','UNCLASSIFIED174_EXPLICIT_REHEARSAL_REQUIRED');
 if(mode==='174'){assert.equal(process.env.CREST_ENV,'test');assert.equal(process.env.CREST_TEST_UNCLASSIFIED_CURRENT,undefined);}
 return mode==='174';
}
export function unclassified174ProposalReader(originalReadFile){
 return async(input,options)=>{
  const path=input instanceof URL?fileURLToPath(input):typeof input==='string'?resolve(input):null,name=path?relative(root,path).replaceAll('\\','/'):null;
  if(!name?.startsWith('planning/proposals/'))return originalReadFile(input,options);
  const assembly=await assembleUnclassified174(),part=assembly.parts.find(p=>p.path===name);assert(part,'UNCLASSIFIED174_DECLARED_PROPOSAL_REQUIRED');
  const bytes=Buffer.from(assembly.sql).subarray(part.offset,part.offset+part.assembledByteSize);assert(options===undefined||options==='utf8');return options==='utf8'?bytes.toString('utf8'):bytes;
 };
}
export async function stageUnclassified174(sandbox){
 const assembly=await assembleUnclassified174(),directory=await sandbox.prefix(173),registry=JSON.parse(await readFile(join(directory,'supabase/migration-checksums.json')));
 assert.equal(registry.migrations.length,173);
 const file=assembly.migrationVersion+'_'+assembly.migrationName+'.sql';registry.migrations.push({version:assembly.migrationVersion,file,sha256:assembly.sha256});
 const bytes=Buffer.from(JSON.stringify(registry,null,2)+'\n');
 await writeFile(join(directory,'supabase/migrations',file),assembly.sql,{flag:'wx'});await writeFile(join(directory,'supabase/migration-checksums.json'),bytes);
 return {directory,assembly,file,history:registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),registrySha256:createHash('sha256').update(bytes).digest('hex'),sourceProfileRegistered:false,productionActivation:false};
}
