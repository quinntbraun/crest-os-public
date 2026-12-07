import {beforeEach,expect,it,vi} from 'vitest';
import type {RecoveryBackupSnapshot} from '../../src/tooling/recovery-backup-lease.ts';
const state=vi.hoisted(()=>({live:new WeakSet<object>(),history:true}));
vi.mock('../../src/tooling/recovery-backup-lease.ts',()=>({isLiveRecoveryBackupSnapshot:(value:object)=>state.live.has(value)}));
vi.mock('../../src/tooling/unclassified173-identity.ts',()=>({unclassified173History:()=>state.history}));
import {verifyUnclassifiedInflowJournal} from '../../src/tooling/recovery-unclassified-inflow-journal.ts';
const valid={valid:true,events:5,lines:10,deposits:1,returns:2,bank_recredits:2};
const failure='RECOVERY_UNCLASSIFIED_INFLOW_JOURNAL_REVIEW_REQUIRED';
const fixture=(row:unknown=valid)=>{
 const query=vi.fn().mockResolvedValueOnce({rows:[]}).mockResolvedValueOnce({rows:[row]});
 const snapshot={databaseRole:'crest_backup_reader',query} as unknown as RecoveryBackupSnapshot;
 state.live.add(snapshot);return {snapshot,query};
};
beforeEach(()=>{state.history=true;});
it('returns bounded immutable posting evidence without claiming full reconciliation',async()=>{
 const f=fixture(),result=await verifyUnclassifiedInflowJournal(f.snapshot,AbortSignal.timeout(1000));
 expect(result).toEqual({events:5,lines:10,deposits:1,returns:2,bankRecredits:2,expectedPostingLinesVerified:true,fullFinancialInterpretationVerified:false,completeBackup:false});
 expect(Object.isFrozen(result)).toBe(true);expect(f.query).toHaveBeenCalledTimes(2);
});
it('rejects forged or incorrectly privileged snapshots before querying',async()=>{
 const query=vi.fn();await expect(verifyUnclassifiedInflowJournal({databaseRole:'crest_backup_reader',query} as unknown as RecoveryBackupSnapshot,AbortSignal.timeout(1000))).rejects.toThrow(failure);
 const snapshot={databaseRole:'postgres',query} as unknown as RecoveryBackupSnapshot;state.live.add(snapshot);
 await expect(verifyUnclassifiedInflowJournal(snapshot,AbortSignal.timeout(1000))).rejects.toThrow(failure);expect(query).not.toHaveBeenCalled();
});
it('refuses an unknown history before reading financial data',async()=>{
 state.history=false;const f=fixture();await expect(verifyUnclassifiedInflowJournal(f.snapshot,AbortSignal.timeout(1000))).rejects.toThrow(failure);expect(f.query).toHaveBeenCalledOnce();
});
it.each([{...valid,valid:false},{...valid,events:-1},{...valid,lines:'10'},{...valid,deposits:0},{...valid,returns:4},{...valid,bank_recredits:0},{...valid,lines:12},{...valid,events:Infinity},null])('refuses invalid or inconsistent evidence %#',async row=>{
 const f=fixture(row);await expect(verifyUnclassifiedInflowJournal(f.snapshot,AbortSignal.timeout(1000))).rejects.toThrow(failure);
});
it('refuses a lease that ends during the query',async()=>{
 const f=fixture();f.query.mockReset().mockResolvedValueOnce({rows:[]}).mockImplementationOnce(async()=>{state.live.delete(f.snapshot);return {rows:[valid]};});
 await expect(verifyUnclassifiedInflowJournal(f.snapshot,AbortSignal.timeout(1000))).rejects.toThrow(failure);
});
it('honors an abort before any query',async()=>{
 const f=fixture();await expect(verifyUnclassifiedInflowJournal(f.snapshot,AbortSignal.abort())).rejects.toThrow(failure);expect(f.query).not.toHaveBeenCalled();
});
it('does not expose a database error message',async()=>{
 const f=fixture();f.query.mockReset().mockRejectedValue(Error('synthetic private diagnostic'));
 await expect(verifyUnclassifiedInflowJournal(f.snapshot,AbortSignal.timeout(1000))).rejects.toThrow(failure);
});
