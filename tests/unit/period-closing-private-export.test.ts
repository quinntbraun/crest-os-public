import {it,expect,vi,afterEach} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('../../src/tooling/recovery-backup-lease',()=>({withRecoveryBackupLease:vi.fn()}));
vi.mock('../../src/tooling/period-closing-export-files',()=>({createPrivateClosingExport:vi.fn()}));
vi.mock('../../src/tooling/period-closing-export-capture',()=>({captureAndCompletePeriodClosingExport:vi.fn()}));
import pg from 'pg';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease';
import {createPrivateClosingExport} from '../../src/tooling/period-closing-export-files';
import {captureAndCompletePeriodClosingExport} from '../../src/tooling/period-closing-export-capture';
import {capturePrivatePeriodClosingExport as capture} from '../../src/tooling/period-closing-private-export';
const business='10000000-0000-4000-8000-000000000001';
afterEach(()=>{vi.restoreAllMocks();vi.resetAllMocks();});
function fixture(failure?:string){
 vi.spyOn(process,'platform','get').mockReturnValue('linux');const events:string[]=[],client=new pg.Client(),end=vi.spyOn(client,'end').mockImplementation(async()=>{events.push('end');});
 const signal=new AbortController().signal,request={client,businessId:business,appReleaseId:'a'.repeat(40),outputParent:'/synthetic-private-parent'},stage={} as Awaited<ReturnType<typeof createPrivateClosingExport>>;
 vi.mocked(withRecoveryBackupLease).mockImplementation(async(_c,_b,_s,work)=>{events.push('lease');return await work({signal} as never);});
 vi.mocked(createPrivateClosingExport).mockImplementation(async()=>{events.push('stage');if(failure==='stage')throw Error('SYNTHETIC_STAGE_FAILURE');return stage;});
 vi.mocked(captureAndCompletePeriodClosingExport).mockImplementation(async()=>{events.push('capture');if(failure==='capture')throw Error('SYNTHETIC_CAPTURE_FAILURE');return{completed:{} as never,proof:{} as never,normalRecoveryAdmission:false,completeBackup:false};});
 return{client,end,request,signal,stage,events};
}
it('composes one owned lease, private stage and committed capture before returning private evidence',async()=>{
 const f=fixture(),result=await capture(f.request,f.signal);expect(f.events).toEqual(['lease','stage','capture','end']);expect(createPrivateClosingExport).toHaveBeenCalledWith(f.request.outputParent,{businessId:business,appReleaseId:f.request.appReleaseId},f.signal);expect(captureAndCompletePeriodClosingExport).toHaveBeenCalledWith(expect.anything(),business,f.request.appReleaseId,f.stage);expect(result.forOperator().completeBackup).toBe(false);expect(()=>JSON.stringify(result)).toThrow('PERIOD_CLOSING_PRIVATE_EXPORT_PRIVATE');
});
it('closes its transferred session on both stage and capture failures',async()=>{
 for(const failure of ['stage','capture']){const f=fixture(failure);await expect(capture(f.request,f.signal)).rejects.toThrow('PERIOD_CLOSING_PRIVATE_EXPORT_REQUIRED');expect(f.end).toHaveBeenCalledOnce();if(failure==='stage')expect(f.events).toEqual(['lease','stage','end']);vi.restoreAllMocks();vi.resetAllMocks();}
});
it('refuses an already cancelled request before acquiring a lease or creating a stage',async()=>{
 const f=fixture(),controller=new AbortController();controller.abort();await expect(capture(f.request,controller.signal)).rejects.toThrow();expect(f.events).toEqual(['end']);
});
it('seals request values and closes the originally transferred session when caller input changes',async()=>{
 const f=fixture(),other=new pg.Client(),otherEnd=vi.spyOn(other,'end').mockResolvedValue();vi.mocked(createPrivateClosingExport).mockImplementation(async()=>{f.request.client=other;f.request.businessId='10000000-0000-4000-8000-000000000002';f.request.appReleaseId='c'.repeat(40);return f.stage;});
 await capture(f.request,f.signal);expect(f.end).toHaveBeenCalledOnce();expect(otherEnd).not.toHaveBeenCalled();expect(captureAndCompletePeriodClosingExport).toHaveBeenCalledWith(expect.anything(),business,'a'.repeat(40),f.stage);
});
it('refuses unsupported platforms before database or filesystem work',async()=>{
 const f=fixture();vi.spyOn(process,'platform','get').mockReturnValue('win32');await expect(capture(f.request,f.signal)).rejects.toThrow();expect(f.events).toEqual(['end']);
});
