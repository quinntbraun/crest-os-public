import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import * as owner from '../../src/bookkeeping/owner-money-runtime-build';
import {registeredOpeningCommandBuild,registeredPostedOpeningBuild} from '../../src/bookkeeping/opening-runtime-build';
import {registeredBusinessTransferBuild,registeredOpeningTransferBuild} from '../../src/bookkeeping/business-transfer-runtime-build';
import {currentPeriodClosing171SourceProfile as current} from '../../src/tooling/current-period-closing171-identity';
import {ownerWorkspace167SourceProfile as previous} from '../../src/tooling/owner-workspace167-catalog';

it('recognizes exact current171 owner accounting while preserving registered167',()=>{
 expect(owner.registeredOwnerWorkspace167Build(current)).toBe(true);
 expect(owner.registeredOwnerWorkspace167Build(previous)).toBe(true);
 for(const value of [null,undefined,{...current,sourceSchemaVersion:170},{...current,sourceSchemaVersion:172},{...current,migrationRegistrySha256:'0'.repeat(64)}])expect(owner.registeredOwnerWorkspace167Build(value)).toBe(false);
});

it('retains every ancestor financial build check and refuses a changed current registry',()=>{
 const checks=[...Object.values(owner),registeredOpeningCommandBuild,registeredPostedOpeningBuild,registeredBusinessTransferBuild,registeredOpeningTransferBuild];
 for(const check of checks){
  expect(check(current),check.name).toBe(true);
  expect(check({...current,migrationRegistrySha256:'0'.repeat(64)}),check.name).toBe(false);
 }
});
