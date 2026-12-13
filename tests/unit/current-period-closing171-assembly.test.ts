import {expect,it} from 'vitest';
import {readFile} from 'node:fs/promises';
import {assembleCurrentPeriodClosing171} from '../../scripts/assemble-current-period-closing171.mjs';
import {readPeriodClosing168BarrierAssembly} from '../../scripts/check-period-closing168-barrier-assembly.mjs';

it('retains every reviewed closing command byte and changes only the eight installation guards',async()=>{
 const original=await readPeriodClosing168BarrierAssembly(path=>readFile(new URL('../../'+(path==='supabase/migration-checksums.json'?'tests/support/registered167-migration-checksums.json':path),import.meta.url))),current=await assembleCurrentPeriodClosing171();
 const marker='-- Held candidate168: period closing. Not registered or authorized for installation.';
 const at=current.sql.indexOf(marker);expect(at).toBeGreaterThan(0);
 const restored=current.sql.slice(at)
  .replaceAll('(SELECT count(*) FROM supabase_migrations.schema_migrations)<>170','(SELECT count(*) FROM supabase_migrations.schema_migrations)<>167')
  .replaceAll('(SELECT count(*) FROM supabase_migrations.schema_migrations) NOT IN(170,171)','(SELECT count(*) FROM supabase_migrations.schema_migrations) NOT IN(167,168)');
 expect(restored).toBe(original.sql);expect(current.acceptedFragmentCount).toBe(23);expect(current.adaptedInstallationGuards).toBe(8);
 for(const key of ['registered','normalRuntimeAdmission','productionActivation','realUseReady'] as const)expect(current[key]).toBe(false);
});
it('binds all170 predecessor identities instead of accepting an equal-length or future migration history',async()=>{
 const read=async(path:string)=>{const bytes=await readFile(new URL('../../'+path,import.meta.url));if(path!=='tests/support/current170-frozen-migration-checksums.json')return bytes;const changed=JSON.parse(bytes.toString('utf8'));changed.migrations[0].sha256='0'.repeat(64);return Buffer.from(JSON.stringify(changed,null,2)+'\n');};
 await expect(assembleCurrentPeriodClosing171(read)).rejects.toThrow('CURRENT_PERIOD_CLOSING171_ASSEMBLY_REQUIRED');
 const current=await assembleCurrentPeriodClosing171();expect(current.sql).toContain('CURRENT_PERIOD_CLOSING170_BASE_REQUIRED');expect(current.sql).toContain('20270528185300');expect(current.sql).toContain('current_business_source_exports');
});
it('refuses altered retained accounting fragments before producing a forward proposal',async()=>{
 const read=async(path:string)=>{const bytes=await readFile(new URL('../../'+path,import.meta.url));return path==='planning/proposals/period_close_command168.sql'?Buffer.concat([bytes,Buffer.from('\n-- changed')]):bytes;};
 await expect(assembleCurrentPeriodClosing171(read)).rejects.toThrow('CURRENT_PERIOD_CLOSING171_ASSEMBLY_REQUIRED');
});
