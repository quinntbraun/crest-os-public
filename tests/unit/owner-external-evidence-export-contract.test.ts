import {it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
vi.mock('server-only',()=>({}));
import {postedFinanceProfileForSchema,isPostedFinanceExportProfile,postedFinanceIncludesWorkbook} from '../../src/security/posted-finance-owner-export-contract.ts';
import {createOwnerExternalEvidence158FinanceSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {ownerExternalEvidence158SourceProfile} from '../../src/tooling/owner-external-evidence158-catalog.ts';
it('recognizes the exact new download format and keeps future versions refused',()=>{
 expect(postedFinanceProfileForSchema(158)).toBe('crest.posted-finance-source.v30');
 expect(isPostedFinanceExportProfile('crest.posted-finance-source.v30')).toBe(true);
 expect(postedFinanceIncludesWorkbook('crest.posted-finance-source.v30')).toBe(true);
 expect(isPostedFinanceExportProfile('crest.posted-finance-source.v37')).toBe(false);
 expect(isPostedFinanceExportProfile('crest.posted-finance-source.v030')).toBe(false);
 expect(()=>postedFinanceProfileForSchema(168)).toThrow('POSTED_FINANCE_EXPORT_CONFIGURATION_REQUIRED');
});
it('admits the exact registered source and refuses predecessor or altered migration identities',async()=>{
 const registry=JSON.parse(await readFile('tests/support/registered158-migration-checksums.json','utf8'));
 expect(registry.migrations).toHaveLength(158);expect(ownerExternalEvidence158SourceProfile.registered).toBe(true);
 const migrationIdentity=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)})),config={environment:'test' as const,businessId:randomUUID(),connectionString:'postgresql://synthetic:synthetic@127.0.0.1/crest_migrate_0000000000000000',migrationIdentity};
 expect(createOwnerExternalEvidence158FinanceSourceCollector(config)).toBeTypeOf('function');
 expect(()=>createOwnerExternalEvidence158FinanceSourceCollector({...config,migrationIdentity:migrationIdentity.slice(0,157)})).toThrow('BUSINESS_FOUNDATION_COLLECTION_REVIEW_REQUIRED');
 expect(()=>createOwnerExternalEvidence158FinanceSourceCollector({...config,migrationIdentity:[...migrationIdentity.slice(0,157),{version:'20270518185000',name:'wrong_source'}]})).toThrow('BUSINESS_FOUNDATION_COLLECTION_REVIEW_REQUIRED');
});
