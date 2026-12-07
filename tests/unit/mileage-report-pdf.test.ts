import {it,expect} from 'vitest';
import {mileageHistoryPdf} from '../../src/client/mileage-report-pdf';
import type {MileageHistoryPage} from '../../src/operations/mileage-history';
it('preserves every note grapheme and separates historical actual/estimated distances without double-counting continuation rows',()=>{
 const notes='e\u0301'.repeat(999)+' end',saved:MileageHistoryPage={schemaVersion:1,state:'loaded',businessId:'d337a71c-414f-430c-99f4-cb118116ce45',legId:'17c463da-8579-459c-adb0-c2415a0a3965',throughVersion:'2',afterVersion:'0',observedLegVersionId:'dab2f805-5ff5-41e7-b39f-203ce60a3d59',evidence:[{id:'9257d12f-4524-4983-a20c-07cb39f430af',sequence:'1',created_at:'2026-12-04T15:00:00.000000Z',actual_miles:null,estimate_miles:'12.34',notes}],allocations:[],audits:[],hasMore:true,nextAfterVersion:'1'};
 const report=mileageHistoryPdf(saved,'UTC');expect(report.rows[0]!.cells[1]).toBe('Not recorded');expect(report.rows[0]!.cells[2]).toBe('12.34');
 expect(report.rows.slice(1).map(row=>row.cells[3]).join('')).toBe(notes);expect(report.rows.slice(1).every(row=>row.cells[1]===''&&row.cells[2]==='')).toBe(true);
 expect(report.coverage).toContain('Historical versions are not additive');expect(report.coverage).toContain('More versions exist');expect(report.units).toBe('Miles');expect(report.observedAt).toBe(saved.evidence[0]!.created_at);
});
