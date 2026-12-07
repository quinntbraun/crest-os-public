import assert from 'node:assert/strict';
import pg from 'pg';
import {readFile} from 'node:fs/promises';
import {verifyRecoveryRuntimeFenceState,verifiedRecoveryRuntimeFenceState,verifyRecoveryRuntimeFenceCoverage,verifiedRecoveryRuntimeFenceCoverage} from '../../src/tooling/recovery-runtime-fence.ts';
try{
 assert.equal(process.platform,'linux');assert.equal(process.env.CREST_ENV,'test');const bytes=await readFile(process.argv[2]);assert(bytes.length<=16384);const request=JSON.parse(bytes.toString('utf8'));bytes.fill(0);assert.throws(()=>verifiedRecoveryRuntimeFenceState(request.receipt));
 async function client(){const value=new pg.Client({connectionString:request.connectionString,connectionTimeoutMillis:5000,query_timeout:10000});value.on('error',()=>{});await value.connect();return value;}
 const verify=request.requireCoverage===true?verifyRecoveryRuntimeFenceCoverage:verifyRecoveryRuntimeFenceState,input={journalDirectory:request.journalDirectory,receipt:request.receipt},signal=new AbortController().signal;
 await assert.rejects(verify({...input,receipt:{...input.receipt,intentSha256:'0'.repeat(64)},client:await client()},signal));
 const result=await verify({...input,client:await client()},signal),evidence=result.forRecoveryTools();assert.throws(()=>JSON.stringify(result));assert.throws(()=>verifiedRecoveryRuntimeFenceState(evidence));assert.equal(verifiedRecoveryRuntimeFenceState(result).logins.length,2);assert.deepEqual(result.forStatusReceipt(),request.receipt);assert.equal(evidence.selectedLoginsDisabled,true);assert.equal(evidence.selectedConnectionsDrained,true);assert.equal(evidence.allRuntimeCredentialsFenced,false);assert.equal(evidence.reopenAuthorized,false);
 if(request.requireCoverage===true){assert.equal(verifiedRecoveryRuntimeFenceCoverage(result).knownRuntimeCoverageVerified,true);assert.equal(evidence.knownRuntimeMemberCount,3);}else assert.throws(()=>verifiedRecoveryRuntimeFenceCoverage(result));
 console.log(JSON.stringify({freshProcessKnownRuntimeCoverageVerified:request.requireCoverage===true,freshProcessRuntimeFenceStateVerified:true,externalJournalPinsVerified:true,rawAndChangedReceiptRefused:true,selectedLoginCount:2,reopenAuthorized:false}));
}catch(error){console.error(JSON.stringify({error:'RUNTIME_FENCE_STATUS_NATIVE_REFUSED',stage:typeof error.stage==='string'&&['receipt','journal','identity','roles','drain','coverage','recheck'].includes(error.stage)?error.stage:'fixture',line:error.stack?.match(/runtime-fence-status-linux[.]mjs:([0-9]+)/)?.[1]??null}));process.exitCode=1;}
