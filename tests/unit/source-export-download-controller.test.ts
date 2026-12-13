import {AuthenticationError} from '../../src/client/authentication.ts';
import {it,expect,vi} from 'vitest';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {createSourceExportDownloadController} from '../../src/client/source-export-download-controller.ts';
import type {SourceExportDownloadView} from '../../src/client/source-export-download-controller.ts';
import {SourceExportDownloadClientError} from '../../src/client/source-export-downloads.ts';
import type {createSourceExportDownloadClient} from '../../src/client/source-export-downloads.ts';
import type {createSourceExportBrowserSave} from '../../src/client/source-export-browser-save.ts';
import type {authentication} from '../../src/client/authentication.ts';
import {SourceExportClientError,type sourceExportOwnerContext} from '../../src/client/source-exports.ts';
import {parseSourceExportOwnerContext} from '../../src/security/source-export-owner-context.ts';
import {parseSourceExportDownloadCatalogue,parseSourceExportDownloadHeader,parseSourceExportDownloadFile} from '../../src/security/source-export-download-contract.ts';
import {sourceExportDownloadFixture} from '../support/source-export-download-fixture.ts';
it('clears inventory and prepared bytes before notifying the workspace of ended access',async()=>{
 const f=fixture();await f.c.load();await f.c.prepare(f.first.files[0]!.partId);
 f.onAccessDenied.mockImplementation(()=>expect(f.c.view()).toMatchObject({files:[],packageInfo:null,prepared:null,canRequestSave:false}));
 f.session.mockRejectedValueOnce(new AuthenticationError('denied'));await f.c.prepare(f.first.files[1]!.partId);
 expect(f.onAccessDenied).toHaveBeenCalledOnce();expect(f.save.view()).toBeNull();expect(f.api.receive).toHaveBeenCalledOnce();
});
it.each(['actorId','businessId'] as const)('notifies the workspace of a changed %s before reading another part',async field=>{
 const f=fixture();await f.c.load();f.context.mockResolvedValueOnce({...f.contextValue,[field]:randomUUID()});await f.c.prepare(f.first.files[0]!.partId);
 expect(f.onAccessDenied).toHaveBeenCalledOnce();expect(f.api.receive).not.toHaveBeenCalled();expect(f.c.view()).toMatchObject({files:[],packageInfo:null,prepared:null});
});
it('does not classify a transport error as ended workspace access',async()=>{
 const f=fixture();await f.c.load();f.session.mockRejectedValueOnce(Error('connection unavailable'));await f.c.prepare(f.first.files[0]!.partId);
 expect(f.onAccessDenied).not.toHaveBeenCalled();expect(f.c.view()).toMatchObject({phase:'unavailable',files:[],prepared:null});
});
it('hides current-export metadata at a rate limit and rechecks the principal before resuming its saved catalogue',async()=>{
 const f=fixture(),current={...f.contextValue,profile:'crest.current-business-source-bundle.v1' as const,sourceSchemaVersion:134 as const};f.context.mockResolvedValue(current);await f.c.load();
 f.context.mockRejectedValueOnce(new SourceExportClientError('limited'));await f.c.prepare(f.first.files[0]!.partId);
 expect(f.c.view()).toMatchObject({phase:'review',files:[],packageInfo:null,total:null,loaded:0,prepared:null,canContinue:true,canPrepare:false});expect(f.api.receive).not.toHaveBeenCalled();
 await f.c.continueLoading();expect(f.c.view()).toMatchObject({phase:'ready',loaded:7,total:7,canPrepare:true});expect(f.api.catalogue).toHaveBeenCalledTimes(2);
 f.context.mockRejectedValueOnce(new SourceExportClientError('limited'));await f.c.prepare(f.first.files[0]!.partId);f.context.mockResolvedValueOnce({...current,actorId:randomUUID()});await f.c.continueLoading();
 expect(f.onAccessDenied).toHaveBeenCalledOnce();expect(f.c.view()).toMatchObject({files:[],packageInfo:null,prepared:null,canContinue:false});expect(f.api.receive).not.toHaveBeenCalled();
});
it('publishes a fresh loading state before waiting for authentication, including on reload', async () => {
 const f=fixture();
 const first=f.c.load();
 const checking={
  phase:'idle',busy:true,canLoad:false,canPrepare:false,
  message:'Checking sign-in and the file list…',
  files:[],packageInfo:null,prepared:null,loaded:0,total:null
 };
 expect(f.states.at(-1)).toMatchObject(checking);
 await first;
 expect(f.c.view().files).toHaveLength(7);
 f.api.catalogue.mockResolvedValueOnce(f.first);
 const prior=f.states.length;
 const next=f.c.load();
 expect(f.states[prior]).toMatchObject(checking);
 expect(f.states.at(-1)).toMatchObject(checking);
 await f.c.load();
 await next;
 expect(f.session).toHaveBeenCalledTimes(4);
 expect(f.c.view()).toMatchObject({phase:'ready',busy:false,loaded:7,total:7});
});
it('replaces the prior save status while preparing another file or comparing local bytes', async () => {
 const f=fixture();
 await f.c.load();
 await f.c.prepare(f.first.files[0]!.partId);
 expect(f.c.view().canRequestSave).toBe(true);
 const preparing=f.c.prepare(f.first.files[1]!.partId);
 expect(f.states.at(-1)).toMatchObject({
  busy:true, canRequestSave:false, prepared:null, message:'Checking the selected file…',
 });
 await preparing;
 f.c.requestSave();
 const comparing=f.c.compare(f.files);
 expect(f.states.at(-1)).toMatchObject({
  busy:true, canRequestSave:false, prepared:null, message:'Comparing files on this device…',
 });
 await comparing;
 expect(f.c.view().files.every(file=>file.comparison==='matching')).toBe(true);
 expect(f.api.receive).toHaveBeenCalledTimes(2);
});
function fixture(onAccessDenied=vi.fn()){
 const f=sourceExportDownloadFixture(),bodies=f.files.map((_,i)=>new Uint8Array(32).fill(65+i));for(const [i,file]of f.files.entries())file.sha256=createHash('sha256').update(bodies[i]!).digest('hex');for(const h of [f.header,f.first,f.second])h.manifestSha256=f.files.at(-1)!.sha256;
 const contextValue=parseSourceExportOwnerContext({schemaVersion:1,businessId:f.businessId,actorId:f.actorId,appReleaseId:'a'.repeat(40),profile:'crest.business-source-journal-bundle.v1',sourceSchemaVersion:43,writeState:'ready',recoveryEpoch:f.epoch}),proof={csrfToken:randomBytes(32).toString('base64url'),expiresAt:Date.now()+60000},session=vi.fn<typeof authentication.session>().mockResolvedValue(proof),context=vi.fn<typeof sourceExportOwnerContext>().mockResolvedValue(contextValue),states:SourceExportDownloadView[]=[];
 type Api=ReturnType<typeof createSourceExportDownloadClient>;type Save=ReturnType<typeof createSourceExportBrowserSave>;
 const first=parseSourceExportDownloadCatalogue(f.first,f.businessId,f.pageRequest),second=parseSourceExportDownloadCatalogue(f.second,f.businessId,{exportJobId:f.jobId,generationId:f.generationId,afterOrdinal:5});let held:ReturnType<Save['view']>=null,expired:()=>void=()=>{};
 const save={prepare:vi.fn<Save['prepare']>().mockImplementation(async value=>{held={fileName:value.file.fileName,bytes:value.file.bytes,expiresAt:Date.now()+50000,state:'prepared'};}),view:vi.fn<Save['view']>().mockImplementation(()=>held),request:vi.fn<Save['request']>().mockImplementation(()=>{if(!held)throw Error();held={...held,state:'requested'};return{state:'requested',fileName:held.fileName};}),clear:vi.fn(()=>{held=null;}),dispose:vi.fn(()=>{held=null;}),toJSON(){throw Error();}} satisfies Save,saveFactory=vi.fn<typeof createSourceExportBrowserSave>().mockImplementation(callback=>{expired=()=>{held=null;callback?.();};return save;});
 const api={catalogue:vi.fn<Api['catalogue']>().mockResolvedValueOnce(first).mockResolvedValue(second),receive:vi.fn<Api['receive']>().mockImplementation(async(inputHeader,inputFile,_proof,signal,consume)=>{const header=parseSourceExportDownloadHeader(inputHeader,f.businessId,f.jobId,f.generationId),file=parseSourceExportDownloadFile(inputFile),bytes=bodies[file.ordinal-1]!.slice();try{await consume({header,file,bytes},signal);}finally{bytes.fill(0);}}),toJSON(){throw Error();}} satisfies Api,factory=vi.fn<typeof createSourceExportDownloadClient>().mockReturnValue(api),c=createSourceExportDownloadController({onAccessDenied,jobId:f.jobId,change:v=>states.push(v),session,context,api:factory,save:saveFactory}),files=bodies.map((bytes,i)=>new File([bytes],f.files[i]!.fileName));
 return{...f,onAccessDenied,bodies,files,first,second,contextValue,proof,session,context,states,save,saveFactory,api,factory,c,expired:()=>expired()};
}
it('loads and completely validates pinned pages with fresh owner context and no automatic file requests',async()=>{const f=fixture();expect(f.api.catalogue).not.toHaveBeenCalled();await f.c.load();expect(f.c.view()).toMatchObject({phase:'ready',loaded:7,total:7,canPrepare:true,canCompare:true,canContinue:false,canRequestSave:false});expect(f.c.view().files.every(v=>v.comparison==='unchecked')).toBe(true);expect(f.session).toHaveBeenCalledTimes(2);expect(f.context).toHaveBeenCalledTimes(2);expect(f.api.catalogue.mock.calls[1]?.[0]).toEqual({exportJobId:f.jobId,generationId:f.generationId,afterOrdinal:5});expect(f.api.catalogue.mock.calls[1]?.[3]).toEqual(f.header);expect(f.api.receive).not.toHaveBeenCalled();expect(f.saveFactory).not.toHaveBeenCalled();});
it('does not prepare, save, compare or continue before a complete inventory exists',async()=>{const f=fixture();await f.c.prepare(f.files[0]!.name);f.c.requestSave();await f.c.compare(f.files);await f.c.continueLoading();expect(f.session).not.toHaveBeenCalled();expect(f.api.receive).not.toHaveBeenCalled();expect(f.saveFactory).not.toHaveBeenCalled();});
it('prepares only a loaded part after fresh current context and never clicks automatically',async()=>{const f=fixture();await f.c.load();await f.c.prepare(randomUUID());expect(f.api.receive).not.toHaveBeenCalled();await f.c.prepare(f.files[0]!.name);expect(f.api.receive).not.toHaveBeenCalled();await f.c.prepare(f.first.files[0]!.partId);expect(f.session).toHaveBeenCalledTimes(3);expect(f.save.prepare).toHaveBeenCalledOnce();expect(f.save.prepare.mock.calls[0]?.[2]).toBe(f.proof.expiresAt);expect(f.save.request).not.toHaveBeenCalled();expect(f.c.view()).toMatchObject({phase:'prepared',canRequestSave:true});expect(JSON.stringify(f.c.view())).not.toContain(f.proof.csrfToken);});
it('requests a browser save synchronously once without another server action or saved claim',async()=>{const f=fixture();await f.c.load();await f.c.prepare(f.first.files[0]!.partId);const sessions=f.session.mock.calls.length;f.c.requestSave();expect(f.save.request).toHaveBeenCalledOnce();expect(f.c.view()).toMatchObject({phase:'requested',canRequestSave:false});expect(f.c.view().message).toContain('saving has not been confirmed');f.c.requestSave();expect(f.save.request).toHaveBeenCalledOnce();expect(f.session).toHaveBeenCalledTimes(sessions);expect(f.api.receive).toHaveBeenCalledOnce();});
it('compares actual selected bytes offline and never requests missing or invalid parts automatically',async()=>{const f=fixture();await f.c.load();await f.c.compare(f.files);expect(f.c.view().files.every(v=>v.comparison==='matching')).toBe(true);expect(f.c.view().message).toContain('not a complete backup');await f.c.compare(f.files.slice(1));expect(f.c.view().files[0]?.comparison).toBe('missing');const corrupt=[...f.files];corrupt[0]=new File([new Uint8Array(32)],f.files[0]!.name);await f.c.compare(corrupt);expect(f.c.view().files[0]?.comparison).toBe('invalid');expect(f.c.view().files.slice(1).every(v=>v.comparison==='matching')).toBe(true);expect(f.session).toHaveBeenCalledTimes(2);expect(f.api.receive).not.toHaveBeenCalled();});
it('counts unrelated selections and leaves their private name out of the view',async()=>{const f=fixture();await f.c.load();await f.c.compare([...f.files,new File(['private'],'personal-finances.txt')]);expect(f.c.view().extraCount).toBe(1);expect(JSON.stringify(f.c.view())).not.toContain('personal-finances');});
it.each(['actorId','businessId','recoveryEpoch','appReleaseId','pause'] as const)('refuses changed %s before reading file bytes and clears old inventory',async field=>{const f=fixture();await f.c.load();f.context.mockResolvedValueOnce(field==='pause'?{...f.contextValue,writeState:'paused',recoveryEpoch:null}:{...f.contextValue,[field]:field==='appReleaseId'?'b'.repeat(40):randomUUID()});await f.c.prepare(f.first.files[0]!.partId);expect(f.api.receive).not.toHaveBeenCalled();expect(f.c.view()).toMatchObject({phase:'unavailable',files:[],prepared:null,canPrepare:false});});
it('clears a prepared copy before another authentication failure',async()=>{const f=fixture();await f.c.load();await f.c.prepare(f.first.files[0]!.partId);f.session.mockRejectedValueOnce(Error('private provider response'));await f.c.prepare(f.first.files[1]!.partId);expect(f.save.clear).toHaveBeenCalled();expect(f.api.receive).toHaveBeenCalledOnce();expect(f.c.view()).toMatchObject({phase:'unavailable',prepared:null,files:[]});expect(f.c.view().message).not.toContain('private provider');});
it('preserves the exact checked position after rate limiting and resumes only by explicit action',async()=>{const f=fixture();f.api.catalogue.mockReset().mockResolvedValueOnce(f.first).mockRejectedValueOnce(new SourceExportDownloadClientError('limited')).mockResolvedValue(f.second);await f.c.load();expect(f.c.view()).toMatchObject({phase:'ready',loaded:5,total:7,packageInfo:null,canContinue:true,canPrepare:false,files:[]});expect(f.api.catalogue).toHaveBeenCalledTimes(2);await f.c.continueLoading();expect(f.api.catalogue.mock.calls[2]?.[0]).toEqual({exportJobId:f.jobId,generationId:f.generationId,afterOrdinal:5});expect(f.c.view()).toMatchObject({loaded:7,canContinue:false,canPrepare:true});});
it('discards partial metadata after a failed or changed page',async()=>{const f=fixture();f.api.catalogue.mockReset().mockResolvedValueOnce(f.first).mockResolvedValueOnce({...f.second,totalBytes:225});await f.c.load();expect(f.c.view()).toMatchObject({phase:'unavailable',loaded:0,total:null,files:[],canContinue:false});});
it('checks proof expiry after delayed context before any catalogue dispatch',async()=>{const f=fixture();let clock:ReturnType<typeof vi.spyOn>|undefined;f.context.mockImplementationOnce(async()=>{clock=vi.spyOn(Date,'now').mockReturnValue(f.proof.expiresAt+1);return f.contextValue;});try{await f.c.load();expect(f.api.catalogue).not.toHaveBeenCalled();expect(f.c.view().phase).toBe('unavailable');}finally{clock?.mockRestore();}});
it('withholds prepared success and clears the temporary copy after late receive failure',async()=>{const f=fixture();await f.c.load();f.api.receive.mockImplementationOnce(async(inputHeader,inputFile,_proof,signal,consume)=>{const header=parseSourceExportDownloadHeader(inputHeader,f.businessId,f.jobId,f.generationId),file=parseSourceExportDownloadFile(inputFile);await consume({header,file,bytes:f.bodies[0]!.slice()},signal);throw Error('uncertain socket');});await f.c.prepare(f.first.files[0]!.partId);expect(f.save.prepare).toHaveBeenCalledOnce();expect(f.c.view()).toMatchObject({phase:'unavailable',prepared:null,files:[]});});
it('recovers an explicit browser save failure without claiming persistence',async()=>{const f=fixture();await f.c.load();await f.c.prepare(f.first.files[0]!.partId);f.save.request.mockImplementationOnce(()=>{throw Error('private OS detail');});f.c.requestSave();expect(f.c.view()).toMatchObject({phase:'ready',canRequestSave:false,prepared:null});expect(f.c.view().message).toContain('could not be requested');expect(f.c.view().message).not.toContain('private OS');});
it('updates controls when the prepared copy expires',async()=>{const f=fixture();await f.c.load();await f.c.prepare(f.first.files[0]!.partId);f.expired();expect(f.c.view()).toMatchObject({prepared:null,canRequestSave:false,canPrepare:true});expect(f.c.view().message).toContain('expired');});
it('clears prepared bytes, metadata and comparison on lifecycle review without another request',async()=>{const f=fixture();await f.c.load();await f.c.compare(f.files);await f.c.prepare(f.first.files[0]!.partId);f.c.reviewOnReturn();expect(f.c.view()).toMatchObject({phase:'review',files:[],prepared:null,loaded:0,total:null,canLoad:true,canRequestSave:false});expect(f.save.clear).toHaveBeenCalled();expect(f.session).toHaveBeenCalledTimes(3);});
it.each(['review','dispose'] as const)('ignores a late catalogue result after %s and never exposes another view',async kind=>{const f=fixture();let finish:(v:typeof f.first)=>void=()=>{};f.api.catalogue.mockReset().mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));const work=f.c.load();await vi.waitFor(()=>expect(f.api.catalogue).toHaveBeenCalledOnce());if(kind==='review')f.c.reviewOnReturn();else f.c.dispose();const count=f.states.length;finish(f.first);await work;expect(f.states).toHaveLength(count);expect(f.c.view().files).toEqual([]);expect(f.api.catalogue).toHaveBeenCalledOnce();});
it('ignores a late prepared callback after review and aborts its signal',async()=>{const f=fixture();await f.c.load();let finish:()=>void=()=>{},captured:AbortSignal|undefined;f.api.receive.mockImplementationOnce(async(_header,_file,_proof,signal)=>{captured=signal;await new Promise<void>(resolve=>{finish=resolve;});});const work=f.c.prepare(f.first.files[0]!.partId);await vi.waitFor(()=>expect(f.api.receive).toHaveBeenCalledOnce());f.c.reviewOnReturn();finish();await work;expect(captured?.aborted).toBe(true);expect(f.c.view()).toMatchObject({phase:'review',prepared:null,files:[]});expect(f.save.prepare).not.toHaveBeenCalled();});
it('does not overlap file actions or remember a previous comparison after explicit reload',async()=>{const f=fixture();await f.c.load();await f.c.compare(f.files);f.api.catalogue.mockReset().mockResolvedValueOnce(f.first).mockResolvedValue(f.second);await f.c.load();expect(f.c.view().files.every(v=>v.comparison==='unchecked')).toBe(true);expect(f.c.view().prepared).toBeNull();});
it('refuses malformed job IDs before any construction side effect',()=>{expect(()=>createSourceExportDownloadController({jobId:'unsafe',change:vi.fn()})).toThrow('SOURCE_EXPORT_DOWNLOAD_REVIEW_REQUIRED');});
it('ignores overlapping actions while a file receive is active',async()=>{const f=fixture();await f.c.load();let finish:()=>void=()=>{};f.api.receive.mockImplementationOnce(async()=>new Promise<void>(resolve=>{finish=resolve;}));const work=f.c.prepare(f.first.files[0]!.partId);await vi.waitFor(()=>expect(f.api.receive).toHaveBeenCalledOnce());await f.c.prepare(f.first.files[1]!.partId);await f.c.compare(f.files);f.c.requestSave();expect(f.api.receive).toHaveBeenCalledOnce();expect(f.save.request).not.toHaveBeenCalled();expect(f.c.view().canCompare).toBe(false);f.c.reviewOnReturn();finish();await work;});
it('cancels an actual stalled local File read on review and returns no comparison',async()=>{const f=fixture();await f.c.load();let started=false,cancelled=false;const file=new File([new Uint8Array(32)],f.files[0]!.name);Object.defineProperty(file,'stream',{value:()=>new ReadableStream<Uint8Array>({start(){started=true;},cancel(){cancelled=true;}})});const work=f.c.compare([file,...f.files.slice(1)]);await vi.waitFor(()=>expect(started).toBe(true));f.c.reviewOnReturn();await work;expect(cancelled).toBe(true);expect(f.c.view()).toMatchObject({phase:'review',files:[],extraCount:0});});
it('composes the controller with actual Blob preparation, explicit DOM request and selected-byte comparison',async()=>{
 const f=fixture(),blobs:Blob[]=[],click=vi.fn(),remove=vi.fn(),revoke=vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{});vi.spyOn(URL,'createObjectURL').mockImplementation(blob=>{if(!(blob instanceof Blob))throw Error();blobs.push(blob);return 'blob:synthetic-composition';});vi.stubGlobal('document',{body:{append:vi.fn()},createElement:()=>({href:'',download:'',rel:'',hidden:false,click,remove})});
 const c=createSourceExportDownloadController({jobId:f.jobId,change:vi.fn(),session:f.session,context:f.context,api:f.factory});
 try{await c.load();await c.prepare(f.first.files[0]!.partId);expect(click).not.toHaveBeenCalled();c.requestSave();expect(click).toHaveBeenCalledOnce();expect(remove).toHaveBeenCalledOnce();const local=new File([await blobs[0]!.arrayBuffer()],f.files[0]!.name);await c.compare([local,...f.files.slice(1)]);expect(c.view().files.every(file=>file.comparison==='matching')).toBe(true);expect(revoke).toHaveBeenCalledWith('blob:synthetic-composition');expect(f.api.receive).toHaveBeenCalledOnce();expect(f.session).toHaveBeenCalledTimes(3);}finally{c.dispose();vi.restoreAllMocks();vi.unstubAllGlobals();}
});

it('exposes verified package dates/count/bytes only after complete inventory and removes them on review',async()=>{const f=fixture();expect(f.c.view().packageInfo).toBeNull();await f.c.load();expect(f.c.view().packageInfo).toEqual({completedAt:f.header.completedAt,expiresAt:f.header.expiresAt,fileCount:f.header.fileCount,totalBytes:f.header.totalBytes});expect(JSON.stringify(f.c.view().packageInfo)).not.toContain(f.businessId);f.c.reviewOnReturn();expect(f.c.view().packageInfo).toBeNull();expect(f.c.view().files).toEqual([]);});
