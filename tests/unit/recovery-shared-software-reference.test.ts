import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {sharedSoftwareFixture} from '../support/shared-software-fixture.ts';
import {parseRecoverySharedSoftware,readRecoverySharedSoftware,recoverySharedSoftwareReference,recoverySharedSoftwareScope,recoverySharedSoftwareRestoreScope,signRecoverySharedSoftware} from '../../src/tooling/recovery-shared-software-reference.ts';
it('authenticates exact software bindings and retains immutable origin versions across point references',()=>{
 const f=sharedSoftwareFixture(),read=parseRecoverySharedSoftware(JSON.stringify(f.record),f.scope,f.keys.publicKey),point=randomUUID(),reference=recoverySharedSoftwareReference(point,read);
 expect(read).toEqual(f.record);expect(reference.pointId).toBe(point);expect(reference.software.originPointId).toBe(f.originPointId);expect(reference.completeBackup).toBe(false);expect(Object.isFrozen(read.artifacts[0])).toBe(true);
});
it.each(['businessId','referenceDirectoryId','recipient','build','worker','signer'])('refuses a %s change instead of relabeling cached software',kind=>{
 const f=sharedSoftwareFixture(),input={...f.input},other=generateKeyPairSync('ed25519');
 if(kind==='businessId')input.businessId=randomUUID();if(kind==='referenceDirectoryId')input.referenceDirectoryId=randomUUID();if(kind==='recipient')input.recipient='age1'+'b'.repeat(58);
 if(kind==='build')input.buildManifest={...input.buildManifest,sourceCommit:'f'.repeat(40)};if(kind==='worker')input.workerManifest={...input.workerManifest,archive:{...input.workerManifest.archive,sha256:'0'.repeat(64)}};
 const key=kind==='signer'?other.publicKey:f.keys.publicKey,scope=recoverySharedSoftwareScope(input,key);expect(scope.softwareId).not.toBe(f.scope.softwareId);expect(()=>readRecoverySharedSoftware(f.record,scope,key)).toThrow('RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED');
});
it.each(['signature','version','hash','foreign-point','missing-artifact','extra','activation'])('refuses %s tampering before reuse',kind=>{
 const f=sharedSoftwareFixture(),value=structuredClone(f.record) as unknown as Record<string,unknown>,artifacts=value.artifacts as Record<string,unknown>[];
 if(kind==='signature')value.signature='A'.repeat(86)+'==';if(kind==='version')artifacts[0]!.versionId='different';if(kind==='hash')artifacts[0]!.sha256='5'.repeat(64);if(kind==='foreign-point')artifacts[0]!.key=`recovery/${randomUUID()}/artifacts/${randomUUID()}.age`;if(kind==='missing-artifact')artifacts.pop();if(kind==='extra')value.extra=true;if(kind==='activation')(value.distribution as Record<string,unknown>).completeBackup=true;
 expect(()=>readRecoverySharedSoftware(value,f.scope,f.keys.publicKey)).toThrow('RECOVERY_SHARED_SOFTWARE_REVIEW_REQUIRED');
});
it('requires an actual scoped builder and an Ed25519 signing key, never a caller lookalike',()=>{
 const f=sharedSoftwareFixture();expect(()=>signRecoverySharedSoftware({...f,scope:{...f.scope}},f.keys.privateKey)).toThrow();expect(()=>signRecoverySharedSoftware(f,f.keys.publicKey)).toThrow();expect(()=>parseRecoverySharedSoftware('{"profile":1,"profile":2}',f.scope,f.keys.publicKey)).toThrow();
});
it('reconstructs restore scope only for the trusted business, recipient, public key and exact registered release',()=>{
 const f=sharedSoftwareFixture(),expected={businessId:f.scope.businessId,referenceDirectoryId:f.scope.referenceDirectoryId,recipient:f.input.recipient,appReleaseId:f.scope.release.appReleaseId,migrationRegistrySha256:f.scope.release.migrationRegistrySha256,sourceSchemaVersion:138},scope=recoverySharedSoftwareRestoreScope(JSON.parse(JSON.stringify(f.scope)),expected,f.keys.publicKey);expect(readRecoverySharedSoftware(f.record,scope,f.keys.publicKey)).toEqual(f.record);
 for(const changed of [{...expected,businessId:randomUUID()},{...expected,referenceDirectoryId:randomUUID()},{...expected,recipient:'age1'+'b'.repeat(58)},{...expected,sourceSchemaVersion:999},{...expected,migrationRegistrySha256:'0'.repeat(64)}])expect(()=>recoverySharedSoftwareRestoreScope(f.scope,changed,f.keys.publicKey)).toThrow();
 expect(()=>recoverySharedSoftwareRestoreScope(f.scope,expected,f.keys.privateKey)).toThrow();expect(()=>recoverySharedSoftwareRestoreScope({...f.scope,softwareId:'0'.repeat(64)},expected,f.keys.publicKey)).toThrow();
});
