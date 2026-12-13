import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createOwnerCustodyObjectRestore,createOwnerFundingObjectRestore} from '../../src/tooling/owner-custody-object-restore.ts';
import {applyOwnerCustodyRecoveryObjects,applyOwnerFundingRecoveryObjects,applyRecoveryObjects} from '../../src/tooling/recovery-object-apply.ts';

it('copied candidate capture and archive metadata cannot start decryption',async()=>{
 const launch=vi.fn(),retrieveEncryptedFile=vi.fn(),restore=createOwnerCustodyObjectRestore(launch);
 await expect(restore({capture:{forRecoveryTools:()=>({originals:{objects:[]}})},archives:[],workspace:'unused',identityFile:'unused'},{retrieveEncryptedFile},new AbortController().signal)).rejects.toThrow('CUSTODY_OBJECT_RESTORE_REVIEW_REQUIRED');
 expect(launch).not.toHaveBeenCalled();expect(retrieveEncryptedFile).not.toHaveBeenCalled();
});

for(const [name,apply] of [['normal',applyRecoveryObjects],['held',applyOwnerCustodyRecoveryObjects],['funding',applyOwnerFundingRecoveryObjects]] as const){
 it(`${name} object application rejects copied preparation before storage or journal access`,async()=>{
  const begin=vi.fn(),view=vi.fn(),reserve=vi.fn(),prepared={forRecoveryTools:()=>({profile:'crest.held-custody-prepared-objects.v1',authenticatedFilesVerified:true,objectCount:14})};
  const ports={destinations:{expense_receipt:{begin}},journal:{view,reserve}} as unknown as Parameters<typeof apply>[1];
  await expect(apply(prepared,ports,new AbortController().signal)).rejects.toMatchObject({stage:'preflight'});
  expect(begin).not.toHaveBeenCalled();expect(view).not.toHaveBeenCalled();expect(reserve).not.toHaveBeenCalled();
 });
}

it('expanded funding preparation refuses copied capture before decrypting or reading the vault',async()=>{
 const launch=vi.fn(),retrieveEncryptedFile=vi.fn(),restore=createOwnerFundingObjectRestore(launch);
 await expect(restore({capture:{forRecoveryTools:()=>({profile:'crest.private-owner-funding-instance-candidate.v1',originals:{objects:[]}})},archives:[],workspace:'unused',identityFile:'unused'},{retrieveEncryptedFile},new AbortController().signal)).rejects.toThrow('FUNDING_OBJECT_RESTORE_REVIEW_REQUIRED');
 expect(launch).not.toHaveBeenCalled();expect(retrieveEncryptedFile).not.toHaveBeenCalled();
});
