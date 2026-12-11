import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const expectedSha='479739a7a79b87338552f02a36e4953fb02e9c94a331b5cb898699e2e1a43a5b',baseRegistry='5a1c098db0daea56283a9849c26b8ae595b2a8d5e6ef147aca9df2e3bd2d1c34';
const names=['sources168_v2','evidence168','policy168','command168','lookup168','custody_math168','custody_math_access168','custody_components168','custody_aliases168','custody_graph168','custody_saved_review168','policy168_v2','report_binding168','report_evidence168','report_evidence168_v2','command168_v2','command168_v3','retirement168','save_fence168_v2','source_bootstrap168','sources_export168','backup168'];
const header=Buffer.from('-- Held candidate168: period closing. Not registered or authorized for installation.\n-- Exact accepted fragments follow; apply atomically after registered167.\n');
// Read-only assembly verification. Never writes migration/registry files or
// connects to a database. A changed accepted fragment requires a new version.
export async function readPeriodClosing168Assembly(read=path=>readFile(new URL('../'+path,import.meta.url))){
 try{
  const plan=JSON.parse(await read('planning/PERIOD_CLOSING168_ASSEMBLY.json'));
  assert.equal(plan.schemaVersion,1);assert.equal(plan.profile,'crest.period-closing-assembly.v1');assert.equal(plan.baseSourceSchemaVersion,167);assert.equal(plan.baseRegistrySha256,baseRegistry);assert.equal(hash(await read('supabase/migration-checksums.json')),baseRegistry);
  assert.equal(plan.migrationVersion,'20270528185000');assert.equal(plan.migrationName,'period_closing');assert.equal(plan.candidateFile,'planning/proposals/20270528185000_period_closing.sql');assert.equal(plan.candidateSha256,expectedSha);assert.equal(plan.candidateByteSize,228821);
  for(const key of ['registered','normalRuntimeAdmission','productionActivation','realUseReady'])assert.equal(plan[key],false);
  assert.equal(plan.parts.length,22);assert.deepEqual(plan.parts.map(p=>p.file),names.map(n=>'planning/proposals/period_close_'+n+'.sql'));
  const parts=await Promise.all(plan.parts.map(async part=>{const bytes=await read(part.file);assert.equal(bytes.length,part.byteSize);assert.equal(hash(bytes),part.sha256);return Buffer.concat([Buffer.from('\n-- BEGIN REVIEWED '+part.file+' SHA256 '+part.sha256+'\n'),bytes,Buffer.from('\n-- END REVIEWED '+part.file+'\n')]);}));
  const assembled=Buffer.concat([header,...parts]);assert.equal(assembled.length,plan.candidateByteSize);assert.equal(hash(assembled),expectedSha);assert.deepEqual(await read(plan.candidateFile),assembled);
  return Object.freeze({sql:assembled.toString('utf8'),partCount:22,byteSize:assembled.length,sha256:expectedSha,registered:false,productionActivation:false,realUseReady:false});
 }catch{throw Error('PERIOD_CLOSING168_ASSEMBLY_REVIEW_REQUIRED');}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){assert.equal(process.argv.length,2);const {sql,...proof}=await readPeriodClosing168Assembly();assert(sql.length>0);console.log(JSON.stringify(proof));}
