import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {managedInstallPreparationArguments} from '../../src/tooling/managed-install-preparation-command.ts';
import {resolve} from 'node:path';
const args=()=>['--release-manifest',resolve('release.json'),'--release-sha256','a'.repeat(64),'--baseline-manifest',resolve('baseline.json'),'--baseline-sha256','b'.repeat(64),'--application-archive',resolve('application.dump'),'--history-archive',resolve('history.dump'),'--database','postgres','--output-root',resolve('private-output')];
it('requires explicit offline artifact pins and has no execute or credential option',()=>{expect(managedInstallPreparationArguments(args()).database).toBe('postgres');});
it.each(['extra','execute','duplicate','relative','invalid-pin','invalid-database','nul','missing'])('refuses %s command input',kind=>{
 const value=args();if(kind==='extra')value.push('--secret','private');if(kind==='execute')value[0]='--execute';if(kind==='duplicate')value[2]='--release-manifest';if(kind==='relative')value[1]='relative.json';if(kind==='invalid-pin')value[3]='not-a-digest';if(kind==='invalid-database')value[13]='postgres;SELECT 1';if(kind==='nul')value[1]+='\0';if(kind==='missing')value.pop();expect(()=>managedInstallPreparationArguments(value)).toThrow('MANAGED_INSTALL_PREPARATION_REVIEW_REQUIRED');
});
