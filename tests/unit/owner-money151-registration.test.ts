import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ownerMoney151SourceProfile as profile} from '../../src/tooling/owner-money151-catalog';
import {ownerMoneyPrivateCandidateCatalog} from '../../src/tooling/owner-money-catalog';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';
const hash=(bytes:Uint8Array|string)=>createHash('sha256').update(bytes).digest('hex');
it('registers exact23-part151 bytes while preserving every150 migration',async()=>{
 const raw=await readFile('tests/support/registered151-migration-checksums.json'),registry=JSON.parse(raw.toString()),old=JSON.parse(await readFile('tests/support/registered150-migration-checksums.json','utf8'));
 expect(registry.migrations).toHaveLength(151);expect(registry.migrations.slice(0,150)).toEqual(old.migrations);expect(hash(raw)).toBe(profile.migrationRegistrySha256);
 const adoption=JSON.parse(await readFile('planning/OWNER_MONEY151_ADOPTION.json','utf8')),bytes=await readFile(adoption.migration.file);
 expect(hash(bytes)).toBe(profile.migrationSha256);expect(adoption.parts).toHaveLength(23);
 for(const part of adoption.parts){const source=await readFile(part.path);expect(hash(source)).toBe(part.sha256);expect(bytes.subarray(part.offset,part.offset+part.bytes)).toEqual(source);}
 expect(readRecoveryCaptureRegistry(raw).sourceSchemaVersion).toBe(151);
});
it('uses the observed default-permission catalog and refuses other registries or versions',()=>{
 const current=recoveryCanonicalSourceProfile(151,profile.migrationRegistrySha256);expect(current.routines.routineCount).toBe(1643);expect(current.schema.objectCount).toBe(18879);
 expect(current.routines.sha256).not.toBe(ownerMoneyPrivateCandidateCatalog.routineSha256);expect(ownerMoneyPrivateCandidateCatalog.registered).toBe(false);
 expect(recoverySourceProfileMatches(151,'0'.repeat(64))).toBe(false);expect(recoverySourceProfileMatches(152,profile.migrationRegistrySha256)).toBe(false);
});

