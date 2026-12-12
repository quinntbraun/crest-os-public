import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createSourceExportDownloadReader} from '../../src/security/source-export-download-reader.ts';
import {sourceExportDeliveryFixture} from '../support/source-export-delivery-fixture.ts';
const signal=()=>new AbortController().signal;
it('passes the requesting session and current authorized actor to private storage, retaining both authorization checks and audit',async()=>{
 const f=sourceExportDeliveryFixture(),read=vi.fn(async(...args:unknown[])=>f.store.readVerified(...args.slice(2) as Parameters<typeof f.store.readVerified>)),consume=vi.fn(async()=>{});
 const reader=createSourceExportDownloadReader(f.businessId,f.api,{readVerifiedForSession:read});
 await reader.deliver('opaque-current-session',f.partRequest,signal(),consume);
 expect(read).toHaveBeenCalledTimes(1);expect(read.mock.calls[0]!.slice(0,2)).toEqual(['opaque-current-session',f.p.currentActorId]);
 expect(f.api.downloadPart).toHaveBeenCalledTimes(2);expect(f.api.recordDownloadAccess).toHaveBeenCalledTimes(1);expect(consume).toHaveBeenCalledTimes(1);expect(f.opened.dispose).toHaveBeenCalledTimes(1);
});
it('does not request storage credentials when owner access is refused',async()=>{
 const f=sourceExportDeliveryFixture(),read=vi.fn();f.api.downloadPart.mockRejectedValueOnce(Error('Refused'));
 const reader=createSourceExportDownloadReader(f.businessId,f.api,{readVerifiedForSession:read});
 await expect(reader.deliver('opaque',f.partRequest,signal(),async()=>{})).rejects.toThrow('SOURCE_EXPORT_DOWNLOAD_UNAVAILABLE');expect(read).not.toHaveBeenCalled();
});
it('refuses authority lost during private storage I/O without delivery or audit acknowledgement',async()=>{
 const f=sourceExportDeliveryFixture(),consume=vi.fn(async()=>{}),read=vi.fn(async()=>{f.api.downloadPart.mockRejectedValueOnce(Error('Revoked'));return f.opened as never;});
 const reader=createSourceExportDownloadReader(f.businessId,f.api,{readVerifiedForSession:read});
 await expect(reader.deliver('opaque',f.partRequest,signal(),consume)).rejects.toThrow('SOURCE_EXPORT_DOWNLOAD_UNAVAILABLE');
 expect(consume).not.toHaveBeenCalled();expect(f.api.recordDownloadAccess).not.toHaveBeenCalled();expect(f.opened.dispose).toHaveBeenCalledTimes(1);
});
it('refuses ambiguous storage wiring and captures the original trusted scoped method',async()=>{
 const f=sourceExportDeliveryFixture(),read=vi.fn(async()=>f.opened as never),store={readVerifiedForSession:read};
 expect(()=>createSourceExportDownloadReader(f.businessId,f.api,{...f.store,...store})).toThrow();
 const reader=createSourceExportDownloadReader(f.businessId,f.api,store);store.readVerifiedForSession=vi.fn(async()=>{throw Error('Replaced');});
 await reader.deliver('opaque',f.partRequest,signal(),async()=>{});expect(read).toHaveBeenCalledTimes(1);expect(store.readVerifiedForSession).not.toHaveBeenCalled();
});
