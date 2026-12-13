import {randomUUID} from 'node:crypto';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {captureRecoveryOriginalArchive} from '../../src/tooling/recovery-original-archive.ts';
import {captureRecoveryRetainedArchive} from '../../src/tooling/recovery-retained-archive.ts';
import {transit149SourceProfile} from '../../src/tooling/transit149-catalog.ts';

const operations=[
 ['published',(input:unknown,ports:unknown)=>captureRecoveryOriginalArchive(input as Parameters<typeof captureRecoveryOriginalArchive>[0],ports as Parameters<typeof captureRecoveryOriginalArchive>[1],new AbortController().signal)],
 ['retained',(input:unknown,ports:unknown)=>captureRecoveryRetainedArchive(input as Parameters<typeof captureRecoveryRetainedArchive>[0],ports as Parameters<typeof captureRecoveryRetainedArchive>[1],new AbortController().signal)],
] as const;

for(const kind of ['ownerCustody','ownerFunding'] as const)for(const [name,capture] of operations){
 for(const copiedCapture of [false,true]){
  it(`${kind} ${name} archive refuses ${copiedCapture?'copied candidate evidence':'held inventory through normal admission'} before storage access`,async()=>{
   const read=vi.fn(),encrypt=vi.fn(),publish=vi.fn(),list=vi.fn(),inventory={profile:'crest.private-original-inventory.v1',heldCandidate:kind,objects:[],snapshotId:'00000001-00000001-1'};
   const input={inventory,workspace:'unused',recipient:'unused',retainUntil:new Date(Date.now()+30*86400000).toISOString(),...(copiedCapture?{candidateCapture:{forRecoveryTools:()=>({originals:inventory})}}:{})};
   const ports={readSource:read,source:{listRetained:list},encrypt,attempt:{view:()=>({header:{sourceSchemaVersion:150,migrationRegistrySha256:'a'.repeat(64),businessId:randomUUID()},reviewRequired:false}),publish},vault:{publishEncryptedFile:publish}};
   await expect(capture(input,ports)).rejects.toThrow(name==='published'?'RECOVERY_ORIGINAL_ARCHIVE_REVIEW_REQUIRED':'RECOVERY_RETAINED_ARCHIVE_REVIEW_REQUIRED');
   expect(read).not.toHaveBeenCalled();expect(list).not.toHaveBeenCalled();expect(encrypt).not.toHaveBeenCalled();expect(publish).not.toHaveBeenCalled();
  });
 }
}

it('retained archive keeps its original snapshot when caller replaces the input during storage listing',async()=>{
 const inventory={profile:'crest.private-original-inventory.v1',snapshotId:'original-snapshot',objects:[]};
 const input={inventory,workspace:'unused',recipient:'unused',retainUntil:new Date(Date.now()+30*86400000).toISOString()};
 const read=vi.fn(),encrypt=vi.fn(),publish=vi.fn();
 const ports={source:{async listRetained(){input.inventory={...inventory,snapshotId:'replacement-snapshot'};return {forRecoveryTools:()=>({domain:'expense_receipt',objects:[],observedAt:new Date().toISOString()})};},readObserved:read,async verifyStable(){return {verification:'two-matching-listings'};}},encrypt,attempt:{view:()=>({header:{pointId:randomUUID(),sourceSchemaVersion:149,migrationRegistrySha256:transit149SourceProfile.migrationRegistrySha256},reviewRequired:false}),publish},vault:{publishEncryptedFile:publish}};
 const result=await captureRecoveryRetainedArchive(input as unknown as Parameters<typeof captureRecoveryRetainedArchive>[0],ports as unknown as Parameters<typeof captureRecoveryRetainedArchive>[1],new AbortController().signal);
 expect(result.forRecoveryTools().snapshotId).toBe('original-snapshot');expect(read).not.toHaveBeenCalled();expect(encrypt).not.toHaveBeenCalled();expect(publish).not.toHaveBeenCalled();
});
