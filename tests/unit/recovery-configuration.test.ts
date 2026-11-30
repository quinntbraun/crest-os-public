import {randomUUID} from 'node:crypto';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {prepareRecoveryConfiguration,readRecoveryConfiguration,reconstructRecoveryConfiguration,requiredRecoveryConfigurationReferences,createRecoveryConfigurationArchive} from '../../src/tooling/recovery-configuration.ts';
import {recoveryConfigurationFixture} from '../support/recovery-configuration-fixture.ts';
import {openingJournal145SourceProfile} from '../../src/tooling/opening-journal145-catalog';
const signal=()=>new AbortController().signal;
it('reconstructs registered145 opening commands and their dependencies without starting the application',async()=>{
 const fixture=recoveryConfigurationFixture({businessId:randomUUID(),appReleaseId:'a'.repeat(40),migrationRegistrySha256:openingJournal145SourceProfile.migrationRegistrySha256,sourceSchemaVersion:145,referenceDirectoryId:randomUUID()});
 if(!('finance' in fixture.profile))throw Error('FINANCE_FIXTURE_REQUIRED');
 expect(fixture.profile.finance.features).toContain('openingJournalCommands');expect(fixture.profile.finance.features).toContain('openingPostedReports');
 const result=await reconstructRecoveryConfiguration({source:fixture.source,expected:fixture.target},async reference=>fixture.material.get(reference.referenceId)!,signal());
 expect(JSON.parse(result.forRecoveryTools().profileSource)).toEqual(fixture.profile);expect(result.forRecoveryTools().applicationStarted).toBe(false);expect(result.forRecoveryTools().completeBackup).toBe(false);
});
it('covers every current private profile section and retained keys without carrying their values',()=>{
 const fixture=recoveryConfigurationFixture(),recipe=readRecoveryConfiguration(fixture.source,fixture.target);expect(recipe.references.length).toBe(36);expect(recipe.externalMaterialAvailabilityVerified).toBe(false);for(const reference of fixture.references.filter(item=>item.kind==='secret'))expect(fixture.source).not.toContain(fixture.material.get(reference.referenceId));
 for(const path of ['/authentication/tokenKeys/1/key','/exports/keys/1/key','/calendar/calendarKeyMaterial','/supplierOriginals/worker/keyFile','/receipts/storage/secretAccessKey','/photos/storage/accessKeyId','/financeExports/connectionString'])expect(recipe.references.some(item=>item.path===path)).toBe(true);
 const prepared=prepareRecoveryConfiguration({profileSource:fixture.profileSource,binding:fixture.target,references:[...fixture.references].reverse()});expect(()=>JSON.stringify(prepared)).toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');expect(prepared.forRecoveryTools()).toEqual(recipe);
});
it('reconstructs the exact original profile through explicit offline references without starting resources',async()=>{
 const fixture=recoveryConfigurationFixture(),requests:string[]=[];const result=await reconstructRecoveryConfiguration({source:fixture.source,expected:fixture.target},async reference=>{requests.push(reference.referenceId);return fixture.material.get(reference.referenceId)!;},signal());expect(()=>JSON.stringify(result)).toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');expect(JSON.parse(result.forRecoveryTools().profileSource)).toEqual(fixture.profile);expect(requests).toEqual(fixture.recipe.references.map(item=>item.referenceId));expect(result.forRecoveryTools().applicationStarted).toBe(false);expect(result.forRecoveryTools().completeBackup).toBe(false);
});
it('replaces document storage credentials and all worker TLS paths with offline references',async()=>{
 const fixture=recoveryConfigurationFixture(),paths=fixture.references.filter(reference=>reference.path.startsWith('/openingDocuments/'));
 expect(paths.map(reference=>reference.path)).toEqual([
  '/openingDocuments/storage/accessKeyId','/openingDocuments/storage/secretAccessKey',
  '/openingDocuments/worker/caFile','/openingDocuments/worker/certFile','/openingDocuments/worker/keyFile',
 ]);
 for(const reference of paths)expect(fixture.recipe.template).not.toContain(fixture.material.get(reference.referenceId)!);
 const result=await reconstructRecoveryConfiguration({source:fixture.source,expected:fixture.target},async reference=>fixture.material.get(reference.referenceId)!,signal());
 expect(JSON.parse(result.forRecoveryTools().profileSource)).toEqual(fixture.profile);
 expect(()=>prepareRecoveryConfiguration({profileSource:fixture.profileSource,binding:fixture.target,references:fixture.references.filter(reference=>!reference.path.startsWith('/openingDocuments/'))})).toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');
 const resolver=vi.fn();
 await expect(reconstructRecoveryConfiguration({source:JSON.stringify({...fixture.recipe,references:fixture.recipe.references.filter(reference=>reference.path!=='/openingDocuments/storage/secretAccessKey')}),expected:fixture.target},resolver,signal())).rejects.toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');
 expect(resolver).not.toHaveBeenCalled();
});
it('preserves the old recipe material set when opening documents are not configured',async()=>{
 const fixture=recoveryConfigurationFixture(),profile=JSON.parse(fixture.profileSource);
 delete profile.openingDocuments;profile.capabilities=profile.capabilities.filter((name:string)=>name!=='openingDocuments');
 const profileSource=JSON.stringify(profile),references=fixture.references.filter(reference=>!reference.path.startsWith('/openingDocuments/'));
 expect(requiredRecoveryConfigurationReferences(profileSource)).toHaveLength(31);
 const recipe=prepareRecoveryConfiguration({profileSource,binding:fixture.target,references}).forRecoveryTools();
 const result=await reconstructRecoveryConfiguration({source:JSON.stringify(recipe),expected:fixture.target},async reference=>fixture.material.get(reference.referenceId)!,signal());
 expect(JSON.parse(result.forRecoveryTools().profileSource)).toEqual(profile);
});
it('requires exactly the configured private paths and distinct immutable reference identifiers',()=>{
 const fixture=recoveryConfigurationFixture(),input={profileSource:fixture.profileSource,binding:fixture.target,references:fixture.references};for(const references of [fixture.references.slice(1),[...fixture.references,fixture.references[0]!],fixture.references.map((item,index)=>index===1?{...item,referenceId:fixture.references[0]!.referenceId}:item),fixture.references.map((item,index)=>index===0?{...item,path:'/authentication/publicKey'}:item),fixture.references.map((item,index)=>index===0?{...item,kind:'file' as const}:item)])expect(()=>prepareRecoveryConfiguration({...input,references})).toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');
 expect(()=>prepareRecoveryConfiguration({...input,binding:{...fixture.target,businessId:randomUUID()}})).toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');expect(()=>requiredRecoveryConfigurationReferences(fixture.profileSource.replace('"schemaVersion":1','"schemaVersion":1,"unexpectedSecret":"do-not-keep"'))).toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');
});
it('rejects foreign, duplicate and altered recipes before resolving any material',async()=>{
 const fixture=recoveryConfigurationFixture(),resolver=vi.fn();for(const source of [JSON.stringify({...fixture.recipe,binding:{...fixture.target,referenceDirectoryId:randomUUID()}}),JSON.stringify({...fixture.recipe,references:fixture.recipe.references.slice(1)}),JSON.stringify({...fixture.recipe,template:fixture.recipe.template.replace('crest-recovery-reference:','altered-reference:')}),JSON.stringify({...fixture.recipe,template:JSON.stringify({...JSON.parse(fixture.recipe.template),unexpectedSecret:'do-not-keep'})}),JSON.stringify({...fixture.recipe,externalMaterialAvailabilityVerified:true}),fixture.source.replace('"profile":','"profile":"duplicate","profile":')])await expect(reconstructRecoveryConfiguration({source,expected:fixture.target},resolver,signal())).rejects.toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');expect(resolver).not.toHaveBeenCalled();
});
it('missing material, wrong reconstructed key types and cancellation return no usable profile',async()=>{
 const fixture=recoveryConfigurationFixture();await expect(reconstructRecoveryConfiguration({source:fixture.source,expected:fixture.target},async()=>{throw Error('private material unavailable');},signal())).rejects.toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');await expect(reconstructRecoveryConfiguration({source:fixture.source,expected:fixture.target},async()=> 'invalid',signal())).rejects.toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');await expect(reconstructRecoveryConfiguration({source:fixture.source,expected:fixture.target},async reference=>reference.path==='/authentication/loginKey'?Buffer.alloc(32,1).toString('base64url'):fixture.material.get(reference.referenceId)!,signal())).rejects.toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');const controller=new AbortController(),resolver=vi.fn();controller.abort();await expect(reconstructRecoveryConfiguration({source:fixture.source,expected:fixture.target},resolver,controller.signal)).rejects.toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');expect(resolver).not.toHaveBeenCalled();
});
it('minimal and managed-ingress recipes only require their actual configured material',()=>{
 const fixture=recoveryConfigurationFixture(undefined,false);expect(fixture.references.length).toBe(6);const {tls,...base}=fixture.profile;expect(tls).toBeDefined();const managed={...base,listen:{address:'0.0.0.0',port:3000},ingress:{kind:'render',serviceId:'srv-crest',hostname:'crest.onrender.com',peers:['127.0.0.1']}};const paths=requiredRecoveryConfigurationReferences(JSON.stringify(managed));expect(paths.length).toBe(4);expect(paths.every(item=>item.kind==='secret')).toBe(true);
});
it('refuses archive binding and recipe problems before invoking encryption or publishing',async()=>{
 const fixture=recoveryConfigurationFixture(),launch=vi.fn(),publish=vi.fn(),vault={publishEncryptedFile:vi.fn()},attempt={view:()=>({header:{...fixture.target,businessId:randomUUID()},reviewRequired:false}),publish};const run=createRecoveryConfigurationArchive(launch);await expect(run({source:fixture.source,expected:fixture.target,workspace:'/private',recipient:'invalid',retainUntil:new Date(Date.now()+400*86400000).toISOString()},{attempt,vault} as never,signal())).rejects.toThrow('RECOVERY_CONFIGURATION_REVIEW_REQUIRED');expect(launch).not.toHaveBeenCalled();expect(publish).not.toHaveBeenCalled();
});
