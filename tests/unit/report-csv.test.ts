import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {prepareReportCsv,type ReportCsv} from '../../src/client/report-csv';
import {parseReportDownloadAccess,parseReportDownloadMetadata} from '../../src/bookkeeping/report-download-contract';

const business='9257d12f-4524-4983-a20c-07cb39f430af',actor='dab2f805-5ff5-41e7-b39f-203ce60a3d59',epoch='17c463da-8579-459c-adb0-c2415a0a3965';
function fixture():ReportCsv{return {scope:{businessId:business,kind:'income',period:'2026-11-01 to 2026-11-30',observedAt:'2026-12-04T15:00:00.000000Z',timeZone:'UTC',filename:'crest-income-2026-11.csv',units:'USD'},rows:[['Account','Cents'],['Exact negative',-9007199254740993n],['Quoted "Crest", café','Line one\nLine two']]};}

describe('protected report CSV bytes',()=>{
 it('preserves integer precision, Unicode, quoted cells and their exact SHA-256',async()=>{
  const result=await prepareReportCsv(fixture(),AbortSignal.timeout(10000)),text=new TextDecoder().decode(result.bytes);
  expect(text).toContain('"Exact negative","-9007199254740993"\r\n');expect(text).toContain('"Quoted ""Crest"", café","Line one\nLine two"');
  expect(text).toContain('"Business ID","'+business+'"');expect(text).toContain('"Units","USD"');expect(text).toContain('"Period","2026-11-01 to 2026-11-30"');
  expect(result.metadata.sha256).toBe(createHash('sha256').update(result.bytes).digest('hex'));expect(result.metadata.byteSize).toBe(result.bytes.byteLength);
  expect(Object.isFrozen(result.metadata)).toBe(true);expect(result.metadata.filename).toBe('crest-income-2026-11.csv');
 });
 it('retains the existing spreadsheet formula protection without changing bigint amounts',async()=>{
  const result=await prepareReportCsv({...fixture(),rows:[['=SUM(A1:A2)',' +formula','-formula','@formula',"'quoted",-23n]]},AbortSignal.timeout(10000));
  expect(new TextDecoder().decode(result.bytes).endsWith('"\'=SUM(A1:A2)","\' +formula","\'-formula","\'@formula","\'\'quoted","-23"\r\n')).toBe(true);
 });
 it('snapshots mutable caller rows and metadata before hashing waits',async()=>{
  const value={...fixture(),scope:{...fixture().scope},rows:[['Original',12n]] as (string|bigint)[][]};
  const pending=prepareReportCsv(value,AbortSignal.timeout(10000));value.scope.filename='crest-changed.csv';value.rows[0]![0]='Changed';
  const result=await pending;expect(result.metadata.filename).toBe('crest-income-2026-11.csv');const text=new TextDecoder().decode(result.bytes);expect(text.endsWith('"Original","12"\r\n')).toBe(true);expect(text).not.toContain('Changed');
 });
 it.each(['nul','invalid-unicode','wrong-extension','too-many-columns','too-many-rows','oversize','invalid-scope'])('refuses %s before handing bytes to a browser',async kind=>{
  let value:ReportCsv=fixture();
  if(kind==='nul')value={...value,rows:[['private\0value']]};
  if(kind==='invalid-unicode')value={...value,rows:[[String.fromCharCode(0xd800)]]};
  if(kind==='wrong-extension')value={...value,scope:{...value.scope,filename:'crest-income.pdf'}};
  if(kind==='too-many-columns')value={...value,rows:[Array(65).fill('cell')]};
  if(kind==='too-many-rows')value={...value,rows:Array(100001).fill([])};
  if(kind==='oversize')value={...value,rows:[['x'.repeat(16777216)]]};
  if(kind==='invalid-scope')value={...value,scope:{...value.scope,businessId:'untrusted'}};
  await expect(prepareReportCsv(value,AbortSignal.timeout(10000))).rejects.toThrow();
 });
 it('refuses suspension both before and during hashing',async()=>{
  await expect(prepareReportCsv(fixture(),AbortSignal.abort())).rejects.toThrow();
  const controller=new AbortController(),pending=prepareReportCsv(fixture(),controller.signal);controller.abort();await expect(pending).rejects.toThrow();
 });
 it('requires an exact committed CSV receipt and refuses substitution with a PDF or changed bytes',async()=>{
  const {metadata}=await prepareReportCsv(fixture(),AbortSignal.timeout(10000));expect(parseReportDownloadMetadata(metadata)).toEqual(metadata);
  const receipt={schemaVersion:1,state:'authorized_handoff',operationId:actor,auditEventId:epoch,recordedAt:'2026-12-04T15:00:01.000000Z',scope:{...metadata,profile:'crest.financial-report-download.v1',sourceSchemaVersion:173,actorId:actor,recoveryEpoch:epoch}};
  expect(parseReportDownloadAccess(receipt,metadata).scope.filename).toBe(metadata.filename);
  for(const patch of [{filename:'crest-income-2026-11.pdf'},{sha256:'b'.repeat(64)},{byteSize:metadata.byteSize+1},{sourceSchemaVersion:177}])expect(()=>parseReportDownloadAccess({...receipt,scope:{...receipt.scope,...patch}},metadata)).toThrow();
 });
 it.each(['customer_funds','receivable_aging'] as const)('retains the explicit loaded scope and currency for %s',async kind=>{
  const value=fixture(),result=await prepareReportCsv({...value,scope:{...value.scope,kind,period:'Through 2026-11-30 · listed entries'}},AbortSignal.timeout(10000));
  expect(result.metadata.kind).toBe(kind);expect(new TextDecoder().decode(result.bytes)).toContain('listed entries');
  expect(()=>parseReportDownloadMetadata({...result.metadata,units:'Miles'})).toThrow();
 });
});
