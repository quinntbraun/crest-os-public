import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';

it('runs both isolated recovery checks with the existing server-only condition and retains every acceptance count',()=>{
 const workflow=readFileSync('.github/workflows/ci.yml','utf8');
 const step=workflow.split('      - name: Build and rehearse isolated pinned recovery tools\n')[1]?.split('      - name: ')[0];
 expect(step).toBeDefined();expect(step).toContain('timeout-minutes: 5');
 expect(step).toContain('node --conditions=react-server --test --test-reporter=tap --test-concurrency=1 tests/integration/recovery-tool-image.test.mjs tests/integration/recovery-release-large.test.mjs | tee .local/release/recovery-tool-image.log');
 for(const result of ['tests 2','pass 2','fail 0','skipped 0'])expect(step).toContain("grep -Fx '# "+result+"' .local/release/recovery-tool-image.log");
});
