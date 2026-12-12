import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtemp,open,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {hashRecoveryReleaseParts} from '../../src/tooling/recovery-release-files.ts';
import {recoveryDistributionPartSize} from '../support/recovery-distribution-part-size.mjs';

test('the actual archive planner accepts the hosted image size without relaxing its 128-part limit',{timeout:120000},async()=>{
 const directory=await mkdtemp(join(tmpdir(),'crest-release-parts-')),path=join(directory,'synthetic-image.tar');
 try{
  const bytes=1078736384,file=await open(path,'wx');
  try{await file.truncate(bytes);}finally{await file.close();}
  const signal=AbortSignal.timeout(90000);
  await assert.rejects(hashRecoveryReleaseParts(path,signal,8*1024*1024),{message:'RECOVERY_RELEASE_FILE_REVIEW_REQUIRED'});
  const size=recoveryDistributionPartSize([76134400,bytes]),plan=await hashRecoveryReleaseParts(path,signal,size);
  assert.equal(plan.byteSize,bytes);assert.equal(plan.parts.length,65);
  assert.equal(plan.parts.reduce((total,part)=>total+part.byteSize,0),bytes);
  let offset=0;for(const part of plan.parts){assert.equal(part.offset,offset);assert(part.byteSize>0&&part.byteSize<=size);offset+=part.byteSize;}
  assert.equal(offset,bytes);
 }finally{await unlink(path).catch(error=>{if(error.code!=='ENOENT')throw error;});await rmdir(directory);}
});
