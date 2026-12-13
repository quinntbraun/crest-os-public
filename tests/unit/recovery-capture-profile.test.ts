import {it,expect} from 'vitest';
import {readRecoveryCaptureProfile} from '../../src/tooling/recovery-capture-profile.ts';
import {recoveryCaptureProfileFixture} from '../support/recovery-capture-profile-fixture.mjs';
it('accepts Supabase session routing while preserving the exact credential and TLS constraints',()=>{
 const original=recoveryCaptureProfileFixture(),url=new URL(original.databaseUrl);url.hostname='aws-0-us-east-2.pooler.supabase.com';url.port='5432';url.username='crest_backup_fixture.abcdefghijklmnopqrst';
 const profile={...original,databaseUrl:url.toString()},value=readRecoveryCaptureProfile(profile).forRecoveryTools();expect(value.databaseUrl).toBe(url.toString());expect(value.rootCertificateFile).toBe(original.rootCertificateFile);
 for(const change of [(u:URL)=>{u.port='6543';},(u:URL)=>{u.hostname='other.example.test';},(u:URL)=>{u.search='sslmode=disable';},(u:URL)=>{u.username='crest_backup_fixture.abcdefghijklmnopqrst.extra';}]){
  const changed=new URL(url);change(changed);expect(()=>readRecoveryCaptureProfile({...profile,databaseUrl:changed.toString()})).toThrow('RECOVERY_CAPTURE_PROFILE_REVIEW_REQUIRED');
 }
});
it('requires all three distinct worker artifact paths in the explicit version2 capture profile',()=>{
 const base=recoveryCaptureProfileFixture(),worker={manifestFile:base.recipeFile+'-worker',sourceFile:base.recipeFile+'-worker-source',imageFile:base.recipeFile+'-worker-image'};
 const profile={...base,schemaVersion:2,distribution:{...base.distribution,fileWorker:worker}},read=readRecoveryCaptureProfile(profile).forRecoveryTools();expect(read.schemaVersion).toBe(2);expect(read.distribution.fileWorker).toEqual(worker);expect(Object.isFrozen(read.distribution.fileWorker)).toBe(true);
 for(const value of [{...base,schemaVersion:2},{...profile,schemaVersion:1},{...profile,distribution:{...profile.distribution,fileWorker:{...worker,imageFile:base.distribution.imageFile}}},{...profile,distribution:{...profile.distribution,fileWorker:{...worker,sourceFile:'relative.tar'}}}])expect(()=>readRecoveryCaptureProfile(value)).toThrow('RECOVERY_CAPTURE_PROFILE_REVIEW_REQUIRED');
});
it('requires explicit separate signing-key and registry paths for software reuse without accepting offline decryption keys',()=>{
 const base=recoveryCaptureProfileFixture(),worker={manifestFile:base.recipeFile+'-worker',sourceFile:base.recipeFile+'-worker-source',imageFile:base.recipeFile+'-worker-image'},softwareReuse={privateKeyFile:base.recipeFile+'-signing.pem',publicKeyFile:base.recipeFile+'-verification.pem',registryDirectory:base.stateDirectory+'-software'};
 const profile={...base,schemaVersion:3,distribution:{...base.distribution,fileWorker:worker},softwareReuse},read=readRecoveryCaptureProfile(profile).forRecoveryTools();expect(read.schemaVersion).toBe(3);expect(read.softwareReuse).toEqual(softwareReuse);expect(Object.isFrozen(read.softwareReuse)).toBe(true);
 for(const value of [{...profile,schemaVersion:2},{...base,schemaVersion:3,softwareReuse},{...profile,softwareReuse:undefined},{...profile,softwareReuse:{...softwareReuse,privateKeyFile:'relative.pem'}},{...profile,softwareReuse:{...softwareReuse,privateKeyFile:softwareReuse.publicKeyFile}},{...profile,softwareReuse:{...softwareReuse,ageIdentityFile:base.recipeFile}}])expect(()=>readRecoveryCaptureProfile(value)).toThrow('RECOVERY_CAPTURE_PROFILE_REVIEW_REQUIRED');
});
it('retains only the explicit immutable private capture configuration',()=>{
 const original=recoveryCaptureProfileFixture(),capture=readRecoveryCaptureProfile(original),value=capture.forRecoveryTools();expect(()=>JSON.stringify(capture)).toThrow('RECOVERY_CAPTURE_PROFILE_REVIEW_REQUIRED');expect(value.vault.endpoint).toBe(original.vault.endpoint);expect(Object.isFrozen(value.sources.expense_receipt)).toBe(true);const before=value.vault.secretAccessKey;original.vault.secretAccessKey='changed';expect(value.vault.secretAccessKey).toBe(before);
});
it.each([7,35,400])('accepts only the adopted explicit retention tier%s',(days)=>{expect(readRecoveryCaptureProfile({...recoveryCaptureProfileFixture(),retentionDays:days}).forRecoveryTools().retentionDays).toBe(days);});
it('refuses private decryption keys and unknown fields rather than carrying them into a backup job',()=>{
 expect(()=>readRecoveryCaptureProfile({...recoveryCaptureProfileFixture(),privateAgeKey:'not-accepted'})).toThrow('RECOVERY_CAPTURE_PROFILE_REVIEW_REQUIRED');
});
it.each(['http://s3.us-west-004.backblazeb2.com','https://s3.us-west-004.backblazeb2.com?key=value','https://s3.us-west-004.backblazeb2.com/path','https://other.example.test','https://s3.us-east-005.backblazeb2.com'])('refuses a noncanonical or mismatched vault endpoint%s',(endpoint)=>{
 const profile=recoveryCaptureProfileFixture();profile.vault.endpoint=endpoint;expect(()=>readRecoveryCaptureProfile(profile)).toThrow('RECOVERY_CAPTURE_PROFILE_REVIEW_REQUIRED');
});
it.each(['https://hc-ping.com/not-a-uuid','http://hc-ping.com/00000000-0000-4000-8000-000000000000','https://hc-ping.com/00000000-0000-4000-8000-000000000000?create=1'])('refuses unsafe monitor configuration%s',(monitorPingUrl)=>{expect(()=>readRecoveryCaptureProfile({...recoveryCaptureProfileFixture(),monitorPingUrl})).toThrow('RECOVERY_CAPTURE_PROFILE_REVIEW_REQUIRED');});
it('refuses TLS-option overrides, relative files, bad chunk sizes and mixed primary buckets',()=>{
 const original=recoveryCaptureProfileFixture();
 for(const profile of[{...original,databaseUrl:original.databaseUrl+'?sslmode=disable'},{...original,rootCertificateFile:'relative.pem'},{...original,retentionDays:0},{...original,distribution:{...original.distribution,partByteSize:1}},{...original,sources:{...original.sources,condition_photo:original.sources.expense_receipt}}])expect(()=>readRecoveryCaptureProfile(profile)).toThrow('RECOVERY_CAPTURE_PROFILE_REVIEW_REQUIRED');
});
