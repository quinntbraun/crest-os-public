import {expect,it} from 'vitest';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleUnclassified173,rebaseUnclassified173PredecessorCount} from '../../scripts/assemble-unclassified173.mjs';

it('rebases only the predecessor gate while preserving a count expression inside a function body',()=>{
 const check='(SELECT count(*) FROM supabase_migrations.schema_migrations)<>167';
 const source='DO $base$ BEGIN IF '+check+' THEN RAISE EXCEPTION \'blocked\';END IF;END $base$;\nCREATE FUNCTION example() RETURNS boolean AS $$SELECT '+check+'$$ LANGUAGE sql;';
 const rebased=rebaseUnclassified173PredecessorCount(source);
 expect(rebased.slice(rebased.indexOf('CREATE FUNCTION'))).toBe(source.slice(source.indexOf('CREATE FUNCTION')));
 expect(rebased).toContain('schema_migrations)<>172');
 expect(()=>rebaseUnclassified173PredecessorCount('not a declared proposal')).toThrow();
});
it('assembles all nineteen pinned sources without altering originals or admitting a release',async()=>{
 const assembled=await assembleUnclassified173();expect(assembled.parts).toHaveLength(19);expect(assembled.registered).toBe(false);expect(assembled.productionActivation).toBe(false);expect(assembled.completeBackup).toBe(false);
 for(const part of assembled.parts){
  const original=await readFile(new URL('../../'+part.path,import.meta.url));expect(createHash('sha256').update(original).digest('hex')).toBe(part.sha256);
  const bytes=Buffer.from(assembled.sql).subarray(part.offset,part.offset+part.assembledByteSize);expect(createHash('sha256').update(bytes).digest('hex')).toBe(part.assembledSha256);
  expect(bytes.toString()).toBe(rebaseUnclassified173PredecessorCount(original.toString()));
 }
 expect(assembled.sql).toContain('UNCLASSIFIED_CURRENT172_PREDECESSOR_REQUIRED');expect(assembled.sql).toContain('actual_count<>1960');
});
