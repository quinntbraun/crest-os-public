import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
// Isolated adoption fixture: the real profile stays unregistered until recovery acceptance.
vi.mock('../../src/tooling/current-period-closing172-identity.ts',async importOriginal=>{
 const original=await importOriginal<typeof import('../../src/tooling/current-period-closing172-identity')>();
 return {...original,currentPeriodClosing172SourceProfile:{...original.currentPeriodClosing172SourceProfile,registered:true}};
});
import {currentPeriodClosing172SourceProfile as current} from '../../src/tooling/current-period-closing172-identity';
import {registeredPeriodClosingRuntimeBuild} from '../../src/bookkeeping/period-closing-runtime-build';
import * as owner from '../../src/bookkeeping/owner-money-runtime-build';
import {registeredOpeningCommandBuild,registeredPostedOpeningBuild} from '../../src/bookkeeping/opening-runtime-build';
import {registeredBusinessTransferBuild,registeredOpeningTransferBuild} from '../../src/bookkeeping/business-transfer-runtime-build';

it('accepts only the exact adopted closing identity and rejects older and unknown versions',()=>{
 expect(registeredPeriodClosingRuntimeBuild(current)).toBe(true);
 for(const value of [null,undefined,{...current,sourceSchemaVersion:171},{...current,sourceSchemaVersion:173},{...current,migrationRegistrySha256:'0'.repeat(64)}])expect(registeredPeriodClosingRuntimeBuild(value)).toBe(false);
});
it('preserves every ancestor accounting guard for that exact adopted identity',()=>{
 for(const check of [...Object.values(owner),registeredOpeningCommandBuild,registeredPostedOpeningBuild,registeredBusinessTransferBuild,registeredOpeningTransferBuild]){
  expect(check(current),check.name).toBe(true);
  expect(check({...current,migrationRegistrySha256:'0'.repeat(64)}),check.name).toBe(false);
  expect(check({...current,sourceSchemaVersion:173}),check.name).toBe(false);
 }
});
