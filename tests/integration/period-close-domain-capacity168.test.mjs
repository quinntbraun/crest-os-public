// Genuine command/history boundary. No manufactured ready JSON or journal rows.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {unzipSync,strFromU8} from 'fflate';
import {withRegistered166OwnerHttp} from '../support/owner-external-match-http-scenario159.mjs';
import {installPeriodClosing168Assembly} from '../support/period-closing-assembly168.mjs';
import {exerciseMinimalCleanClose168} from '../support/period-close-clean168.mjs';
import {periodClosingSource,periodClosingBusinessSourceInventory} from '../../src/bookkeeping/period-closing-source-columns.ts';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureAndCompletePeriodClosingExport} from '../../src/tooling/period-closing-export-capture.ts';
import {parseClosingExportVolume,parseClosingExportRoot} from '../../src/tooling/period-closing-export-manifest.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {sheetRows} from '../support/owner-custody-source-candidate.mjs';

test('genuine maximum expense-history count closes and exports without truncation',{timeout:600000},async()=>withRegistered166OwnerHttp(async context=>{
 const directory='.local/period-close-domain-capacity168-'+randomUUID();await mkdir(directory);let stage='upgrade';
 try{
  const {sandbox,target,admin,web,finance}=context;await sandbox.apply(target,await sandbox.prefix(167));await installPeriodClosing168Assembly({sandbox,admin});
  await admin.query('GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_period_closing168(uuid,text,text,text[],integer) TO crest_export');
  // Same finite held-only permissions as the existing full close fixture.
  for(const signature of ['crest_commands.read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)','crest_commands.close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb)','crest_commands.lock_fictional_period_closing_save_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)','crest_commands.lookup_fictional_period_closing_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)','crest_commands.lookup_fictional_period_closing_current_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)','crest_commands.retire_fictional_period_closing_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)'])await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');
  const month=(await admin.query("SELECT (date_trunc('month',current_date)-interval '1 month')::date::text AS month")).rows[0].month;let capacity;
  stage='authorizedHistoryAndClose';const close=await exerciseMinimalCleanClose168({sandbox,target,admin,web,finance,month,postedActivity:true,pendingCostRevisionCount:9999,onCompleted:async owner=>{
   stage='measureBase';const measuring=await sandbox.connect(target),cachedPages=[];let baseSourceBytes=0,baseRecordCount=0,cacheBusiness,cacheToken;
   try{await measuring.query('SET ROLE crest_export');await measuring.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');let token=null;for(const descriptor of periodClosingBusinessSourceInventory){const closing=descriptor.source===periodClosingSource.source,pageSize=closing?1:100;let cursor=null;for(;;){const args=[owner.business,descriptor.source,token,cursor,pageSize],page=(await measuring.query('SELECT crest_commands.business_source_page_period_closing168($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page',args)).rows[0].page;token??=page.snapshotToken;assert.equal(page.snapshotToken,token);const file='page-'+String(cachedPages.length+1).padStart(6,'0')+'.json',content=Buffer.from(JSON.stringify(page)+'\n');await writeFile(directory+'/'+file,content,{flag:'wx'});cachedPages.push({source:descriptor.source,cursor,pageSize,file,byteSize:content.length,sha256:createHash('sha256').update(content).digest('hex')});if(!closing)for(const row of page.rows){baseSourceBytes+=Buffer.byteLength(JSON.stringify(row));baseRecordCount++;}assert(baseRecordCount<=100000&&baseSourceBytes<=134217728);if(page.nextCursor===null)break;cursor=page.nextCursor;}}cacheBusiness=owner.business;cacheToken=token;await measuring.query('COMMIT');}finally{await measuring.end();}
   await writeFile(directory+'/synthetic-pages.json',JSON.stringify({profile:'crest.synthetic-capacity-pages.v1',businessId:cacheBusiness,snapshotToken:cacheToken,pages:cachedPages,authorizationEvidence:false,normalAdmission:false})+'\n',{flag:'wx'});
   console.log(JSON.stringify({capacityBaseSourceBytes:baseSourceBytes,capacityBaseRecordCount:baseRecordCount}));
   stage='storedCloseBounds';const counts=(await admin.query("SELECT count(*)::int AS n,max(octet_length(to_jsonb(c)::text))::int AS largest,max(jsonb_array_length(source_snapshot->'snapshot'->'components'->'costs'->'expenseRevisions'))::int AS revisions FROM crest.accounting_period_closes c WHERE business_id=$1",[owner.business])).rows[0];assert.equal(counts.n,2);assert.equal(counts.revisions,10000);assert(counts.largest<=12582912);
   const reader=await sandbox.connect(target),neutral=await sandbox.connect(await sandbox.database()),baseSql=[],volumeHashes=new Map();let root,encodedBytes=0,closeParts=0,cursor=null;
   try{
    await reader.query('SET ROLE crest_export');stage='streamedExport';const exported=await withRecoveryBackupLease(reader,owner.business,new AbortController().signal,lease=>captureAndCompletePeriodClosingExport(lease,owner.business,'a'.repeat(40),{
     writeVolume:async(name,volume)=>{
      const manifest=parseClosingExportVolume(volume.manifest,name);volumeHashes.set(name,createHash('sha256').update(volume.manifest).digest('hex'));for(const file of manifest.files){assert.equal(volume.files[file.name].byteLength,file.bytes);assert.equal(createHash('sha256').update(volume.files[file.name]).digest('hex'),file.sha256);}
      if(manifest.basePart){for(const file of manifest.files)if(file.sourceName==='neutral_reimport.sql')baseSql.push(Buffer.from(volume.files[file.name]));if(manifest.basePart.ordinal===manifest.basePart.partCount){await neutral.query(Buffer.concat(baseSql).toString());baseSql.length=0;}return;}
      if(manifest.closingId===null){await neutral.query(Buffer.from(volume.files['neutral_reimport.sql']).toString());return;}
      closeParts++;assert.equal(manifest.recordCount,1);const page=(await reader.query('SELECT crest_commands.business_source_page_period_closing168($1::uuid,$2::text,$3::text,$4::text[],$5::integer) AS page',[owner.business,periodClosingSource.source,manifest.snapshotToken,cursor,1])).rows[0].page;assert.equal(page.rows.length,1);const row=page.rows[0];cursor=[row.id];assert.equal(row.id,manifest.closingId);
      stage='csv';const escapes=JSON.parse(Buffer.from(volume.files['source_escape_map.json']).toString()),csv=Buffer.from(volume.files['crest_accounting_period_closes.csv']).toString();assert.equal(isDeepStrictEqual(readCurrentBusinessCsv(csv,periodClosingSource.columns,escapes['crest_accounting_period_closes.csv']),[row]),true);
      stage='workbook';const book=unzipSync(volume.files['business_records.xlsx']),matrix=sheetRows(strFromU8(book['xl/worksheets/sheet4.xml']),periodClosingSource.columns.length);assert.deepEqual(matrix[0],periodClosingSource.columns);assert.equal(matrix.length,2);for(const [column,key]of periodClosingSource.columns.entries())if(row[key].length>32767)assert(matrix[1][column].includes('Full value in crest_accounting_period_closes.csv'));else assert.equal(matrix[1][column],row[key]);
      stage='neutralImport';await neutral.query(Buffer.from(volume.files['neutral_reimport.sql']).toString());const imported=(await neutral.query('SELECT * FROM crest_closing_candidate_source.crest_accounting_period_closes WHERE id=$1',[row.id])).rows[0];assert.equal(isDeepStrictEqual(imported,row),true);encodedBytes+=Object.values(volume.files).reduce((sum,bytes)=>sum+bytes.byteLength,Buffer.byteLength(volume.manifest));stage='streamedExport';
     },
     finishCommittedSnapshot:async manifest=>{assert.equal((await reader.query("SELECT current_setting('transaction_read_only') AS state")).rows[0].state,'off');parseClosingExportRoot(manifest);root=JSON.parse(manifest);return {directory:'synthetic-capacity-memory-stage',manifestSha256:createHash('sha256').update(manifest).digest('hex'),volumeCount:volumeHashes.size,completeBackup:false,normalRecoveryAdmission:false};}
    }));
    assert.equal(exported.proof.closes,2);assert.equal(exported.proof.sourceComponentHistoryLinksVerified,true);assert.equal(closeParts,2);assert.equal(root.sourceCount,221);assert.equal(root.closingRecordCount,2);assert.equal(root.baseRecordCount,baseRecordCount);for(const volume of root.volumes)assert.equal(volume.manifestSha256,volumeHashes.get(volume.name));
    const countSql=periodClosingBusinessSourceInventory.map(source=>'(SELECT count(*) FROM crest_closing_candidate_source.'+source.source.replace('.','_')+')').join('+');assert.equal(Number((await neutral.query('SELECT '+countSql+' AS n')).rows[0].n),root.recordCount);await writeFile(directory+'/stream-root.json',JSON.stringify(root)+'\n');
   }finally{await reader.end().catch(()=>{});await neutral.end();}
   capacity={genuineExpenseRevisions:10000,retainedCloses:2,qualifiedExceptionCount:1,baseSourceBytes,baseRecordCount,allSourceHistoryVerified:true,largestStoredCloseBytes:counts.largest,encodedClosePartBytes:encodedBytes,closeRowsCsvWorkbookAndNeutralRoundTripsVerified:true,streamedExportCompletedAfterCommit:true,allSourceNeutralRecordCountsVerified:true,normalAdmission:false,fullCapacityAcceptance:false};return {domainCapacityExport:capacity};
  }});
  assert.equal(close.qualifiedCloseCommitted,true);assert.equal(close.qualifiedPendingCostExceptionCount,1);assert(capacity);await writeFile(directory+'/proof.json',JSON.stringify(capacity,null,2)+'\n');console.log(JSON.stringify({directory,...capacity}));return {directory,...capacity};
 // eslint-disable-next-line preserve-caught-error -- Assertions and DB errors can contain private rows; keep only fixed stages and module frames.
 }catch(error){const sourceFrames=[...String(error.stack??'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.(?:ts|mjs):(\d+):/g)].map(match=>({module:match[1],line:Number(match[2])}));console.log(JSON.stringify({capacityStage:stage,sourceFrames}));throw Error('PERIOD_CLOSE_DOMAIN_CAPACITY_REVIEW_REQUIRED');}
}));
