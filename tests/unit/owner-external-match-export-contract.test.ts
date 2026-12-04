import {expect,it,vi} from 'vitest';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
vi.mock('server-only',()=>({}));
import {postedFinanceProfileForSchema,isPostedFinanceExportProfile,postedFinanceIncludesWorkbook} from '../../src/security/posted-finance-owner-export-contract.ts';
import {createOwnerExternalMatch159FinanceSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {ownerExternalMatch159SourceProfile} from '../../src/tooling/owner-external-match159-catalog.ts';
it('selects reconciliation format31 while retaining format30 and refusing unknown future versions',()=>{
 expect(postedFinanceProfileForSchema(159)).toBe('crest.posted-finance-source.v31');expect(postedFinanceProfileForSchema(158)).toBe('crest.posted-finance-source.v30');
 expect(isPostedFinanceExportProfile('crest.posted-finance-source.v31')).toBe(true);expect(postedFinanceIncludesWorkbook('crest.posted-finance-source.v31')).toBe(true);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v031')).toBe(false);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v37')).toBe(false);expect(()=>postedFinanceProfileForSchema(168)).toThrow();
});
it('requires the exact registered159 source before constructing its business collector',async()=>{
 const registry=JSON.parse(await readFile('tests/support/registered159-migration-checksums.json','utf8'));expect(registry.migrations).toHaveLength(159);expect(ownerExternalMatch159SourceProfile.registered).toBe(true);
 const migrationIdentity=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)})),config={environment:'test' as const,businessId:randomUUID(),connectionString:'postgresql://synthetic:synthetic@127.0.0.1/crest_migrate_0000000000000000',migrationIdentity};
 expect(createOwnerExternalMatch159FinanceSourceCollector(config)).toBeTypeOf('function');expect(()=>createOwnerExternalMatch159FinanceSourceCollector({...config,migrationIdentity:migrationIdentity.slice(0,158)})).toThrow();expect(()=>createOwnerExternalMatch159FinanceSourceCollector({...config,migrationIdentity:[...migrationIdentity.slice(0,158),{version:'20270519185000',name:'wrong_source'}]})).toThrow();
});
