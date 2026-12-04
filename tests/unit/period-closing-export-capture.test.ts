import {it,expect,vi,beforeEach} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('../../src/bookkeeping/period-closing-export-stream',()=>({writePeriodClosingSourceVolumes:vi.fn()}));
import {writePeriodClosingSourceVolumes} from '../../src/bookkeeping/period-closing-export-stream';
import {captureAndCompletePeriodClosingExport as capture} from '../../src/tooling/period-closing-export-capture';
import type {RecoveryBackupLease} from '../../src/tooling/recovery-backup-lease';
const business='10000000-0000-4000-8000-000000000001';
beforeEach(()=>{vi.clearAllMocks();});
function fixture(failure?:string){
 const events:string[]=[],controller=new AbortController(),stage={writeVolume:vi.fn(async()=>{events.push('write');}),finishCommittedSnapshot:vi.fn(async()=>{events.push('finish');if(failure==='storage')throw Error('SYNTHETIC_STORAGE_FAILURE');return{directory:'synthetic-stage',manifestSha256:'b'.repeat(64),volumeCount:1,completeBackup:false as const,normalRecoveryAdmission:false as const};})};
 const lease={businessId:business,signal:controller.signal,assertHeld:vi.fn(async()=>{events.push('held');if(failure==='lost')throw Error('SYNTHETIC_LEASE_LOST');}),capture:vi.fn(),captureCommitted:vi.fn(async(work:Parameters<RecoveryBackupLease['captureCommitted']>[0])=>{
  events.push('begin');const value=await work({databaseRole:failure==='role'?'crest_backup_reader':'crest_export',query:vi.fn()} as never,controller.signal);
  if(failure==='commit')throw Error('SYNTHETIC_COMMIT_FAILURE');events.push('commit');if(failure==='abort')controller.abort();return{value,snapshot:{},transactionCommitted:failure!=='unconfirmed'};
 })} as unknown as RecoveryBackupLease;
 vi.mocked(writePeriodClosingSourceVolumes).mockImplementation(async(_b,_query,_check,_release,write)=>{await write('base',{manifest:'synthetic-part',files:{}});if(failure==='capture')throw Error('SYNTHETIC_CAPTURE_FAILURE');return{manifest:'synthetic-root',proof:{} as never};});
 return{lease,stage,events};
}
it('finishes only after confirmed commit and a held lease',async()=>{
 const f=fixture(),result=await capture(f.lease,business,'a'.repeat(40),f.stage);expect(f.events).toEqual(['begin','write','commit','held','finish']);expect(f.stage.finishCommittedSnapshot).toHaveBeenCalledWith('synthetic-root');expect(result.normalRecoveryAdmission).toBe(false);
});
it('never finishes failed, unconfirmed, cancelled or lost snapshots',async()=>{
 for(const failure of ['capture','commit','abort','unconfirmed','lost','role']){const f=fixture(failure);await expect(capture(f.lease,business,'a'.repeat(40),f.stage)).rejects.toThrow('PERIOD_CLOSING_EXPORT_CAPTURE_REQUIRED');expect(f.stage.finishCommittedSnapshot).not.toHaveBeenCalled();}
});
it('refuses mismatched business lock scope before reading or writing',async()=>{
 const f=fixture();await expect(capture(f.lease,'10000000-0000-4000-8000-000000000002','a'.repeat(40),f.stage)).rejects.toThrow();expect(f.events).toEqual([]);
});
it('does not hide a storage-finalization failure behind a successful commit',async()=>{
 const f=fixture('storage');await expect(capture(f.lease,business,'a'.repeat(40),f.stage)).rejects.toThrow();expect(f.events).toEqual(['begin','write','commit','held','finish']);
});
