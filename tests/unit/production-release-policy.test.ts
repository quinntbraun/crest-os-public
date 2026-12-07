import {randomUUID} from 'node:crypto';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import compatibility from '../../release/compatibility.json';
import {productionReleaseScope,productionScopeAllows,schedulingReleaseCapabilities} from '../../src/security/production-release-policy';
import {createProductionCapabilities,productionCapability,productionCapabilityNames,validateProductionCapabilities} from '../../src/security/production-capabilities';

it('defaults trusted ready metadata to the complete scheduling dependency graph',()=>{
 const businessId=randomUUID(),release={productionActivation:'ready'};
 expect(productionReleaseScope(release)).toBe('scheduling');
 expect(validateProductionCapabilities(schedulingReleaseCapabilities)).toEqual(schedulingReleaseCapabilities);
 const grant=createProductionCapabilities(release,businessId,schedulingReleaseCapabilities);
 for(const capability of productionCapabilityNames){
  expect(productionCapability({environment:'production',businessId,productionCapabilities:grant},capability)).toBe(schedulingReleaseCapabilities.some(allowed=>allowed===capability));
 }
});
it('rejects every excluded feature even when its full dependency graph is supplied',()=>{
 expect(validateProductionCapabilities(productionCapabilityNames)).toEqual(productionCapabilityNames);
 for(const capability of productionCapabilityNames.filter(name=>!schedulingReleaseCapabilities.some(allowed=>allowed===name))){
  expect(productionScopeAllows('scheduling',capability)).toBe(false);
 }
 // Every dependency is present. Refusal must come from the release scope.
 expect(()=>createProductionCapabilities({productionActivation:'ready',productionScope:'scheduling'},randomUUID(),productionCapabilityNames)).toThrow('PRODUCTION_CAPABILITIES_REQUIRED');
 expect(()=>createProductionCapabilities({productionActivation:'ready'},randomUUID(),productionCapabilityNames)).toThrow('PRODUCTION_CAPABILITIES_REQUIRED');
});
it('does not turn the actual blocked release into a live scheduling release',()=>{
 expect(()=>createProductionCapabilities(compatibility,randomUUID(),schedulingReleaseCapabilities)).toThrow('PRODUCTION_CAPABILITIES_REQUIRED');
});
it('refuses unknown scope and keeps prospective complete-release composition explicit',()=>{
 for(const productionScope of [undefined,null,true,'all','',{},['complete']]){
  const release={productionActivation:'ready',productionScope};
  expect(productionReleaseScope(release)).toBe(null);
  expect(()=>createProductionCapabilities(release,randomUUID(),schedulingReleaseCapabilities)).toThrow('PRODUCTION_CAPABILITIES_REQUIRED');
 }
 expect(()=>createProductionCapabilities({productionActivation:'ready',productionScope:'complete'},randomUUID(),productionCapabilityNames)).not.toThrow();
});
