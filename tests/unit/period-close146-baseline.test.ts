import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {it,expect} from 'vitest';
import {openingJournal145SourceProfile} from '../../src/tooling/opening-journal145-catalog';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry';
const bytes=(path:string)=>readFileSync(new URL('../../'+path,import.meta.url));
const hash=(value:Uint8Array)=>createHash('sha256').update(value).digest('hex');
it('keeps exact145 recovery metadata and its migration prefix when the root advances',()=>{
 const frozen=bytes('tests/support/registered145-migration-checksums.json'),prior=JSON.parse(frozen.toString()),current=JSON.parse(bytes('supabase/migration-checksums.json').toString());
 expect(hash(frozen)).toBe(openingJournal145SourceProfile.migrationRegistrySha256);expect(prior.migrations).toHaveLength(145);expect(current.migrations.slice(0,145)).toEqual(prior.migrations);
 expect(hash(bytes('tests/support/registered145-security-export-coverage.json'))).toBe('49b51111a063c67ccf4531fdc79ce4c47d11a7280b51affba73cc77c9f37bd27');
 expect(hash(bytes('tests/support/registered145-compatibility.json'))).toBe('5edc0b02fe3c3c254a694a99379a92efe485c4f18b3e8ad380bec7eb83be73e4');
 for(const row of prior.migrations)expect(hash(bytes('supabase/migrations/'+row.file))).toBe(row.sha256);
 expect(readRecoveryCaptureRegistry(frozen).sourceSchemaVersion).toBe(145);
});
it('requires the normal recovery parser to recognize the actual root registry',()=>{
 const root=bytes('supabase/migration-checksums.json');expect(readRecoveryCaptureRegistry(root).sourceSchemaVersion).toBe(JSON.parse(root.toString()).migrations.length);
});
