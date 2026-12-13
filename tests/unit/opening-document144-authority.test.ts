import {randomUUID} from 'node:crypto';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const build=vi.hoisted(()=>({version:144,registry:''}));
vi.mock('../../src/server/build-identity.ts',()=>({
 getServerBuildIdentity:()=>({sourceSchemaVersion:build.version,migrationRegistrySha256:build.registry}),
 getServerMigrationIdentity:()=>Array.from({length:build.version},()=>({version:'20270401185000',name:'opening_posted_workspace'})),
}));
import {createProductionCapabilities} from '../../src/security/production-capabilities';
import {openingPosted144SourceProfile} from '../../src/tooling/opening-posted144-catalog';
import {createOpeningDocumentDirectory} from '../../src/bookkeeping/opening-document-directory';

it.each(['registered','changed registry','future schema','missing permission'])('binds production opening document access to the registered144 build: %s',mode=>{
 build.version=mode==='future schema'?145:144;build.registry=mode==='changed registry'?'b'.repeat(64):openingPosted144SourceProfile.migrationRegistrySha256;
 const businessId=randomUUID(),grants=createProductionCapabilities({productionActivation:'ready',productionScope:'complete'},businessId,mode==='missing permission'?['operationResolution','finance']:['operationResolution','finance','openingDocuments']);
 const config={environment:'production' as const,businessId,connectionString:'postgresql://web:fixture-only@database.example.com/crest',productionCapabilities:grants};
 const construct=()=>createOpeningDocumentDirectory(config,{} as never,{} as never,'postgresql://finance:fixture-only@database.example.com/crest');
 if(mode==='registered')expect(construct).not.toThrow();else expect(construct).toThrow('OPENING_DOCUMENT_AUTHORITY_REQUIRED');
});
