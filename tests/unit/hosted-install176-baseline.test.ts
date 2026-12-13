import {mkdtemp,writeFile,readFile,unlink,rmdir} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {zipSync} from 'fflate';
import {afterEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const native=vi.hoisted(()=>({git:vi.fn(),identity:vi.fn(),rehearse:vi.fn()}));
vi.mock('node:child_process',()=>({execFileSync:native.git}));
vi.mock('../../scripts/server-build-identity.mjs',()=>({serverBuildIdentity:native.identity}));
vi.mock('../support/managed-backup169-rehearsal.mjs',()=>({rehearseManagedBackup169Baseline:native.rehearse}));
import {verifyHostedRelease176} from '../../src/tooling/hosted-release176-verification.ts';
import {verifyHostedRelease176Artifact} from '../../src/tooling/hosted-release176-artifact.ts';
import {buildHostedInstall176Baseline,verifiedHostedInstall176Baseline} from '../../src/tooling/hosted-install176-baseline.ts';
import {fixture as ciFixture,root,source,tested,tree,runs} from '../support/hosted-release176-verification-fixture.ts';
import {releaseCandidate176Fixture,fixtureReleaseHash as hash} from '../support/release-candidate176-fixture.ts';

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.clearAllMocks();});
async function fixture(work:(input:{softwareProof:unknown;sourceWorkspace:string;artifactPath:string;outputRoot:string},manifest:ReturnType<typeof releaseCandidate176Fixture>['manifest'])=>Promise<void>,change?:(candidate:ReturnType<typeof releaseCandidate176Fixture>)=>void){
 const f=ciFixture(),candidate=releaseCandidate176Fixture(),workspace=resolve('.'),directory=await mkdtemp(resolve('.local/baseline-unit-')),path=join(directory,'fictional.zip');
 candidate.manifest.lockfileSha256=hash(await readFile('package-lock.json'));candidate.manifest.toolchainSha256=hash(await readFile('release/toolchain.json'));candidate.manifest.canonicalMaintenanceSha256=hash(await readFile('docs/CANONICAL_MAINTENANCE.json'));change?.(candidate);candidate.files['build-manifest.json']=Buffer.from(JSON.stringify(candidate.manifest));const bytes=zipSync(candidate.files);await writeFile(path,bytes);
 f.responses.set(root+'/actions/artifacts/500',{id:500,name:'phase-1-candidate-'+tested+'-attempt-1',digest:'sha256:'+hash(bytes),size_in_bytes:bytes.length,expired:false,expires_at:new Date(Date.now()+3600000).toISOString(),workflow_run:{id:runs.main,repository_id:1427689536,head_repository_id:1427689536,head_sha:source}});
 native.git.mockImplementation((_git:string,args:string[])=>args.includes('status')?'':tree);native.identity.mockResolvedValue(candidate.manifest.buildIdentity);native.rehearse.mockRejectedValue(Error('FICTIONAL_NATIVE_BOUNDARY'));vi.stubEnv('CREST_ENV','test');
 try{const signal=new AbortController().signal,ciProof=await verifyHostedRelease176(f.input,signal),softwareProof=await verifyHostedRelease176Artifact({ciProof,artifactId:500,path},signal);await work({softwareProof,sourceWorkspace:workspace,artifactPath:path,outputRoot:directory},candidate.manifest);}
 finally{await unlink(path);/* Only the owned empty test output directories are removed. */const {readdir}=await import('node:fs/promises');for(const name of await readdir(directory))await rmdir(join(directory,name));await rmdir(directory);}
}
it('never trusts a fabricated or serialized baseline capability',()=>{for(const value of [{baselineVerified:true,productionReady:false},{},null])expect(()=>verifiedHostedInstall176Baseline(value)).toThrow('HOSTED_INSTALL176_BASELINE_REVIEW_REQUIRED');});
it('rejects fabricated software evidence before invoking source or database tools',async()=>{await expect(buildHostedInstall176Baseline({softwareProof:{ciAccepted:true},sourceWorkspace:resolve('.'),artifactPath:resolve('missing.zip'),outputRoot:resolve('.local')},new AbortController().signal)).rejects.toThrow('HOSTED_INSTALL176_BASELINE_REVIEW_REQUIRED');expect(native.git).not.toHaveBeenCalled();expect(native.rehearse).not.toHaveBeenCalled();});
it.each(['production','extra-target','cancelled','relative','outside-private-root','different-workspace','dirty-source','wrong-tree','changed-build','changed-artifact'])('refuses %s before native construction',kind=>fixture(async(input,manifest)=>{
 const controller=new AbortController();if(kind==='production')vi.stubEnv('CREST_ENV','production');if(kind==='extra-target')Object.assign(input,{databaseUrl:'postgres://fictional.invalid/never-used'});if(kind==='cancelled')controller.abort();if(kind==='relative')input.artifactPath='fictional.zip';if(kind==='outside-private-root')input.outputRoot=resolve('.');if(kind==='different-workspace')input.sourceWorkspace=input.outputRoot;if(kind==='dirty-source')native.git.mockImplementation((_git:string,args:string[])=>args.includes('status')?' M src/changed.ts':tree);if(kind==='wrong-tree')native.git.mockReturnValue('e'.repeat(40));if(kind==='changed-build')native.identity.mockResolvedValue({...manifest.buildIdentity,sourceContentSha256:'e'.repeat(64)});if(kind==='changed-artifact')await writeFile(input.artifactPath,Buffer.from('changed after verification'));
 await expect(buildHostedInstall176Baseline(input,controller.signal)).rejects.toThrow('HOSTED_INSTALL176_BASELINE_REVIEW_REQUIRED');expect(native.rehearse).not.toHaveBeenCalled();
}));
it('refuses a changed source lock pin even when the public ZIP itself authenticates',()=>fixture(async input=>{await expect(buildHostedInstall176Baseline(input,new AbortController().signal)).rejects.toThrow('HOSTED_INSTALL176_BASELINE_REVIEW_REQUIRED');expect(native.rehearse).not.toHaveBeenCalled();},candidate=>{candidate.manifest.lockfileSha256='e'.repeat(64);}));
it('reaches only the disposable atomic176 rehearsal after live proof, source and artifact checks',()=>fixture(async input=>{await expect(buildHostedInstall176Baseline(input,new AbortController().signal)).rejects.toThrow('HOSTED_INSTALL176_BASELINE_REVIEW_REQUIRED');expect(native.rehearse).toHaveBeenCalledOnce();expect(native.rehearse.mock.calls[0]![0]).toMatchObject({atomic:true,resolutionReference176:true,prepare176:expect.any(Function)});}));
it('does not publish a receipt when the native rehearsal omits the captured archives',()=>fixture(async input=>{native.rehearse.mockResolvedValue({schemaVersion:176,routines:2100,schemaObjects:20813});await expect(buildHostedInstall176Baseline(input,new AbortController().signal)).rejects.toThrow('HOSTED_INSTALL176_BASELINE_REVIEW_REQUIRED');expect(native.rehearse).toHaveBeenCalledOnce();}));
