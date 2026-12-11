import {beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const adoption=vi.hoisted(()=>({registered:false}));
vi.mock('../../src/tooling/current-period-closing172-catalog.ts',async importOriginal=>{
 const original=await importOriginal<typeof import('../../src/tooling/current-period-closing172-catalog')>();
 return {...original,currentPeriodClosing172RecoveryCatalog:{...original.currentPeriodClosing172RecoveryCatalog,get registered(){return adoption.registered;}}};
});
import {currentPeriodClosing172RecoveryCatalog as profile} from '../../src/tooling/current-period-closing172-catalog';
import {recoverySourceProfileMatches,recoveryCanonicalSourceProfile} from '../../src/tooling/recovery-source-profile';
import {formatInstanceSourceExport172,formatInstanceSourceExport171} from '../../src/tooling/operator-source-export';

beforeEach(()=>{adoption.registered=false;});
it('does not admit the held source to registered recovery merely because its hashes match',()=>{
 expect(recoverySourceProfileMatches(172,profile.migrationRegistrySha256)).toBe(false);
 for(const version of [171,173])expect(recoverySourceProfileMatches(version,profile.migrationRegistrySha256)).toBe(false);
});
it('selects only the exact new catalog in an isolated adopted-profile fixture',()=>{
 adoption.registered=true;expect(recoverySourceProfileMatches(172,profile.migrationRegistrySha256)).toBe(true);
 const selected=recoveryCanonicalSourceProfile(172,profile.migrationRegistrySha256);
 expect(selected.routines).toMatchObject({sourceSchemaVersion:172,routineCount:1960,sha256:profile.routineSha256});
 expect(selected.schema).toMatchObject({sourceSchemaVersion:172,objectCount:19998,sha256:profile.schemaSha256});
 for(const version of [171,173])expect(recoverySourceProfileMatches(version,profile.migrationRegistrySha256)).toBe(false);
 expect(recoverySourceProfileMatches(172,'0'.repeat(64))).toBe(false);
});
it('refuses caller-fabricated capture authority in both old and new export formatters',()=>{
 for(const format of [formatInstanceSourceExport171,formatInstanceSourceExport172])expect(()=>format({forRecoveryTools:()=>({sourceSchemaVersion:172})})).toThrow();
});
