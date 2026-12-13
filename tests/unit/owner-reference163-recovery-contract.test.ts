import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFile} from 'node:fs/promises';
import {ownerReference163SourceProfile as profile} from '../../src/tooling/owner-reference163-catalog';
import {ownerReference163InstanceSourceInventory as inventory} from '../../src/tooling/owner-reference163-source-inventory';
import {ownerMixedFeeInstanceSourceInventory as previous} from '../../src/tooling/owner-mixed-fee-source-inventory';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
it('binds registered163 recovery to exact source fingerprints and refuses older/future substitutions',async()=>{
 expect(recoverySourceProfileMatches(163,profile.migrationRegistrySha256)).toBe(true);expect(recoverySourceProfileMatches(162,profile.migrationRegistrySha256)).toBe(false);expect(recoverySourceProfileMatches(164,profile.migrationRegistrySha256)).toBe(false);expect(recoverySourceProfileMatches(163,'0'.repeat(64))).toBe(false);
 const canonical=recoveryCanonicalSourceProfile(163,profile.migrationRegistrySha256);expect(canonical.routines.sha256).toBe(profile.routineSha256);expect(canonical.schema.sha256).toBe(profile.schemaSha256);
 const registry=readRecoveryCaptureRegistry(await readFile('tests/support/registered163-migration-checksums.json'));expect(registry.sourceSchemaVersion).toBe(163);expect(registry.migrations).toHaveLength(163);
});
it('retains every prior instance descriptor and declares the full new immutable action table',()=>{
 expect(inventory).toHaveLength(237);expect(new Set(inventory.map(row=>row.source)).size).toBe(237);for(const row of previous)expect(inventory.find(next=>next.source===row.source)).toEqual(row);
 const aliases=inventory.find(row=>row.source==='crest.owner_external_alias_actions')!;expect(aliases.columns).toHaveLength(14);expect(aliases.columns).toContain('target_link_id');expect(aliases.columns).toContain('body');expect(aliases.excluded).toEqual([]);
});
