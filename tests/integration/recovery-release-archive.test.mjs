import assert from 'node:assert/strict';
import {recoveryS3RetentionTime} from '../support/recovery-s3-retention-time.mjs';
import {before,after,test} from 'node:test';
import {spawn,execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm,writeFile,mkdir} from 'node:fs/promises';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {S3Client} from '@aws-sdk/client-s3';
import {privateWorkspace,keyPair} from '../support/recovery-drill.mjs';
import {assertPrivateRecoveryArtifact} from '../support/private-recovery-permissions.mjs';
import {serverBuildIdentity} from '../../scripts/server-build-identity.mjs';
import {hashRecoveryReleaseFile} from '../../src/tooling/recovery-release-files.ts';
import {createRecoveryReleaseFileEncryption,createRecoveryReleaseArchiveRestore,createRecoveryArtifactRestore,createRecoveryFileEncryption} from '../../src/tooling/recovery-database-capture.ts';
import {captureRecoveryReleaseArchive} from '../../src/tooling/recovery-release-archive.ts';
import {createRecoveryVault,recoveryVaultArtifactKey} from '../../src/tooling/recovery-vault.ts';
import {createRecoveryAttempt} from '../../src/tooling/recovery-attempt.ts';
import {createRecoveryReleaseDistribution,readRecoveryReleaseManifest} from '../../src/tooling/recovery-release-distribution.ts';
import {readRecoveryFileWorkerIndex} from '../../src/tooling/recovery-file-worker-distribution.ts';
import {createRecoveryConfigurationArchive,reconstructRecoveryConfiguration,prepareRecoveryConfiguration} from '../../src/tooling/recovery-configuration.ts';
import {createRecoveryOfflineMaterialCapture,readRecoveryOfflineMaterial,materializeRecoveryOfflineConfiguration} from '../../src/tooling/recovery-offline-material.ts';
import {recoveryConfigurationFixture} from '../support/recovery-configuration-fixture.ts';

const root=new URL('../../',import.meta.url),age=fileURLToPath(new URL('.local/tools/recovery/age/age'+(process.platform==='win32'?'.exe':''),root)),signal=()=>new AbortController().signal,stored=new Map(),calls=[];let workspace,keys,sourcePath,expected,archive,client,vault,attempt,server;
const launch=(command,args,env)=>{assert.equal(command,'age');return spawn(age,args,{env:{...env,NODE_ENV:'test'},stdio:['pipe','pipe','pipe'],windowsHide:true});},encrypt=createRecoveryReleaseFileEncryption(launch),restore=createRecoveryReleaseArchiveRestore(launch),hash=bytes=>createHash('sha256').update(bytes).digest('hex');

before(async()=>{
 workspace=await privateWorkspace();keys=await keyPair(workspace);sourcePath=join(workspace,'source.tar');execFileSync('git',['archive','--format=tar','--output='+sourcePath,'HEAD'],{cwd:fileURLToPath(root),stdio:'pipe'});expected=await hashRecoveryReleaseFile(sourcePath,signal());assert(expected.byteSize>25*1024*1024);
 const build=await serverBuildIdentity(),point={formatVersion:1,pointId:randomUUID(),businessId:randomUUID(),startedAt:new Date().toISOString(),appReleaseId:build.appReleaseId,migrationRegistrySha256:build.migrationRegistrySha256,sourceSchemaVersion:build.sourceSchemaVersion},release={sourceCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),appReleaseId:build.appReleaseId,migrationRegistrySha256:build.migrationRegistrySha256,sourceSchemaVersion:build.sourceSchemaVersion,containerImageId:null},retainUntil=new Date(Math.floor((Date.now()+400*86400000)/1000)*1000).toISOString();
 server=createServer(async(req,res)=>{try{
  const url=new URL(req.url,'http://127.0.0.1'),key=url.pathname.slice('/crest-release-test/'.length);calls.push({method:req.method,key,version:url.searchParams.get('versionId')});assert(req.headers.authorization?.startsWith('AWS4-HMAC-SHA256 '));assert(url.pathname.startsWith('/crest-release-test/'));
  if(req.method==='PUT'){const chunks=[];for await(const chunk of req)chunks.push(Buffer.from(chunk));const bytes=Buffer.concat(chunks);assert.equal(req.headers['content-md5'],createHash('md5').update(bytes).digest('base64'));assert.equal(req.headers['x-amz-object-lock-mode'],'COMPLIANCE');assert.equal(recoveryS3RetentionTime(req.headers['x-amz-object-lock-retain-until-date']),retainUntil);assert(!stored.has(key));const version='synthetic-'+randomUUID();stored.set(key,{bytes,version});res.writeHead(200,{'x-amz-version-id':version});res.end();return;}
  assert.equal(req.method,'GET');const value=stored.get(key);assert(value);assert.equal(url.searchParams.get('versionId'),value.version);if(url.searchParams.has('retention')){res.writeHead(200,{'content-type':'application/xml'});res.end(`<Retention xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Mode>COMPLIANCE</Mode><RetainUntilDate>${retainUntil}</RetainUntilDate></Retention>`);return;}res.writeHead(200,{'content-type':'application/octet-stream','content-length':value.bytes.length,'x-amz-version-id':value.version});res.end(value.bytes);
 }catch{res.destroy();}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));client=new S3Client({region:'auto',endpoint:`http://127.0.0.1:${server.address().port}`,forcePathStyle:true,maxAttempts:1,credentials:{accessKeyId:randomBytes(16).toString('hex'),secretAccessKey:randomBytes(32).toString('hex')},requestChecksumCalculation:'WHEN_REQUIRED',responseChecksumValidation:'WHEN_REQUIRED'});vault=createRecoveryVault(client,'crest-release-test',10000);
 // The real Linux journal is selected in CI; Windows only exercises its explicit
 // publication seam, not Linux durability or real cloud credential acceptance.
 if(process.platform==='linux')attempt=await createRecoveryAttempt(await mkdtemp(join(workspace,'journal-')),point);else attempt={view:()=>({header:point,reviewRequired:false}),publish:(reserved,path,vault,signal)=>vault.publishEncryptedFile({key:recoveryVaultArtifactKey(point.pointId,reserved.artifactId),path,retainUntil:reserved.retainUntil},signal)};
 archive=(await captureRecoveryReleaseArchive({kind:'source',release,path:sourcePath,expected,workspace,recipient:keys.recipient,retainUntil,partByteSize:8*1024*1024},{encrypt,attempt,vault},signal())).forRecoveryTools();assert(archive.parts.length>1);assert.equal(calls.filter(call=>call.method==='PUT').length,archive.parts.length);
});
after(async()=>{await attempt?.close?.();client?.destroy();if(server){server.closeAllConnections();await new Promise(resolve=>server.close(()=>resolve()));}if(workspace){assert.equal(dirname(resolve(workspace)),resolve(fileURLToPath(new URL('.local/recovery-drill/',root))));await rm(workspace,{recursive:true,force:true});}});

test('actual SDK vault parts authenticate and recover the complete Git archive in a new private file',async()=>{
 const value=await restore({archive,workspace,identityFile:keys.path},vault,signal());assert.throws(()=>JSON.stringify(value));const evidence=value.forRecoveryTools();assert.equal(evidence.authenticated,true);assert.equal(evidence.applicationLoaded,false);assert.equal(evidence.completeBackup,false);assert.deepEqual(await hashRecoveryReleaseFile(evidence.path,signal()),expected);await assertPrivateRecoveryArtifact(evidence.path);const prefix=(await readFile(evidence.path)).subarray(0,4096);assert.equal(execFileSync('git',['get-tar-commit-id'],{input:prefix,encoding:'utf8'}).trim(),archive.release.sourceCommit);assert((await readdir(workspace)).every(name=>!name.startsWith('restore-cipher-')&&!name.startsWith('.restore-home-')));
});
test('missing or reordered part metadata refuses before any vault request or destination file',async()=>{
 const before=(await readdir(workspace)).sort(),requests=calls.length;for(const bad of [{...archive,parts:archive.parts.slice(1)},{...archive,parts:[...archive.parts].reverse()},{...archive,completeBackup:true}])await assert.rejects(restore({archive:bad,workspace,identityFile:keys.path},vault,signal()),{message:'RECOVERY_RELEASE_RESTORE_REVIEW_REQUIRED'});assert.equal(calls.length,requests);assert.deepEqual((await readdir(workspace)).sort(),before);
});
test('ciphertext with a matching transport hash but invalid age authentication removes partial recovery',async()=>{
 const before=(await readdir(workspace)).sort(),part=archive.parts[1],value=stored.get(part.artifact.key),original=Buffer.from(value.bytes);value.bytes=Buffer.from(original);value.bytes[value.bytes.length-1]^=1;const bad={...archive,parts:archive.parts.map((item,index)=>index===1?{...item,artifact:{...item.artifact,sha256:hash(value.bytes)}}:item)};
 try{await assert.rejects(restore({archive:bad,workspace,identityFile:keys.path},vault,signal()),{message:'RECOVERY_RELEASE_RESTORE_REVIEW_REQUIRED'});assert.deepEqual((await readdir(workspace)).sort(),before);}finally{value.bytes=original;}
});
test('a wrong whole-file checksum removes the otherwise authenticated assembled output',async()=>{
 const before=(await readdir(workspace)).sort();await assert.rejects(restore({archive:{...archive,sha256:'0'.repeat(64)},workspace,identityFile:keys.path},vault,signal()),{message:'RECOVERY_RELEASE_RESTORE_REVIEW_REQUIRED'});assert.deepEqual((await readdir(workspace)).sort(),before);
});

// A deliberately synthetic image fixture tests distribution custody and binding.
// It is never loaded, started or described as an accepted Crest application image.
async function distributionFixture(){
 const imagePath=join(workspace,'synthetic-image-fixture.tar'),imageBytes=Buffer.from('Synthetic image fixture only; not a Docker application image.\n');await writeFile(imagePath,imageBytes,{flag:'wx',mode:0o600});
 const buildIdentity=await serverBuildIdentity(),digest=async path=>hash(await readFile(new URL(path,root))),imageArchive={file:'crest-os-image.tar',byteSize:imageBytes.length,sha256:hash(imageBytes)},manifest={formatVersion:2,sourceCommit:archive.release.sourceCommit,workingTreeDirty:false,nodeVersion:process.versions.node,packageManager:'npm@11.19.1',lockfileSha256:await digest('package-lock.json'),migrationRegistrySha256:buildIdentity.migrationRegistrySha256,canonicalMaintenanceSha256:await digest('docs/CANONICAL_MAINTENANCE.json'),toolchainSha256:await digest('release/toolchain.json'),compatibility:JSON.parse(await readFile(new URL('release/compatibility.json',root),'utf8')),containerImageId:'sha256:'+hash(imageBytes),buildIdentity,distributionDigest:'sha256:'+imageArchive.sha256,imageArchive,sourceArchive:{file:'crest-os-source.tar',...expected},productionActivation:'blocked'};
 return{imagePath,imageBytes,manifest};
}
let distribution;
test('distribution refuses incomplete, dirty or foreign release identity before vault dispatch',async()=>{
 distribution=await distributionFixture();const before=(await readdir(workspace)).sort(),requests=calls.length,run=createRecoveryReleaseDistribution(launch),input={manifest:distribution.manifest,sourcePath,imagePath:distribution.imagePath,workspace,recipient:keys.recipient,retainUntil:archive.parts[0].artifact.retainUntil};
 for(const manifest of [{...distribution.manifest,imageArchive:null},{...distribution.manifest,workingTreeDirty:true},{...distribution.manifest,distributionDigest:'sha256:'+'0'.repeat(64)},{...distribution.manifest,containerImageId:null},{...distribution.manifest,buildIdentity:{...distribution.manifest.buildIdentity,appReleaseId:'0'.repeat(40)}}])await assert.rejects(run({...input,manifest},{attempt,vault},signal()),{message:'RECOVERY_RELEASE_DISTRIBUTION_REVIEW_REQUIRED'});
 assert.throws(()=>readRecoveryReleaseManifest({...distribution.manifest,unreviewedField:true}));const foreign={...distribution.manifest,buildIdentity:{...distribution.manifest.buildIdentity,sourceContentSha256:'f'.repeat(64),appReleaseId:'f'.repeat(40)}};await assert.rejects(run({...input,manifest:foreign},{attempt,vault},signal()));assert.equal(calls.length,requests);assert.deepEqual((await readdir(workspace)).sort(),before);
});
test('both release archives and exact build manifest gain encrypted version-pinned distribution custody',async()=>{
 const run=createRecoveryReleaseDistribution(launch),result=await run({manifest:distribution.manifest,sourcePath,imagePath:distribution.imagePath,workspace,recipient:keys.recipient,retainUntil:archive.parts[0].artifact.retainUntil,partByteSize:8*1024*1024},{attempt,vault},signal());assert.throws(()=>JSON.stringify(result));const proof=result.forRecoveryTools();assert.equal(proof.completeBackup,false);assert.equal(proof.configurationIncluded,false);assert.equal(proof.offlineKeyCustodyVerified,false);assert.equal(proof.applicationLoaded,false);
 const index=JSON.parse(execFileSync(age,['--decrypt','--identity',keys.path],{input:stored.get(proof.manifest.key).bytes,maxBuffer:1048576,windowsHide:true}).toString('utf8'));assert.deepEqual(index.buildManifest,distribution.manifest);assert.deepEqual(index.archives.map(value=>value.kind),['source','image']);assert.equal(index.archives[0].sha256,expected.sha256);assert.equal(index.archives[0].byteSize,expected.byteSize);for(const item of index.archives){assert.equal(item.release.containerImageId,distribution.manifest.containerImageId);assert.deepEqual(item.release,proof.release);assert(item.parts.every(part=>stored.get(part.artifact.key).version===part.artifact.versionId));}
 const restored=(await restore({archive:index.archives[1],workspace,identityFile:keys.path},vault,signal())).forRecoveryTools();assert.deepEqual(await readFile(restored.path),distribution.imageBytes);assert.equal(restored.applicationLoaded,false);
});
test('worker source and image gain same-point encrypted custody and independently recover exact bytes',async()=>{
 const sourceBytes=Buffer.from('Synthetic worker source archive fixture only.'),imageBytes=Buffer.from('Synthetic worker image archive fixture only.'),workerSource=join(workspace,'worker-source.tar'),workerImage=join(workspace,'worker-image.tar');await writeFile(workerSource,sourceBytes,{mode:0o600});await writeFile(workerImage,imageBytes,{mode:0o600});
 const paths=['Dockerfile.file-worker','.dockerignore','scripts/install-file-worker-cli.mjs','scripts/start-file-worker.mjs','scripts/seal-file-worker-runtime.mjs','scripts/fetch-release-asset.mjs','scripts/build-file-worker-runtime.mjs','release/file-worker/runtime.json','deploy/file-worker/README.md','deploy/file-worker/compose.example.yaml','tests/integration/file-worker-runtime.test.mjs'],source=[];
 for(const path of paths){const bytes=await readFile(new URL(path,root));source.push({path,byteSize:bytes.length,sha256:hash(bytes)});}
 const application=distribution.manifest.buildIdentity,worker={schemaVersion:2,role:'trusted-file-worker',applicationImageId:distribution.manifest.containerImageId,workerImageId:'sha256:'+hash(imageBytes),application,workerSourceSha256:hash(JSON.stringify(source)),source,archive:{file:'file-worker-image.tar',byteSize:imageBytes.length,sha256:hash(imageBytes)},sourceArchive:{file:'file-worker-source.tar',byteSize:sourceBytes.length,sha256:hash(sourceBytes)},runtimeReceipt:{schemaVersion:1,role:'trusted-file-worker',application,hashes:{'/opt/crest-file-worker/runtime.json':source[7].sha256,'/opt/crest-file-worker/start-file-worker.mjs':source[3].sha256,'/usr/bin/docker':'2'.repeat(64)},productionActivation:false},productionActivation:false,productionRecoveryAccepted:false};
 const input={manifest:distribution.manifest,sourcePath,imagePath:distribution.imagePath,workspace,recipient:keys.recipient,retainUntil:archive.parts[0].artifact.retainUntil,fileWorker:{manifest:worker,sourcePath:workerSource,imagePath:workerImage}},run=createRecoveryReleaseDistribution(launch),requests=calls.length;
 await assert.rejects(run({...input,fileWorker:{...input.fileWorker,manifest:{...worker,applicationImageId:'sha256:'+'0'.repeat(64)}}},{attempt,vault},signal()));
 await assert.rejects(run({...input,fileWorker:{...input.fileWorker,imagePath:join(workspace,'missing-worker.tar')}},{attempt,vault},signal()));assert.equal(calls.length,requests);
 const proof=(await run(input,{attempt,vault},signal())).forRecoveryTools(),index=JSON.parse(execFileSync(age,['--decrypt','--identity',keys.path],{input:stored.get(proof.manifest.key).bytes,maxBuffer:1048576,windowsHide:true}).toString('utf8'));
 assert.equal(index.profile,'crest.private-release-distribution.v2');assert.equal(index.pointId,attempt.view().header.pointId);assert.equal(index.archives.length,2);const recovered=readRecoveryFileWorkerIndex(index.fileWorker,readRecoveryReleaseManifest(distribution.manifest));
 for(const [i,item]of recovered.archives.entries()){assert.equal(item.release.containerImageId,worker.workerImageId);assert(item.parts.every(part=>part.artifact.key.startsWith('recovery/'+index.pointId+'/')));const file=(await restore({archive:item,workspace,identityFile:keys.path},vault,signal())).forRecoveryTools();assert.deepEqual(await readFile(file.path),i===0?sourceBytes:imageBytes);assert.equal(file.applicationLoaded,false);}
 const broken=structuredClone(index.fileWorker);broken.archives[1].parts[0].plaintext.sha256='0'.repeat(64);const before=(await readdir(workspace)).sort();await assert.rejects(restore({archive:broken.archives[1],workspace,identityFile:keys.path},vault,signal()));assert.deepEqual((await readdir(workspace)).sort(),before);
});

test('a missing or changed image refuses before even source archive publication',async()=>{
 const before=(await readdir(workspace)).sort(),requests=calls.length,run=createRecoveryReleaseDistribution(launch),input={manifest:distribution.manifest,sourcePath,imagePath:distribution.imagePath,workspace,recipient:keys.recipient,retainUntil:archive.parts[0].artifact.retainUntil};await assert.rejects(run({...input,imagePath:join(workspace,'missing-image.tar')},{attempt,vault},signal()));await writeFile(distribution.imagePath,Buffer.from('Changed image fixture.\n'));await assert.rejects(run(input,{attempt,vault},signal()));assert.equal(calls.length,requests);assert.deepEqual((await readdir(workspace)).sort(),before);
});

let configurationEvidence;
test('secret-reference configuration survives actual age and versioned SDK custody then reconstructs only offline',async()=>{
 const header=attempt.view().header,fixture=recoveryConfigurationFixture({businessId:header.businessId,appReleaseId:header.appReleaseId,migrationRegistrySha256:header.migrationRegistrySha256,sourceSchemaVersion:header.sourceSchemaVersion,referenceDirectoryId:randomUUID()}),run=createRecoveryConfigurationArchive(launch),result=await run({source:fixture.source,expected:fixture.target,workspace,recipient:keys.recipient,retainUntil:archive.parts[0].artifact.retainUntil},{attempt,vault},signal());assert.throws(()=>JSON.stringify(result));const proof=result.forRecoveryTools();assert.equal(proof.externalMaterialAvailabilityVerified,false);assert.equal(proof.completeBackup,false);assert.equal(proof.applicationStarted,false);
 configurationEvidence=proof;const recovered=(await createRecoveryArtifactRestore(launch)({kind:'metadata',artifact:proof.artifact,plaintext:proof.plaintext,workspace,identityFile:keys.path},vault,signal())).forRecoveryTools();assert.equal(recovered.authenticated,true);assert.equal(recovered.applied,false);assert.equal(recovered.rendered,false);await assertPrivateRecoveryArtifact(recovered.path);const plain=await readFile(recovered.path);try{
  assert.equal(hash(plain),proof.plaintext.sha256);assert.equal(plain.length,proof.plaintext.byteSize);const source=plain.toString('utf8');for(const ref of fixture.references.filter(item=>item.kind==='secret'))assert(!source.includes(fixture.material.get(ref.referenceId)));assert.deepEqual(JSON.parse(source),fixture.recipe);
  const restored=await reconstructRecoveryConfiguration({source,expected:fixture.target},async reference=>fixture.material.get(reference.referenceId),signal());assert.throws(()=>JSON.stringify(restored));assert.deepEqual(JSON.parse(restored.forRecoveryTools().profileSource),fixture.profile);assert.equal(restored.forRecoveryTools().applicationStarted,false);
  await assert.rejects(reconstructRecoveryConfiguration({source,expected:fixture.target},async()=>{throw Error('offline material missing');},signal()),{message:'RECOVERY_CONFIGURATION_REVIEW_REQUIRED'});
 }finally{plain.fill(0);}
});

test('artifact reader removes plaintext on wrong digest while preserving existing recovered files',async()=>{
 const before=(await readdir(workspace)).sort();await assert.rejects(createRecoveryArtifactRestore(launch)({kind:'metadata',artifact:configurationEvidence.artifact,plaintext:{...configurationEvidence.plaintext,sha256:'0'.repeat(64)},workspace,identityFile:keys.path},vault,signal()),{message:'RECOVERY_ARTIFACT_RESTORE_REVIEW_REQUIRED'});assert.deepEqual((await readdir(workspace)).sort(),before);
});
test('artifact reader rejects age tampering even after the transport digest is changed',async()=>{
 const before=(await readdir(workspace)).sort(),value=stored.get(configurationEvidence.artifact.key),original=Buffer.from(value.bytes);value.bytes=Buffer.from(original);value.bytes[value.bytes.length-1]^=1;try{await assert.rejects(createRecoveryArtifactRestore(launch)({kind:'metadata',artifact:{...configurationEvidence.artifact,sha256:hash(value.bytes)},plaintext:configurationEvidence.plaintext,workspace,identityFile:keys.path},vault,signal()),{message:'RECOVERY_ARTIFACT_RESTORE_REVIEW_REQUIRED'});assert.deepEqual((await readdir(workspace)).sort(),before);}finally{value.bytes=original;}
});
test('empty raw quarantine bytes recover without rendering and cannot masquerade as metadata',async()=>{
 const sealed=(await createRecoveryFileEncryption(launch)({workspace,recipient:keys.recipient,bytes:Buffer.alloc(0)},signal())).forRecoveryTools(),artifact=await attempt.publish({artifactId:randomUUID(),purpose:'quarantine',byteSize:sealed.ciphertext.byteSize,sha256:sealed.ciphertext.sha256,retainUntil:archive.parts[0].artifact.retainUntil},sealed.path,vault,signal()),read=createRecoveryArtifactRestore(launch),input={kind:'quarantine',artifact,plaintext:sealed.plaintext,workspace,identityFile:keys.path};const recovered=(await read(input,vault,signal())).forRecoveryTools();assert.equal((await readFile(recovered.path)).length,0);assert.equal(recovered.rendered,false);assert.equal(recovered.applied,false);const before=(await readdir(workspace)).sort(),requests=calls.length;await assert.rejects(read({...input,kind:'metadata'},vault,signal()),{message:'RECOVERY_ARTIFACT_RESTORE_REVIEW_REQUIRED'});assert.deepEqual((await readdir(workspace)).sort(),before);assert.equal(calls.length,requests);
});

test('owner material kit encrypts exact secrets and file bytes independently of the vault then reconstructs private offline configuration',async()=>{
 const fixture=recoveryConfigurationFixture(),sourceDirectory=join(workspace,'offline-source-'+randomUUID()),files=new Map();await mkdir(sourceDirectory,{mode:0o700});
 for(const ref of fixture.references.filter(item=>item.kind==='file')){
  const path=join(sourceDirectory,ref.referenceId),bytes=Buffer.from('Synthetic private TLS fixture '+ref.referenceId+'\n');await writeFile(path,bytes,{flag:'wx',mode:0o600});files.set(ref.referenceId,bytes);
  let parent=fixture.profile;const names=ref.path.slice(1).split('/');for(const name of names.slice(0,-1))parent=parent[name];parent[names.at(-1)]=path;
 }
 const profileSource=JSON.stringify(fixture.profile),recipe=prepareRecoveryConfiguration({profileSource,binding:fixture.target,references:fixture.references}).forRecoveryTools(),recipeSource=JSON.stringify(recipe),requests=calls.length;
 const captured=await createRecoveryOfflineMaterialCapture(launch)({recipeSource,expected:fixture.target,profileSource,workspace,recipient:keys.recipient},signal());assert.throws(()=>JSON.stringify(captured));const proof=captured.forRecoveryTools();assert.equal(proof.referenceCount,36);assert.equal(proof.offlineCopiesVerified,false);assert.equal(proof.applicationStarted,false);assert.equal(proof.completeBackup,false);await assertPrivateRecoveryArtifact(proof.path);
 const ciphertext=await readFile(proof.path);assert.equal(hash(ciphertext),proof.ciphertext.sha256);assert.equal(ciphertext.length,proof.ciphertext.byteSize);for(const ref of fixture.references.filter(item=>item.kind==='secret'))assert(!ciphertext.includes(Buffer.from(fixture.material.get(ref.referenceId))));
 const plain=execFileSync(age,['--decrypt','--identity',keys.path],{input:ciphertext,maxBuffer:8388608,windowsHide:true});try{
  assert.equal(hash(plain),proof.plaintext.sha256);assert.equal(plain.length,proof.plaintext.byteSize);const material=readRecoveryOfflineMaterial({source:plain.toString('utf8'),plaintext:proof.plaintext,recipeSource,expected:fixture.target});
  const changed=fixture.references.find(item=>item.kind==='file');await writeFile(join(sourceDirectory,changed.referenceId),Buffer.from('Changed after capture\n'));
  const output=await materializeRecoveryOfflineConfiguration({material,recipeSource,expected:fixture.target,parent:workspace},signal());assert.throws(()=>JSON.stringify(output));const restored=output.forRecoveryTools();assert.equal(restored.fileCount,files.size);assert.equal(restored.applicationStarted,false);assert.equal(restored.credentialsRotated,false);assert.equal(restored.certificateValidityVerified,false);await assertPrivateRecoveryArtifact(restored.profilePath);const profile=JSON.parse(await readFile(restored.profilePath,'utf8'));
  for(const ref of fixture.references){let actual=profile,original=fixture.profile;for(const name of ref.path.slice(1).split('/')){actual=actual[name];original=original[name];}if(ref.kind==='secret')assert.equal(actual,original);else{assert.notEqual(actual,original);await assertPrivateRecoveryArtifact(actual);assert.deepEqual(await readFile(actual),files.get(ref.referenceId));}}
  assert.equal(calls.length,requests,'offline owner kit must not use scheduled vault credentials');
 }finally{plain.fill(0);}
});
