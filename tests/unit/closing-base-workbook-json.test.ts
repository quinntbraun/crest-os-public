import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {unzipSync,strFromU8} from 'fflate';
import {formatDeclaredSourceWorkbook,formatClosingBaseSourceWorkbook} from '../../src/security/current-business-source-workbook';
import {formatClosingBaseCsvRows,readClosingBaseCsv} from '../../src/security/current-business-source-csv';
it('keeps scalar values exact and links bulky multipart JSON to its complete CSV',()=>{
 const descriptor={source:'crest.synthetic_capacity',columns:['amount_cents','payload','note']},row={amount_cents:'9223372036854775807',payload:JSON.stringify({note:'x'.repeat(1025)}),note:'n'.repeat(2048)},source={...descriptor,types:{amount_cents:'bigint',payload:'jsonb',note:'text'},primaryKey:['amount_cents'],rows:[row]},capture={businessId:'10000000-0000-4000-8000-000000000001',snapshotToken:'a'.repeat(64),observedAt:'2026-11-29T12:00:00.000000Z',recordCount:1,sources:[source]},binding={appReleaseId:'b'.repeat(40),sourceSchemaVersion:'synthetic encoding vector'};
 const normal=formatDeclaredSourceWorkbook(capture,[descriptor],binding),multipart=formatClosingBaseSourceWorkbook(capture,[descriptor],binding);expect(normal.sidecarReferences).toHaveLength(0);expect(multipart.sidecarReferences).toHaveLength(1);expect(multipart.sidecarReferences[0]).toMatchObject({column:'payload',csv:'crest_synthetic_capacity.csv',csvDataRow:1});
 const xml=strFromU8(unzipSync(multipart.bytes)['xl/worksheets/sheet4.xml']!);expect(xml).toContain(row.amount_cents);expect(xml).toContain(row.note);expect(xml).toContain('Full value in crest_synthetic_capacity.csv');
 const csv=formatClosingBaseCsvRows(descriptor.columns,[row]);expect(readClosingBaseCsv(Buffer.from(csv.bytes).toString(),descriptor.columns,csv.escapes)).toEqual([row]);
});
