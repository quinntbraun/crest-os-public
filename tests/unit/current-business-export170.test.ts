import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import registry from '../support/registered169-migration-checksums.json';
import compatibility from '../../release/compatibility.json';
import {currentBusinessExport170History,currentBusinessExport170Identity,currentBusinessExport170SourceProfile} from '../../src/tooling/current-business-export170-identity.ts';
import {createCandidate170BusinessSourceCollector,createCurrentBusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {sourceExportProfileMatches} from '../../src/security/source-export-profile.ts';
const history=()=>[...registry.migrations.map(entry=>({version:entry.version,name:entry.file.slice(15,-4)})),{...currentBusinessExport170Identity}];
it('admits only the exact169 predecessor and declared170 identity',()=>{
 expect(currentBusinessExport170History(history())).toBe(true);
 const changed=history();changed[0]={...changed[0]!,name:'different'};
 for(const rows of [changed,history().slice(1),[...history(),{version:'20270528185400',name:'future'}],history().map((row,index)=>index===169?{...row,name:'other'}:row)])expect(currentBusinessExport170History(rows)).toBe(false);
});
it('admits the registered exact170 collector while keeping candidate construction test-only and activation blocked',()=>{
 const config={environment:'test' as const,businessId:'00000000-0000-4000-8000-000000000000',connectionString:'postgresql://fictional:fictional@127.0.0.1/crest_migrate_0000000000000000',migrationIdentity:history()};
 expect(typeof createCandidate170BusinessSourceCollector(config)).toBe('function');expect(()=>createCandidate170BusinessSourceCollector({...config,environment:'production'})).toThrow();expect(typeof createCurrentBusinessSourceCollector(config)).toBe('function');expect(currentBusinessExport170SourceProfile.registered).toBe(true);expect(compatibility.productionActivation).toBe('blocked');
});
it('retains old profile bindings and refuses unknown future versions',()=>{
 expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',149)).toBe(true);expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',170)).toBe(true);expect(sourceExportProfileMatches('crest.current-business-source-bundle.v1',171)).toBe(false);expect(sourceExportProfileMatches('crest.business-source-journal-bundle.v1',170)).toBe(false);
});
