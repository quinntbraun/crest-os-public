import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {feeSourceJsonb} from '../../src/bookkeeping/fee-source-hashes';
import {parsePeriodReopeningBody,parsePeriodReopeningReference,parsePeriodReopeningResultWire} from '../../src/bookkeeping/period-reopening-contract';
import {parsePeriodReopeningResult,recoverPeriodReopening,savePeriodReopening,retirePeriodReopening} from '../../src/bookkeeping/period-reopening-command';

const fixture=JSON.parse(readFileSync('tests/fixtures/period-close167/synthetic-period-reopening.json','utf8'));
const original=fixture.receipt,business=original.businessId,ref={operationId:original.operationId,recoveryEpoch:original.recoveryEpoch,reopeningId:original.reopeningId};
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const auth=[null,id(1),original.actorId,'issuer',id(2),id(3),'2026-11-28T12:00:00Z',business];
const fence={actorId:auth[2],businessId:business,sessionId:auth[1],recoveryEpoch:ref.recoveryEpoch,capability:'finance.post'};
const body=()=>({reference:ref,periodId:original.periodId,expectedGeneration:original.lockedGeneration,reason:original.reason});
const result=()=>structuredClone(fixture);
const reseal=(value:ReturnType<typeof result>)=>{value.receipt.priorLockSha256=createHash('sha256').update(feeSourceJsonb(value.receipt.priorLock)).digest('hex');return value;};
const retired=()=>({state:'retired',receipt:{schemaVersion:1,profile:'crest.period-reopening-retirement.v1',businessId:business,operationId:ref.operationId,reopeningId:ref.reopeningId,originalEpoch:ref.recoveryEpoch,reviewEpoch:id(4),reason:'Synthetic absent reopening reviewed and closed',auditEventId:id(5)}});

it('accepts the genuine SQL receipt and freezes its retained evidence',()=>{
 const checked=parsePeriodReopeningResult(result(),business,ref);expect(checked.state).toBe('committed');
 if(checked.state==='committed'){expect(checked.receipt).toEqual(original);expect(Object.isFrozen(checked.receipt.priorLock)).toBe(true);expect(Object.isFrozen(checked.receipt.draftCopies[0]?.receipt.allocations)).toBe(true);}
});

it('rejects altered original lock evidence and mismatched command identity',()=>{
 const altered=result();altered.receipt.priorLock.evidenceRef='Changed original evidence';expect(()=>parsePeriodReopeningResult(altered,business,ref)).toThrow();
 expect(()=>parsePeriodReopeningResult(result(),id(50),ref)).toThrow();expect(()=>parsePeriodReopeningResult(result(),business,{...ref,reopeningId:id(51)})).toThrow();
 expect(()=>parsePeriodReopeningReference({...ref,reopeningId:ref.operationId})).toThrow();
});

it('requires the exact generation transition, retained predecessor and safety flags',()=>{
 for(const mutate of [(r:typeof original)=>{r.reopenedGeneration='4';},(r:typeof original)=>{r.priorLock.previousGeneration='0';},(r:typeof original)=>{r.postedHistoryChanged=true;},(r:typeof original)=>{r.originalLockEvidenceRetained=false;}]){
  const changed=result();mutate(changed.receipt);expect(()=>parsePeriodReopeningResult(changed,business,ref)).toThrow();
 }
 expect(()=>parsePeriodReopeningBody({...body(),expectedGeneration:'2'})).toThrow();expect(()=>parsePeriodReopeningBody({...body(),reason:'  unreviewed  '})).toThrow();
});

it('checks complete, unique affected-statement copies and their exact original links',()=>{
 const omitted=result();omitted.receipt.draftCopies=[];expect(()=>parsePeriodReopeningResult(omitted,business,ref)).toThrow();
 const duplicate=result();duplicate.receipt.draftCopies.push(duplicate.receipt.draftCopies[0]);expect(()=>parsePeriodReopeningResult(duplicate,business,ref)).toThrow();
 const foreign=result();foreign.receipt.draftCopies[0].receipt.recordedBy=id(9);expect(()=>parsePeriodReopeningResult(foreign,business,ref)).toThrow();
 const detached=result();detached.receipt.draftCopies[0].receipt.reason='Unrelated matching review';expect(()=>parsePeriodReopeningResult(detached,business,ref)).toThrow();
 const invented=result();invented.receipt.closeAuthorized=true;expect(()=>parsePeriodReopeningResultWire(invented,business,ref)).toThrow();
});

it('retains full bigint generations without converting them to floating point',()=>{
 const high=result();high.receipt.lockedGeneration='9223372036854775805';high.receipt.reopenedGeneration='9223372036854775806';high.receipt.priorLock.generation=high.receipt.lockedGeneration;high.receipt.priorLock.previousGeneration='9223372036854775804';
 expect(parsePeriodReopeningResult(reseal(high),business,ref).state).toBe('committed');
 expect(()=>parsePeriodReopeningBody({...body(),expectedGeneration:Number(high.receipt.lockedGeneration)})).toThrow();
});

it('takes save authority before original lookup and avoids writing an existing original again',async()=>{
 const query=vi.fn(async(sql:string)=>sql.includes('lock_fictional_')?fence:result());
 expect((await savePeriodReopening(query,auth,business,ref.recoveryEpoch,body())).state).toBe('committed');
 expect(query).toHaveBeenCalledTimes(2);expect(query.mock.calls[0]?.[0]).toContain('lock_fictional_period_reopening_save');expect(query.mock.calls[1]?.[0]).toContain('lookup_fictional_period_reopening_current');
 await expect(savePeriodReopening(query,auth,business,ref.recoveryEpoch,{...body(),reason:'Changed original reason'})).rejects.toThrow();
 expect(query.mock.calls.every(([sql])=>!sql.includes('reopen_fictional_accounting_period'))).toBe(true);
});

it('writes only after confirmed absence and validates the returned receipt before COMMIT',async()=>{
 const query=vi.fn(async(sql:string)=>sql.includes('lock_fictional_')?fence:sql.includes('lookup_fictional_')?{state:'absent'}:result());
 expect((await savePeriodReopening(query,auth,business,ref.recoveryEpoch,body())).state).toBe('committed');expect(query).toHaveBeenCalledTimes(3);
 const changed=result();changed.receipt.reason='Unexpected owner decision';const bad=vi.fn(async(sql:string)=>sql.includes('lock_fictional_')?fence:sql.includes('lookup_fictional_')?{state:'absent'}:changed);
 await expect(savePeriodReopening(bad,auth,business,ref.recoveryEpoch,body())).rejects.toThrow();
});

it('never resends unresolved or retired originals',async()=>{
 for(const outcome of [{state:'review_required'},retired()]){
  const query=vi.fn(async(sql:string)=>sql.includes('lock_fictional_')?fence:outcome);
  await expect(savePeriodReopening(query,auth,business,ref.recoveryEpoch,body())).rejects.toThrow();expect(query).toHaveBeenCalledTimes(2);
 }
});

it('recovers with the original reference without requiring mutation authority',async()=>{
 const query=vi.fn(async()=>result());expect((await recoverPeriodReopening(query,auth,business,ref)).state).toBe('committed');expect(query).toHaveBeenCalledTimes(1);
 const originalLookup=query.mock.calls[0] as unknown[]|undefined;expect(originalLookup?.[0]).toContain('lookup_fictional_period_reopening_current');
});

it('binds retirement receipts to the absent attempt and sends only the retirement command',async()=>{
 const query=vi.fn(async()=>retired());expect((await retirePeriodReopening(query,auth,business,id(4),ref,retired().receipt.reason)).state).toBe('retired');
 const call=query.mock.calls[0] as unknown[]|undefined;expect(call?.[0]).toContain('retire_fictional_period_reopening');
 expect(()=>parsePeriodReopeningResult(retired(),business,{...ref,operationId:id(99)})).toThrow();
});

it('rejects scope and authority errors before issuing a mutation',async()=>{
 const query=vi.fn(async()=>result());await expect(recoverPeriodReopening(query,[...auth.slice(0,7),id(99)],business,ref)).rejects.toThrow();expect(query).not.toHaveBeenCalled();
 const denied=vi.fn(async()=>({...fence,actorId:id(99)}));await expect(savePeriodReopening(denied,auth,business,ref.recoveryEpoch,body())).rejects.toThrow();expect(denied).toHaveBeenCalledTimes(1);
});
