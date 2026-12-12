import {serverBuildIdentity} from '../../scripts/server-build-identity.mjs';
import {captureClosingPointFixture168} from './closing-point-fixture168.mjs';
import {closingOriginalPrimary168} from './closing-original-primary168.mjs';
import {exerciseClosingObjectApply168} from './period-closing-object-apply168.mjs';
import {createPeriodClosing168OriginalIndexCapture} from '../../src/tooling/period-closing-original-index.ts';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {captureRecoveryOriginalArchive} from '../../src/tooling/recovery-original-archive.ts';
import {captureRecoveryRetainedArchive,verifiedPeriodClosing168RetainedArchive} from '../../src/tooling/recovery-retained-archive.ts';
import {createPeriodClosing168ObjectRestore,verifiedPeriodClosing168PreparedObjects,verifiedOwnerCustodyPreparedObjects} from '../../src/tooling/owner-custody-object-restore.ts';
import {periodClosing168OriginalContext} from '../../src/tooling/period-closing168-recovery.ts';
import {ownerWorkspace167SourceProfile} from '../../src/tooling/owner-workspace167-catalog.ts';
import {createRecoveryFileEncryption} from '../../src/tooling/recovery-database-capture.ts';
import {run} from './recovery-drill.mjs';
import {exerciseLinuxClosingExclusion168} from './closing-linux-exclusion168.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

// Real age and exact captured metadata; local publication/retrieval seams only.
// This is not independent vault retention or destination activation acceptance.
export async function exerciseClosingOriginals168({capture,original,workspace,keys,age,launch,signal,businessId,sourceRuntime}){
 const context=periodClosing168OriginalContext(capture),inventory=capture.forRecoveryTools().bundle.originalInventory;assert(context);assert.equal(context.originals,inventory);assert.equal(inventory.heldCandidate,'periodClosing168');assert.equal(inventory.normalRecoveryAdmitted,false);assert.equal(inventory.objects.length,2);assert.equal(periodClosing168OriginalContext(capture.forRecoveryTools()),undefined);
 const header={formatVersion:1,pointId:randomUUID(),businessId,startedAt:new Date().toISOString(),appReleaseId:(await serverBuildIdentity()).appReleaseId,migrationRegistrySha256:ownerWorkspace167SourceProfile.migrationRegistrySha256,sourceSchemaVersion:167},retainUntil=new Date(Date.now()+400*86400000).toISOString(),published=new Map();let dispatches=0;
 const encrypt=createRecoveryFileEncryption(launch),attempt={view:()=>({header,reviewRequired:false}),async publish(reservation,path){dispatches++;const bytes=await readFile(path);assert.equal(bytes.length,reservation.byteSize);assert.equal(sha(bytes),reservation.sha256);const key='recovery/'+header.pointId+'/artifacts/'+reservation.artifactId+'.age',target=join(workspace,'captured-original-'+reservation.artifactId+'.age');await writeFile(target,bytes,{flag:'wx',mode:0o600});const artifact={key,versionId:'synthetic-version',byteSize:bytes.length,sha256:sha(bytes),retainUntil:reservation.retainUntil};published.set(key,{path:target,artifact});return artifact;}},vault={async retrieveEncryptedFile(artifact,path){const stored=published.get(artifact.key);assert(stored);assert.deepEqual(artifact,stored.artifact);const bytes=await readFile(stored.path);assert.equal(sha(bytes),artifact.sha256);await writeFile(path,bytes,{flag:'wx',mode:0o600});return artifact;}};
 const ports={encrypt,attempt,vault,readSource:async object=>{const bytes=original.files.get(object.key);assert(bytes);return Buffer.from(bytes);}},request={inventory,workspace,recipient:keys.recipient,retainUntil,candidateCapture:capture};
 for(const bad of [{...request,candidateCapture:capture.forRecoveryTools()},{...request,candidateCapture:{...capture}},{...request,inventory:structuredClone(inventory)},{...request,candidateCapture:undefined}])await assert.rejects(captureRecoveryOriginalArchive(bad,ports,signal));assert.equal(dispatches,0);
 const archive=(await captureRecoveryOriginalArchive(request,ports,signal)).forRecoveryTools();assert.equal(archive.heldCandidate,'periodClosing168');assert.equal(archive.normalRecoveryAdmitted,false);assert.equal(archive.entries.length,2);
 for(const entry of archive.entries){const plain=await run(age,['--decrypt','--identity',keys.path],{input:await readFile(published.get(entry.artifact.key).path)});try{assert.equal(sha(plain),entry.object.sha256);assert.deepEqual(plain,original.files.get(entry.object.key));}finally{plain.fill(0);}}
 const archives=[],primary=await closingOriginalPrimary168(original.files);
 try{for(const domain of ['expense_receipt','supplier_document','condition_photo']){
  const retained=await captureRecoveryRetainedArchive(request,{source:primary.source(domain),encrypt,attempt,vault},signal);assert.equal(verifiedPeriodClosing168RetainedArchive(retained).capture,capture);archives.push(retained);
 }}finally{await primary.close();}
 const restore=createPeriodClosing168ObjectRestore(launch),input={capture,archives,workspace,identityFile:keys.path};
 await assert.rejects(restore({...input,capture:capture.forRecoveryTools()},vault,signal));await assert.rejects(restore({...input,archives:archives.slice(1)},vault,signal));await assert.rejects(restore({...input,archives:archives.map(v=>v.forRecoveryTools())},vault,signal));
 const prepared=await restore(input,vault,signal),evidence=prepared.forRecoveryTools(),files=verifiedPeriodClosing168PreparedObjects(prepared);assert.equal(evidence.profile,'crest.held-period-closing168-prepared-objects.v1');assert.equal(evidence.publishedCount,2);assert.equal(evidence.quarantineCount,1);assert.equal(files.objects.length,3);assert.throws(()=>verifiedOwnerCustodyPreparedObjects(prepared));assert.throws(()=>JSON.stringify(prepared));
 for(const file of files.objects){const bytes=await readFile(file.path);assert.equal(sha(bytes),file.sha256);assert.deepEqual(bytes,original.files.get(file.key));}
 const application=await exerciseClosingObjectApply168({prepared,workspace,original,signal});
 const index=(await createPeriodClosing168OriginalIndexCapture(launch)({capture,archives,workspace,recipient:keys.recipient,retainUntil},{attempt,vault},signal).catch(error=>{console.log(JSON.stringify({originalIndexFailureFrames:error.cause?.sourceFrames}));throw error;})).forRecoveryTools();assert.equal(index.fileCount,3);assert.equal(index.pageCount,1);
 const captured=capture.forRecoveryTools();
 async function retain(value){const artifact=await attempt.publish({artifactId:randomUUID(),purpose:'manifest',byteSize:value.ciphertext.byteSize,sha256:value.ciphertext.sha256,retainUntil},value.path);return {artifact,plaintext:value.plaintext};}
 const data={database:await retain(captured.bundle.database),metadata:await retain(captured.bundle.encryptedInventory),observation:await retain(captured.sealedObservation)};
 assert.equal(captured.observation.schemaRuntimeMemberships.excludedCount,0);const {sourceEndpoint:_legacySourceEndpoint,schemaRuntimeMemberships:_legacyProjection,...legacyObservation}=captured.observation;void _legacySourceEndpoint;void _legacyProjection;const legacyBytes=Buffer.from(JSON.stringify({...legacyObservation,profile:'crest.period-closing-recovery-observation.v1'})+'\n');let legacySealed;try{legacySealed=(await encrypt({workspace,recipient:keys.recipient,bytes:legacyBytes},signal)).forRecoveryTools();}finally{legacyBytes.fill(0);}const legacyData={...data,observation:await retain(legacySealed)};
 const point=await captureClosingPointFixture168({capture,archives,workspace,keys,retainUntil,attempt,vault,launch,signal});
 const requestPath=join(workspace,'cold-originals-request.json');await writeFile(requestPath,JSON.stringify({index,data,legacyData,...point,workspace,identityFile:keys.path,age,artifacts:[...published]})+'\n',{flag:'wx',mode:0o600});const child=spawnSync(process.execPath,['--conditions=react-server',fileURLToPath(new URL('./closing-cold-originals168.mjs',import.meta.url)),requestPath],{encoding:'utf8',windowsHide:true,maxBuffer:1048576});if(child.status!==0){const diagnostic=child.stdout.split('\n').filter(Boolean).at(-1);if(diagnostic){const value=JSON.parse(diagnostic);console.log(JSON.stringify({coldOriginalFailureFrames:value.sourceFrames,recoveryStage:value.recoveryStage}));}}assert.equal(child.status,0);const cold=JSON.parse(child.stdout.trim());assert.equal(cold.freshProcessFileIndexAuthenticated,true);if(point.releaseArchiveKind==='actual-built-images')assert.equal(cold.imageProof.authenticatedRecoveredImagesImported,true);const linuxExclusion=sourceRuntime?await exerciseLinuxClosingExclusion168({requestPath,workspace,sourceRuntime}):{exercised:false};
 return{snapshotBoundOriginalInventoryVerified:true,clonedCaptureAndInventoryRefused:true,normalArchiveAdmissionRefused:true,publishedOriginalAndPreviewAuthenticated:2,retainedStagingQuarantined:1,allOriginalDomainsCovered:true,heldObjectPreparationVerified:true,originalDestinationApplicationVerified:application.heldDestinationApplicationVerified,application,coldRecovery:cold,linuxExclusion,durableVaultAcceptance:false,normalRecoveryAdmission:false,completeBackup:false};
}
