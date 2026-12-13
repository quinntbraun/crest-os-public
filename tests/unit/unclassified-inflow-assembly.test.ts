import {expect,it} from 'vitest';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {assembleUnclassifiedInflow} from '../../scripts/assemble-unclassified-inflow.mjs';

const hash=(bytes:Uint8Array|string)=>createHash('sha256').update(bytes).digest('hex');
it('reuses the pinned posting source without changing it or registering a migration',async()=>{
 const paths=['planning/proposals/unclassified_outflow_posting.sql','supabase/migration-checksums.json','release/compatibility.json'];
 const before=await Promise.all(paths.map(async path=>hash(await readFile(path))));
 const first=await assembleUnclassifiedInflow(),second=await assembleUnclassifiedInflow();
 expect(first.sql).toBe(second.sql);expect(first.sha256).toBe(hash(first.sql));expect(first.originalPostingSha256).toBe('bd3f5adc637b2eb154e8d39b3ca630223b99cfdb5024882a3e9a2d921daf4c96');expect(first.registered).toBe(false);expect(first.normalRuntimeAdmission).toBe(false);expect(first.productionActivation).toBe(false);
 expect(await Promise.all(paths.map(async path=>hash(await readFile(path))))).toEqual(before);
});
it('keeps the default and explicit-path observations distinct and verifies the entire predecessor',async()=>{
 const baseline=JSON.parse(await readFile('planning/UNCLASSIFIED_INFLOW_PREDECESSOR.json','utf8')),assembly=await assembleUnclassifiedInflow();
 expect(baseline.routineIdentity.sha256).not.toBe(baseline.comparisonRoutineIdentity.sha256);expect(baseline.comparisonSearchPath).toBe('pg_catalog');
 expect(assembly.sql).toContain(baseline.comparisonRoutineIdentity.sha256);expect(assembly.sql).toContain(baseline.historySha256);expect(baseline.routines).toHaveLength(4);expect(baseline.constraints).toHaveLength(3);
 for(const pin of baseline.routines)expect(assembly.sql).toContain(pin.bodySha256);
 for(const pin of baseline.constraints)expect(assembly.sql).toContain(pin.definitionSha256);
});
