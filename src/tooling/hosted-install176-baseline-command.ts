import {isAbsolute} from 'node:path';
import {verifyHostedRelease176} from './hosted-release176-verification.ts';
import {verifyHostedRelease176Artifact} from './hosted-release176-artifact.ts';
import {buildHostedInstall176Baseline,HostedInstall176BaselineError} from './hosted-install176-baseline.ts';

const fields=['source-commit','tested-commit','main-run','recovery-run','expense-run','commercial-run','artifact-id','artifact-path','source-workspace','output-root'] as const;
export function hostedInstall176BaselineArguments(args:readonly string[]){
 if(!Array.isArray(args)||args.length!==fields.length*2)throw new HostedInstall176BaselineError();
 const values:Record<string,string>={};
 for(let i=0;i<args.length;i+=2){const key=args[i]?.slice(2),value=args[i+1];if(!args[i]?.startsWith('--')||!fields.some(field=>field===key)||!key||Object.hasOwn(values,key)||typeof value!=='string'||!value||value.length>4096||value.includes('\0'))throw new HostedInstall176BaselineError();values[key]=value;}
 for(const key of ['source-commit','tested-commit'])if(!/^[a-f0-9]{40}$/.test(values[key]!))throw new HostedInstall176BaselineError();
 for(const key of ['main-run','recovery-run','expense-run','commercial-run','artifact-id'])if(!/^[1-9][0-9]*$/.test(values[key]!)||!Number.isSafeInteger(Number(values[key])))throw new HostedInstall176BaselineError();
 for(const key of ['artifact-path','source-workspace','output-root'])if(!isAbsolute(values[key]!))throw new HostedInstall176BaselineError();
 return Object.freeze({sourceCommit:values['source-commit']!,testedCommit:values['tested-commit']!,runs:Object.freeze({main:Number(values['main-run']),recovery:Number(values['recovery-run']),expense:Number(values['expense-run']),commercial:Number(values['commercial-run'])}),artifactId:Number(values['artifact-id']),artifactPath:values['artifact-path']!,sourceWorkspace:values['source-workspace']!,outputRoot:values['output-root']!});
}
export async function runHostedInstall176BaselineCommand(args:readonly string[],signal:AbortSignal){
 try{
  const input=hostedInstall176BaselineArguments(args);if(process.env.CREST_ENV!=='test'||process.versions.node!=='24.22.0')throw new HostedInstall176BaselineError();signal.throwIfAborted();
  const ciProof=await verifyHostedRelease176({sourceCommit:input.sourceCommit,testedCommit:input.testedCommit,runs:input.runs},signal);
  const softwareProof=await verifyHostedRelease176Artifact({ciProof,artifactId:input.artifactId,path:input.artifactPath},signal);
  return(await buildHostedInstall176Baseline({softwareProof,sourceWorkspace:input.sourceWorkspace,artifactPath:input.artifactPath,outputRoot:input.outputRoot},signal)).forOperator();
 }catch{throw new HostedInstall176BaselineError();}
}
