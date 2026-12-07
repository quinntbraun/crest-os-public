import {currentUnclassified173Rehearsal,unclassified173ProposalReader} from './unclassified173-proposal-reader.mjs';
import {unclassified174History} from '../../src/tooling/unclassified174-identity.ts';
const current173=currentUnclassified173Rehearsal();
const readFile=current173?unclassified173ProposalReader(originalReadFile):originalReadFile;
import assert from 'node:assert/strict';
import {readFile as originalReadFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {unzipSync,strFromU8} from 'fflate';
import {captureHeldOwnerCandidateSource,formatHeldOwnerCandidateSource} from '../../src/bookkeeping/held-owner-source.ts';
import {unclassifiedBusinessSourceInventory,unclassifiedSourceAdditions,unclassifiedSourceExtensions} from '../../src/bookkeeping/unclassified-source-columns.ts';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv.ts';
import {compareSourceKeys} from '../../src/security/current-business-source.ts';
import {closingMigrationCatalogFingerprint} from './period-closing-assembly168.mjs';
import {sheetRows} from './owner-custody-source-candidate.mjs';

export async function exerciseUnclassifiedSourceCandidate({sandbox,target,admin,business,installed174=false}){
 assert.equal(typeof installed174,'boolean');
 if(installed174){assert.equal(process.env.CREST_ENV,'test');assert.equal(unclassified174History((await admin.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version')).rows),true);}
 const sql=await readFile('planning/proposals/unclassified_business_sources.sql','utf8');
 if(!installed174){
 const before=await closingMigrationCatalogFingerprint(admin);
 await assert.rejects(sandbox.applyHeldSql(admin,sql+"\nDO $abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='UNCLASSIFIED_BUSINESS_SOURCE_ABORT';END $abort$;"),error=>error.code==='P0001');
 assert.deepEqual(await closingMigrationCatalogFingerprint(admin),before);
 await sandbox.applyHeldSql(admin,sql);
 }
 const signature='crest_commands.business_source_page_unclassified(uuid,text,text,text[],integer)';
 for(const role of ['crest_web','crest_export','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);
 assert.equal((await admin.query("SELECT EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid=$1::regprocedure AND a.grantee=0 AND a.privilege_type='EXECUTE') AS allowed",[signature])).rows[0].allowed,false);
 for(const descriptor of [...unclassifiedSourceAdditions,...unclassifiedSourceExtensions]){
  const columns=(await admin.query('SELECT attname FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',[descriptor.source])).rows.map(row=>row.attname);
  assert.deepEqual(columns,unclassifiedBusinessSourceInventory.find(source=>source.source===descriptor.source).columns,descriptor.source);
  assert.equal((await admin.query("SELECT has_table_privilege('crest_backup_reader',$1,'SELECT') AS allowed",[descriptor.source])).rows[0].allowed,true);
 }
 // Explicit disposable-fixture grant; the proposal leaves normal exports blocked.
 await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_export');
 let exporter,neutral;
 try{
  exporter=await sandbox.connect(target);await exporter.query('SET ROLE crest_export');
  await assert.rejects(exporter.query('SELECT * FROM crest.unclassified_money_items'),error=>error.code==='42501');
  await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_unclassified($1,$2,NULL,NULL,100)',[business,'crest.unclassified_money_items']),error=>error.code==='25001');
  const query=async(sql,args)=>(await exporter.query(sql,args)).rows;
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  let envelope;
  try{
   envelope=await captureHeldOwnerCandidateSource('unclassified',business,query,()=>{});
   await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_unclassified($1,$2,$3,NULL,100)',[business,'crest.unclassified_money_items','0'.repeat(64)]),error=>error.code==='22023');
  }finally{await exporter.query('ROLLBACK');}
  // A changed or unknown projection cannot be selected by the caller.
  await exporter.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try{await assert.rejects(exporter.query('SELECT crest_commands.business_source_page_unclassified($1,$2,NULL,NULL,100)',[business,'crest_private.sessions']),error=>error.code==='22023');}
  finally{await exporter.query('ROLLBACK');}
  const data=envelope.forRecoveryTools(),output=formatHeldOwnerCandidateSource('unclassified',envelope,'a'.repeat(40)),manifest=JSON.parse(output.manifest);
  assert.equal(data.sources.length,230);assert.equal(manifest.sourceCount,230);assert.equal(manifest.vocabularyVersion,27);
  assert.equal(manifest.postingIntegrityVerified,false);assert.equal(manifest.completePortableExport,false);assert.equal(manifest.completeBackup,false);assert.equal(manifest.catalogRegistered,false);
  assert.throws(()=>JSON.stringify(envelope));assert.throws(()=>formatHeldOwnerCandidateSource('unclassified',{...envelope},'a'.repeat(40)));assert.throws(()=>formatHeldOwnerCandidateSource('closing',envelope,'a'.repeat(40)));
  for(const file of manifest.files){const bytes=output.files[file.name];assert.equal(bytes.byteLength,file.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);}
  const escapes=JSON.parse(Buffer.from(output.files['source_escape_map.json']).toString()),workbook=unzipSync(output.files['business_records.xlsx']);
  const dictionary=JSON.parse(Buffer.from(output.files['source_dictionary.json']).toString());
  assert.equal(Object.keys(dictionary).length,230);
  for(const[index,source]of data.sources.entries()){
   const file=source.source.replace('.','_')+'.csv';
   assert.deepEqual(readCurrentBusinessCsv(Buffer.from(output.files[file]).toString(),source.columns,escapes[file]),source.rows,source.source);
   const expected=source.rows.map((row,rowIndex)=>source.columns.map(column=>{const value=row[column];return value===null||value.length<=32767?value:'Full value in '+file+'; data row '+(rowIndex+1)+', column '+column+'. See workbook_coverage.json.';}));
   assert.deepEqual(sheetRows(strFromU8(workbook['xl/worksheets/sheet'+(index+4)+'.xml']),source.columns.length),[[...source.columns],...expected],source.source);
   const count=(await admin.query('SELECT count(*)::int AS n FROM '+source.source+' WHERE '+(source.source==='crest.businesses'?'id':'business_id')+'=$1',[business])).rows[0].n;
   assert.equal(source.rows.length,count,source.source);
  }
  // All new families contain genuine records made through preceding commands.
  const newCounts={};
  for(const descriptor of unclassifiedSourceAdditions){const count=data.sources.find(source=>source.source===descriptor.source).rows.length;assert(count>0,descriptor.source);newCounts[descriptor.source]=count;}
  const itemIds=new Set(data.sources.find(source=>source.source==='crest.unclassified_money_items').rows.map(row=>row.id));
  assert(data.sources.find(source=>source.source==='crest.financial_events').rows.some(row=>itemIds.has(row.unclassified_money_item_id)));
  assert(data.sources.find(source=>source.source==='crest.journal_lines').rows.some(row=>itemIds.has(row.unclassified_money_item_id)));
  assert(data.sources.find(source=>source.source==='crest.money_movements').rows.some(row=>itemIds.has(row.unclassified_money_item_id)));
  assert(data.sources.find(source=>source.source==='crest.business_transfer_legs').rows.some(row=>row.unclassified_dispatch_resolution_id!==null));
  neutral=await sandbox.connect(await sandbox.database());
  const neutralSql=Buffer.from(output.files['neutral_reimport.sql']).toString();await neutral.query(neutralSql);
  for(const source of data.sources){
   const rows=(await neutral.query('SELECT * FROM crest_unclassified_candidate_source."'+source.source.replace('.','_')+'"')).rows;
   rows.sort((a,b)=>compareSourceKeys(source.primaryKey.map(key=>a[key]),source.primaryKey.map(key=>b[key])));
   assert.deepEqual(rows,source.rows,source.source);
  }
  await assert.rejects(neutral.query(neutralSql),error=>error.code==='42P06');await neutral.query('ROLLBACK');
  return {businessSources:230,addedSources:9,extendedSources:4,records:data.recordCount,newCounts,exactCsvRows:true,exactWorkbookRows:true,independentNeutralRows:true,normalExportGranted:false,postingIntegrityVerified:false,completeBackup:false};
 }finally{await exporter?.end();await neutral?.end();if(installed174){await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_export');assert.equal((await admin.query("SELECT has_function_privilege('crest_export',$1,'EXECUTE') AS allowed",[signature])).rows[0].allowed,false);}}
}
