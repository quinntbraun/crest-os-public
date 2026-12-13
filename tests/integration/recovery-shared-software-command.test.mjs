// Actual private Linux inputs and pinned tools. No provider requests or activation.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,chmod,rm} from 'node:fs/promises';
import {join,dirname,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {recoveryCaptureProfileFixture} from '../support/recovery-capture-profile-fixture.mjs';
import {readRecoveryCaptureProfile} from '../../src/tooling/recovery-capture-profile.ts';
import {createPinnedSharedSoftwareRecoveryRun} from '../../src/tooling/recovery-shared-software-command.ts';
assert.equal(process.env.CREST_ENV,'test');assert.equal(process.platform,'linux');
test('explicit shared-software composition loads separate private signing material and the real pinned capture tools',async()=>{
 const root=await mkdtemp(join(tmpdir(),'crest-shared-software-command-'));
 try{
  const fixture=recoveryCaptureProfileFixture(root),softwareReuse={privateKeyFile:join(root,'software-signing.pem'),publicKeyFile:join(root,'software-verification.pem'),registryDirectory:join(root,'registry')},keys=generateKeyPairSync('ed25519');await mkdir(softwareReuse.registryDirectory,{mode:0o700});
  const privateBytes=keys.privateKey.export({type:'pkcs8',format:'pem'}),publicBytes=keys.publicKey.export({type:'spki',format:'pem'});await writeFile(softwareReuse.privateKeyFile,privateBytes,{mode:0o600});await writeFile(softwareReuse.publicKeyFile,publicBytes,{mode:0o644});
  const profile=readRecoveryCaptureProfile({...fixture,schemaVersion:3,softwareReuse,tools:{pgDump:'/opt/crest-postgres/bin/pg_dump',age:'/opt/crest-age/age'},distribution:{...fixture.distribution,fileWorker:{manifestFile:join(root,'worker-manifest.json'),sourceFile:join(root,'worker-source.tar'),imageFile:join(root,'worker-image.tar')}}}).forRecoveryTools();
  const handle=await createPinnedSharedSoftwareRecoveryRun(profile,new AbortController().signal);assert.equal(typeof handle.run,'function');assert.equal(typeof handle.close,'function');handle.close();
  await chmod(softwareReuse.privateKeyFile,0o644);await assert.rejects(createPinnedSharedSoftwareRecoveryRun(profile,new AbortController().signal),{message:'RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED'});await chmod(softwareReuse.privateKeyFile,0o600);
  const foreign=generateKeyPairSync('ed25519');await writeFile(softwareReuse.publicKeyFile,foreign.publicKey.export({type:'spki',format:'pem'}));await assert.rejects(createPinnedSharedSoftwareRecoveryRun(profile,new AbortController().signal),{message:'RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED'});await writeFile(softwareReuse.publicKeyFile,publicBytes);
  await writeFile(softwareReuse.publicKeyFile,privateBytes);await assert.rejects(createPinnedSharedSoftwareRecoveryRun(profile,new AbortController().signal),{message:'RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED'});await writeFile(softwareReuse.publicKeyFile,publicBytes);
  const controller=new AbortController();controller.abort();await assert.rejects(createPinnedSharedSoftwareRecoveryRun(profile,controller.signal),{message:'RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED'});
  await assert.rejects(createPinnedSharedSoftwareRecoveryRun(readRecoveryCaptureProfile(fixture).forRecoveryTools(),new AbortController().signal),{message:'RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED'});
 }finally{assert.equal(dirname(root),tmpdir());assert(basename(root).startsWith('crest-shared-software-command-'));await rm(root,{recursive:true,force:true});}
});
