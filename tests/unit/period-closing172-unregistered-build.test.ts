import {expect,it,vi} from 'vitest';
vi.mock('../../src/tooling/current-period-closing172-identity.ts',async importOriginal=>{
 const original=await importOriginal<typeof import('../../src/tooling/current-period-closing172-identity')>();
 return {...original,currentPeriodClosing172SourceProfile:{...original.currentPeriodClosing172SourceProfile,registered:false}};
});
import {registeredPeriodClosingRuntimeBuild} from '../../src/bookkeeping/period-closing-runtime-build';
import {currentPeriodClosing172SourceProfile as profile} from '../../src/tooling/current-period-closing172-identity';

it('cannot enable normal closing from matching caller fields when source registration is absent',()=>{
 expect(profile.registered).toBe(false);expect(registeredPeriodClosingRuntimeBuild(profile)).toBe(false);
 expect(registeredPeriodClosingRuntimeBuild({...profile,registered:true} as typeof profile)).toBe(false);
});
