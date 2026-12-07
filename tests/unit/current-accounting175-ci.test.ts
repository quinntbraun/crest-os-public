import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
const workflow=readFileSync(new URL('../../.github/workflows/ci.yml',import.meta.url),'utf8'),job=workflow.slice(workflow.indexOf('  current_accounting175:\n'),workflow.indexOf('  foundation:\n'));
it('requires every175 scenario in independent bounded groups without weakening earlier checks',()=>{
 expect(job).toContain('partition: [accounting, classifications, corrections, managed, storage]');expect(job).toContain('fail-fast: false');expect(job).toContain('timeout-minutes: 45');expect(job).not.toContain('continue-on-error');
 for(const file of ['current-accounting175-adoption.test.mjs','unclassified174-catalog.test.mjs','unclassified174-managed-source.test.mjs','unclassified174-managed-install.test.mjs','current-business-export170-http.test.mjs','unclassified174-http-auth.test.mjs'])expect(job).toContain('tests/integration/'+file);
 expect(workflow).toContain('tests/integration/current-customer-import176-browser.test.mjs');
 expect(job).toContain('classification-reports-${{ matrix.partition }}-${{ github.sha }}');
 expect(job).toContain("CREST_TEST_ACCOUNTING175_HTTP: '1'");
 expect(job).toContain('tests/integration/unclassified-resolution-reference176.test.mjs');expect(job).toContain("CREST_TEST_RESOLUTION176_HTTP: '1'");
 for(const file of ['unclassified176-bank-reversal-http.test.mjs','unclassified176-transfer-correction-http.test.mjs','unclassified176-payable-correction-http.test.mjs','unclassified176-expense-correction-http.test.mjs','unclassified176-classification-source.test.mjs','unclassified176-distribution-correction-http.test.mjs','unclassified176-capital-correction-http.test.mjs','unclassified176-resolution-sources.test.mjs','unclassified176-capital-http.test.mjs','unclassified176-payable-http.test.mjs','unclassified176-transfer-http.test.mjs','unclassified176-complete-journal-http.test.mjs'])expect(job).toContain('tests/integration/'+file);
 for(const key of ['CREST_TEST_RESOLUTION176_MANAGED','CREST_TEST_RESOLUTION176_INSTALL','CREST_TEST_RESOLUTION176_EXPORT'])expect(job).toContain(key+": '1'");
 for(const key of ['CREST_TEST_ACCOUNTING175_MANAGED','CREST_TEST_ACCOUNTING175_INSTALL','CREST_TEST_CURRENT_ACCOUNTING175','CREST_TEST_SESSION_EXPORT_STORE','CREST_TEST_NATIVE_STORAGE','CREST_TEST_NATIVE_QUOTA','CREST_TEST_NATIVE_CLEANUP'])expect(job).toContain(key+": '1'");
 expect(job.indexOf('run: node scripts/install-native-storage-test-image.mjs')).toBeLessThan(job.indexOf('      - name: Verify accounting175 genuine MFA'));
 expect(workflow).toContain('needs: [database_foundation, database_provider, authentication, browser_workflows, current_accounting175]');expect(workflow).toContain('CREST_CI_NEEDS: ${{ toJSON(needs) }}');
});
