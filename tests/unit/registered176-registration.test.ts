import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import {resolutionReference176SourceProfile as profile} from '../../src/tooling/resolution-reference176-identity';
import {resolutionReference176RecoveryCatalog as catalog} from '../../src/tooling/resolution-reference176-catalog';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
import {registeredUnclassifiedOutflowRuntimeBuild} from '../../src/bookkeeping/unclassified-outflow-runtime-build';

const read=(path:string)=>readFileSync(new URL('../../'+path,import.meta.url));
const sha=(bytes:Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
it('registers exactly the qualified176 bytes and preserves all173 prior migration identities',()=>{
 const bytes=read('tests/support/registered176-migration-checksums.json'),registry=JSON.parse(bytes.toString()),prior=JSON.parse(read('tests/support/registered173-migration-checksums.json').toString());
 expect(registry.migrations).toHaveLength(176);expect(registry.migrations.slice(0,173)).toEqual(prior.migrations);
 expect(sha(bytes)).toBe('aac0705d6857526a9a602f91a5b1fb99380be872eb0bd589f909a1303f62cb81');
 expect(registry.migrations.slice(173).map((row:{sha256:string})=>row.sha256)).toEqual(['a0cc4f459d56a2a376cf4435cdbaf3a4d180f0d10a0ac4bdd22075618a1e8e40','297dc936975047a0f9e9e04d870dff1ec593341f41e6d953d6f58410095e62cf','39b197678861840de417d9d13098b191dd2f5955801c17c2819ff45580c6dc33']);
 for(const row of registry.migrations)expect(sha(read('supabase/migrations/'+row.file))).toBe(row.sha256);
});
it('admits the previously registered source without mocked registration and refuses altered or future packages',()=>{
 const bytes=read('tests/support/registered176-migration-checksums.json');expect(profile.registered).toBe(true);expect(catalog.registered).toBe(true);expect(catalog.normalRecoveryAdmission).toBe(true);
 expect(readRecoveryCaptureRegistry(bytes)).toMatchObject({sourceSchemaVersion:176,registrySha256:profile.migrationRegistrySha256});
 expect(()=>readRecoveryCaptureRegistry(Buffer.concat([bytes,Buffer.from(' ')]))).toThrow();
 const build={sourceSchemaVersion:176,migrationRegistrySha256:profile.migrationRegistrySha256};expect(registeredUnclassifiedOutflowRuntimeBuild(build)).toBe(true);
 expect(registeredUnclassifiedOutflowRuntimeBuild({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);expect(registeredUnclassifiedOutflowRuntimeBuild({...build,sourceSchemaVersion:177})).toBe(false);
 expect(JSON.parse(read('release/compatibility.json').toString())).toMatchObject({schemaMinimum:0,productionActivation:'blocked'});
 expect(catalog.completeBackup).toBe(false);
});
