import {it,expect} from 'vitest';
import {sourceExportHttpDiagnostic} from '../support/source-export-http-diagnostic.mjs';
it('keeps only closed categories and numeric timing instead of private error material',()=>{
 const diagnostic=sourceExportHttpDiagnostic(),secret='synthetic-private-diagnostic-canary';
 diagnostic.observe({component:secret,stage:secret,code:secret,elapsedMs:Infinity,message:secret,cause:{password:secret},actorId:secret});
 expect(diagnostic.snapshot()).toEqual([{component:'other',stage:'other',code:'other',aborted:false,elapsedMs:null}]);expect(JSON.stringify(diagnostic.snapshot())).not.toContain(secret);
});
it('retains useful connection/query failure categories without an unbounded log',()=>{
 const diagnostic=sourceExportHttpDiagnostic();for(let i=0;i<25;i++)diagnostic.observe({component:'session-database',stage:'connect',code:'CONNECTION_TIMEOUT',elapsedMs:i,aborted:false});
 const snapshot=diagnostic.snapshot();expect(snapshot).toHaveLength(20);expect(snapshot[0]?.elapsedMs).toBe(5);expect(snapshot.at(-1)?.code).toBe('CONNECTION_TIMEOUT');expect(Object.isFrozen(snapshot)).toBe(true);expect(Object.isFrozen(snapshot[0])).toBe(true);
 diagnostic.observe({component:'session-lifecycle',stage:'first-snapshot',code:'REFUSED',elapsedMs:0,aborted:true});expect(snapshot).toHaveLength(20);expect(snapshot.at(-1)?.elapsedMs).toBe(24);
});
