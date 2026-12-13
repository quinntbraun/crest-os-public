import assert from 'node:assert/strict';
import {resolve,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assembleUnclassified173} from '../../scripts/assemble-unclassified173.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
export function currentUnclassified173Rehearsal(){
 const mode=process.env.CREST_TEST_UNCLASSIFIED_CURRENT;
 assert(mode===undefined||mode==='173','UNCLASSIFIED173_EXPLICIT_REHEARSAL_REQUIRED');
 if(mode==='173')assert.equal(process.env.CREST_ENV,'test');
 return mode==='173';
}

// Only the test's declared proposal reads are adapted; unrelated fixture reads
// keep their original behavior. Every returned part has its immutable hash checked.
export function unclassified173ProposalReader(originalReadFile){
 assert.equal(typeof originalReadFile,'function');
 return async(input,options)=>{
  const path=input instanceof URL?fileURLToPath(input):typeof input==='string'?resolve(input):null;
  const name=path?relative(root,path).replaceAll('\\','/'):null;
  if(!name?.startsWith('planning/proposals/'))return originalReadFile(input,options);
  const assembly=await assembleUnclassified173(),part=assembly.parts.find(part=>part.path===name);
  assert(part,'UNCLASSIFIED173_DECLARED_PROPOSAL_REQUIRED');
  const bytes=Buffer.from(assembly.sql).subarray(part.offset,part.offset+part.assembledByteSize);
  assert(options===undefined||options==='utf8');return options==='utf8'?bytes.toString('utf8'):bytes;
 };
}
