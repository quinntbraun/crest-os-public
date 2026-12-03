import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
// Exercise the unchanged real collector/formatter against a real synthetic database.
// Only adoption metadata is isolated; the checked-in release remains unregistered.
vi.mock('../../src/tooling/current-period-closing172-identity.ts',async importOriginal=>{
 const original=await importOriginal<typeof import('../../src/tooling/current-period-closing172-identity')>();
 return {...original,currentPeriodClosing172SourceProfile:{...original.currentPeriodClosing172SourceProfile,registered:true}};
});
import {verifyRegistered172SourceAcceptance} from '../support/current-period-closing172-registered-source-acceptance.mjs';

it('preserves all247 export files, neutral row reimport, database restoration and restricted-reader refusals for the exact adopted172 fixture',async()=>{
 const stages:string[]=[];
 await verifyRegistered172SourceAcceptance({diagnostic:(value:string)=>{throw Error('REGISTERED172_DIAGNOSTIC:'+value);},test:async(name:string,run:()=>Promise<void>)=>{await run();stages.push(name);}});
 expect(stages).toHaveLength(5);
},240000);
