// Local synthetic diagnostic only. No DB, provider, normal authority or COMMIT.
import assert from 'node:assert/strict';
import {readFile,lstat} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {writePeriodClosingSourceVolumes} from '../../src/bookkeeping/period-closing-export-stream.ts';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');let stage='input';
try{
 assert.equal(process.env.CREST_ENV,'test');const [input,...extra]=process.argv.slice(2);assert.equal(extra.length,0);const directory=resolve(input);assert.equal(dirname(directory),resolve('.local'));assert.match(directory.slice(dirname(directory).length+1),/^period-close-domain-capacity168-[a-f0-9-]{36}$/);
 const metadata=await readFile(join(directory,'synthetic-pages.json'));assert(metadata.length<=1048576);const root=JSON.parse(metadata);assert.equal(root.profile,'crest.synthetic-capacity-pages.v1');assert.equal(root.authorizationEvidence,false);assert.equal(root.normalAdmission,false);assert(root.pages.length<=2048);
 const pages=new Map(root.pages.map(row=>[JSON.stringify([row.source,row.cursor,row.pageSize]),row]));assert.equal(pages.size,root.pages.length);let total=0,volumes=0;
 async function query(sql,args){
  assert.equal(sql,'SELECT crest_commands.business_source_page_period_closing168($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page');assert.equal(args[0],root.businessId);assert(args[2]===null||args[2]===root.snapshotToken);const row=pages.get(JSON.stringify([args[1],args[3],args[4]]));assert(row);assert.match(row.file,/^page-[0-9]{6}\.json$/);assert(Number.isSafeInteger(row.byteSize)&&row.byteSize>0&&row.byteSize<=33554432);total+=row.byteSize;assert(total<=201326592);const path=join(directory,row.file),info=await lstat(path);assert(info.isFile()&&!info.isSymbolicLink()&&info.size===row.byteSize);const bytes=await readFile(path);assert.equal(sha(bytes),row.sha256);return [{page:JSON.parse(bytes)}];
 }
 stage='export';const result=await writePeriodClosingSourceVolumes(root.businessId,query,()=>{},'a'.repeat(40),async()=>{volumes++;});assert.equal(result.proof.closes,2);console.log(JSON.stringify({cachedSyntheticExportReplayPassed:true,volumes,normalAdmission:false,databaseExecution:false}));
}catch(error){console.log(JSON.stringify({cachedSyntheticExportReplayPassed:false,stage,messageSha256:sha(String(error.message??'')),sourceFrames:[...String(error.stack??'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.ts:(\d+):/g)].map(match=>({module:match[1],line:Number(match[2])}))}));process.exitCode=1;}
