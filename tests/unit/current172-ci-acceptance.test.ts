import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';

it('requires the current registered172 permission, source and installer workflows before the release build',()=>{
 const workflow=readFileSync('.github/workflows/ci.yml','utf8');
 const name='Verify registered172 permissions, complete exports, restricted readers and atomic installation';
 const section=workflow.split('      - name: '+name+'\n')[1]?.split('      - name: ')[0];
 expect(section).toBeDefined();expect(section).toContain('timeout-minutes: 12');
 const files=['permissions','catalog','restoration','registered-source','managed-source','managed-install'].map(suffix=>'tests/integration/current-period-closing172-'+suffix+'.test.mjs');
 expect(section?.match(/ {8}run: (.+)/)?.[1]).toBe('node --conditions=react-server --test --test-concurrency=1 '+files.join(' '));
 expect(workflow.indexOf('      - name: '+name)).toBeLessThan(workflow.indexOf('      - name: Production build and focused service workflow'));
 for(const file of files)expect(readFileSync(file,'utf8').length).toBeGreaterThan(0);
});

it('preserves the delivered archive-boundary checks in the isolated recovery diagnostic',()=>{
 const workflow=readFileSync('.github/workflows/recovery-capture-diagnostic.yml','utf8');
 expect(workflow).toContain('branches: [codex/crest-recovery-part-boundary]');
 for(const file of ['tests/support/recovery-distribution-fixture.mjs','tests/support/recovery-distribution-part-size.mjs','tests/unit/recovery-distribution-part-size.test.ts','tests/integration/recovery-distribution-part-boundary.test.mjs'])expect(workflow).toContain('      - '+file);
 expect(workflow).toContain('node node_modules/vitest/vitest.mjs run tests/unit/recovery-capture-trace.test.ts tests/unit/recovery-distribution-part-size.test.ts');
 expect(workflow).toContain('node --test tests/integration/recovery-distribution-part-boundary.test.mjs');
});
