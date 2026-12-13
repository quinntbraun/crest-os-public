import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {captureInactiveRecoverySchemaRuntimeMemberships,captureRecoverySchemaRuntimeMemberships,recoverySchemaRuntimeMembershipNames} from '../../src/tooling/recovery-schema-runtime-memberships.ts';
it('cannot turn a raw JSON name list or fake snapshot into a catalog projection',async()=>{
 let queries=0;const snapshot={query:async()=>{queries++;return {rows:[]};}} as never;
 expect(()=>recoverySchemaRuntimeMembershipNames({names:['crest_web.crest_rec_0_example']},snapshot)).toThrow('RECOVERY_SCHEMA_RUNTIME_MEMBERSHIP_REQUIRED');
 await expect(captureRecoverySchemaRuntimeMemberships(snapshot,[{name:'crest_rec_0_example',capability:'crest_web',oid:1}],new AbortController().signal)).rejects.toThrow('RECOVERY_SCHEMA_RUNTIME_MEMBERSHIP_REQUIRED');await expect(captureInactiveRecoverySchemaRuntimeMemberships(snapshot,new AbortController().signal)).rejects.toThrow('RECOVERY_SCHEMA_RUNTIME_MEMBERSHIP_REQUIRED');expect(queries).toBe(0);
});
