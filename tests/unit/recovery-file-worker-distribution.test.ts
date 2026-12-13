import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {readRecoveryFileWorkerManifest,readRecoveryFileWorkerIndex} from '../../src/tooling/recovery-file-worker-distribution.ts';
const sha=(bytes:string|Buffer)=>createHash('sha256').update(bytes).digest('hex');
function fixture(){
 const application={schemaVersion:1,appReleaseId:'a'.repeat(40),sourceContentSha256:'a'.repeat(64),migrationRegistrySha256:'b'.repeat(64),sourceSchemaVersion:167},parent={buildIdentity:application,release:{sourceCommit:'c'.repeat(40),appReleaseId:application.appReleaseId,migrationRegistrySha256:application.migrationRegistrySha256,sourceSchemaVersion:167,containerImageId:'sha256:'+'d'.repeat(64)}};
 const paths=['Dockerfile.file-worker','.dockerignore','scripts/install-file-worker-cli.mjs','scripts/start-file-worker.mjs','scripts/seal-file-worker-runtime.mjs','scripts/fetch-release-asset.mjs','scripts/build-file-worker-runtime.mjs','release/file-worker/runtime.json','deploy/file-worker/README.md','deploy/file-worker/compose.example.yaml','tests/integration/file-worker-runtime.test.mjs'];
 const source=paths.map(path=>{const bytes=readFileSync(path);return{path,byteSize:bytes.length,sha256:sha(bytes)};});
 const manifest={schemaVersion:2,role:'trusted-file-worker',applicationImageId:parent.release.containerImageId,workerImageId:'sha256:'+'e'.repeat(64),application,workerSourceSha256:sha(JSON.stringify(source)),source,archive:{file:'file-worker-image.tar',byteSize:100,sha256:'f'.repeat(64)},sourceArchive:{file:'file-worker-source.tar',byteSize:200,sha256:'1'.repeat(64)},runtimeReceipt:{schemaVersion:1,role:'trusted-file-worker',application,hashes:{'/opt/crest-file-worker/runtime.json':source[7]!.sha256,'/opt/crest-file-worker/start-file-worker.mjs':source[3]!.sha256,'/usr/bin/docker':'2'.repeat(64)},productionActivation:false},productionActivation:false,productionRecoveryAccepted:false};
 return{parent,manifest};
}
it('binds the worker image and complete source inventory to the exact parent application',()=>{
 const {parent,manifest}=fixture(),read=readRecoveryFileWorkerManifest(manifest,parent);expect(read.release.containerImageId).toBe(manifest.workerImageId);expect(read.release.appReleaseId).toBe(parent.release.appReleaseId);expect(Object.isFrozen(read.source[0])).toBe(true);expect(Object.isFrozen(read.runtimeReceipt.hashes)).toBe(true);
 manifest.source[0]!.sha256='9'.repeat(64);manifest.runtimeReceipt.application.appReleaseId='0'.repeat(40);expect(read.source[0]!.sha256).not.toBe(manifest.source[0]!.sha256);
});
it('refuses incomplete historical packages, changed source, wrong parent, or activation claims',()=>{
 const {parent,manifest}=fixture();for(const change of [{schemaVersion:1},{workerImageId:parent.release.containerImageId},{applicationImageId:'sha256:'+'0'.repeat(64)},{application:{...manifest.application,sourceSchemaVersion:166}},{workerSourceSha256:'0'.repeat(64)},{source:manifest.source.slice(1)},{source:[{...manifest.source[0],path:'private/key.pem'},...manifest.source.slice(1)]},{runtimeReceipt:{...manifest.runtimeReceipt,hashes:{...manifest.runtimeReceipt.hashes,'/usr/bin/docker':'wrong'}}},{productionActivation:true},{productionRecoveryAccepted:true},{extra:true}])expect(()=>readRecoveryFileWorkerManifest({...manifest,...change},parent)).toThrow('RECOVERY_FILE_WORKER_DISTRIBUTION_REVIEW_REQUIRED');
});
it('requires both ordered authenticated archives with the worker image identity',()=>{
 const {parent,manifest}=fixture(),release={...parent.release,containerImageId:manifest.workerImageId};
 const archives=[manifest.sourceArchive,manifest.archive].map((file,index)=>({profile:'crest.recovery-release-archive.v1',kind:index===0?'source':'image',release,byteSize:file.byteSize,sha256:file.sha256,parts:[{offset:0,plaintext:{byteSize:file.byteSize,sha256:file.sha256},artifact:{key:`recovery/${randomUUID()}/artifacts/${randomUUID()}.age`,versionId:'synthetic',byteSize:file.byteSize+200,sha256:'3'.repeat(64),retainUntil:new Date(Date.now()+400*86400000).toISOString()}}],completeBackup:false}));
 expect(readRecoveryFileWorkerIndex({manifest,archives},parent).archives).toHaveLength(2);
 for(const wrong of [archives.slice(1),[...archives].reverse(),[archives[0],{...archives[1],release:parent.release}],[archives[0],{...archives[1],sha256:'0'.repeat(64)}]])expect(()=>readRecoveryFileWorkerIndex({manifest,archives:wrong},parent)).toThrow('RECOVERY_FILE_WORKER_DISTRIBUTION_REVIEW_REQUIRED');
});
