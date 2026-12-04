import {randomUUID} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import compatibility from '../../release/compatibility.json';
import {parseProductionContactImportWorkerProfile} from '../../src/server/production-contact-import-worker';
import {createLegacyContactImportDispatcher} from '../../src/security/session-database';
import {createProductionCapabilities,productionContactImportCapabilities,validateProductionCapabilities} from '../../src/security/production-capabilities';

const profile=()=>({schemaVersion:1,businessId:randomUUID(),connectionString:'postgresql://contact_runtime:fictional-only@database.example.com/crest'});
it('keeps the profile private and refuses startup under the actual blocked release',()=>{
 const configured=parseProductionContactImportWorkerProfile(JSON.stringify(profile()));
 expect(Object.keys(configured)).toEqual([]);expect(()=>JSON.stringify(configured)).toThrow('PRODUCTION_CONTACT_IMPORT_WORKER_CONFIGURATION_REQUIRED');
 expect(()=>configured.open()).toThrow('PRODUCTION_CONTACT_IMPORT_WORKER_CONFIGURATION_REQUIRED');
 expect(()=>createProductionCapabilities(compatibility,randomUUID(),productionContactImportCapabilities)).toThrow('PRODUCTION_CAPABILITIES_REQUIRED');
});
it.each([{schemaVersion:2},{businessId:'unknown'},{connectionString:'https://database.example.com'},{connectionString:'postgresql://worker:fictional-only@database.example.com/crest?sslmode=disable'},{connectionString:'postgresql://worker:fictional-only@database.example.com/crest#other'},{connectionString:'postgresql://worker@database.example.com/crest'},{capabilities:['contactImports']},{password:'must-not-be-echoed'}])('refuses unsafe private profiles without exposing values',patch=>{
 expect(()=>parseProductionContactImportWorkerProfile(JSON.stringify({...profile(),...patch}))).toThrow(/^PRODUCTION_CONTACT_IMPORT_WORKER_CONFIGURATION_REQUIRED$/);
});
it('requires customers and operation recovery in the scheduling import capability',()=>{
 expect(validateProductionCapabilities(productionContactImportCapabilities)).toEqual(productionContactImportCapabilities);
 for(const requested of [['contactImports'],['customers','contactImports'],['operationResolution','contactImports']])expect(()=>validateProductionCapabilities(requested)).toThrow('PRODUCTION_CAPABILITIES_REQUIRED');
});
it('constructs only a capability-authorized production dispatcher and refuses foreign or forged grants before IO',()=>{
 const input=profile(),release={productionActivation:'ready'},grant=createProductionCapabilities(release,input.businessId,productionContactImportCapabilities);
 const config={...input,environment:'production' as const,productionCapabilities:grant};
 expect(createLegacyContactImportDispatcher(config)).toBeTypeOf('function');
 for(const refused of [
  {...input,environment:'production' as const},
  {...config,businessId:randomUUID()},
  {...config,productionCapabilities:createProductionCapabilities(release,input.businessId,['customers','operationResolution'])},
  {...config,productionCapabilities:{allows:()=>true} as never}
 ])expect(()=>createLegacyContactImportDispatcher(refused)).toThrow('SESSION_DATABASE_CONFIGURATION_REQUIRED');
});
