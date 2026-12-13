import {hashRecoveryReleaseFile} from '../../src/tooling/recovery-release-files.ts';
import {exerciseColdClosingImages168} from './closing-cold-images168.mjs';
import {createPeriodClosing168RecoveryPointRestore,verifiedPeriodClosing168RecoveryPoint} from '../../src/tooling/period-closing-recovery-point.ts';
import {createPeriodClosing168DataRestore,verifiedPeriodClosing168PreparedData} from '../../src/tooling/period-closing-data-restore.ts';
import {exerciseColdClosingDatabase168} from './closing-cold-database168.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createPeriodClosing168ColdObjectRestore,verifiedPeriodClosing168PreparedObjects} from '../../src/tooling/owner-custody-object-restore.ts';
import {periodClosing168OriginalContext} from '../../src/tooling/period-closing168-recovery.ts';
import {periodClosing168IndexedArchives} from '../../src/tooling/recovery-retained-archive.ts';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
import {fileURLToPath} from 'node:url';
import {exerciseClosingOfflineMaterial168} from './closing-offline-material168.mjs';
export async function exerciseColdClosingOriginals168(request,context={}){
 const stored=new Map(request.artifacts);assert.equal(periodClosing168OriginalContext(request),undefined);assert.throws(()=>periodClosing168IndexedArchives(request));
 const vault={async retrieveEncryptedFile(artifact,path){const value=stored.get(artifact.key);assert(value);assert.deepEqual(value.artifact,artifact);const bytes=await readFile(value.path);assert.equal(bytes.length,artifact.byteSize);assert.equal(sha(bytes),artifact.sha256);await writeFile(path,bytes,{flag:'wx',mode:0o600});return artifact;}},launch=(command,args,env)=>{assert.equal(command,'age');return spawn(request.age,args,{env,stdio:['pipe','pipe','pipe'],windowsHide:true});},restore=createPeriodClosing168ColdObjectRestore(launch),signal=new AbortController().signal,input={...request.index,workspace:request.workspace,identityFile:request.identityFile};
 await assert.rejects(restore({...input,binding:{...input.binding,databaseCiphertextSha256:'0'.repeat(64)}},vault,signal));
 const dataRestore=createPeriodClosing168DataRestore(launch),dataInput={...request.data,index:input};
 assert.throws(()=>verifiedPeriodClosing168PreparedData(dataInput));
 await assert.rejects(dataRestore({...dataInput,database:{...dataInput.database,artifact:{...dataInput.database.artifact,sha256:'0'.repeat(64)}}},vault,signal));
 await assert.rejects(dataRestore({...dataInput,observation:{...dataInput.observation,plaintext:{...dataInput.observation.plaintext,sha256:'0'.repeat(64)}}},vault,signal));
 const pointRestore=createPeriodClosing168RecoveryPointRestore(launch),pointInput={receipt:request.point,workspace:request.workspace,identityFile:request.identityFile};
 assert.throws(()=>verifiedPeriodClosing168RecoveryPoint(request.point));
 await assert.rejects(pointRestore({...pointInput,receipt:{...request.point,normalRecoveryAdmission:true}},vault,signal));
 await assert.rejects(pointRestore({...pointInput,receipt:{...request.point,binding:{...request.point.binding,appReleaseId:'0'.repeat(40)}}},vault,signal));
 const point=await pointRestore(pointInput,vault,signal),pointFiles=verifiedPeriodClosing168RecoveryPoint(point);assert.throws(()=>JSON.stringify(point));assert.equal(pointFiles.releaseFiles.length,4);
 for(const [i,path]of pointFiles.releaseFiles.entries()){const actual=await hashRecoveryReleaseFile(path,signal);assert.equal(actual.byteSize,request.expectedReleaseFiles[i].byteSize);assert.equal(actual.sha256,request.expectedReleaseFiles[i].sha256);}
 assert.equal(JSON.parse(await readFile(pointFiles.configurationPath,'utf8')).binding.referenceDirectoryId,request.point.referenceDirectoryId);const recoveredConfiguration=await exerciseClosingOfflineMaterial168({request,point,signal}),configurationProof=recoveredConfiguration.proof;
 const imageProof=request.releaseArchiveKind==='actual-built-images'&&context.probeRecoveredImages!==false?await exerciseColdClosingImages168({pointFiles,signal}):{imageLoadingExercised:false};
 const combined=pointFiles.data,verified=verifiedPeriodClosing168PreparedData(combined);assert.throws(()=>JSON.stringify(combined));assert.throws(()=>verifiedPeriodClosing168PreparedData(combined.forRecoveryTools()));
 const database=await readFile(verified.databasePath);assert.equal(database.subarray(0,5).toString(),'PGDMP');assert.equal(database.length,dataInput.database.plaintext.byteSize);assert.equal(sha(database),dataInput.database.plaintext.sha256);database.fill(0);
 assert.equal(combined.forRecoveryTools().databaseApplied,false);
 const result=verified.objects,prepared=verifiedPeriodClosing168PreparedObjects(result);assert.throws(()=>JSON.stringify(result));assert.equal(result.forRecoveryTools().objectCount,3);assert.equal(result.forRecoveryTools().publishedCount,2);assert.equal(result.forRecoveryTools().quarantineCount,1);
 for(const file of prepared.objects){const bytes=await readFile(file.path);assert.equal(bytes.length,file.byteSize);assert.equal(sha(bytes),file.sha256);}
 const legacy=await dataRestore({...request.legacyData,index:input},vault,signal);
 const databaseProof=await exerciseColdClosingDatabase168({combined,verified,legacy,signal,...context,configuration:recoveredConfiguration.configuration});
 return {freshProcessEnclosingPointAuthenticated:true,releaseArchivesAuthenticated:4,releaseArchiveKind:request.releaseArchiveKind,applicationImageId:request.applicationImageId??null,workerImageId:request.workerImageId??null,imageProof,configurationRecipeAuthenticated:true,configurationProof,freshProcessDataSetAuthenticated:true,changedDatabaseAndObservationRefused:true,freshProcessFileIndexAuthenticated:true,noLiveCaptureReferenceRequired:true,wrongDatabaseBindingRefused:true,originalAndPreviewPrepared:2,quarantinePrepared:1,databaseProof,normalRecoveryAdmission:false,completeBackup:false};
}
if(process.argv[1]===fileURLToPath(import.meta.url))try{console.log(JSON.stringify(await exerciseColdClosingOriginals168(JSON.parse(await readFile(process.argv[2],'utf8')))));}catch(error){console.log(JSON.stringify({freshProcessFileIndexAuthenticated:false,recoveryStage:['receipt','root','component-records','configuration','release-manifest','archive-claims','data-claims','release-bytes','data-bytes','final'].includes(error.cause?.stage)?error.cause.stage:null,sourceFrames:[...String(error.stack??'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.(?:ts|mjs):(\d+):/g)].map(m=>({module:m[1],line:Number(m[2])})).concat(Array.isArray(error.cause?.sourceFrames)?error.cause.sourceFrames:[])}));process.exitCode=1;}
