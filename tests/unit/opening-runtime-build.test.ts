import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {registeredPostedOpeningBuild,registeredOpeningCommandBuild} from '../../src/bookkeeping/opening-runtime-build';
import {openingPosted144SourceProfile} from '../../src/tooling/opening-posted144-catalog';
import {openingJournal145SourceProfile} from '../../src/tooling/opening-journal145-catalog';
import {financeRuntimeFeatureNames,financeRuntimeFeatures} from '../../src/bookkeeping/finance-runtime-configuration';
it('retains registered144 reports but requires separately registered145 for opening writes',()=>{
 const old={sourceSchemaVersion:144,migrationRegistrySha256:openingPosted144SourceProfile.migrationRegistrySha256};
 expect(registeredPostedOpeningBuild(old)).toBe(true);expect(registeredOpeningCommandBuild(old)).toBe(false);
 const pending={sourceSchemaVersion:145,migrationRegistrySha256:openingJournal145SourceProfile.migrationRegistrySha256};
 expect(registeredPostedOpeningBuild(pending)).toBe(true);expect(registeredOpeningCommandBuild(pending)).toBe(true);
 expect(registeredPostedOpeningBuild({...old,migrationRegistrySha256:'a'.repeat(64)})).toBe(false);expect(registeredPostedOpeningBuild({...pending,sourceSchemaVersion:146})).toBe(false);expect(registeredOpeningCommandBuild(null)).toBe(false);
});
it('requires every review/posting prerequisite when selecting opening commands',()=>{
 expect(financeRuntimeFeatures(financeRuntimeFeatureNames).openingJournalCommands).toBe(true);
 for(const missing of['openingPostedReports','openingArPreview','openingFunds','openingPayables','openingBalanceDetails','invoiceIssue'])expect(()=>financeRuntimeFeatures(financeRuntimeFeatureNames.filter(name=>name!==missing))).toThrow('PRODUCTION_FINANCE_CONFIGURATION_REQUIRED');
 expect(()=>financeRuntimeFeatures(['openingJournalCommands'])).toThrow();
});
