import assert from 'node:assert/strict';
import {readFile,writeFile,lstat,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {keyPair,run} from './recovery-drill.mjs';
import {createRecoveryOfflineMaterialCapture} from '../../src/tooling/recovery-offline-material.ts';
import {materializePeriodClosing168RecoveryConfiguration,verifiedPeriodClosing168RecoveryConfiguration} from '../../src/tooling/period-closing-recovery-configuration.ts';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function slot(root,path){let value=root;const parts=path.slice(1).split('/');for(const part of parts.slice(0,-1))value=value[part];return {read:()=>value[parts.at(-1)],write:item=>{value[parts.at(-1)]=item;}};}

export async function captureClosingOfflineMaterial168(config,{workspace,keys,launch,signal}){
 const profile=structuredClone(config.profile),expected=[];
 for(const ref of config.references){const field=slot(profile,ref.path);if(ref.kind==='file'){const bytes=Buffer.from('Synthetic private file fixture '+ref.referenceId+'\n'),path=join(workspace,'offline-source-'+randomUUID());await writeFile(path,bytes,{flag:'wx',mode:0o600});field.write(path);expected.push({path:ref.path,kind:ref.kind,sha256:hash(bytes)});}else expected.push({path:ref.path,kind:ref.kind,sha256:hash(field.read())});}
 const independent=await keyPair(workspace);assert.notEqual(independent.path,keys.path);assert.notEqual(independent.recipient,keys.recipient);
 const captured=(await createRecoveryOfflineMaterialCapture(launch)({recipeSource:config.source,expected:config.target,profileSource:JSON.stringify(profile),workspace,recipient:independent.recipient},signal)).forRecoveryTools();
 return {path:captured.path,ciphertext:captured.ciphertext,plaintext:captured.plaintext,identityFile:independent.path,expected};
}

export async function exerciseClosingOfflineMaterial168({request,point,signal}){
 const kit=request.offlineMaterial,encrypted=await readFile(kit.path);assert.equal(encrypted.length,kit.ciphertext.byteSize);assert.equal(hash(encrypted),kit.ciphertext.sha256);
 await assert.rejects(run(request.age,['--decrypt','--identity',request.identityFile],{input:encrypted}));
 const plain=await run(request.age,['--decrypt','--identity',kit.identityFile],{input:encrypted});
 try{
  assert.equal(plain.length,kit.plaintext.byteSize);assert.equal(hash(plain),kit.plaintext.sha256);const source=plain.toString('utf8'),input={point,source,plaintext:kit.plaintext,parent:request.workspace},before=await readdir(request.workspace);
  await assert.rejects(materializePeriodClosing168RecoveryConfiguration({...input,point:point.forRecoveryTools()},signal));
  await assert.rejects(materializePeriodClosing168RecoveryConfiguration({...input,source:source+' '},signal));
  const altered=JSON.parse(source);altered.binding.referenceDirectoryId=randomUUID();const foreign=JSON.stringify(altered);await assert.rejects(materializePeriodClosing168RecoveryConfiguration({...input,source:foreign,plaintext:{byteSize:Buffer.byteLength(foreign),sha256:hash(foreign)}},signal));assert.deepEqual(await readdir(request.workspace),before);
  const result=await materializePeriodClosing168RecoveryConfiguration(input,signal),proof=result.forRecoveryTools(),verified=verifiedPeriodClosing168RecoveryConfiguration(result);assert.equal(verified.point,point);assert.throws(()=>JSON.stringify(result));assert.throws(()=>verifiedPeriodClosing168RecoveryConfiguration(proof));assert.equal(proof.credentialsRotated,false);assert.equal(proof.applicationStarted,false);const profile=JSON.parse(await readFile(verified.profilePath,'utf8'));
  if(process.platform==='linux')assert.equal((await lstat(verified.profilePath)).mode&0o077,0);
  for(const expected of kit.expected){const value=slot(profile,expected.path).read();assert.equal(hash(expected.kind==='file'?await readFile(value):value),expected.sha256);if(expected.kind==='file'&&process.platform==='linux')assert.equal((await lstat(value)).mode&0o077,0);}
  return {configuration:result,proof:{authenticatedPointConfigurationBound:true,separateMaterialDecryptionKeyExercised:true,backupKeyCannotOpenMaterial:true,secretAndPrivateFileReferencesChecked:kit.expected.length,originalDecryptionKeysPreserved:true,rawAndForeignAndChangedMaterialRefused:true,privateProfileMaterialized:true,linuxDirectoryFlush:proof.platformDirectoryFlush,credentialsRotated:false,certificateValidityVerified:false,independentCustodyVerified:false,applicationStarted:false}};
 }finally{plain.fill(0);encrypted.fill(0);}
}
