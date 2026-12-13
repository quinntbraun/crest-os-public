import {it,expect} from 'vitest';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url);
it('lint consumers resolve the reviewed matcher and preserve TypeScript, dotfile and ignore patterns',()=>{
 for(const consumer of ['eslint','@eslint/config-array','@typescript-eslint/typescript-estree']){
  const consumerRequire=createRequire(require.resolve(consumer)),matcher=consumerRequire('minimatch');
  expect(consumerRequire('minimatch/package.json').version).toBe('11.0.10');
  for(const [file,pattern,wanted]of [['src/app/schedule/new/booking.tsx','**/*.{ts,tsx}',true],['src/app/schedule/new/booking.tsx','**/*.mjs',false],['.local/private.ts','.local/**',true],['.local/private.ts','**/*.ts',false],['tests/unit/scope.test.ts','**/!(*.test).ts',false],['src/client/scope.ts','**/!(*.test).ts',true]] as const)expect(new matcher.Minimatch(pattern).match(file)).toBe(wanted);
 }
});
it('untrusted prototype options cannot poison later ordinary matcher calls',()=>{
 const {minimatch}=require('minimatch'),pattern='crest-cache-regression.txt',file=pattern.toUpperCase();
 const options=JSON.parse('{"__proto__":{"nocase":true}}');
 minimatch(file,pattern,options);
 expect(minimatch(file,pattern)).toBe(false);
 expect(minimatch('OTHER-CREST-CONTROL.TXT','other-crest-control.txt')).toBe(false);
 expect(Object.prototype).not.toHaveProperty('nocase');
});
it('lint tooling resolves the patched process launcher and preserves argument boundaries',()=>{
 const consumerRequire=createRequire(require.resolve('eslint')),spawn=consumerRequire('cross-spawn');
 expect(consumerRequire('cross-spawn/package.json').version).toBe('7.1.1');
 const argument='Crest spaces & quotes" ; = literal',result=spawn.sync(process.execPath,['-e','process.stdout.write(process.argv[1])',argument],{encoding:'utf8',timeout:10000});
 expect(result.error??null).toBeNull();expect(result.status).toBe(0);expect(result.stdout).toBe(argument);
 if(process.platform==='win32'){
  const quoted=spawn.sync('"'+process.execPath+'"',['-e','process.stdout.write(process.argv[1])',argument],{encoding:'utf8',timeout:10000});
  expect(quoted.error??null).toBeNull();expect(quoted.status).toBe(0);expect(quoted.stdout).toBe(argument);
 }
});
it('bounds amplification from repeated globstar-parent patterns in a separate process',()=>{
 const matcher=require.resolve('minimatch',{paths:[require.resolve('eslint')]}),script=`const {Minimatch}=require(${JSON.stringify(matcher)});try{new Minimatch('**/../'.repeat(30)+'target',{optimizationLevel:2,braceExpandMax:64});process.stdout.write('bounded');}catch(error){if(!/max|limit|expan/i.test(String(error)))throw error;process.stdout.write('bounded');}`;
 expect(execFileSync(process.execPath,['-e',script],{encoding:'utf8',timeout:10000,maxBuffer:1024})).toBe('bounded');
});
