import {createHash,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createReadStream,createWriteStream} from 'node:fs';
import {copyFile,mkdir,readFile,writeFile,unlink} from 'node:fs/promises';
import {createGzip} from 'node:zlib';
import {pipeline} from 'node:stream/promises';
import {dirname,resolve} from 'node:path';

const docker=process.env.CREST_TEST_DOCKER_EXECUTABLE??'docker';
const run=(args,timeout=30000)=>execFileSync(docker,args,{encoding:'utf8',timeout,maxBuffer:4*1024*1024,stdio:['ignore','pipe','pipe'],windowsHide:true});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
let stage='INPUT',baseTag;
try{
 const [image,sourceSha,...extra]=process.argv.slice(2);
 if(extra.length||!image||!/^sha256:[a-f0-9]{64}$/.test(image)||!sourceSha||!/^[a-f0-9]{64}$/.test(sourceSha))throw Error();
 const id=randomUUID(),root=resolve('.local',`file-worker-runtime-${id}`),tag=`crest-os:file-worker-${id}`;
 await mkdir(root,{recursive:false});
 const inputs=['Dockerfile.file-worker','.dockerignore','scripts/install-file-worker-cli.mjs','scripts/start-file-worker.mjs','scripts/seal-file-worker-runtime.mjs','scripts/fetch-release-asset.mjs','scripts/build-file-worker-runtime.mjs','release/file-worker/runtime.json','deploy/file-worker/README.md','deploy/file-worker/compose.example.yaml','tests/integration/file-worker-runtime.test.mjs'];
 const source=[];
 for(const path of inputs){const bytes=await readFile(path);source.push({path,byteSize:bytes.length,sha256:sha(bytes)});await mkdir(dirname(resolve(root,'source',path)),{recursive:true});await copyFile(path,resolve(root,'source',path));}
 const fingerprint=sha(JSON.stringify(source));
 stage='BASE_IDENTITY';const base=JSON.parse(run(['image','inspect',image]))[0];
 if(base.Id!==image||base.Os!=='linux'||base.Architecture!=='amd64')throw Error();
 // A private temporary tag avoids remote lookup of a bare local content ID.
 baseTag=`crest-os:file-worker-base-${id}`;run(['image','tag',image,baseTag]);
 stage='BUILD';run(['build','--file','Dockerfile.file-worker','--build-arg',`CREST_APPLICATION_IMAGE=${baseTag}`,'--build-arg',`CREST_APPLICATION_SOURCE_SHA256=${sourceSha}`,'--tag',tag,'.'],600000);
 stage='IMAGE_IDENTITY';const built=JSON.parse(run(['image','inspect',tag]))[0];
 if(built.Config.User!=='node'||JSON.stringify(built.Config.Entrypoint)!==JSON.stringify(['node','/opt/crest-file-worker/start-file-worker.mjs'])||built.Config.Healthcheck?.Test?.[0]!=='NONE'||base.RootFS.Layers.some((layer,index)=>built.RootFS.Layers[index]!==layer))throw Error();
 const receipt=JSON.parse(run(['run','--rm','--network','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--entrypoint','node',built.Id,'-e',"process.stdout.write(require('node:fs').readFileSync('/opt/crest-file-worker/build-receipt.json'))"]));
 if(receipt.application.sourceContentSha256!==sourceSha||receipt.productionActivation!==false)throw Error();
 for(const entry of source)if(sha(await readFile(entry.path))!==entry.sha256)throw Error();
 stage='ARCHIVE';const archive=resolve(root,'file-worker-image.tar'),raw=archive+'.uncompressed';run(['image','save','--output',raw,built.Id],180000);
 // Docker load detects standard gzip. Hash the actual transported archive;
 // the image's content ID, layers and runtime receipt remain authoritative.
 await pipeline(createReadStream(raw),createGzip({level:6}),createWriteStream(archive,{flags:'wx',mode:0o600}),{signal:AbortSignal.timeout(180000)});await unlink(raw);
 const hash=createHash('sha256');let byteSize=0;for await(const bytes of createReadStream(archive)){hash.update(bytes);byteSize+=bytes.length;}
 stage='SOURCE_ARCHIVE';const sourceArchivePath=resolve(root,'file-worker-source.tar');execFileSync('tar',['-cf',sourceArchivePath,'-C',root,'source'],{timeout:30000,stdio:'pipe',windowsHide:true});
 const sourceBytes=await readFile(sourceArchivePath);
 const manifest={schemaVersion:2,role:'trusted-file-worker',applicationImageId:image,workerImageId:built.Id,application:receipt.application,workerSourceSha256:fingerprint,source,archive:{file:'file-worker-image.tar',byteSize,sha256:hash.digest('hex')},sourceArchive:{file:'file-worker-source.tar',byteSize:sourceBytes.length,sha256:sha(sourceBytes)},runtimeReceipt:receipt,productionActivation:false,productionRecoveryAccepted:false};
 await writeFile(resolve(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify({status:'FILE_WORKER_RUNTIME_PACKAGED',directory:root,workerImageId:built.Id,archiveBytes:byteSize,productionActivation:false}));
}catch{console.error(`FILE_WORKER_RUNTIME_FAILED:${stage}`);process.exitCode=1;}
finally{if(baseTag)try{run(['image','rm',baseTag]);}catch{console.error('FILE_WORKER_TEMPORARY_TAG_CLEANUP_REQUIRED');process.exitCode=1;}}
