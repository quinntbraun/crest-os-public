import {financeRuntimeFeatureNames} from '../support/registered171-finance-features.ts';
import {ownerCustodyInterval165SourceProfile} from '../../src/tooling/owner-custody-interval165-catalog';
import {registeredCustodyIntervalReviewBuild,registeredCustodyReceiptBuild} from '../../src/bookkeeping/owner-money-runtime-build';
import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {ownerMoney152SourceProfile as profile} from '../../src/tooling/owner-money152-catalog';
import {ownerMoney151SourceProfile} from '../../src/tooling/owner-money151-catalog';
import {registeredOwnerMoneyBuild,registeredFeeRuntimeBuild} from '../../src/bookkeeping/owner-money-runtime-build';
import {registeredPostedOpeningBuild,registeredOpeningCommandBuild} from '../../src/bookkeeping/opening-runtime-build';
import {registeredBusinessTransferBuild,registeredOpeningTransferBuild} from '../../src/bookkeeping/business-transfer-runtime-build';
import {financeRuntimeFeatures} from '../../src/bookkeeping/finance-runtime-configuration';
import {ownerActualReturn157SourceProfile} from '../../src/tooling/owner-actual-return157-catalog';
import {registeredOwnerExternalEvidenceBuild,registeredOwnerActualReturnBuild} from '../../src/bookkeeping/owner-money-runtime-build';
import {ownerExternalEvidence158SourceProfile} from '../../src/tooling/owner-external-evidence158-catalog';
it('requires the exact registered158 evidence build and complete owner-money dependencies',()=>{
 const build={sourceSchemaVersion:158,migrationRegistrySha256:ownerExternalEvidence158SourceProfile.migrationRegistrySha256};
 expect(registeredOwnerExternalEvidenceBuild(build)).toBe(true);expect(registeredOwnerActualReturnBuild(build)).toBe(true);
 expect(registeredOwnerExternalEvidenceBuild({...build,sourceSchemaVersion:157})).toBe(false);expect(registeredOwnerExternalEvidenceBuild({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);
 expect(()=>financeRuntimeFeatures(['ownerExternalEvidence'])).toThrow();
 expect(()=>financeRuntimeFeatures(financeRuntimeFeatureNames.filter(name=>name!=='ownerActualReturns'))).toThrow();
 expect(financeRuntimeFeatures(financeRuntimeFeatureNames)).toMatchObject({ownerExternalEvidence:true});
});
it('requires the exact actual-receipt build and its complete accounting dependencies',()=>{
 const build={sourceSchemaVersion:157,migrationRegistrySha256:ownerActualReturn157SourceProfile.migrationRegistrySha256};
 expect(registeredOwnerActualReturnBuild(build)).toBe(true);
 expect(registeredOwnerMoneyBuild(build)).toBe(true);
 expect(registeredOwnerActualReturnBuild({...build,sourceSchemaVersion:156})).toBe(false);
 expect(registeredOwnerActualReturnBuild({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);
 expect(()=>financeRuntimeFeatures(['ownerActualReturns'])).toThrow();
});
it('admits the exact registered152 owner runtime and its adopted financial ancestors',()=>{
 const build={sourceSchemaVersion:152,migrationRegistrySha256:profile.migrationRegistrySha256};
 for(const admit of [registeredOwnerMoneyBuild,registeredFeeRuntimeBuild,registeredPostedOpeningBuild,registeredOpeningCommandBuild,registeredBusinessTransferBuild,registeredOpeningTransferBuild]){
  expect(admit(build)).toBe(true);expect(admit({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);expect(admit({...build,sourceSchemaVersion:153})).toBe(false);
 }
 expect(registeredOwnerMoneyBuild({sourceSchemaVersion:151,migrationRegistrySha256:ownerMoney151SourceProfile.migrationRegistrySha256})).toBe(false);
});
it('requires accounting dependencies before explicitly enabling owner money',()=>{
 expect(()=>financeRuntimeFeatures(['ownerMoney'])).toThrow('PRODUCTION_FINANCE_CONFIGURATION_REQUIRED');
 expect(financeRuntimeFeatures(financeRuntimeFeatureNames).ownerMoney).toBe(true);
 expect(financeRuntimeFeatures(financeRuntimeFeatureNames.filter(name=>name!=='ownerMoney'&&name!=='ownerMoneyReports'&&name!=='ownerExternalMatching'&&name!=='ownerExternalEvidence'&&name!=='ownerActualReturns')).ownerMoney).toBeUndefined();
});

it('admits matching only under the exact registered159 build with its evidence dependency',async()=>{
 const {registeredOwnerExternalMatchBuild}=await import('../../src/bookkeeping/owner-money-runtime-build');
 const {ownerExternalMatch159SourceProfile}=await import('../../src/tooling/owner-external-match159-catalog');
 const build={sourceSchemaVersion:159,migrationRegistrySha256:ownerExternalMatch159SourceProfile.migrationRegistrySha256};
 expect(registeredOwnerExternalMatchBuild(build)).toBe(true);expect(registeredOwnerExternalMatchBuild({...build,sourceSchemaVersion:158})).toBe(false);expect(registeredOwnerExternalMatchBuild({...build,migrationRegistrySha256:'0'.repeat(64)})).toBe(false);
 expect(()=>financeRuntimeFeatures(['ownerExternalMatching'])).toThrow();expect(()=>financeRuntimeFeatures(financeRuntimeFeatureNames.filter(name=>name!=='ownerExternalEvidence'))).toThrow();expect(financeRuntimeFeatures(financeRuntimeFeatureNames).ownerExternalMatching).toBe(true);
});

it('admits only the exact registered165 review build and retains custody receipt support',()=>{const build={sourceSchemaVersion:165,migrationRegistrySha256:ownerCustodyInterval165SourceProfile.migrationRegistrySha256};expect(registeredCustodyIntervalReviewBuild(build)).toBe(true);expect(registeredCustodyReceiptBuild(build)).toBe(true);for(const bad of [null,{...build,sourceSchemaVersion:164},{...build,sourceSchemaVersion:166},{...build,migrationRegistrySha256:'0'.repeat(64)}])expect(registeredCustodyIntervalReviewBuild(bad)).toBe(false);});
