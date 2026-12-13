import {expect,it} from 'vitest';
import {unresolvedReportWarning} from '../../src/client/unclassified-report-warning';
it('leaves historical reports and fully classified withdrawals without a new warning',()=>{
 expect(unresolvedReportWarning({schemaVersion:15})).toBe('');expect(unresolvedReportWarning({suspense:{unresolvedOutflowCount:'0',unresolvedOutflowCents:'0'}})).toBe('');
});
it('qualifies both the count and the gross unresolved amount without suggesting reconciliation is complete',()=>{
 expect(unresolvedReportWarning({suspense:{unresolvedOutflowCount:'1',unresolvedOutflowCents:'1234'}})).toBe('1 withdrawal totaling $12.34 still needs classification through this date. Reported expenses and income may change when these withdrawals are classified.');
 expect(unresolvedReportWarning({suspense:{unresolvedOutflowCount:'2',unresolvedOutflowCents:'1234'}})).toContain('2 withdrawals totaling $12.34');
 expect(()=>unresolvedReportWarning({suspense:{unresolvedOutflowCount:'0',unresolvedOutflowCents:'1234'}})).toThrow();
});
