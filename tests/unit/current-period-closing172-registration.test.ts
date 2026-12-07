import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it,vi} from 'vitest';
import {readFile} from 'node:fs/promises';
vi.mock('node:fs/promises',async original=>({...await original<typeof import('node:fs/promises')>(),readFile:vi.fn()}));
import {currentPeriodClosing172History,currentPeriodClosing172RegistryBytesMatch,currentPeriodClosing172SourceProfile as profile} from '../../src/tooling/current-period-closing172-identity';
import {currentPeriodClosing172RecoveryCatalog as catalog} from '../../src/tooling/current-period-closing172-catalog';
import {recoveryCanonicalSourceProfile,recoverySourceProfileMatches} from '../../src/tooling/recovery-source-profile';
import {syntheticDocumentSourceSupported} from '../../scripts/synthetic-document-source.mjs';

const bytes=readFileSync('tests/support/registered172-migration-checksums.json'),registry=JSON.parse(bytes.toString()) as {migrations:{version:string;file:string;sha256:string}[]};
const history=registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)}));
it('registers only the exact registered172 accounting registry and history',()=>{
 expect(currentPeriodClosing172RegistryBytesMatch(bytes)).toBe(true);expect(currentPeriodClosing172History(history)).toBe(true);
 expect(recoverySourceProfileMatches(172,profile.migrationRegistrySha256)).toBe(true);
 expect(recoverySourceProfileMatches(172,'0'.repeat(64))).toBe(false);expect(recoverySourceProfileMatches(173,profile.migrationRegistrySha256)).toBe(false);
 expect(currentPeriodClosing172History(history.map((row,index)=>index===0?{...row,name:'changed'}:row))).toBe(false);
 expect(currentPeriodClosing172History([...history,{version:'20270528185600',name:'unknown'}])).toBe(false);
});
it('preserves every accepted predecessor migration byte and its frozen registry',()=>{
 const frozen=JSON.parse(readFileSync('tests/support/registered171-migration-checksums.json','utf8')) as typeof registry;
 expect(registry.migrations.slice(0,171)).toEqual(frozen.migrations);
 for(const row of registry.migrations)expect(createHash('sha256').update(readFileSync('supabase/migrations/'+row.file)).digest('hex')).toBe(row.sha256);
});
it('binds the normal recovery profile to observed catalogs without authorizing production or complete backup',()=>{
 const selected=recoveryCanonicalSourceProfile(172,profile.migrationRegistrySha256);
 expect(selected.registered).toBe(true);expect(selected.schema.sha256).toBe(catalog.schemaSha256);expect(selected.schema.objectCount).toBe(19998);expect(selected.routines.routineCount).toBe(1960);
 expect(catalog.completeBackup).toBe(false);
 const compatibility=JSON.parse(readFileSync('tests/support/registered172-compatibility.json','utf8')) as {schemaMaximum:number;productionActivation:string};
 expect(compatibility.schemaMaximum).toBe(172);expect(compatibility.productionActivation).toBe('blocked');
});
it('keeps synthetic document launches on exact known registered identities',async()=>{
 vi.mocked(readFile).mockResolvedValue(bytes);
 expect(await syntheticDocumentSourceSupported(172,49)).toBe(true);expect(await syntheticDocumentSourceSupported(173,49)).toBe(false);
});
