import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {readPeriodClosing168Assembly} from './check-period-closing168-assembly.mjs';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex'),candidateSha='62400838c0ec3539dd94b53ae9945cd3a087f662cbde7bc7406f3eb3c48a84b8',barrierSha='b80fadc76c38f98924fbc4694947542845edf493c63650145e2092c812644a25';
export async function readPeriodClosing168BarrierAssembly(read=path=>readFile(new URL('../'+path,import.meta.url))){
 try{
  const base=await readPeriodClosing168Assembly(read),plan=JSON.parse(await read('planning/PERIOD_CLOSING168_BARRIER_ASSEMBLY.json'));assert.equal(plan.schemaVersion,1);assert.equal(plan.profile,'crest.period-closing-barrier-assembly.v1');assert.equal(plan.baseCandidateSha256,base.sha256);assert.equal(plan.barrierFile,'planning/proposals/period_close_mutation_barrier168.sql');assert.equal(plan.barrierSha256,barrierSha);assert.equal(plan.candidateFile,'planning/proposals/20270528185000_period_closing_v2.sql');assert.equal(plan.candidateSha256,candidateSha);assert.equal(plan.candidateByteSize,232625);assert.equal(plan.acceptedFragmentCount,23);for(const key of ['registered','normalRuntimeAdmission','productionActivation','realUseReady'])assert.equal(plan[key],false);
  const barrier=await read(plan.barrierFile);assert.equal(barrier.length,plan.barrierByteSize);assert.equal(hash(barrier),barrierSha);const bytes=Buffer.concat([Buffer.from(base.sql),Buffer.from('\n-- BEGIN REVIEWED '+plan.barrierFile+' SHA256 '+barrierSha+'\n'),barrier,Buffer.from('\n-- END REVIEWED '+plan.barrierFile+'\n')]);assert.equal(bytes.length,plan.candidateByteSize);assert.equal(hash(bytes),candidateSha);assert.deepEqual(await read(plan.candidateFile),bytes);
  return Object.freeze({sql:bytes.toString('utf8'),partCount:23,byteSize:bytes.length,sha256:candidateSha,registered:false,productionActivation:false,realUseReady:false});
 }catch{throw Error('PERIOD_CLOSING168_BARRIER_ASSEMBLY_REQUIRED');}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){assert.equal(process.argv.length,2);const {sql,...proof}=await readPeriodClosing168BarrierAssembly();assert(sql.length>0);console.log(JSON.stringify(proof));}
