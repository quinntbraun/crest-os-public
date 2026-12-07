import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {assembleResolutionReference176} from '../../scripts/assemble-resolution-reference176.mjs';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity';
it('compiles only the pinned qualified proposal and leaves normal source admission closed',async()=>{
 const result=await assembleResolutionReference176();expect(result.sha256).toBe(resolutionReference176SourceProfile.migrationSha256);expect(result).toMatchObject({sourceSchemaVersion:176,candidateRevision:6,registered:false,productionActivation:false});
 expect(result.sql).toContain('IF count<>2087');expect(result.sql).toContain('25fdcf4a951768427007d0e90fe508606963fb11590eb6a615ed1f3cfc368fb0');expect(result.sql).toContain('"name":"current_accounting_workspace_adoption"');
});

it('retains the exact previous revision5 bytes while adding only the reviewed recognition recovery extension',async()=>{const {readFile}=await import('node:fs/promises'),{createHash}=await import('node:crypto'),{assembleResolutionReference176Revision5}=await import('../../scripts/assemble-resolution-reference176.mjs');const previous=await assembleResolutionReference176Revision5(),bytes=await readFile('planning/qualified/resolution_reference176_revision5.sql');expect(createHash('sha256').update(bytes).digest('hex')).toBe('5f45fd8c39fe86d1a72577cd5f4086c46113331453f94964ef1190e22a156c3c');expect(previous.sql).toBe(bytes.toString('utf8'));const current=await assembleResolutionReference176();expect(current.sql.startsWith(previous.sql)).toBe(true);expect(current.sql.slice(previous.sql.length)).toContain('CAPITAL_REFERENCE176_PREDECESSOR_REQUIRED');expect(current.sql).toContain('lookup_capital_recognition_reference176');expect(current.sql).toContain('retire_capital_recognition_reference176');});
