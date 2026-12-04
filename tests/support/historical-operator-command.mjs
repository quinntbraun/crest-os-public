// Run the real operator entry against an exact historical source distribution.
// The current operator must never be tricked into claiming a different registry.
import assert from 'node:assert/strict';
import {cp,mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {join,resolve,sep} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readRecoveryCaptureRegistry} from '../../src/tooling/recovery-capture-registry.ts';

export async function runHistoricalOperatorCommand(sandbox,version,requestFile,signal){
 assert.equal(process.env.CREST_ENV,'test');assert.equal(version,145);
 const frozen=await readFile(join(sandbox.root,'tests/support/registered145-migration-checksums.json'));
 assert.equal(readRecoveryCaptureRegistry(frozen).sourceSchemaVersion,version);
 const directory=await mkdtemp(join(sandbox.workspace,'operator145-'));
 assert(resolve(directory).startsWith(resolve(sandbox.workspace)+sep));
 await cp(join(sandbox.root,'src'),join(directory,'src'),{recursive:true,errorOnExist:true});
 await cp(join(sandbox.root,'release'),join(directory,'release'),{recursive:true,errorOnExist:true});
 await mkdir(join(directory,'scripts'));await cp(join(sandbox.root,'scripts/operator-source-export.mjs'),join(directory,'scripts/operator-source-export.mjs'));
 await mkdir(join(directory,'supabase'));await writeFile(join(directory,'supabase/migration-checksums.json'),frozen,{flag:'wx'});
 // No tests, private operator files, credentials or production targets enter the
 // distribution. The request remains in the owned external private fixture.
 const output=await promisify(execFile)(process.execPath,['--conditions=react-server',join(directory,'scripts/operator-source-export.mjs'),requestFile],{cwd:directory,env:{...process.env,CREST_ENV:'test'},signal,timeout:180000,maxBuffer:1048576,windowsHide:true});
 const delivery=JSON.parse(output.stdout);assert.equal(output.stderr,'');assert.equal(delivery.sourceSchemaVersion,version);return delivery;
}
