import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {managedInstallHistoryArchiveSelection,prepareManagedInstall176} from '../../src/tooling/managed-install-preparation.ts';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity.ts';
import {managedInstallEmptyDataFixture} from '../support/managed-install-empty-data-fixture.ts';
const hash=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex'),encode=(value:unknown)=>Buffer.from(JSON.stringify(value));
const historyList='1; 1 1 SCHEMA - supabase_migrations supabase_admin\n2; 1 2 TABLE supabase_migrations schema_migrations supabase_admin\n3; 0 2 TABLE DATA supabase_migrations schema_migrations supabase_admin\n4; 1 3 CONSTRAINT supabase_migrations schema_migrations schema_migrations_pkey supabase_admin\n';
const applicationList='101; 1 1 SCHEMA - crest crest_schema_owner\n102; 1 2 SCHEMA - crest_private crest_schema_owner\n103; 1 3 SCHEMA - crest_commands crest_schema_owner\n104; 1 4 TABLE crest customers crest_schema_owner\n105; 0 0 ACL - SCHEMA crest crest_schema_owner\n'+managedInstallEmptyDataFixture().listing;
const sql='-- fictional bounded unit fixture; never executed\n'+'SELECT 1;\n'.repeat(20),sha='b'.repeat(64),registry=resolutionReference176SourceProfile.migrationRegistrySha256;
function fixture(){
 const release={formatVersion:2,sourceCommit:'a'.repeat(40),workingTreeDirty:false,nodeVersion:'24.22.0',packageManager:'npm@11.19.1',lockfileSha256:sha,migrationRegistrySha256:registry,canonicalMaintenanceSha256:sha,toolchainSha256:sha,compatibility:{schemaVersion:1,appVersion:'0.1.0',databaseMajor:17,schemaMinimum:0,schemaMaximum:176,reportVersion:0,commandVersion:1,productionActivation:'blocked'},containerImageId:'sha256:'+sha,buildIdentity:{schemaVersion:1,appReleaseId:sha.slice(0,40),sourceContentSha256:sha,migrationRegistrySha256:registry,sourceSchemaVersion:176},distributionDigest:'sha256:'+sha,imageArchive:{file:'crest-os-image.tar',byteSize:100,sha256:sha},sourceArchive:{file:'crest-os-source.tar',byteSize:100,sha256:sha},productionActivation:'blocked'};
 const releaseManifest=encode(release),applicationArchive=Buffer.from('PGDMPfictional-application'),historyArchive=Buffer.from('PGDMPfictional-history');
 const baseline={profile:'crest.managed-install-baseline176.v1',sourceCommit:release.sourceCommit,sourceContentSha256:sha,releaseManifestSha256:hash(releaseManifest),migrationRegistrySha256:registry,emptyBusinessCount:0,applicationArchive:{byteSize:applicationArchive.length,sha256:hash(applicationArchive)},historyArchive:{byteSize:historyArchive.length,sha256:hash(historyArchive)},metadata:{roles:['crest_schema_owner','crest_auth_reader','crest_backup_reader','crest_command_owner','crest_tenant_reader','crest_native_export_owner'].map(name=>({name,bypassRls:name==='crest_backup_reader'})),namespaces:['crest','crest_commands','crest_private'].map(name=>({name,owner:'crest_schema_owner'})),temporaryCreates:[],extensionUsers:[]}};
 const baselineManifest=encode(baseline),input={releaseManifest,releaseManifestSha256:hash(releaseManifest),baselineManifest,baselineManifestSha256:hash(baselineManifest),applicationArchive,historyArchive,database:'synthetic_install'};
 const calls:string[]=[],tools={async list(bytes:Uint8Array){const history=Buffer.from(bytes).toString().endsWith('-history');calls.push(history?'history-list':'application-list');return history?historyList:applicationList;},async render(_bytes:Uint8Array,kind:string,selection:string){calls.push(kind);expect(selection).not.toContain('auth.sessions');return sql+(kind==='application'?'\n'+managedInstallEmptyDataFixture().sql:'');}};
 return{input,baseline,release,calls,tools};
}
it('prepares the exact176 atomic recipe without claiming acceptance or execution authority',async()=>{
 const f=fixture(),result=await prepareManagedInstall176(f.input,f.tools,new AbortController().signal);
 expect(f.calls).toEqual(['application-list','history-list','application','privileges','history']);expect(result.sha256).toBe(hash(Buffer.from(result.script)));expect(result.script).toContain('<>176');expect(result.script).toContain('crest_native_export_factor_reader');expect(result.productionReady).toBe(false);expect(result.releaseAccepted).toBe(false);expect(result.executionAuthorized).toBe(false);
});
it.each(['application','history','release','baseline','database','extra'])('refuses changed %s before launching a restore tool',async kind=>{
 const f=fixture();if(kind==='application')f.input.applicationArchive[6]=f.input.applicationArchive[6]!^1;if(kind==='history')f.input.historyArchive[6]=f.input.historyArchive[6]!^1;if(kind==='release')f.input.releaseManifestSha256='c'.repeat(64);if(kind==='baseline')f.input.baselineManifestSha256='c'.repeat(64);if(kind==='database')f.input.database='postgres;SELECT 1';if(kind==='extra')Object.assign(f.input,{executionAuthorized:true});
 await expect(prepareManagedInstall176(f.input,f.tools,new AbortController().signal)).rejects.toThrow('MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED');expect(f.calls).toEqual([]);
});
it.each(['sourceCommit','sourceContentSha256','releaseManifestSha256','migrationRegistrySha256','emptyBusinessCount','foreignKey'])('refuses rehashed mismatched baseline %s',async kind=>{
 const f=fixture(),changed={...f.baseline,[kind]:kind==='emptyBusinessCount'?1:'c'.repeat(64)},bytes=encode(changed);
 await expect(prepareManagedInstall176({...f.input,baselineManifest:bytes,baselineManifestSha256:hash(bytes)},f.tools,new AbortController().signal)).rejects.toThrow('MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED');expect(f.calls).toEqual([]);
});
it.each(['auth','public','extensions','extra','missing','duplicate','function'])('refuses unsafe history listing %s before rendering any SQL',async kind=>{
 const f=fixture();let listing=historyList;
 if(['auth','public','extensions'].includes(kind))listing=listing.replaceAll('supabase_migrations',kind);if(kind==='extra')listing+='5; 1 4 TABLE supabase_migrations unrelated supabase_admin\n';if(kind==='missing')listing=listing.split('\n').slice(1).join('\n');if(kind==='duplicate')listing+=listing;if(kind==='function')listing+='5; 1 4 FUNCTION supabase_migrations unsafe() supabase_admin\n';
 const tools={...f.tools,async list(bytes:Uint8Array){return Buffer.from(bytes).toString().endsWith('-history')?listing:applicationList;}};await expect(prepareManagedInstall176(f.input,tools,new AbortController().signal)).rejects.toThrow('MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED');expect(f.calls).toEqual([]);
});
it('validates the authentic history shape and refuses reused archive IDs',()=>{expect(managedInstallHistoryArchiveSelection('; header\n'+historyList)).toContain('TABLE DATA');expect(()=>managedInstallHistoryArchiveSelection(historyList.replace('4;','3;'))).toThrow('MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED');});
it('stops after cancellation without rendering or leaking a tool error',async()=>{
 const f=fixture(),controller=new AbortController(),tools={...f.tools,async list(){controller.abort();throw Error('fictional private path or secret');}};await expect(prepareManagedInstall176(f.input,tools,controller.signal)).rejects.toThrow(/^MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED$/);expect(f.calls).toEqual([]);
});
it.each(['populated','missing','duplicate'])('refuses a %s business data block despite an empty metadata claim',async kind=>{
 const f=fixture(),block='COPY crest.businesses (id) FROM stdin;\n\\.\n';
 const tools={...f.tools,async render(bytes:Uint8Array,type:string,selection:string){const value=await f.tools.render(bytes,type,selection);if(type!=='application')return value;return kind==='populated'?value.replace(block,'COPY crest.businesses (id) FROM stdin;\nfictional-business\n\\.\n'):kind==='missing'?value.replace(block,''):value+block;}};
 await expect(prepareManagedInstall176(f.input,tools,new AbortController().signal)).rejects.toThrow('MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED');expect(f.calls).not.toContain('history');
});
it('owns archive bytes and target metadata across asynchronous tool boundaries',async()=>{
 const f=fixture(),tools={...f.tools,async list(bytes:Uint8Array){f.input.database='changed';f.input.applicationArchive.fill(0);return f.tools.list(bytes);}};const result=await prepareManagedInstall176(f.input,tools,new AbortController().signal);expect(result.script).toContain('DATABASE "synthetic_install"');
});
