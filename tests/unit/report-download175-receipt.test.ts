import {expect,it} from 'vitest';
import {parseReportDownloadAccess} from '../../src/bookkeeping/report-download-contract';
import {id} from '../support/unclassified-money-fixture';
it.each([175,176])('accepts the exact version%s handoff returned by the known-history SQL while refusing future versions and byte substitution',version=>{
 const metadata={businessId:id(),kind:'journal_page' as const,period:'All journal lines through 2026-11-30',observedAt:'2026-12-07T12:00:00.000000Z',timeZone:'UTC',filename:'crest-journal-all-2026-11-30.csv',sha256:'a'.repeat(64),byteSize:100,units:'USD' as const};
 const receipt={schemaVersion:1,state:'authorized_handoff',operationId:id(),auditEventId:id(),recordedAt:'2026-12-07T12:00:01.000000Z',scope:{...metadata,profile:'crest.financial-report-download.v1',sourceSchemaVersion:version,actorId:id(),recoveryEpoch:id()}};
 expect(parseReportDownloadAccess(receipt,metadata).scope.sourceSchemaVersion).toBe(version);
 for(const patch of [{sourceSchemaVersion:177},{sourceSchemaVersion:999},{sha256:'b'.repeat(64)},{byteSize:101}])expect(()=>parseReportDownloadAccess({...receipt,scope:{...receipt.scope,...patch}},metadata)).toThrow();
});
