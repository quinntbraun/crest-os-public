import {readFileSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
describe('retained accounting successor release coverage',()=>{
 it('requires genuine upgrade, atomic rollback and the complete retained workflow in the storage partition',()=>{
  const source=readFileSync('.github/workflows/ci.yml','utf8');
  const step=source.split('- name: Verify retained accounting successor without production admission')[1]?.split('\n      - name:')[0];
  expect(step).toBeDefined();expect(step).toContain("if: matrix.partition == 'accounting-successor'");expect(step).toContain('--test-concurrency=1');
  for(const part of ['assembly','upgrade','workflow','catalog','restricted-reader','runtime-metadata','workspace-dispatch','populated-restoration'])expect(step).toContain('tests/integration/unclassified174-'+part+'.test.mjs');
  expect(step).not.toContain('continue-on-error');expect(step).not.toContain('||');
 });
});
