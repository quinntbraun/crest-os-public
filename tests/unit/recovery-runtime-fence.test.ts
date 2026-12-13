import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {it,expect,vi} from 'vitest';
import {fenceRecoveryRuntimeLogins,verifyRecoveryRuntimeFenceState} from '../../src/tooling/recovery-runtime-fence.ts';
import {readRecoveryRuntimeFenceReceipt} from '../../src/tooling/recovery-fence-journal.ts';
const base=()=>({expectedDatabase:'crest_test',incidentId:randomUUID(),operationId:randomUUID(),pointId:randomUUID(),authorizationEvidenceSha256:'a'.repeat(64),journalDirectory:'/private/incident'});
it('rejects owner/schema capabilities before querying or disabling any login',async()=>{
 const client=new pg.Client(),query=vi.spyOn(client,'query'),end=vi.spyOn(client,'end');await expect(fenceRecoveryRuntimeLogins({...base(),client,logins:[{name:'crest_runtime',capability:'crest_schema_owner' as never}]},new AbortController().signal)).rejects.toMatchObject({message:'RECOVERY_RUNTIME_FENCE_REVIEW_REQUIRED',stage:'input'});expect(query).not.toHaveBeenCalled();expect(end).toHaveBeenCalled();
});
it('pre-dispatch cancellation closes the transferred connection without a role mutation',async()=>{
 const client=new pg.Client(),query=vi.spyOn(client,'query'),controller=new AbortController();controller.abort();await expect(fenceRecoveryRuntimeLogins({...base(),client,logins:[{name:'crest_runtime',capability:'crest_web'}]},controller.signal)).rejects.toMatchObject({stage:'input'});expect(query).not.toHaveBeenCalled();
});
it('seals status receipt primitives and rejects coercible identities or extra authority',()=>{
 const receipt={profile:'crest.recovery-runtime-fence-receipt.v1',incidentId:randomUUID(),operationId:randomUUID(),pointId:randomUUID(),authorizationEvidenceSha256:'a'.repeat(64),database:'crest_test',endpoint:'b'.repeat(64),intentSha256:'c'.repeat(64),disabledSha256:'d'.repeat(64),drainedSha256:'e'.repeat(64)},parsed=readRecoveryRuntimeFenceReceipt(receipt);receipt.database='changed';expect(parsed.database).toBe('crest_test');expect(Object.isFrozen(parsed)).toBe(true);expect(()=>readRecoveryRuntimeFenceReceipt({...receipt,operationId:{toString:()=>receipt.operationId}})).toThrow();expect(()=>readRecoveryRuntimeFenceReceipt({...receipt,reopenAuthorized:true})).toThrow();
});
it('rejects malformed saved receipts before SQL and closes the owned status reader',async()=>{
 const client=new pg.Client(),query=vi.spyOn(client,'query'),end=vi.spyOn(client,'end');await expect(verifyRecoveryRuntimeFenceState({client,journalDirectory:'/private/incident',receipt:{profile:'untrusted'}},new AbortController().signal)).rejects.toMatchObject({message:'RECOVERY_RUNTIME_FENCE_STATE_REVIEW_REQUIRED',stage:'receipt'});expect(query).not.toHaveBeenCalled();expect(end).toHaveBeenCalled();
});
