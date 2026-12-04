import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ownerMoney156SourceProfile as profile} from '../../src/tooling/owner-money156-catalog';
import {ownerMoney155SourceProfile} from '../../src/tooling/owner-money155-catalog';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';
import {isPostedFinanceExportProfile,postedFinanceProfileForSchema} from '../../src/security/posted-finance-owner-export-contract';
const hash=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
it('registers the scoped private runtime permissions without changing155 prior migrations',async()=>{
 const raw=await readFile('tests/support/registered156-migration-checksums.json'),registry=JSON.parse(raw.toString()),prior=JSON.parse(await readFile('tests/support/registered155-migration-checksums.json','utf8'));
 expect(registry.migrations).toHaveLength(156);expect(registry.migrations.slice(0,155)).toEqual(prior.migrations);expect(hash(raw)).toBe(profile.migrationRegistrySha256);
 const head=registry.migrations.at(-1),migration=await readFile('supabase/migrations/'+head.file);expect(migration).toEqual(await readFile('planning/proposals/'+head.file));expect(hash(migration)).toBe(profile.migrationSha256);
 expect(readRecoveryCaptureRegistry(raw).sourceSchemaVersion).toBe(156);expect(recoveryCanonicalSourceProfile(156,profile.migrationRegistrySha256).routines.routineCount).toBe(1662);
 expect(recoverySourceProfileMatches(156,ownerMoney155SourceProfile.migrationRegistrySha256)).toBe(false);expect(recoverySourceProfileMatches(155,profile.migrationRegistrySha256)).toBe(false);
});
it('uses the complete owner finance profile and admits known download profiles only',()=>{
 expect(postedFinanceProfileForSchema(156)).toBe('crest.posted-finance-source.v28');expect(isPostedFinanceExportProfile('crest.posted-finance-source.v28')).toBe(true);
 expect(isPostedFinanceExportProfile('crest.posted-finance-source.v27')).toBe(true);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v37')).toBe(false);expect(isPostedFinanceExportProfile('crest.posted-finance-source.v028')).toBe(false);
});
