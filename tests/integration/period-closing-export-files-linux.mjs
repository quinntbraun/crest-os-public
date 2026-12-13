// Run in an isolated Linux runtime with a private writable /state tmpfs and a
// read-only repository mount. Input is a native SYNTHETIC business capture only.
import assert from 'node:assert/strict';
import {readFile,mkdtemp,open,rename,symlink,link,chmod,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createPrivateClosingExport,readPrivateClosingExport} from '../../src/tooling/period-closing-export-files.ts';
import {writePeriodClosingSourceVolumes} from '../../src/bookkeeping/period-closing-export-stream.ts';
import {captureHeldOwnerCandidateSource,formatHeldClosingBaseSourceFiles} from '../../src/bookkeeping/held-owner-source.ts';
import {formatClosingBaseVolumes} from '../../src/bookkeeping/period-closing-base-volumes.ts';
import {exerciseClosingExportEncryption} from '../support/period-closing-encryption-linux.mjs';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
try{
 assert.equal(process.platform,'linux');
 if(process.argv[2]==='read'||process.argv[2]==='resume'){
  const path=process.argv[2]==='resume'?JSON.parse(await readFile(process.argv[3],'utf8')).directory:process.argv[3],view=await readPrivateClosingExport(path,new AbortController().signal);console.log(JSON.stringify({readerVerified:true,volumeCount:view.forOperator().volumeCount}));
 }else{
  const data=JSON.parse(await readFile(process.argv[2],'utf8')),parent=await mkdtemp('/state/closing-files-'),signal=new AbortController().signal;
  const query=async(_sql,args)=>{const source=data.sources.find(s=>s.source===args[1]),cursor=args[3],size=args[4],at=cursor?source.rows.findIndex(row=>JSON.stringify(source.primaryKey.map(k=>row[k]))===JSON.stringify(cursor))+1:0,rows=source.rows.slice(at,at+size);return[{page:{schemaVersion:1,businessId:data.businessId,source:source.source,snapshotToken:data.snapshotToken,observedAt:data.observedAt,columns:source.columns,types:source.types,primaryKey:source.primaryKey,rows,nextCursor:at+size<source.rows.length?source.primaryKey.map(k=>rows.at(-1)[k]):null}}];};
  async function completed(){const scope={businessId:data.businessId,appReleaseId:'a'.repeat(40)},pending=createPrivateClosingExport(parent,scope,signal);scope.businessId='10000000-0000-4000-8000-000000000099';const store=await pending;let expectedFile,expectedBaseSql;
   const capture=await writePeriodClosingSourceVolumes(data.businessId,query,()=>{},'a'.repeat(40),async(name,volume)=>{await store.writeVolume(name,volume);if(name==='base')expectedBaseSql=digest(volume.files['neutral_reimport.sql']);if(name==='period-close-00000001')expectedFile=digest(volume.files['crest_accounting_period_closes.csv']);});
   await store.finishCommittedSnapshot(capture.manifest);const path=store.forOperator().directory;return{store,path,expectedFile,expectedBaseSql,capture};
  }
  const good=await completed(),view=await readPrivateClosingExport(good.path,signal);assert.equal(view.forOperator().volumeCount,3);assert.equal(digest(await view.readBaseFile('neutral_reimport.sql')),good.expectedBaseSql);assert.equal(digest(await view.readVolumeFile('period-close-00000001','crest_accounting_period_closes.csv')),good.expectedFile);assert.throws(()=>JSON.stringify(view));assert.throws(()=>JSON.stringify(good.store));await assert.rejects(good.store.finishCommittedSnapshot(good.capture.manifest));
  const fresh=spawnSync(process.execPath,['--conditions=react-server',fileURLToPath(import.meta.url),'read',good.path],{encoding:'utf8'});assert.equal(fresh.status,0);assert.equal(JSON.parse(fresh.stdout).readerVerified,true);
  // Storage/encoding capacity only. This deliberately oversized synthetic text
  // is not a valid customer workflow or a maximum-size ready financial plan.
  const capacityEnvelope=await captureHeldOwnerCandidateSource('closingBase',data.businessId,async(sql,args)=>{
   const result=await query(sql,args);if(args[1]==='crest.customers'&&args[3]===null){assert(result[0].page.rows.length>0);result[0].page.rows=result[0].page.rows.map((row,i)=>i===0?{...row,notes:"'".repeat(23*1024*1024)}:row);}return result;
  },()=>{}),capacityBundle=formatHeldClosingBaseSourceFiles(capacityEnvelope,'a'.repeat(40)),capacityVolumes=[...formatClosingBaseVolumes(capacityBundle)];
  assert(capacityVolumes.length>1);assert(Object.values(capacityBundle.files).reduce((n,v)=>n+v.byteLength,0)>67108864);
  const capacityRoot={...JSON.parse(good.capture.manifest),baseVolumeCount:capacityVolumes.length,recordCount:capacityEnvelope.forRecoveryTools().recordCount,baseRecordCount:capacityEnvelope.forRecoveryTools().recordCount,closingRecordCount:0,volumes:capacityVolumes.map(v=>({name:v.name,manifestSha256:digest(v.manifest)}))},capacityStore=await createPrivateClosingExport(parent,{businessId:data.businessId,appReleaseId:'a'.repeat(40)},signal);
  for(const v of capacityVolumes)await capacityStore.writeVolume(v.name,v);await capacityStore.finishCommittedSnapshot(JSON.stringify(capacityRoot)+'\n');
  const capacityView=await readPrivateClosingExport(capacityStore.forOperator().directory,signal);for(const [name,bytes] of Object.entries(capacityBundle.files))assert.equal(digest(await capacityView.readBaseFile(name)),digest(bytes));
  if(process.env.CREST_CLOSING_EXPORT_ENCRYPTION_TEST==='1'){await exerciseClosingExportEncryption(good.path,parent,signal);await exerciseClosingExportEncryption(capacityStore.forOperator().directory,parent,signal);}
  // Rehashing a changed fragment cannot replace the complete logical-file hash.
  const forgedStore=await createPrivateClosingExport(parent,{businessId:data.businessId,appReleaseId:'a'.repeat(40)},signal),forgedRoot=structuredClone(capacityRoot);let changed=false;
  for(const [i,v] of capacityVolumes.entries()){
   const m=JSON.parse(v.manifest),files={...v.files};if(!changed){const f=m.files.find(f=>f.sourceName==='neutral_reimport.sql');if(f){const bytes=Buffer.from(files[f.name]);bytes[0]^=1;files[f.name]=bytes;f.sha256=digest(bytes);changed=true;}}
   const manifest=JSON.stringify(m)+'\n';forgedRoot.volumes[i].manifestSha256=digest(manifest);await forgedStore.writeVolume(v.name,{manifest,files});
  }
  assert(changed);await assert.rejects(forgedStore.finishCommittedSnapshot(JSON.stringify(forgedRoot)+'\n'));await assert.rejects(readPrivateClosingExport(forgedStore.forOperator().directory,signal));
  console.log(JSON.stringify({largeBaseStorageEncodingVerified:true,allLogicalFilesReassembled:true,wholeFileHashSubstitutionRefused:true,financialDomainCapacityProven:false}));
  const interruption=new AbortController(),partial=await createPrivateClosingExport(parent,{businessId:data.businessId,appReleaseId:'a'.repeat(40)},interruption.signal);await assert.rejects(writePeriodClosingSourceVolumes(data.businessId,query,()=>interruption.signal.throwIfAborted(),'a'.repeat(40),async(name,volume)=>{await partial.writeVolume(name,volume);interruption.abort();}));await assert.rejects(readPrivateClosingExport(partial.forOperator().directory,signal));
  const corrupt=join(good.path,'period-close-00000001','crest_accounting_period_closes.csv'),handle=await open(corrupt,'r+');try{await handle.write(Buffer.from('X'),0,1,0);await handle.sync();}finally{await handle.close();}await assert.rejects(readPrivateClosingExport(good.path,signal));await assert.rejects(view.readVolumeFile('period-close-00000001','crest_accounting_period_closes.csv'));
  const baseCorrupt=await completed(),baseView=await readPrivateClosingExport(baseCorrupt.path,signal),baseHandle=await open(join(baseCorrupt.path,'base','neutral_reimport.sql'),'r+');try{await baseHandle.write(Buffer.from('X'),0,1,0);await baseHandle.sync();}finally{await baseHandle.close();}await assert.rejects(readPrivateClosingExport(baseCorrupt.path,signal));await assert.rejects(baseView.readBaseFile('neutral_reimport.sql'));
  const linked=await completed(),target=join(linked.path,'period-close-00000001','crest_accounting_period_closes.csv');await rename(target,join(parent,'original-held.csv'));await writeFile(join(parent,'unrelated.txt'),'Synthetic unrelated private file',{mode:0o600});await symlink(join(parent,'unrelated.txt'),target);await assert.rejects(readPrivateClosingExport(linked.path,signal));
  const hardlinked=await completed();await link(join(hardlinked.path,'period-close-00000001','crest_accounting_period_closes.csv'),join(parent,'hardlink-alias.csv'));await assert.rejects(readPrivateClosingExport(hardlinked.path,signal));
  const extra=await completed();await writeFile(join(extra.path,'undeclared.txt'),'Synthetic extra',{mode:0o600});await assert.rejects(readPrivateClosingExport(extra.path,signal));
  const publicDirectory=await completed();await chmod(publicDirectory.path,0o755);await assert.rejects(readPrivateClosingExport(publicDirectory.path,signal));
  const retained=await completed();await writeFile('/state/completed-reference.json',JSON.stringify({directory:retained.path})+'\n',{mode:0o600});
  console.log(JSON.stringify({linuxPrivateFileStoreVerified:true,freshProcessReaderVerified:true,verifiedReadbackMatchesOriginal:true,interruptedStageNotCompleted:true,corruptionRefused:true,symlinkRefused:true,hardlinkRefused:true,extraFileRefused:true,insecureDirectoryRefused:true,inputScopeSealed:true,noOverwrite:true,completeBackup:false,normalRecoveryAdmission:false}));
 }
}catch(error){console.log(JSON.stringify({linuxPrivateFileStoreVerified:false,sourceFrames:[...String(error.stack??'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.(?:ts|mjs):(\d+):/g)].map(m=>({module:m[1],line:Number(m[2])}))}));process.exitCode=1;}
