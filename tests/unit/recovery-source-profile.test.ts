import {ownerWorkspace167SourceProfile} from '../../src/tooling/owner-workspace167-catalog.ts';
import {formatInstanceSourceExport167} from '../../src/tooling/operator-source-export.ts';
import {ownerCustodyInterval165SourceProfile} from '../../src/tooling/owner-custody-interval165-catalog.ts';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile.ts';
import {openingFunds139SourceProfile as candidate} from '../../src/tooling/opening-funds139-source-profile.ts';
import {recoveryRoutineBaseline138} from '../../src/tooling/recovery-routine-baseline138.ts';
import {openingDocument142SourceProfile} from '../../src/tooling/opening-document142-catalog.ts';
import {openingBalanceDetails143SourceProfile} from '../../src/tooling/opening-balance-details143-catalog.ts';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry.ts';
import {recoveryConfigurationFixture} from '../support/recovery-configuration-fixture.ts';
import {prepareRecoveryConfiguration,readRecoveryConfiguration,reconstructRecoveryConfiguration} from '../../src/tooling/recovery-configuration.ts';
import {readRecoveryRunCandidate} from '../../src/tooling/recovery-run-restore.ts';
import {readRecoveryReleaseManifest} from '../../src/tooling/recovery-release-distribution.ts';
it('registers only the observed143 identity for normal capture and refuses changed or future registries',()=>{
 const candidate=openingBalanceDetails143SourceProfile,profile=recoveryCanonicalSourceProfile(143,candidate.migrationRegistrySha256);
 expect(profile.registered).toBe(true);expect(profile.routines.sha256).toBe(candidate.routineSha256);expect(profile.schema.sha256).toBe(candidate.schemaSha256);
 expect(recoverySourceProfileMatches(143,candidate.migrationRegistrySha256)).toBe(true);
 expect(recoverySourceProfileMatches(143,openingDocument142SourceProfile.migrationRegistrySha256)).toBe(false);expect(recoverySourceProfileMatches(144,candidate.migrationRegistrySha256)).toBe(false);
 const prior=JSON.parse(readFileSync(new URL('../support/registered142-migration-checksums.json',import.meta.url),'utf8'));
 prior.migrations.push({version:'20270227185000',file:'20270227185000_opening_balance_details_workspace.sql',sha256:candidate.migrationSha256});
 expect(readRecoveryCaptureRegistry(Buffer.from(JSON.stringify(prior,null,2)+'\n')).sourceSchemaVersion).toBe(143);
 prior.migrations.push({version:'20270228180000',file:'20270228180000_unregistered_future.sql',sha256:'b'.repeat(64)});expect(()=>readRecoveryCaptureRegistry(Buffer.from(JSON.stringify(prior,null,2)+'\n'))).toThrow('RECOVERY_SOURCE_PROFILE_REQUIRED');
});
it('preserves138 parsing while139 requires its exact reviewed registry, excluding future versions',()=>{
 expect(recoverySourceProfileMatches(138,'b'.repeat(64))).toBe(true);expect(recoverySourceProfileMatches(139,candidate.migrationRegistrySha256)).toBe(true);for(const version of [0,137,140,999,'139'])expect(recoverySourceProfileMatches(version,candidate.migrationRegistrySha256)).toBe(false);expect(recoverySourceProfileMatches(139,'b'.repeat(64))).toBe(false);
});
it('registers only the exact142 identity and refuses other142 or future143 identities',()=>{
 const candidate=openingDocument142SourceProfile,profile=recoveryCanonicalSourceProfile(142,candidate.migrationRegistrySha256);expect(profile.registered).toBe(true);expect(profile.routines.sha256).toBe(candidate.routineSha256);expect(profile.schema.sha256).toBe(candidate.schemaSha256);expect(recoverySourceProfileMatches(142,candidate.migrationRegistrySha256)).toBe(true);expect(recoverySourceProfileMatches(142,'b'.repeat(64))).toBe(false);expect(recoverySourceProfileMatches(143,candidate.migrationRegistrySha256)).toBe(false);expect(()=>recoveryCanonicalSourceProfile(142,'b'.repeat(64))).toThrow();
});
it('requires production activation to remain blocked on an explicit142 release manifest',()=>{
 const source=JSON.parse(readFileSync(new URL('../../release/compatibility.json',import.meta.url),'utf8'));
 const digest='a'.repeat(64),registry=openingDocument142SourceProfile.migrationRegistrySha256;
 const manifest={formatVersion:2,sourceCommit:'c'.repeat(40),workingTreeDirty:false,nodeVersion:'24.22.0',packageManager:'npm@11.19.1',lockfileSha256:digest,migrationRegistrySha256:registry,canonicalMaintenanceSha256:digest,toolchainSha256:digest,compatibility:{...source,schemaMaximum:142,productionActivation:'blocked'},containerImageId:'sha256:'+digest,buildIdentity:{schemaVersion:1,appReleaseId:digest.slice(0,40),sourceContentSha256:digest,migrationRegistrySha256:registry,sourceSchemaVersion:142},distributionDigest:'sha256:'+digest,imageArchive:{file:'crest-os-image.tar',byteSize:100,sha256:digest},sourceArchive:{file:'crest-os-source.tar',byteSize:100,sha256:digest},productionActivation:'blocked'};
 expect(readRecoveryReleaseManifest(manifest).buildIdentity.sourceSchemaVersion).toBe(142);expect(()=>readRecoveryReleaseManifest({...manifest,productionActivation:'accepted',compatibility:{...manifest.compatibility,productionActivation:'accepted'}})).toThrow();
});
it('canonical comparison requires the actual138 baseline or separately registered139 fingerprints',()=>{
 expect(recoveryCanonicalSourceProfile(138,recoveryRoutineBaseline138.migrationRegistrySha256).routines).toBe(recoveryRoutineBaseline138);expect(()=>recoveryCanonicalSourceProfile(138,'b'.repeat(64))).toThrow();const profile=recoveryCanonicalSourceProfile(139,candidate.migrationRegistrySha256);expect(profile.registered).toBe(true);expect(profile.routines.sha256).toBe(candidate.routineSha256);expect(profile.schema.sha256).toBe(candidate.schemaSha256);
});
it('prepares and reconstructs a139 configuration recipe without declaring external material verified',async()=>{
 const f=recoveryConfigurationFixture(),binding={...f.target,sourceSchemaVersion:139 as const,migrationRegistrySha256:candidate.migrationRegistrySha256};const recipe=prepareRecoveryConfiguration({profileSource:f.profileSource,binding,references:f.references}).forRecoveryTools(),source=JSON.stringify(recipe);expect(readRecoveryConfiguration(source,binding).binding.sourceSchemaVersion).toBe(139);const result=await reconstructRecoveryConfiguration({source,expected:binding},async reference=>f.material.get(reference.referenceId)! ,new AbortController().signal);expect(JSON.parse(result.forRecoveryTools().profileSource)).toEqual(f.profile);expect(recipe.externalMaterialAvailabilityVerified).toBe(false);
});
it('refuses a139 recipe with an unknown registry or another expected source version',()=>{
 const f=recoveryConfigurationFixture(),binding={...f.target,sourceSchemaVersion:139 as const};expect(()=>prepareRecoveryConfiguration({profileSource:f.profileSource,binding,references:f.references})).toThrow();expect(()=>readRecoveryConfiguration(f.source,{...f.target,sourceSchemaVersion:139,migrationRegistrySha256:candidate.migrationRegistrySha256})).toThrow();
});
it('reads139 recovery candidates with exact binding while retaining incomplete backup status',()=>{
 const expected={pointId:randomUUID(),businessId:randomUUID(),appReleaseId:'a'.repeat(40),sourceSchemaVersion:139 as const,migrationRegistrySha256:candidate.migrationRegistrySha256,referenceDirectoryId:randomUUID()},value={profile:'crest.verified-recovery-run-candidate.v1',pointId:expected.pointId,snapshotId:'00000003-00000001-1',manifest:{key:'recovery/'+expected.pointId+'/artifacts/'+randomUUID()+'.age',versionId:'synthetic',byteSize:100,sha256:'c'.repeat(64),retainUntil:new Date(Date.now()+400*86400000).toISOString()},manifestPlaintext:{byteSize:100,sha256:'d'.repeat(64)},completeBackup:false};expect(readRecoveryRunCandidate(JSON.stringify(value),expected).binding.sourceSchemaVersion).toBe(139);expect(()=>readRecoveryRunCandidate(JSON.stringify(value),{...expected,migrationRegistrySha256:'b'.repeat(64)})).toThrow();
});
function release(){const digest='a'.repeat(64),registry:string=candidate.migrationRegistrySha256;return{formatVersion:2,sourceCommit:'c'.repeat(40),workingTreeDirty:false,nodeVersion:'24.22.0',packageManager:'npm@11.19.1',lockfileSha256:digest,migrationRegistrySha256:registry,canonicalMaintenanceSha256:digest,toolchainSha256:digest,compatibility:{schemaVersion:1,appVersion:'0.1.0',databaseMajor:17,schemaMinimum:0,schemaMaximum:139,reportVersion:0,commandVersion:1,productionActivation:'blocked'},containerImageId:'sha256:'+digest,buildIdentity:{schemaVersion:1,appReleaseId:digest.slice(0,40),sourceContentSha256:digest,migrationRegistrySha256:registry,sourceSchemaVersion:139},distributionDigest:'sha256:'+digest,imageArchive:{file:'crest-os-image.tar',byteSize:100,sha256:digest},sourceArchive:{file:'crest-os-source.tar',byteSize:100,sha256:digest},productionActivation:'blocked'};}
it('requires consistent139 release compatibility and identity before distribution',()=>{expect(readRecoveryReleaseManifest(release()).release.sourceSchemaVersion).toBe(139);const value=release();value.compatibility.schemaMaximum=138;expect(()=>readRecoveryReleaseManifest(value)).toThrow();});
it('binds143 candidate release metadata to its exact registry and keeps activation blocked',()=>{
 const value=release();value.compatibility.schemaMaximum=143;value.migrationRegistrySha256=openingBalanceDetails143SourceProfile.migrationRegistrySha256;value.buildIdentity.migrationRegistrySha256=value.migrationRegistrySha256;value.buildIdentity.sourceSchemaVersion=143;
 expect(readRecoveryReleaseManifest(value).release.sourceSchemaVersion).toBe(143);
 value.productionActivation='ready';value.compatibility.productionActivation='ready';expect(()=>readRecoveryReleaseManifest(value)).toThrow();
});
it('rejects an unknown139 release registry and any candidate production-activation claim',()=>{const unknown=release();unknown.migrationRegistrySha256='b'.repeat(64);unknown.buildIdentity.migrationRegistrySha256=unknown.migrationRegistrySha256;expect(()=>readRecoveryReleaseManifest(unknown)).toThrow();const active=release();active.compatibility.productionActivation='ready';expect(()=>readRecoveryReleaseManifest(active)).toThrow();});

it('pins registered165 recovery to its own registry and catalogs without admitting older or future relabeling',()=>{const p=ownerCustodyInterval165SourceProfile,actual=recoveryCanonicalSourceProfile(165,p.migrationRegistrySha256);expect(recoverySourceProfileMatches(165,p.migrationRegistrySha256)).toBe(true);expect(actual.registered).toBe(true);expect(actual.routines.routineCount).toBe(1812);expect(actual.routines.sha256).toBe(p.routineSha256);expect(actual.schema.sha256).toBe(p.schemaSha256);for(const [version,digest]of [[164,p.migrationRegistrySha256],[166,p.migrationRegistrySha256],[165,'0'.repeat(64)]])expect(recoverySourceProfileMatches(version,digest)).toBe(false);});


it('admits the exact registered167 source and refuses altered registries or forged private captures',()=>{const profile=ownerWorkspace167SourceProfile,actual=recoveryCanonicalSourceProfile(167,profile.migrationRegistrySha256);expect(actual.registered).toBe(true);expect(recoverySourceProfileMatches(167,profile.migrationRegistrySha256)).toBe(true);const bytes=readFileSync('tests/support/registered167-migration-checksums.json'),root=JSON.parse(bytes.toString());expect(readRecoveryCaptureRegistry(bytes).sourceSchemaVersion).toBe(167);root.migrations[166].sha256='b'.repeat(64);expect(()=>readRecoveryCaptureRegistry(Buffer.from(JSON.stringify(root,null,2)+'\n'))).toThrow();expect(()=>readRecoveryCaptureRegistry(Buffer.concat([bytes,Buffer.from(' ')]))).toThrow();expect(()=>formatInstanceSourceExport167({forRecoveryTools:()=>({profile:'crest.private-instance-source167.v1',sourceSchemaVersion:167,sources:[]})})).toThrow('OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED');});
