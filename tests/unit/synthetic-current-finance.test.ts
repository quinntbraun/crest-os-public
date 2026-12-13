import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFile} from 'node:fs/promises';
import {createSyntheticCurrentFinancePreview as compose} from '../../src/server/synthetic-current-finance';
const web='postgresql://web:synthetic@127.0.0.1:54329/crest_test',finance='postgresql://finance:synthetic@127.0.0.1:54329/crest_test';
async function binding(sourceSchemaVersion=166){const registry=JSON.parse(await readFile(sourceSchemaVersion===165?'tests/support/registered165-migration-checksums.json':sourceSchemaVersion===164?'tests/support/registered164-migration-checksums.json':sourceSchemaVersion===166?'tests/support/registered166-migration-checksums.json':'supabase/migration-checksums.json','utf8'));return {sourceSchemaVersion,appReleaseId:'a'.repeat(40),syntheticMigrationIdentity:registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)}))};}
it('composes the accepted current finance cohort with a real supplier dispatch prerequisite',async()=>{
 for(const version of [164,165,166]){const result=compose(web,finance,await binding(version),true);
 expect(Object.isFrozen(result)).toBe(true);expect(result.connectionString).toBe(finance);
 expect(result.ownerMoney).toBe(true);expect(result.openingPostedReports).toBe(true);expect(result.feeReports).toBe(true);expect(result.supplierPayablePosting).toBe(true);
 expect(result.periodCloseControls).toBe(true);expect(result.closeWorkReviews).toBe(true);
 expect(result.statementStaging).toBe(true);expect(result.statementMatchReview).toBe(true);expect(result.statementMatchDrafts).toBe(true);}
});
it('refuses absent worker and incomplete or mismatched current-source identity',async()=>{
 const current=await binding();expect(()=>compose(web,finance,current,false)).toThrow();
 expect(()=>compose(web,finance,{...current,sourceSchemaVersion:153},true)).toThrow();
 expect(()=>compose(web,finance,{...current,syntheticMigrationIdentity:current.syntheticMigrationIdentity.slice(0,-1)},true)).toThrow();
 const altered=current.syntheticMigrationIdentity.map((row:{version:string;name:string})=>({...row}));altered[157].name='unreviewed';
 expect(()=>compose(web,finance,{...current,syntheticMigrationIdentity:altered},true)).toThrow();
});
it('keeps runtime credentials separate and on the same database',async()=>{
 const current=await binding();expect(()=>compose(web,web,current,true)).toThrow();
 expect(()=>compose(web,finance.replace('/crest_test','/other_test'),current,true)).toThrow();
 expect(()=>compose(web,finance.replace('127.0.0.1','localhost'),current,true)).toThrow();
});
it('retains the frozen158 preview while refusing a changed earlier migration',async()=>{
 const registry=JSON.parse(await readFile('tests/support/registered158-migration-checksums.json','utf8')),identity=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)})),legacy={sourceSchemaVersion:158,appReleaseId:'a'.repeat(40),syntheticMigrationIdentity:identity};
 expect(compose(web,finance,legacy,true).ownerMoney).toBe(true);const altered=identity.map((row:{version:string;name:string})=>({...row}));altered[0].name='unreviewed';expect(()=>compose(web,finance,{...legacy,syntheticMigrationIdentity:altered},true)).toThrow();
});


it('composes the exact staged167 cohort without held flags and refuses altered source or missing worker',async()=>{const plan=JSON.parse(await readFile('planning/OWNER_WORKSPACE167_FINANCE_HANDOFF_CANDIDATE.json','utf8')),base=JSON.parse(await readFile('tests/support/registered166-migration-checksums.json','utf8')),registry={...base,migrations:[...base.migrations,{version:plan.migrationVersion,file:plan.migrationFile,sha256:plan.candidateSha256}]},identity=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)})),staged={sourceSchemaVersion:167,appReleaseId:'a'.repeat(40),syntheticMigrationIdentity:identity},result=compose(web,finance,staged,true);expect(result.syntheticOwnerWorkspace167).toBe(true);expect('heldDuplicateReviews167' in result).toBe(false);expect('heldTaxClassifications167' in result).toBe(false);expect(result.ownerExternalMatching&&result.ownerExternalEvidence&&result.ownerActualReturns&&result.closeWorkReviews&&result.periodCloseControls).toBe(true);expect(()=>compose(web,finance,staged,false)).toThrow();expect(()=>compose(web,finance,{...staged,syntheticMigrationIdentity:identity.slice(0,-1)},true)).toThrow();const wrong=identity.map((row:{version:string;name:string})=>({...row}));wrong[166].name='unreviewed';expect(()=>compose(web,finance,{...staged,syntheticMigrationIdentity:wrong},true)).toThrow();});
