import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {expect,it} from 'vitest';

it('loads the actual ledger CSV helpers through native Node ESM without a bundler resolver',()=>{
 const result=spawnSync(process.execPath,['--conditions=react-server','--input-type=module','-e',"await import('./src/client/opening-ledger-export.ts');process.stdout.write('native-ledger-import-ok');"],{cwd:fileURLToPath(new URL('../../',import.meta.url)),encoding:'utf8',windowsHide:true,timeout:15000});
 expect(result.error).toBeUndefined();expect(result.signal).toBeNull();expect(result.status).toBe(0);expect(result.stdout).toBe('native-ledger-import-ok');
});
