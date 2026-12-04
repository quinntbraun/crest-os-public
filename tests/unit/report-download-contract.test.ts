import {describe,it,expect} from 'vitest';
import {parseReportDownloadMetadata,parseReportDownloadAccess} from '../../src/bookkeeping/report-download-contract';
const business='9257d12f-4524-4983-a20c-07cb39f430af',actor='dab2f805-5ff5-41e7-b39f-203ce60a3d59',epoch='17c463da-8579-459c-adb0-c2415a0a3965';
const metadata=()=>({businessId:business,kind:'income',period:'2026-11-01 to 2026-11-30',observedAt:'2026-12-04T15:00:00.000000Z',timeZone:'UTC',filename:'crest-income-2026-11.pdf',sha256:'a'.repeat(64),byteSize:14000,units:'USD'});
describe('financial report access binding',()=>{
 it('seals only bounded metadata and preserves its exact business, filename, digest and amount of bytes',()=>{
  const input=metadata(),result=parseReportDownloadMetadata(input);input.sha256='b'.repeat(64);expect(result.sha256).toBe('a'.repeat(64));
  for(const patch of [{businessId:actor,kind:'unknown'},{filename:'../private.pdf'},{sha256:'a'.repeat(63)},{byteSize:16777217},{byteSize:0},{units:'Miles'},{period:'bad\nperiod'},{observedAt:'tomorrow'},{extra:'private rows'}])expect(()=>parseReportDownloadMetadata({...metadata(),...patch})).toThrow('REPORT_DOWNLOAD_ACCESS_REQUIRED');
 });
 it('requires the exact committed handoff scope and rejects changed or unknown source versions',()=>{
  const expected=parseReportDownloadMetadata(metadata()),receipt={schemaVersion:1,state:'authorized_handoff',operationId:actor,auditEventId:epoch,recordedAt:'2026-12-04T15:00:01.000000Z',scope:{...expected,profile:'crest.financial-report-download.v1',sourceSchemaVersion:173,actorId:actor,recoveryEpoch:epoch}};
  expect(parseReportDownloadAccess(receipt,expected).scope.sha256).toBe(expected.sha256);
  for(const scope of [{...receipt.scope,sha256:'b'.repeat(64)},{...receipt.scope,byteSize:14001},{...receipt.scope,sourceSchemaVersion:175},{...receipt.scope,businessId:actor},{...receipt.scope,unexpected:true}])expect(()=>parseReportDownloadAccess({...receipt,scope},expected)).toThrow();
  expect(()=>parseReportDownloadAccess({...receipt,state:'pending'},expected)).toThrow();
 });
});
