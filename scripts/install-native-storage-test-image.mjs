import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,lstat} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url)),component=join(root,'tests/provider-storage'),cache=join(root,'.local/native-storage-test'),sha=value=>createHash('sha256').update(value).digest('hex');
const docker=(args,timeout=180000)=>execFileSync('docker',args,{cwd:root,stdio:['ignore','pipe','pipe'],timeout,maxBuffer:16777216}).toString().trim();
async function profile(){
 assert.equal(process.env.CREST_ENV,'test');const bytes=await readFile(join(component,'component.json')),manifest=JSON.parse(bytes);assert.equal(manifest.formatVersion,1);
 for(const [name,expected]of Object.entries(manifest.files)){assert(/^[A-Za-z0-9_.-]+$/.test(name));const path=join(component,name),state=await lstat(path);assert(state.isFile()&&!state.isSymbolicLink());assert.equal(sha(await readFile(path)),expected);}
 return{manifest,profileSha256:sha(bytes)};
}
function requireCleanReport(report){assert(Array.isArray(report.Results)&&report.Results.length>0);assert(!report.Results.some(result=>result.Vulnerabilities?.some(row=>row.Severity==='HIGH'||row.Severity==='CRITICAL')),'NATIVE_STORAGE_IMAGE_SECURITY_REQUIRED');}
export async function qualifiedNativeStorageTestImage(){
 const {profileSha256}=await profile(),record=JSON.parse(await readFile(join(cache,'qualification.json')));assert.equal(record.profileSha256,profileSha256);assert(/^sha256:[a-f0-9]{64}$/.test(record.imageId));assert.equal(docker(['image','inspect','--format','{{.Id}}',record.imageId]),record.imageId);
 const report=await readFile(join(cache,'report.json'));assert.equal(sha(report),record.reportSha256);requireCleanReport(JSON.parse(report));assert(Date.now()-Date.parse(record.checkedAt)>=0&&Date.now()-Date.parse(record.checkedAt)<86400000);return record.imageId;
}
export async function installNativeStorageTestImage(){
 let stage='profile';try{
  const {manifest,profileSha256}=await profile();await mkdir(cache,{recursive:true});stage='build';const tag='crest-native-storage-test:'+profileSha256.slice(0,16);
  await writeFile(join(cache,'build.log'),docker(['build','--tag',tag,component]));const imageId=docker(['image','inspect','--format','{{.Id}}',tag]);assert(/^sha256:[a-f0-9]{64}$/.test(imageId));
  stage='compiled-code';const fingerprint='const fs=require("node:fs"),path=require("node:path"),c=require("node:crypto"),files=[];function walk(p){for(const x of fs.readdirSync(p,{withFileTypes:true})){const n=path.join(p,x.name);if(x.isDirectory())walk(n);else if(x.isFile())files.push(n);else throw Error("COMPILED_ENTRY_REQUIRED");}}walk("/app/dist");const h=c.createHash("sha256");for(const p of files.sort()){h.update(p.slice(10));h.update("\\0");h.update(fs.readFileSync(p));h.update("\\0");}console.log(h.digest("hex"));';
  const observed=docker(['run','--rm','--entrypoint','node',imageId,'-e',fingerprint]);assert.equal(observed,manifest.compiledSourceSha256);
  stage='scan';docker(['image','save','--output',join(cache,'image.tar'),imageId]);const args=['run','--rm','--memory','1g','--cpus','2','--mount','type=bind,source='+cache+',target=/scan',manifest.scannerImage,'image','--input','/scan/image.tar','--cache-dir','/scan/cache','--scanners','vuln','--severity','HIGH,CRITICAL','--format','json','--output','/scan/report.json'];await writeFile(join(cache,'scan.log'),docker(args));
  const report=await readFile(join(cache,'report.json'));requireCleanReport(JSON.parse(report));const record={formatVersion:1,checkedAt:new Date().toISOString(),profileSha256,imageId,compiledSourceSha256:observed,reportSha256:sha(report),highCriticalFindings:0};await writeFile(join(cache,'qualification.json'),JSON.stringify(record,null,2)+'\n');return record;
 }catch{throw Error('NATIVE_STORAGE_TEST_IMAGE_QUALIFICATION_REQUIRED:'+stage);}
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(await installNativeStorageTestImage()));
