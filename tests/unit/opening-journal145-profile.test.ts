import {readFileSync} from 'node:fs';
import {it,expect} from 'vitest';
import {openingJournal145SourceProfile as profile} from '../../src/tooling/opening-journal145-catalog';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';
it('registers only the exact observed145 pair for normal recovery tools',()=>{
 const known=recoveryCanonicalSourceProfile(145,profile.migrationRegistrySha256);
 expect(known.registered).toBe(true);expect(known.routines).toMatchObject({sourceSchemaVersion:145,routineCount:1431,sha256:profile.routineSha256});
 expect(recoverySourceProfileMatches(145,profile.migrationRegistrySha256)).toBe(true);
 expect(()=>recoveryCanonicalSourceProfile(145,'a'.repeat(64))).toThrow();expect(()=>recoveryCanonicalSourceProfile(146,profile.migrationRegistrySha256)).toThrow();
 const registry=JSON.parse(readFileSync(new URL('../support/registered145-migration-checksums.json',import.meta.url),'utf8'));
 expect(readRecoveryCaptureRegistry(Buffer.from(JSON.stringify(registry,null,2)+'\n')).sourceSchemaVersion).toBe(145);
});
