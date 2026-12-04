import {expect,it} from 'vitest';
import {authStartupObservation} from '../support/auth-startup-observation.mjs';

it('retains health and process state without Docker error text or private fields',()=>{
 const row=authStartupObservation('health',{attempts:20,probeFailures:20,lastStatus:null,expectedHealth:false,password:'PRIVATE_SENTINEL'},{Running:false,OOMKilled:false,ExitCode:1,Status:'exited',Error:'PRIVATE_SENTINEL',Args:['PRIVATE_SENTINEL'],Env:['PRIVATE_SENTINEL']});
 expect(row).toEqual({profile:'crest.synthetic-auth-startup-failure.v1',stage:'health',attempts:20,probeFailures:20,lastStatus:null,expectedHealth:false,process:{running:false,oomKilled:false,exitCode:1,status:'exited'}});expect(JSON.stringify(row)).not.toContain('PRIVATE');expect(Object.isFrozen(row.process)).toBe(true);
});
it('refuses unknown categories and malformed numeric values without copying them',()=>{
 const row=authStartupObservation('PRIVATE_SENTINEL',{attempts:Infinity,probeFailures:-1,lastStatus:999,expectedHealth:'PRIVATE_SENTINEL'},{Running:'PRIVATE_SENTINEL',OOMKilled:false,ExitCode:Infinity,Status:'PRIVATE_SENTINEL'});
 expect(row).toMatchObject({stage:'other',attempts:null,probeFailures:null,lastStatus:null,expectedHealth:false,process:{running:false,exitCode:null,status:'other'}});expect(JSON.stringify(row)).not.toContain('PRIVATE');
});
it('handles failures before a container or health probe exists',()=>{
 expect(authStartupObservation('signing_keys',null,null)).toMatchObject({stage:'signing_keys',attempts:null,probeFailures:null,lastStatus:null,process:null});
});
