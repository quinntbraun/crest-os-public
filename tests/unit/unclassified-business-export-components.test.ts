import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createCandidateUnclassifiedBusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {captureUnclassifiedBusinessExportComponents} from '../../src/security/unclassified-business-export-components.ts';
import {unclassified174Identity} from '../../src/tooling/unclassified174-identity.ts';

const registry=JSON.parse(readFileSync(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8')) as {migrations:{version:string;file:string}[]};
const history=[...registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity];
const fixture=()=>({environment:'test' as const,businessId:'9257d12f-4524-4983-a20c-07cb39f430af',connectionString:'postgresql://synthetic_user:synthetic_test_only@127.0.0.1/crest_migrate_aaaaaaaaaaaaaaaa',migrationIdentity:history,appReleaseId:'a'.repeat(40)});

it('constructs only the explicit exact held source collector',()=>{
 expect(typeof createCandidateUnclassifiedBusinessSourceCollector(fixture())).toBe('function');
});
it.each(['production','predecessor','future','altered-tip','invalid-release','remote-test-target'] as const)('refuses %s before opening a connection',kind=>{
 const value=fixture();
 if(kind==='production')expect(()=>createCandidateUnclassifiedBusinessSourceCollector({...value,environment:'production'})).toThrow();
 if(kind==='predecessor')expect(()=>createCandidateUnclassifiedBusinessSourceCollector({...value,migrationIdentity:history.slice(0,-1)})).toThrow();
 if(kind==='future')expect(()=>createCandidateUnclassifiedBusinessSourceCollector({...value,migrationIdentity:[...history,{version:'20990101000000',name:'unknown_future'}]})).toThrow();
 if(kind==='altered-tip')expect(()=>createCandidateUnclassifiedBusinessSourceCollector({...value,migrationIdentity:[...history.slice(0,-1),{...unclassified174Identity,name:'unknown'}]})).toThrow();
 if(kind==='invalid-release')expect(()=>createCandidateUnclassifiedBusinessSourceCollector({...value,appReleaseId:'unknown'})).toThrow();
 if(kind==='remote-test-target')expect(()=>createCandidateUnclassifiedBusinessSourceCollector({...value,connectionString:value.connectionString.replace('127.0.0.1','example.com')})).toThrow();
});
it('refuses normal runtime admission before a query because the exact source is unregistered',async()=>{
 const query=vi.fn(async()=>[]);
 await expect(captureUnclassifiedBusinessExportComponents(fixture().businessId,fixture().appReleaseId,query,()=>{},true)).rejects.toMatchObject({message:'UNCLASSIFIED_BUSINESS_EXPORT_COMPONENTS_REQUIRED',stage:'input'});
 expect(query).not.toHaveBeenCalled();
});
it('an already aborted collector never starts its database work',async()=>{
 await expect(createCandidateUnclassifiedBusinessSourceCollector(fixture())(AbortSignal.abort())).rejects.toThrow();
});
