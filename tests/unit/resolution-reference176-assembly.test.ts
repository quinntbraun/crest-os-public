import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {assembleResolutionReference176} from '../../scripts/assemble-resolution-reference176.mjs';
import {resolutionReference176SourceProfile} from '../../src/tooling/resolution-reference176-identity';
it('compiles only the pinned qualified proposal and leaves normal source admission closed',async()=>{
 const result=await assembleResolutionReference176();expect(result.sha256).toBe(resolutionReference176SourceProfile.migrationSha256);expect(result).toMatchObject({sourceSchemaVersion:176,candidateRevision:3,registered:false,productionActivation:false});
 expect(result.sql).toContain('IF count<>2087');expect(result.sql).toContain('25fdcf4a951768427007d0e90fe508606963fb11590eb6a615ed1f3cfc368fb0');expect(result.sql).toContain('"name":"current_accounting_workspace_adoption"');
});
