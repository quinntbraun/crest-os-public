import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import compatibility from '../support/current170-frozen-compatibility.json';
import {currentBusinessExport170RecoveryCatalog as profile} from '../../src/tooling/current-business-export170-catalog.ts';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry.ts';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile.ts';
import {formatInstanceSourceExport170} from '../../src/tooling/operator-source-export.ts';
const sha=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex');
it('appends only the reviewed170 SQL and preserves every169 predecessor byte',()=>{
 const bytes=readFileSync('tests/support/current170-frozen-migration-checksums.json'),priorBytes=readFileSync('tests/support/registered169-migration-checksums.json'),root=JSON.parse(bytes.toString()),prior=JSON.parse(priorBytes.toString());
 expect(sha(priorBytes)).toBe('64f142235fe6916735d5bd2f7b40aed48c1761f5c916b52e43517a44ce0072dc');expect(sha(bytes)).toBe(profile.migrationRegistrySha256);
 expect(root.migrations).toHaveLength(170);expect(root.migrations.slice(0,169)).toEqual(prior.migrations);
 for(const entry of prior.migrations)expect(sha(readFileSync('supabase/migrations/'+entry.file))).toBe(entry.sha256);
 expect(sha(readFileSync('supabase/migrations/'+root.migrations[169].file))).toBe(profile.migrationSha256);expect(sha(readFileSync('planning/proposals/current-business-export170.sql'))).toBe(profile.migrationSha256);
});
it('pins complete170 catalogs and unchanged source coverage while activation remains blocked',()=>{
 const root=readRecoveryCaptureRegistry(readFileSync('tests/support/current170-frozen-migration-checksums.json')),actual=recoveryCanonicalSourceProfile(170,root.registrySha256);
 expect(root.sourceSchemaVersion).toBe(170);expect(actual.registered).toBe(true);expect(actual.routines.routineCount).toBe(1932);expect(actual.routines.sha256).toBe(profile.routineSha256);expect(actual.schema.objectCount).toBe(19895);expect(actual.schema.sha256).toBe(profile.schemaSha256);
 const coverage=JSON.parse(readFileSync('tests/support/current170-frozen-security-export-coverage.json','utf8')),prior=JSON.parse(readFileSync('tests/support/registered169-security-export-coverage.json','utf8'));
 expect(coverage.migrationCount).toBe(170);expect(coverage.tables).toEqual(prior.tables);expect(compatibility.schemaMaximum).toBe(170);expect(compatibility.productionActivation).toBe('blocked');
});
it('rejects altered170 bytes, previous-registry relabelling and future171',()=>{
 const bytes=readFileSync('tests/support/current170-frozen-migration-checksums.json');expect(()=>readRecoveryCaptureRegistry(Buffer.concat([bytes,Buffer.from(' ')]))).toThrow();
 for(const [version,digest]of [[169,profile.migrationRegistrySha256],[170,'64f142235fe6916735d5bd2f7b40aed48c1761f5c916b52e43517a44ce0072dc'],[171,profile.migrationRegistrySha256]])expect(recoverySourceProfileMatches(version,digest)).toBe(false);
});
it('does not turn copied170 data into a genuine private capture',()=>{expect(()=>formatInstanceSourceExport170({forRecoveryTools:()=>({profile:'crest.private-instance-source170.v1',sourceSchemaVersion:170,sources:[]})})).toThrow('OPERATOR_SOURCE_EXPORT_REVIEW_REQUIRED');});
