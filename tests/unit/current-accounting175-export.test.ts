import {readFileSync} from 'node:fs';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createCandidateAccounting175BusinessSourceCollector} from '../../src/security/business-foundation-collector.ts';
import {captureCandidateAccounting175BusinessExportComponents} from '../../src/security/unclassified-business-export-components.ts';
import {currentAccounting175Identity} from '../../src/tooling/current-accounting175-identity.ts';
import {unclassified174Identity} from '../../src/tooling/unclassified174-identity.ts';
import {sourceExportProfileMatches} from '../../src/security/source-export-profile.ts';
import {formatPackedCurrentSourceLogicalFiles} from '../../src/security/current-source-packed-files.ts';
import {readCurrentSourceLogicalFiles,readCurrentSourceLogicalSelection} from '../../src/client/current-source-logical-files.ts';

const registry=JSON.parse(readFileSync(new URL('../support/registered173-migration-checksums.json',import.meta.url),'utf8')) as {migrations:{version:string;file:string}[]};
const history=[...registry.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),unclassified174Identity,currentAccounting175Identity];
const businessId='9257d12f-4524-4983-a20c-07cb39f430af',appReleaseId='a'.repeat(40),signal=()=>new AbortController().signal;
const config=()=>({environment:'test' as const,businessId,appReleaseId,connectionString:'postgresql://synthetic_user:synthetic_test_only@127.0.0.1/crest_migrate_aaaaaaaaaaaaaaaa',migrationIdentity:history});
it('constructs only the exact test175 collector and rejects other histories or production targets',()=>{
 expect(typeof createCandidateAccounting175BusinessSourceCollector(config())).toBe('function');
 expect(()=>createCandidateAccounting175BusinessSourceCollector({...config(),environment:'production'})).toThrow();
 for(const rows of [history.slice(0,-1),[...history,{version:'20270601185600',name:'unknown'}],[...history.slice(0,-1),{...currentAccounting175Identity,name:'altered'}]])expect(()=>createCandidateAccounting175BusinessSourceCollector({...config(),migrationIdentity:rows})).toThrow();
 expect(()=>createCandidateAccounting175BusinessSourceCollector({...config(),connectionString:config().connectionString.replace('127.0.0.1','example.com')})).toThrow();
 expect(()=>createCandidateAccounting175BusinessSourceCollector({...config(),appReleaseId:'unverified'})).toThrow();
});
it('refuses a changed live history before reading any business record',async()=>{
 const query=vi.fn(async()=>history.slice(0,-1));
 await expect(captureCandidateAccounting175BusinessExportComponents(businessId,appReleaseId,query,()=>{})).rejects.toMatchObject({stage:'history'});
 expect(query).toHaveBeenCalledTimes(1);expect(query.mock.calls[0]).toEqual(['SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 176',[]]);
 await expect(createCandidateAccounting175BusinessSourceCollector(config())(AbortSignal.abort())).rejects.toThrow();
});
it('keeps closed profile/version pairs and refuses held174 and unknown185',()=>{
 const profile='crest.current-business-source-bundle.v1';expect(sourceExportProfileMatches(profile,173)).toBe(true);expect(sourceExportProfileMatches(profile,175)).toBe(true);expect(sourceExportProfileMatches(profile,179)).toBe(true);expect(sourceExportProfileMatches(profile,180)).toBe(true);for(const version of [181,182,183,184])expect(sourceExportProfileMatches(profile,version)).toBe(true);
 for(const version of [174,185,999,'175',null])expect(sourceExportProfileMatches(profile,version)).toBe(false);
 expect(sourceExportProfileMatches('crest.business-source-journal-bundle.v1',175)).toBe(false);
});
it('round-trips exact175 logical files and selections through the existing packed byte verifier',async()=>{
 const binding={businessId,generationId:'20000000-0000-4000-8000-000000000001',appReleaseId,sourceSchemaVersion:175 as const},inputs=[{name:'customers.csv',bytes:Buffer.from('name,notes\r\nFictional,😀 café\r\n')},{name:'books.xlsx',bytes:Buffer.from([0,255,1,2])}];
 const packed=await formatPackedCurrentSourceLogicalFiles(inputs,binding,'2026-12-07T04:00:00.000000+00:00',signal()),parts=packed.parts.map(part=>({name:part.name,bytes:Buffer.from(part.content)}));
 expect((await readCurrentSourceLogicalFiles(packed.manifest,parts,binding,signal())).map(file=>({name:file.name,bytes:Buffer.from(file.bytes)}))).toEqual(inputs);
 expect((await readCurrentSourceLogicalSelection(packed.manifest,parts,binding,['books.xlsx'],signal())).map(file=>({name:file.name,bytes:Buffer.from(file.bytes)}))).toEqual([inputs[1]]);
 await expect(readCurrentSourceLogicalFiles(packed.manifest,parts,{...binding,sourceSchemaVersion:173},signal())).rejects.toThrow();
 const relabeled={...JSON.parse(packed.manifest),sourceSchemaVersion:177};
 await expect(readCurrentSourceLogicalFiles(JSON.stringify(relabeled)+'\n',parts,binding,signal())).rejects.toThrow();
 const future={...JSON.parse(packed.manifest),sourceSchemaVersion:178};await expect(readCurrentSourceLogicalFiles(JSON.stringify(future)+'\n',parts,{...binding,sourceSchemaVersion:178} as never,signal())).rejects.toThrow();
 await expect(formatPackedCurrentSourceLogicalFiles(inputs,{...binding,sourceSchemaVersion:178} as never,'2026-12-07T04:00:00.000000+00:00',signal())).rejects.toThrow();
 parts[0]!.bytes[0]=parts[0]!.bytes[0]!^1;await expect(readCurrentSourceLogicalFiles(packed.manifest,parts,binding,signal())).rejects.toThrow();
});
