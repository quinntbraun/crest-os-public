import 'server-only';
import {execFileSync} from 'node:child_process';
import {realpath} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {sep} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import pg from 'pg';
import {serverBuildIdentity} from '../../scripts/server-build-identity.mjs';
import {verifyHostedRelease176} from './hosted-release176-verification.ts';
import {verifiedHostedInstall176Baseline} from './hosted-install176-baseline.ts';
import {verifiedHostedRelease176Software} from './hosted-release176-artifact.ts';

async function assertOwnAcceptedSource(software:ReturnType<typeof verifiedHostedRelease176Software>,signal:AbortSignal){
 signal.throwIfAborted();
 if(process.versions.node!=='24.22.0'||process.env.CREST_ENV!=='production'||process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0'||software.software.manifest.compatibility.productionActivation!=='ready')throw Error('HOSTED_INSTALL176_EXECUTION_SOURCE_REQUIRED');
 const root=await realpath(fileURLToPath(new URL('../../',import.meta.url))),cwd=await realpath(process.cwd()),same=process.platform==='win32'?root.toLowerCase()===cwd.toLowerCase():root===cwd;
 const git=(...args:string[])=>execFileSync('git',['-C',root,...args],{encoding:'utf8',windowsHide:true,maxBuffer:1048576}).trim();
 if(!same||git('status','--porcelain')!==''||git('rev-parse','HEAD^{tree}')!==software.ci.sourceTree||!isDeepStrictEqual(await serverBuildIdentity(pathToFileURL(root+sep)),software.software.manifest.buildIdentity))throw Error('HOSTED_INSTALL176_EXECUTION_SOURCE_REQUIRED');
 signal.throwIfAborted();
}

// Only a live, in-memory CI/artifact capability can reach the local producer.
// The dispatcher and execution engine still refresh all hosted checks later.
export async function assertHostedInstall176OperatorSource(softwareProof:unknown,signal:AbortSignal){
 await assertOwnAcceptedSource(verifiedHostedRelease176Software(softwareProof),signal);
}

export async function assertHostedInstall176ExecutionSource(client:pg.Client,baselineProof:unknown,signal:AbortSignal){
 const evidence=verifiedHostedInstall176Baseline(baselineProof),parameters=client as unknown as Record<string,unknown>,environment=process.env.CREST_ENV;
 if(!(client instanceof pg.Client)||process.versions.node!=='24.22.0')throw Error('HOSTED_INSTALL176_EXECUTION_SOURCE_REQUIRED');
 if(environment==='test'){
  if(!['127.0.0.1','::1'].includes(String(parameters.host))||typeof parameters.database!=='string'||!/^crest_migrate_[a-f0-9]{16}$/.test(parameters.database))throw Error('HOSTED_INSTALL176_EXECUTION_SOURCE_REQUIRED');return;
 }
 const ssl=parameters.ssl;
 if(environment!=='production'||evidence.software.software.manifest.compatibility.productionActivation!=='ready'||process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0'||!ssl||typeof ssl!=='object'||!('rejectUnauthorized'in ssl)||ssl.rejectUnauthorized!==true||parameters.port!==5432)throw Error('HOSTED_INSTALL176_EXECUTION_SOURCE_REQUIRED');
 await assertOwnAcceptedSource(evidence.software,signal);
 const accepted=evidence.software.ci;await verifyHostedRelease176({sourceCommit:accepted.sourceCommit,testedCommit:accepted.testedCommit,runs:{main:accepted.runs.main.id,recovery:accepted.runs.recovery.id,expense:accepted.runs.expense.id,commercial:accepted.runs.commercial.id}},signal);
}
