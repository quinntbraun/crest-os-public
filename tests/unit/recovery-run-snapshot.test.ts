import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const fixture=vi.hoisted(()=>({id:'00000003-00000001-1',capturedAt:'2026-12-11 23:59:12.123456+00',failAfterData:false,path:'',registry:''}));
vi.mock('../../src/tooling/recovery-data-archive.ts',()=>{
 const create=()=>async(_input:unknown,ports:{afterData:(data:unknown,lease:unknown,snapshot:unknown)=>Promise<void>})=>{
  await ports.afterData({pointId:'11111111-1111-4111-8111-111111111111',snapshotId:'00000003-00000001-1',retention:{data:'2027-01-30T00:00:00.000Z'}},{assertHeld:async()=>{},signal:new AbortController().signal},{id:fixture.id,capturedAt:fixture.capturedAt});
  if(fixture.failAfterData)throw Error('SYNTHETIC_LEASE_LOSS');
 };
 return{createRecoveryDataArchive:create,createPinnedRecoveryDataArchive:async()=>create()};
});
vi.mock('../../src/tooling/recovery-release-distribution.ts',()=>({
 readRecoveryReleaseManifest:(value:unknown)=>value,
 createRecoveryReleaseDistribution:()=>async()=>({forRecoveryTools:()=>({pointId:'11111111-1111-4111-8111-111111111111'})})
}));
vi.mock('../../src/tooling/recovery-configuration.ts',()=>({
 readRecoveryConfiguration:(_source:unknown,binding:unknown)=>({binding}),
 createRecoveryConfigurationArchive:()=>async(input:{expected:{referenceDirectoryId:string}})=>({forRecoveryTools:()=>({pointId:'11111111-1111-4111-8111-111111111111',binding:input.expected})})
}));
vi.mock('../../src/tooling/recovery-database-capture.ts',()=>({
 createRecoveryFileEncryption:()=>async()=>{await writeFile(fixture.path,'fictional encryption fixture');return{forRecoveryTools:()=>({path:fixture.path,ciphertext:{byteSize:28,sha256:'b'.repeat(64)},plaintext:{byteSize:12,sha256:'c'.repeat(64)}})};}
}));
import {createRecoveryRun,verifiedRecoveryRunSnapshot} from '../../src/tooling/recovery-run.ts';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
let directory:string;
beforeEach(async()=>{directory=await mkdtemp(join(tmpdir(),'crest-snapshot-unit-'));fixture.path=join(directory,'fictional.age');fixture.id='00000003-00000001-1';fixture.capturedAt='2026-12-11 23:59:12.123456+00';fixture.failAfterData=false;fixture.registry=resolutionReference176SourceProfile.migrationRegistrySha256;});
afterEach(async()=>{await rm(directory,{recursive:true,force:true});});
function execute(){
 const pointId='11111111-1111-4111-8111-111111111111',businessId='22222222-2222-4222-8222-222222222222',appReleaseId='a'.repeat(40),binding={businessId,appReleaseId,migrationRegistrySha256:fixture.registry,sourceSchemaVersion:176,referenceDirectoryId:'33333333-3333-4333-8333-333333333333'};
 const input={businessId,expectedAppReleaseId:appReleaseId,migrationRegistrySha256:fixture.registry,migrations:[],database:{},distribution:{manifest:{release:binding}},configuration:{source:'synthetic',expected:binding}};
 const ports={sources:{},vault:{},attempt:{view:()=>({header:{pointId},reviewRequired:false}),publish:async(value:{artifactId:string;byteSize:number;sha256:string;retainUntil:string})=>({key:'recovery/'+pointId+'/artifacts/'+value.artifactId+'.age',versionId:'fictional',byteSize:value.byteSize,sha256:value.sha256,retainUntil:value.retainUntil})}};
 return createRecoveryRun(()=>{throw Error('NO_REAL_TOOL_IN_UNIT_TEST');})(input as never,ports as never,new AbortController().signal);
}
it('retains the exact database timestamp on an opaque completed run without changing serialized formats',async()=>{
 const proof=await execute(),snapshot=verifiedRecoveryRunSnapshot(proof);expect(snapshot).toEqual({id:fixture.id,capturedAt:'2026-12-11 23:59:12.123456+00'});expect(Object.isFrozen(snapshot)).toBe(true);
 const candidate=proof.forRecoveryTools();expect(Object.keys(candidate).sort()).toEqual(['profile','pointId','snapshotId','manifest','manifestPlaintext','completeBackup'].sort());expect(candidate.completeBackup).toBe(false);expect(()=>JSON.stringify(proof)).toThrow('RECOVERY_RUN_REVIEW_REQUIRED');
 for(const value of [null,undefined,{},candidate,{...proof},JSON.parse(JSON.stringify(candidate))])expect(()=>verifiedRecoveryRunSnapshot(value)).toThrow('RECOVERY_RUN_REVIEW_REQUIRED');
});
it.each(['not a timestamp','infinity',''])('rejects invalid database timestamp %s',async value=>{fixture.capturedAt=value;await expect(execute()).rejects.toThrow('RECOVERY_RUN_REVIEW_REQUIRED');});
it('rejects a foreign snapshot and never promotes a run that loses its lease',async()=>{
 fixture.id='00000003-00000002-1';await expect(execute()).rejects.toThrow('RECOVERY_RUN_REVIEW_REQUIRED');fixture.id='00000003-00000001-1';fixture.failAfterData=true;await expect(execute()).rejects.toThrow('RECOVERY_RUN_REVIEW_REQUIRED');
});
