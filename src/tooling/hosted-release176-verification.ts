import 'server-only';
// Public GitHub evidence only. CI acceptance alone is not artifact, baseline,
// retention, installation or real-use authority.
import {browserGroupNames} from './browser-groups.ts';
const repository='quinntbraun/crest-os-public',repositoryId=1427689536,origin='https://api.github.com',root='/repos/'+repository;
export class HostedRelease176VerificationError extends Error{constructor(){super('HOSTED_RELEASE176_REVIEW_REQUIRED');this.name='HostedRelease176VerificationError';}}
function require(value:unknown):asserts value{if(!value)throw new HostedRelease176VerificationError();}
const sha=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
const positive=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>0;
function record(value:unknown):asserts value is Record<string,unknown>{require(value&&typeof value==='object'&&!Array.isArray(value));}
const mainJobs=['Provider and evidence','Genuine authentication','Foundation checks',...['domain','recovery','field','finance','storage','accounting-successor'].map(name=>'Database foundation ('+name+')'),...['accounting','classifications','corrections','storage','managed'].map(name=>'Current accounting175 ('+name+')'),...browserGroupNames.map(name=>'Browser workflows ('+name+')')];
export const hostedRelease176FoundationAnchors=Object.freeze(['Require every prerequisite to succeed','Verify immutable tooling and scan secrets','Verify canonical provenance and append-only migrations','Dependency security gate','Lint, types and regression tests','Production build and focused service workflow','Browser accessibility and retained workflows','Build and smoke-test portable container','Recover the actual application archive and verify compiled identity','Recover current registered application, trusted worker, owner accounting and originals','Recover actual application and worker through reused signed software','Build and rehearse isolated pinned recovery tools','Verify signed software reuse and offline byte authentication','Signed-in custody photo journeys with isolated decoder','Signed-in supplier payables with the isolated document worker','Supplier original-request re-entry with the isolated document worker','Supplier original re-entry after new sign-in with the isolated document worker','Private expense receipts through the isolated document worker','Preserve candidate artifact and provenance']);
export const hostedRelease176WorkflowPlan=Object.freeze({
 main:Object.freeze({path:'.github/workflows/ci.yml',jobs:Object.freeze(mainJobs)}),
 recovery:Object.freeze({path:'.github/workflows/recovery-capture-diagnostic.yml',jobs:Object.freeze(['Recovery observation (without_inspector)','Recovery observation (with_inspector)'])}),
 expense:Object.freeze({path:'.github/workflows/owner-expenses.yml',jobs:Object.freeze(['expense_acceptance'])}),
 commercial:Object.freeze({path:'.github/workflows/quote-commercial-browser.yml',jobs:Object.freeze(['browser_feedback (amendment)','browser_feedback (commercial)','browser_feedback (amendment_integrity)'])})
});
type Kind=keyof typeof hostedRelease176WorkflowPlan;
export type HostedRelease176VerificationInput=Readonly<{sourceCommit:string;testedCommit:string;runs:Readonly<Record<Kind,number>>}>;
type Evidence=Readonly<{profile:'crest.hosted-release176-ci.v1';repository:string;sourceCommit:string;testedCommit:string;sourceTree:string;checkedAt:string;runs:Readonly<Record<Kind,Readonly<{id:number;attempt:number;jobIds:readonly number[]}>>>;jobCount:number;ciAccepted:true;artifactVerified:false;installationAuthorized:false;productionReady:false}>;
const verified=new WeakMap<object,Evidence>();
export function verifiedHostedRelease176(value:unknown){const evidence=value&&typeof value==='object'?verified.get(value):undefined;require(evidence);return evidence;}

export async function readHostedRelease176ArtifactDescriptor(proof:unknown,artifactId:number,signal:AbortSignal){
 try{
  const ci=verifiedHostedRelease176(proof);require(positive(artifactId));
  const current=await request(root+'/actions/runs/'+ci.runs.main.id,signal);record(current);require(current.head_sha===ci.sourceCommit&&current.status==='completed'&&current.conclusion==='success'&&current.run_attempt===ci.runs.main.attempt);
  const artifact=await request(root+'/actions/artifacts/'+artifactId,signal);record(artifact);record(artifact.workflow_run);
  require(artifact.id===artifactId&&artifact.name==='phase-1-candidate-'+ci.testedCommit+'-attempt-'+ci.runs.main.attempt&&artifact.expired===false&&typeof artifact.expires_at==='string'&&Date.parse(artifact.expires_at)>Date.now()&&positive(artifact.size_in_bytes)&&artifact.size_in_bytes<=8*1024*1024*1024&&typeof artifact.digest==='string'&&/^sha256:[a-f0-9]{64}$/.test(artifact.digest)&&artifact.workflow_run.id===ci.runs.main.id&&artifact.workflow_run.repository_id===repositoryId&&artifact.workflow_run.head_repository_id===repositoryId&&artifact.workflow_run.head_sha===ci.sourceCommit);
  return Object.freeze({id:artifactId,name:artifact.name as string,byteSize:artifact.size_in_bytes,sha256:artifact.digest.slice(7),expiresAt:artifact.expires_at});
 }catch{throw new HostedRelease176VerificationError();}
}

async function request(path:string,signal:AbortSignal):Promise<unknown>{
 signal.throwIfAborted();const response=await fetch(origin+path,{method:'GET',redirect:'error',headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'Crest-OS-release-verification'},signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])});
 require(response.status===200&&!response.redirected&&response.headers.get('content-type')?.includes('application/json')&&response.body);
 const reader=response.body.getReader(),chunks:Uint8Array[]=[];let length=0;
 try{for(;;){signal.throwIfAborted();const next=await reader.read();if(next.done)break;length+=next.value.byteLength;require(length<=3145728);chunks.push(next.value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const bytes=Buffer.concat(chunks),text=bytes.toString('utf8');require(Buffer.from(text).equals(bytes));return JSON.parse(text) as unknown;
}

export async function verifyHostedRelease176(input:HostedRelease176VerificationInput,signal:AbortSignal){
 try{
  record(input);require(Object.keys(input).sort().join(',')==='runs,sourceCommit,testedCommit'&&sha(input.sourceCommit)&&sha(input.testedCommit));record(input.runs);const kinds=Object.keys(hostedRelease176WorkflowPlan) as Kind[];
  require(Object.keys(input.runs).sort().join(',')===[...kinds].sort().join(',')&&kinds.every(kind=>positive(input.runs[kind]))&&new Set(Object.values(input.runs)).size===kinds.length);
  const sourceCommit=input.sourceCommit,testedCommit=input.testedCommit,runIds=Object.freeze({...input.runs}),results={} as Record<Kind,Readonly<{id:number;attempt:number;jobIds:readonly number[]}>>;let jobCount=0;
  // Refuse unfinished main runs before spending requests on supplementary proof.
  const main=await request(root+'/actions/runs/'+runIds.main,signal);record(main);require(main.status==='completed'&&main.conclusion==='success');
  const source=await request(root+'/git/commits/'+sourceCommit,signal);record(source);record(source.tree);require(source.sha===sourceCommit&&sha(source.tree.sha));
  const tested=testedCommit===sourceCommit?source:await request(root+'/git/commits/'+testedCommit,signal);record(tested);record(tested.tree);require(tested.sha===testedCommit&&tested.tree.sha===source.tree.sha);
  if(testedCommit!==sourceCommit){require(Array.isArray(tested.parents)&&tested.parents.length===2&&tested.parents.some(parent=>{record(parent);return parent.sha===sourceCommit;}));}
  if(main.event==='pull_request'){
   require(Array.isArray(main.pull_requests)&&main.pull_requests.length===1);const reference=main.pull_requests[0];record(reference);require(positive(reference.number));
   const pull=await request(root+'/pulls/'+reference.number,signal);record(pull);record(pull.head);record(pull.base);record(pull.head.repo);record(pull.base.repo);
   const baseCommit=pull.base.sha;
   require(pull.number===reference.number&&pull.merge_commit_sha===testedCommit&&pull.head.sha===sourceCommit&&pull.head.repo.id===repositoryId&&pull.base.repo.id===repositoryId&&sha(baseCommit)&&testedCommit!==sourceCommit&&Array.isArray(tested.parents)&&tested.parents.some(parent=>{record(parent);return parent.sha===baseCommit;}));
  }else require(testedCommit===sourceCommit);
  const allIds=new Set<number>();
  for(const kind of kinds){
   const run=kind==='main'?main:await request(root+'/actions/runs/'+runIds[kind],signal);record(run);record(run.repository);record(run.head_repository);
   require(run.id===runIds[kind]&&run.head_sha===sourceCommit&&run.path===hostedRelease176WorkflowPlan[kind].path&&run.status==='completed'&&run.conclusion==='success'&&positive(run.run_attempt)&&['pull_request','workflow_dispatch','push'].includes(run.event as string)&&run.repository.id===repositoryId&&run.repository.full_name===repository&&run.head_repository.id===repositoryId);
   const response=await request(root+'/actions/runs/'+run.id+'/attempts/'+run.run_attempt+'/jobs?per_page=100&page=1',signal);record(response);require(Array.isArray(response.jobs));
   const expected=hostedRelease176WorkflowPlan[kind].jobs;require(response.total_count===expected.length&&response.jobs.length===expected.length&&expected.length<=100);
   const names=new Set<string>(),ids:number[]=[];
   for(const job of response.jobs){record(job);require(positive(job.id)&&!allIds.has(job.id)&&job.run_id===run.id&&job.head_sha===sourceCommit&&typeof job.name==='string'&&expected.some(name=>name===job.name)&&!names.has(job.name)&&job.status==='completed'&&job.conclusion==='success'&&Array.isArray(job.steps)&&job.steps.length>0);
    for(const step of job.steps){record(step);require(step.status==='completed'&&['success','skipped'].includes(step.conclusion as string));if(job.name==='Foundation checks'&&step.conclusion==='skipped')require(step.name==='Container diagnostics'||step.name==='Preserve browser diagnostics');}
    if(job.name==='Foundation checks')for(const name of hostedRelease176FoundationAnchors)require(job.steps.filter(step=>{record(step);return step.name===name&&step.conclusion==='success';}).length===1);
    names.add(job.name);allIds.add(job.id);ids.push(job.id);
   }
   require(names.size===expected.length);jobCount+=ids.length;results[kind]=Object.freeze({id:run.id as number,attempt:run.run_attempt,jobIds:Object.freeze(ids)});
  }
  signal.throwIfAborted();require(jobCount===40);
  const evidence:Evidence=Object.freeze({profile:'crest.hosted-release176-ci.v1',repository,sourceCommit,testedCommit,sourceTree:source.tree.sha,checkedAt:new Date().toISOString(),runs:Object.freeze(results),jobCount,ciAccepted:true,artifactVerified:false,installationAuthorized:false,productionReady:false});
  const proof=Object.freeze({forOperator:()=>evidence,toJSON():never{throw new HostedRelease176VerificationError();}});verified.set(proof,evidence);return proof;
 }catch{throw new HostedRelease176VerificationError();}
}
