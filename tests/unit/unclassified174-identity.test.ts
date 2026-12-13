import {readFile} from 'node:fs/promises';
import {describe,it,expect} from 'vitest';
import {unclassified174History,unclassified174Identity,unclassified174RegistryBytesMatch,unclassified174SourceProfile} from '../../src/tooling/unclassified174-identity.ts';

describe('successor174 exact identity without runtime admission',()=>{
 it('retains the complete frozen173 predecessor and refuses changed or future history',async()=>{
  const registry=JSON.parse(await readFile(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8'));
  const predecessor=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)}));
  const history=[...predecessor,unclassified174Identity];expect(unclassified174History(history)).toBe(true);
  expect(unclassified174History(predecessor)).toBe(false);expect(unclassified174History([...history,{version:'20270530185600',name:'unknown'}])).toBe(false);
  for(const index of [0,42,172,173]){const changed=structuredClone(history);changed[index]!.name+='changed';expect(unclassified174History(changed)).toBe(false);}
  expect(unclassified174SourceProfile.registered).toBe(false);
 });
 it('binds only the exact successor registry bytes',async()=>{
  const frozen=await readFile(new URL('../support/registered173-migration-checksums.json',import.meta.url)),registry=JSON.parse(frozen.toString());
  registry.migrations.push({version:unclassified174Identity.version,file:unclassified174Identity.version+'_'+unclassified174Identity.name+'.sql',sha256:unclassified174SourceProfile.migrationSha256});
  const bytes=Buffer.from(JSON.stringify(registry,null,2)+'\n');expect(unclassified174RegistryBytesMatch(bytes)).toBe(true);
  expect(unclassified174RegistryBytesMatch(frozen)).toBe(false);expect(unclassified174RegistryBytesMatch(Buffer.concat([bytes,Buffer.from(' ')]))).toBe(false);
  registry.migrations[42].sha256='0'.repeat(64);expect(unclassified174RegistryBytesMatch(Buffer.from(JSON.stringify(registry,null,2)+'\n'))).toBe(false);
 });
});
