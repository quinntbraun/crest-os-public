import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';

it('installs the real pinned recovery tool before the Foundation suite consumes it',()=>{
 const workflow=readFileSync(new URL('../../.github/workflows/ci.yml',import.meta.url),'utf8');
 const foundation=workflow.split(/(?=^ {2}[a-z_]+:\s*$)/m).find(part=>/^ {4}name: Foundation checks$/m.test(part));expect(foundation).toBeDefined();
 const steps=foundation!.split(/(?=^ {6}- )/m),setup=steps.flatMap((part,index)=>part.includes('run: node scripts/install-recovery-tools.mjs')?[index]:[]);
 const consumers=steps.flatMap((part,index)=>/^ {10}npm test$/m.test(part)||part.includes('tests/integration/recovery-postgres-tool.test.mjs')?[index]:[]);
 expect(setup).toHaveLength(1);expect(consumers.length).toBeGreaterThan(0);
 expect(steps[setup[0]!]).not.toMatch(/^ {8}(?:if|continue-on-error):/m);
 for(const consumer of consumers)expect(setup[0]!).toBeLessThan(consumer);
});
