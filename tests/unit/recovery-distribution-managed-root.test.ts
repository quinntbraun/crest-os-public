import {expect,it} from 'vitest';
import {readFile} from 'node:fs/promises';
import {reviewedManagedDistributionRoot} from '../support/recovery-distribution-root.mjs';
it.each([167,168,169])('admits the unchanged reviewed registry prefix %s',async version=>{
 const registry=JSON.parse(await readFile(new URL('../../supabase/migration-checksums.json',import.meta.url),'utf8'));
 registry.migrations=registry.migrations.slice(0,version);
 expect(reviewedManagedDistributionRoot(Buffer.from(JSON.stringify(registry,null,2)+'\n'))).toBe(true);
});
it('admits the exact current registry for historical and registered distribution rehearsal',async()=>{
 const bytes=await readFile(new URL('../../supabase/migration-checksums.json',import.meta.url));expect(reviewedManagedDistributionRoot(bytes)).toBe(true);
 for(const change of ['presentation','changed169','future170']){
  const registry=JSON.parse(bytes.toString('utf8'));if(change==='changed169')registry.migrations[0].sha256='a'.repeat(64);if(change==='future170')registry.migrations.push({version:'20270529185200',file:'20270529185200_unreviewed.sql',sha256:'b'.repeat(64)});
  expect(reviewedManagedDistributionRoot(Buffer.from(JSON.stringify(registry)+'\n'))).toBe(false);
 }
 expect(reviewedManagedDistributionRoot(Buffer.from('invalid'))).toBe(false);
});
