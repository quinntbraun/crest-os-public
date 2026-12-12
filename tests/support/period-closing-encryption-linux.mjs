import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,mkdir,readdir,open,copyFile,unlink,chmod,rename,symlink,link} from 'node:fs/promises';
import {join} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {unzipSync} from 'fflate';
import {createRecoveryReleaseFileEncryption,createRecoveryExportDecryption} from '../../src/tooling/recovery-database-capture.ts';
import {recoverEncryptedClosingExport} from '../../src/tooling/period-closing-export-recovery.ts';
import {encryptPrivateClosingExport} from '../../src/tooling/period-closing-export-encryption.ts';
import {readPrivateClosingExport} from '../../src/tooling/period-closing-export-files.ts';
import {parseClosingExportVolume} from '../../src/tooling/period-closing-export-manifest.ts';
import {readEncryptedClosingExport} from '../../src/tooling/period-closing-export-delivery.ts';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

export async function exerciseClosingExportEncryption(sourceDirectory,parent,signal){
 const workspace=await mkdtemp(join(parent,'encryption-check-')),identity=join(workspace,'identity.txt'),wrongIdentity=join(workspace,'other-identity.txt'),age='/tools/age/age',keygen='/tools/age/age-keygen';
 const pins=JSON.parse(await readFile('release/toolchain.json','utf8'));assert.equal(digest(await readFile('.local/owner-kit-linux-tools138/age-v'+pins.age.version+'-linux-amd64.tar.gz')),pins.age.linuxAmd64Sha256);
 for(const path of [identity,wrongIdentity]){const result=spawnSync(keygen,['-o',path]);assert.equal(result.status,0);}
 const publicResult=spawnSync(keygen,['-y',identity],{encoding:'utf8'});assert.equal(publicResult.status,0);const recipient=publicResult.stdout.trim();
 const encrypt=createRecoveryReleaseFileEncryption((command,args,env)=>{assert.equal(command,'age');return spawn(age,args,{env,stdio:['pipe','pipe','pipe']});});
 const source=await readPrivateClosingExport(sourceDirectory,signal),result=await encryptPrivateClosingExport({sourceDirectory,outputParent:workspace,recipient},encrypt,signal),output=result.forOperator().directory;
 assert.throws(()=>JSON.stringify(result));const rawCompletion=await readFile(join(output,'complete.json'),'utf8'),completion=JSON.parse(rawCompletion);assert.equal(digest(Buffer.from(rawCompletion)),result.forOperator().completionSha256);assert.equal(completion.completeBackup,false);assert.equal(completion.normalRecoveryAdmission,false);
 const fingerprint=result.forOperator().completionSha256,delivery=await readEncryptedClosingExport(output,fingerprint,signal);assert.throws(()=>JSON.stringify(delivery));assert.equal(delivery.forOperator().ciphertextIntegrityVerified,true);assert.equal(delivery.forOperator().plaintextAuthenticated,false);assert.deepEqual(delivery.forDecryption().ciphertexts,completion.ciphertexts);
 await assert.rejects(readEncryptedClosingExport(output,'0'.repeat(64),signal));await assert.rejects(delivery.readCiphertext('../identity.txt'));
 const fresh=spawnSync(process.execPath,['--conditions=react-server','scripts/verify-closing-export-delivery.mjs',output,fingerprint],{encoding:'utf8'});assert.equal(fresh.status,0);assert.equal(JSON.parse(fresh.stdout).ciphertextIntegrityVerified,true);assert.equal(JSON.parse(fresh.stdout).plaintextAuthenticated,false);
 const badCommand=spawnSync(process.execPath,['--conditions=react-server','scripts/verify-closing-export-delivery.mjs',output,'0'.repeat(64)],{encoding:'utf8'});assert.notEqual(badCommand.status,0);assert.equal(badCommand.stderr,'CLOSING_EXPORT_DELIVERY_REVIEW_REQUIRED\n');assert.equal(badCommand.stdout,'');
 const root=JSON.parse(source.forOperator().manifest);assert(!rawCompletion.includes(root.businessId));assert(!rawCompletion.includes('crest_accounting_period_closes'));
 function decrypt(file,expected){const result=spawnSync(age,['--decrypt','--identity',identity,join(output,file)],{maxBuffer:134217728});assert.equal(result.status,0);assert.equal(result.stdout.byteLength,expected.byteSize);assert.equal(digest(result.stdout),expected.sha256);return unzipSync(result.stdout);}
 for(const f of completion.ciphertexts){const bytes=await delivery.readCiphertext(f.file);assert.equal(bytes.length,f.byteSize);assert.equal(digest(bytes),f.sha256);}
 const metadata=decrypt(completion.metadata.ciphertext.file,completion.metadata.plaintext),index=JSON.parse(Buffer.from(metadata['encrypted-volumes.json']).toString('utf8'));
 assert.deepEqual(Object.keys(metadata).sort(),['complete.json','encrypted-volumes.json','manifest.json','staging.json']);assert.equal(index.volumes.length,root.volumes.length);assert.equal(Buffer.from(metadata['manifest.json']).toString(),source.forOperator().manifest);
 const recovered=await mkdtemp(join(workspace,'recovered-'));
 for(const [i,volume] of index.volumes.entries()){
  assert.equal(volume.name,root.volumes[i].name);const files=decrypt(volume.ciphertext.file,volume.plaintext),manifest=Buffer.from(files['manifest.json']),parsed=parseClosingExportVolume(manifest.toString(),volume.name);assert.equal(digest(manifest),root.volumes[i].manifestSha256);assert.deepEqual(Object.keys(files).sort(),['manifest.json',...parsed.files.map(f=>f.name)].sort());
  const target=join(recovered,volume.name);await mkdir(target,{mode:0o700});for(const [name,bytes] of Object.entries(files))await writeFile(join(target,name),bytes,{flag:'wx',mode:0o600});for(const f of parsed.files)assert.equal(digest(files[f.name]),digest(await source.readVolumeFile(volume.name,f.name)));
 }
 for(const name of ['staging.json','manifest.json','complete.json'])await writeFile(join(recovered,name),metadata[name],{flag:'wx',mode:0o600});
 const recoveredView=await readPrivateClosingExport(recovered,signal);assert.equal(recoveredView.forOperator().manifest,source.forOperator().manifest);
 const decryptExport=createRecoveryExportDecryption((command,args,env)=>{assert.equal(command,'age');return spawn(age,args,{env,stdio:['pipe','pipe','pipe']});}),recoveryRequest={directory:output,completionSha256:fingerprint,outputParent:workspace,workspace,identityFile:identity},productRecovery=await recoverEncryptedClosingExport(recoveryRequest,decryptExport,signal).catch(error=>{console.log(JSON.stringify({productExportRecoveryStage:error.stage,sourceFrames:error.cause?.sourceFrames}));throw error;});
 assert.throws(()=>JSON.stringify(productRecovery));assert.equal(productRecovery.forOperator().plaintextAuthenticated,true);const productView=await readPrivateClosingExport(productRecovery.forOperator().directory,signal);assert.equal(productView.forOperator().manifest,source.forOperator().manifest);for(const [name,bytes] of Object.entries(await source.readControlFiles()))assert.equal(digest((await productView.readControlFiles())[name]),digest(bytes));
 const commandRequest=join(workspace,'recovery-request.json');await writeFile(commandRequest,JSON.stringify({schemaVersion:1,...recoveryRequest,ageExecutable:age})+'\n',{mode:0o600,flag:'wx'});const recoveredCommand=spawnSync(process.execPath,['--conditions=react-server','scripts/recover-closing-export-delivery.mjs',commandRequest],{encoding:'utf8',maxBuffer:1048576});assert.equal(recoveredCommand.status,0);assert.equal(JSON.parse(recoveredCommand.stdout).plaintextAuthenticated,true);const commandView=await readPrivateClosingExport(JSON.parse(recoveredCommand.stdout).directory,signal);assert.equal(commandView.forOperator().manifest,source.forOperator().manifest);
 await assert.rejects(recoverEncryptedClosingExport({...recoveryRequest,identityFile:wrongIdentity},decryptExport,signal));const cancelled=new AbortController();cancelled.abort();await assert.rejects(recoverEncryptedClosingExport(recoveryRequest,decryptExport,cancelled.signal));
 if(root.closingRecordCount>0){let calls=0;const beforeRecovery=new Set(await readdir(workspace));await assert.rejects(recoverEncryptedClosingExport(recoveryRequest,async(...args)=>{if(++calls===3)throw Error('SYNTHETIC_LATER_VOLUME_FAILURE');return await decryptExport(...args);},signal));const interruptedRecovery=(await readdir(workspace)).filter(name=>!beforeRecovery.has(name)&&name.startsWith('recovered-closing-export-'));assert.equal(interruptedRecovery.length,1);assert(!(await readdir(join(workspace,interruptedRecovery[0]))).includes('complete.json'));}
 const wrong=spawnSync(age,['--decrypt','--identity',wrongIdentity,join(output,completion.metadata.ciphertext.file)]);assert.notEqual(wrong.status,0);
 if(root.closingRecordCount>0){
  async function clone(){const target=await mkdtemp(join(workspace,'copy-'));for(const name of await readdir(output))await copyFile(join(output,name),join(target,name));return target;}
  const missing=await clone();await unlink(join(missing,completion.ciphertexts[0].file));await assert.rejects(readEncryptedClosingExport(missing,fingerprint,signal));
  const incomplete=await clone();await unlink(join(incomplete,'complete.json'));await assert.rejects(readEncryptedClosingExport(incomplete,fingerprint,signal));
  const extra=await clone(),extraView=await readEncryptedClosingExport(extra,fingerprint,signal);await writeFile(join(extra,'undeclared.txt'),'Synthetic extra',{mode:0o600});await assert.rejects(readEncryptedClosingExport(extra,fingerprint,signal));await assert.rejects(extraView.readCiphertext(completion.ciphertexts[0].file));
  const publicPath=await clone();await chmod(publicPath,0o755);await assert.rejects(readEncryptedClosingExport(publicPath,fingerprint,signal));
  const symbolic=await clone(),symbolicPath=join(symbolic,completion.ciphertexts[0].file),held=join(workspace,'held-cipher.age');await rename(symbolicPath,held);await symlink(held,symbolicPath);await assert.rejects(readEncryptedClosingExport(symbolic,fingerprint,signal));
  const hard=await clone();await link(join(hard,completion.ciphertexts[0].file),join(workspace,'cipher-alias.age'));await assert.rejects(readEncryptedClosingExport(hard,fingerprint,signal));
  const changed=await clone(),changedView=await readEncryptedClosingExport(changed,fingerprint,signal);await writeFile(join(changed,'complete.json'),rawCompletion+'\n',{mode:0o600});await assert.rejects(readEncryptedClosingExport(changed,fingerprint,signal));await assert.rejects(changedView.readCiphertext(completion.ciphertexts[0].file));
  const replaced=await clone(),replacedView=await readEncryptedClosingExport(replaced,fingerprint,signal);await rename(replaced,replaced+'-held');await mkdir(replaced,{mode:0o700});await assert.rejects(replacedView.readCiphertext(completion.ciphertexts[0].file));
 }
 const damaged=join(output,completion.metadata.ciphertext.file),handle=await open(damaged,'r+');try{const byte=Buffer.alloc(1),at=(await handle.stat()).size-1;await handle.read(byte,0,1,at);byte[0]^=1;await handle.write(byte,0,1,at);await handle.sync();}finally{await handle.close();}
 const corrupted=spawnSync(age,['--decrypt','--identity',identity,damaged]);assert.notEqual(corrupted.status,0);
 await assert.rejects(readEncryptedClosingExport(output,fingerprint,signal));await assert.rejects(delivery.readCiphertext(completion.metadata.ciphertext.file));
 const before=new Set(await readdir(workspace));await assert.rejects(encryptPrivateClosingExport({sourceDirectory,outputParent:workspace,recipient},async()=>{throw Error('SYNTHETIC_ENCRYPTION_FAILURE');},signal));
 const interrupted=(await readdir(workspace)).filter(name=>!before.has(name));assert.equal(interrupted.length,1);const remaining=await readdir(join(workspace,interrupted[0]));assert(!remaining.includes('complete.json'));assert(!remaining.some(name=>name.endsWith('.zip')));
 console.log(JSON.stringify({encryptedClosingVolumesVerified:root.volumes.length,standardAgeAndZipDecryptionVerified:true,allDeclaredExportBytesRecovered:true,freshRecoveredSpoolReaderVerified:true,productRecoveryVerified:true,actualRecoveryCommandVerified:true,interruptedRecoveryRefused:root.closingRecordCount>0,fingerprintPinnedDeliveryReaderVerified:true,freshDeliveryReaderProcessVerified:true,deliveryFilesystemRefusalsVerified:root.closingRecordCount>0,wrongKeyRefused:true,corruptCiphertextRefused:true,failedEncryptionNotCompleted:true,temporaryPlaintextRemoved:true,originalApplicationFilesIncluded:false,normalRecoveryAdmission:false,completeBackup:false}));
}
