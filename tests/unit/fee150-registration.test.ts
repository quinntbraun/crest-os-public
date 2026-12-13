import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile';
import {fee150SourceProfile,fee150RegisteredSourceProfile} from '../../src/tooling/fee150-catalog';
const hash=(b:Uint8Array|string)=>createHash('sha256').update(b).digest('hex');
it('registers only exact tested150 bytes and retains all149 migration identities',async()=>{
 const raw=await readFile('tests/support/registered150-migration-checksums.json'),registry=JSON.parse(raw.toString()),old=JSON.parse(await readFile('tests/support/registered149-migration-checksums.json','utf8'));
 expect(registry.migrations).toHaveLength(150);expect(registry.migrations.slice(0,149)).toEqual(old.migrations);expect(hash(raw)).toBe(fee150RegisteredSourceProfile.migrationRegistrySha256);
 const adoption=JSON.parse(await readFile('planning/MONEY_ACCOUNT_FEE150_ADOPTION.json','utf8')),bytes=await readFile(adoption.migration.file);
 expect(hash(bytes)).toBe(fee150RegisteredSourceProfile.migrationSha256);
 for(const row of adoption.parts){const source=await readFile(row.path);expect(hash(source)).toBe(row.sha256);expect(bytes.subarray(row.offset,row.offset+row.bytes)).toEqual(source);}
 expect(readRecoveryCaptureRegistry(raw).sourceSchemaVersion).toBe(150);
 expect(fee150SourceProfile.registered).toBe(false);expect(fee150RegisteredSourceProfile.registered).toBe(true);
});
it('admits only the exact150 registry and canonical definitions, without claiming later owner adoption',()=>{
 const registry=fee150RegisteredSourceProfile.migrationRegistrySha256,profile=recoveryCanonicalSourceProfile(150,registry);
 expect(profile.routines.routineCount).toBe(1543);expect(profile.schema.objectCount).toBe(17782);expect(recoverySourceProfileMatches(150,'0'.repeat(64))).toBe(false);
 expect(()=>recoveryCanonicalSourceProfile(150,'0'.repeat(64))).toThrow();expect(recoverySourceProfileMatches(151,registry)).toBe(false);
});

