import {readFile} from 'node:fs/promises';
import {describe,it,expect} from 'vitest';
import {unclassified173History,unclassified173Identity,unclassified173RegistryBytesMatch,unclassified173SourceProfile} from '../../src/tooling/unclassified173-identity.ts';
import {unclassified173RecoveryCatalog} from '../../src/tooling/unclassified173-catalog.ts';

describe('proposed173 exact identity',()=>{
 it('recognizes the exact complete history without conferring registration',async()=>{
  const registry=JSON.parse(await readFile(new URL('../support/registered172-migration-checksums.json',import.meta.url),'utf8'));
  const predecessor=registry.migrations.map((row:{version:string;file:string})=>({version:row.version,name:row.file.slice(15,-4)}));
  const history=[...predecessor,unclassified173Identity];expect(unclassified173History(history)).toBe(true);
  expect(unclassified173History(predecessor)).toBe(false);expect(unclassified173History([...history,{version:'20270528185700',name:'unknown'}])).toBe(false);
  const changed=structuredClone(history);changed[42]!.name+='changed';expect(unclassified173History(changed)).toBe(false);
  expect(unclassified173SourceProfile.registered).toBe(false);expect(unclassified173RecoveryCatalog.normalRecoveryAdmission).toBe(false);expect(unclassified173RecoveryCatalog.sourceCount).toBe(252);
 });
 it('recognizes only the exact proposed registry bytes',async()=>{
  const frozen=await readFile(new URL('../support/registered172-migration-checksums.json',import.meta.url)),registry=JSON.parse(frozen.toString());
  registry.migrations.push({version:unclassified173Identity.version,file:unclassified173Identity.version+'_'+unclassified173Identity.name+'.sql',sha256:unclassified173SourceProfile.migrationSha256});
  const bytes=Buffer.from(JSON.stringify(registry,null,2)+'\n');expect(unclassified173RegistryBytesMatch(bytes)).toBe(true);
  expect(unclassified173RegistryBytesMatch(frozen)).toBe(false);expect(unclassified173RegistryBytesMatch(Buffer.concat([bytes,Buffer.from(' ')]))).toBe(false);
  registry.migrations[42].sha256='0'.repeat(64);expect(unclassified173RegistryBytesMatch(Buffer.from(JSON.stringify(registry,null,2)+'\n'))).toBe(false);
 });
});
