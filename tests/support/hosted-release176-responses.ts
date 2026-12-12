import {hostedRelease176WorkflowPlan,hostedRelease176FoundationAnchors} from '../../src/tooling/hosted-release176-verification.ts';
export const root='https://api.github.com/repos/quinntbraun/crest-os-public',source='a'.repeat(40),tested='b'.repeat(40),tree='c'.repeat(40),runs={main:101,recovery:102,expense:103,commercial:104};

// Fictional API responses only. Native operator tests use these against
// disposable loopback databases; they never establish real CI acceptance.
export function hostedRelease176Responses(input={sourceCommit:source,testedCommit:tested,sourceTree:tree}){
 const responses=new Map<string,Record<string,unknown>>();let nextId=1000;const pull=input.sourceCommit!==input.testedCommit;
 responses.set(root+'/git/commits/'+input.sourceCommit,{sha:input.sourceCommit,tree:{sha:input.sourceTree},parents:[]});
 if(pull)responses.set(root+'/git/commits/'+input.testedCommit,{sha:input.testedCommit,tree:{sha:input.sourceTree},parents:[{sha:input.sourceCommit},{sha:'d'.repeat(40)}]});
 responses.set(root+'/pulls/180',{number:180,merge_commit_sha:input.testedCommit,head:{sha:input.sourceCommit,repo:{id:1427689536}},base:{sha:'d'.repeat(40),repo:{id:1427689536}}});
 for(const kind of Object.keys(runs) as (keyof typeof runs)[]){const id=runs[kind],plan=hostedRelease176WorkflowPlan[kind];responses.set(root+'/actions/runs/'+id,{id,path:plan.path,head_sha:input.sourceCommit,status:'completed',conclusion:'success',run_attempt:1,event:pull?'pull_request':'workflow_dispatch',pull_requests:pull?[{number:180}]:[],repository:{id:1427689536,full_name:'quinntbraun/crest-os-public'},head_repository:{id:1427689536}});responses.set(root+'/actions/runs/'+id+'/attempts/1/jobs?per_page=100&page=1',{total_count:plan.jobs.length,jobs:plan.jobs.map(name=>({id:nextId++,run_id:id,head_sha:input.sourceCommit,name,status:'completed',conclusion:'success',steps:(name==='Foundation checks'?hostedRelease176FoundationAnchors:['Required work']).map(name=>({name,status:'completed',conclusion:'success'}))}))});}
 return responses;
}
