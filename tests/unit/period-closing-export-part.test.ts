import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createHash} from 'node:crypto';
import {unzipSync,strFromU8} from 'fflate';
import {formatPeriodClosingSourcePart} from '../../src/bookkeeping/period-closing-export-part';
import {periodClosingSource,periodClosingSourceTypes} from '../../src/bookkeeping/period-closing-source-columns';
import {readCurrentBusinessCsv} from '../../src/security/current-business-source-csv';
import {parseRecoveryJson,parseRetainedPeriodCloseJson} from '../../src/tooling/recovery-json';
import {parseClosingExportVolume} from '../../src/tooling/period-closing-export-manifest';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),scope={businessId:id(1),snapshotToken:'a'.repeat(64),observedAt:'2026-11-29T12:00:00.000000Z'},sha=(s:string|Uint8Array)=>createHash('sha256').update(s).digest('hex');
// Encoding vectors exercise storage/format bounds, not a fabricated ready plan.
function source(payload:string,ordinal=1){
 const row:Record<string,string>=Object.fromEntries(periodClosingSource.columns.map(key=>[key,periodClosingSourceTypes[key]==='uuid'?id(2):periodClosingSourceTypes[key]==='jsonb'?'{}':'']));
 Object.assign(row,{id:id(ordinal+10),business_id:scope.businessId,expected_generation:'0',locked_generation:'1',kind:'clean',source_snapshot:JSON.stringify({encodingVector:payload}),source_snapshot_sha256:'b'.repeat(64),plan_sha256:'c'.repeat(64),report_sha256:'d'.repeat(64),reconciliation_ids:'[]',exception_register:'[]',reason:"=Literal 'quoted' note\r\n🚗 café",created_at:'2026-11-29T12:00:00.000000Z'});
 return{...periodClosingSource,types:periodClosingSourceTypes,primaryKey:['id'],rows:[row]};
}
it('keeps the larger parser exclusive to close evidence and preserves strict JSON safeguards',()=>{
 const content=JSON.stringify({value:'x'.repeat(9*1024*1024)});expect(()=>parseRecoveryJson(content)).toThrow();expect(()=>parseRecoveryJson(content,12582912)).toThrow();expect((parseRetainedPeriodCloseJson(content) as {value:string}).value.length).toBe(9*1024*1024);
 for(const invalid of ['{"same":1,"same":2}','{"n":9007199254740993}','{"value":"\\u0000"}',JSON.stringify('x'.repeat(12582912))])expect(()=>parseRetainedPeriodCloseJson(invalid)).toThrow();
});
it('retains quotes, formula text, Unicode and exact source metadata in an independent part',()=>{
 const s=source('"\\ café 🚗\r\n'),part=formatPeriodClosingSourcePart(scope,s,1,'a'.repeat(40)),manifest=JSON.parse(part.manifest),escapes=JSON.parse(Buffer.from(part.files['source_escape_map.json']!).toString());
 expect(readCurrentBusinessCsv(Buffer.from(part.files['crest_accounting_period_closes.csv']!).toString(),s.columns,escapes['crest_accounting_period_closes.csv'])).toEqual(s.rows);
 expect(manifest.completePortableExport).toBe(false);expect(manifest.sourceIntegrityVerified).toBe(false);expect(manifest.completeBackup).toBe(false);
 for(const f of manifest.files){expect(part.files[f.name]!.byteLength).toBe(f.bytes);expect(sha(part.files[f.name]!)).toBe(f.sha256);}
 expect(()=>formatPeriodClosingSourcePart(scope,{...s,rows:[{...s.rows[0],unexpected:'omitted'}]},1,'a'.repeat(40))).toThrow();
});
it('selects scope fields from a rich capture without leaking records or replacing the part profile',()=>{
 const richScope={...scope,profile:'different-capture-profile',sources:['Synthetic private source not part metadata'],recordCount:200,completeBackup:true},part=formatPeriodClosingSourcePart(richScope,source('Synthetic encoding vector'),1,'a'.repeat(40)),manifest=JSON.parse(part.manifest);
 expect(manifest.profile).toBe('crest.period-closing-source-part.v1');expect(manifest.sources).toBeUndefined();expect(manifest.recordCount).toBe(1);expect(()=>parseClosingExportVolume(part.manifest,part.name)).not.toThrow();
});
it('exports slash-heavy11MiB JSON fields without truncation and keeps cumulative parts independent',{timeout:30000},()=>{
 const payload='\\'.repeat(11*1024*1024/2);let total=0;
 for(let ordinal=1;ordinal<=3;ordinal++){
  const s=source(payload,ordinal),part=formatPeriodClosingSourcePart(scope,s,ordinal,'a'.repeat(40)),manifest=JSON.parse(part.manifest),escapes=JSON.parse(Buffer.from(part.files['source_escape_map.json']!).toString()),decoded=readCurrentBusinessCsv(Buffer.from(part.files['crest_accounting_period_closes.csv']!).toString(),s.columns,escapes['crest_accounting_period_closes.csv']);
  expect(sha(JSON.stringify(decoded))).toBe(sha(JSON.stringify(s.rows)));expect(manifest.storedRowBytes).toBeLessThanOrEqual(12582912);expect(part.bytes).toBeLessThanOrEqual(67108864);total+=part.bytes;
  const coverage=JSON.parse(Buffer.from(part.files['workbook_coverage.json']!).toString());expect(coverage.sidecarReferences.some((ref:{column:string})=>ref.column==='source_snapshot')).toBe(true);
  expect(strFromU8(unzipSync(part.files['business_records.xlsx']!)['xl/worksheets/sheet4.xml']!)).toContain('Full value in crest_accounting_period_closes.csv');
 }
 expect(total).toBeGreaterThan(67108864);
 expect(()=>formatPeriodClosingSourcePart(scope,source('\\'.repeat(6*1024*1024-20)),4,'a'.repeat(40))).toThrow();
});
