import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';

it('launches isolated receipt acceptance with server imports and preserves both browsers and all four formats',()=>{
 const workflow=readFileSync('.github/workflows/ci.yml','utf8');
 const step=workflow.split('      - name: Private expense receipts through the isolated document worker\n')[1]?.split('      - name: ')[0];
 expect(step).toBeDefined();
 expect(step).toContain("node --conditions=react-server --test --test-reporter=tap --test-concurrency=1 --test-name-pattern='attaches and previews' tests/integration/finance-expense-posting-browser.test.mjs");
 for(const count of ['tests 2','pass 2','fail 0','skipped 0'])expect(step).toContain("grep -Fx '# "+count+"' .local/receipt-isolated-decoder.log");
 for(const browser of ['chromium','webkit'])expect(step).toContain("grep -Fx '# SYNTHETIC_RECEIPT_WORKER_FORMATS "+browser+" image/png,image/jpeg,application/pdf,image/heic' .local/receipt-isolated-decoder.log");
 expect(step).not.toMatch(/^ {8}(?:if|continue-on-error):/m);
});
