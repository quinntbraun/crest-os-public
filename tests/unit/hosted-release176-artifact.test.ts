import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {zipSync} from 'fflate';
import {afterEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {verifyHostedRelease176} from '../../src/tooling/hosted-release176-verification.ts';
import {verifyHostedRelease176Artifact,verifiedHostedRelease176Software} from '../../src/tooling/hosted-release176-artifact.ts';
import {managedBackup169SourceProfile} from '../../src/tooling/managed-backup169-catalog.ts';
import {fixture as ciFixture,root,source,tested,runs} from '../support/hosted-release176-verification-fixture.ts';
import {releaseCandidate176Fixture,fixtureReleaseHash as hash} from '../support/release-candidate176-fixture.ts';
afterEach(()=>vi.unstubAllGlobals());
async function fixture(work:(f:ReturnType<typeof ciFixture>,proof:unknown,path:string,artifact:Record<string,unknown>)=>Promise<void>,changePackage?:(value:ReturnType<typeof releaseCandidate176Fixture>)=>void){
 const f=ciFixture(),candidate=releaseCandidate176Fixture();changePackage?.(candidate);const bytes=zipSync(candidate.files),directory=await mkdtemp(join(tmpdir(),'crest-hosted-artifact-')),path=join(directory,'fictional.zip');await writeFile(path,bytes);
 const artifact={id:500,name:'phase-1-candidate-'+tested+'-attempt-1',digest:'sha256:'+hash(bytes),size_in_bytes:bytes.length,expired:false,expires_at:new Date(Date.now()+3600000).toISOString(),workflow_run:{id:runs.main,repository_id:1427689536,head_repository_id:1427689536,head_sha:source}};f.responses.set(root+'/actions/artifacts/500',artifact);
 try{const proof=await verifyHostedRelease176(f.input,new AbortController().signal);await work(f,proof,path,artifact);}finally{await unlink(path);await rmdir(directory);}
}
it('joins live40-job proof, API artifact digest and all ZIP member checks without granting installation',()=>fixture(async(f,proof,path)=>{
 const result=await verifyHostedRelease176Artifact({ciProof:proof,artifactId:500,path},new AbortController().signal),value=verifiedHostedRelease176Software(result);expect(value.ciAccepted).toBe(true);expect(value.softwareBytesVerified).toBe(true);expect(value.baselineVerified).toBe(false);expect(value.workerPackageVerified).toBe(false);expect(value.installationAuthorized).toBe(false);expect(value.productionReady).toBe(false);expect(value.software.manifest.release.sourceCommit).toBe(tested);expect(f.calls).toHaveLength(13);expect(result.forOperator().sourceCommit).toBe(source);expect(()=>JSON.stringify(result)).toThrow('HOSTED_RELEASE176_ARTIFACT_REVIEW_REQUIRED');
}));
it.each(['wrong-name','wrong-run','wrong-source','wrong-repository','fork','expired','past-expiry','missing-digest','changed-digest','changed-size'])('refuses %s artifact metadata',kind=>fixture(async(_f,proof,path,artifact)=>{
 if(kind==='wrong-name')artifact.name='screenshots';const run=artifact.workflow_run as Record<string,unknown>;
 if(kind==='wrong-run')run.id=999;if(kind==='wrong-source')run.head_sha='e'.repeat(40);if(kind==='wrong-repository')run.repository_id=1;if(kind==='fork')run.head_repository_id=1;if(kind==='expired')artifact.expired=true;if(kind==='past-expiry')artifact.expires_at='2000-01-01T00:00:00.000Z';if(kind==='missing-digest')delete(artifact as Partial<typeof artifact>).digest;if(kind==='changed-digest')artifact.digest='sha256:'+'e'.repeat(64);if(kind==='changed-size')artifact.size_in_bytes=10;
 await expect(verifyHostedRelease176Artifact({ciProof:proof,artifactId:500,path},new AbortController().signal)).rejects.toThrow('HOSTED_RELEASE176_ARTIFACT_REVIEW_REQUIRED');
}));
it('refuses a main run reattempted after the CI proof was checked',()=>fixture(async(f,proof,path)=>{f.responses.get(root+'/actions/runs/101')!.run_attempt=2;await expect(verifyHostedRelease176Artifact({ciProof:proof,artifactId:500,path},new AbortController().signal)).rejects.toThrow('HOSTED_RELEASE176_ARTIFACT_REVIEW_REQUIRED');expect(f.calls).not.toContain(root+'/actions/artifacts/500');}));
it('refuses a manifest for a different checkout even when the API ZIP digest matches',()=>fixture(async(_f,proof,path)=>{await expect(verifyHostedRelease176Artifact({ciProof:proof,artifactId:500,path},new AbortController().signal)).rejects.toThrow('HOSTED_RELEASE176_ARTIFACT_REVIEW_REQUIRED');},candidate=>{candidate.manifest.sourceCommit='e'.repeat(40);candidate.files['build-manifest.json']=Buffer.from(JSON.stringify(candidate.manifest));}));
it('refuses an older registered schema rather than relabeling it176',()=>fixture(async(_f,proof,path)=>{await expect(verifyHostedRelease176Artifact({ciProof:proof,artifactId:500,path},new AbortController().signal)).rejects.toThrow('HOSTED_RELEASE176_ARTIFACT_REVIEW_REQUIRED');},candidate=>{candidate.manifest.compatibility.schemaMaximum=169;candidate.manifest.buildIdentity.sourceSchemaVersion=169;candidate.manifest.migrationRegistrySha256=managedBackup169SourceProfile.migrationRegistrySha256;candidate.manifest.buildIdentity.migrationRegistrySha256=managedBackup169SourceProfile.migrationRegistrySha256;candidate.files['build-manifest.json']=Buffer.from(JSON.stringify(candidate.manifest));}));
it('refuses a fabricated CI proof without any network request',async()=>{const f=ciFixture();await expect(verifyHostedRelease176Artifact({ciProof:{ciAccepted:true},artifactId:500,path:join(tmpdir(),'missing.zip')},new AbortController().signal)).rejects.toThrow('HOSTED_RELEASE176_ARTIFACT_REVIEW_REQUIRED');expect(f.calls).toEqual([]);expect(()=>verifiedHostedRelease176Software({softwareBytesVerified:true})).toThrow('HOSTED_RELEASE176_ARTIFACT_REVIEW_REQUIRED');});
