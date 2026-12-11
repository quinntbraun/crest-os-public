import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ownerMoney152SourceProfile as profile} from '../../src/tooling/owner-money152-catalog';
import {ownerMoney151SourceProfile} from '../../src/tooling/owner-money151-catalog';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';
const hash=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
it('registers the exact approved-source custody repair and preserves151 prior migrations',async()=>{
 const raw=await readFile('tests/support/registered152-migration-checksums.json'),registry=JSON.parse(raw.toString()),prior=JSON.parse(await readFile('tests/support/registered151-migration-checksums.json','utf8'));
 expect(registry.migrations).toHaveLength(152);expect(registry.migrations.slice(0,151)).toEqual(prior.migrations);expect(hash(raw)).toBe(profile.migrationRegistrySha256);
 const head=registry.migrations.at(-1),migration=await readFile('supabase/migrations/'+head.file),proposal=await readFile('planning/proposals/'+head.file);
 expect(migration).toEqual(proposal);expect(hash(migration)).toBe(profile.migrationSha256);expect(head.sha256).toBe(profile.migrationSha256);
 expect(readRecoveryCaptureRegistry(raw).sourceSchemaVersion).toBe(152);
});
it('binds152 to its own registry without broadening old151 authority',()=>{
 const current=recoveryCanonicalSourceProfile(152,profile.migrationRegistrySha256);expect(current.registered).toBe(true);expect(current.routines.routineCount).toBe(1643);expect(current.schema.objectCount).toBe(18879);
 expect(recoverySourceProfileMatches(152,ownerMoney151SourceProfile.migrationRegistrySha256)).toBe(false);
 expect(recoverySourceProfileMatches(151,profile.migrationRegistrySha256)).toBe(false);expect(recoverySourceProfileMatches(153,profile.migrationRegistrySha256)).toBe(false);
});
