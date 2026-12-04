import {expect,it} from 'vitest';
import {replayUnclassifiedOutflowResolutionCapacity as replay} from '../../src/bookkeeping/unclassified-outflow-resolution-capacity';
import {id} from '../support/unclassified-money-fixture';
function fixture(){const binding={businessId:id(),itemId:id(),originalCents:'100',actualOn:'2026-01-01',groupSequence:'1',asOfOn:'2026-02-01'},classify=(groupSequence='2',cents='100')=>({id:id(),businessId:binding.businessId,itemId:binding.itemId,operationId:id(),eventId:id(),groupSequence,eventSequence:1,componentSequence:1,action:'classify',cause:'ordinary_expense',cents,effectiveOn:'2026-01-02',economicOn:'2026-01-01',reversesId:null as string|null,originalSourceSha256:null as string|null,sourceSha256:'a'.repeat(64),moneyEvidence:null as {externalEvidenceId:string;moneyMovementId:string;signedCents:string}|null});return{binding,classify};}
type Entry=ReturnType<ReturnType<typeof fixture>['classify']>;
const reverse=(parent:Entry,sequence='3',cents=parent.cents):Entry=>({...parent,id:id(),operationId:id(),eventId:id(),groupSequence:sequence,action:'reverse',cents,reversesId:parent.id,originalSourceSha256:parent.sourceSha256,sourceSha256:'b'.repeat(64)});
it('conserves each item through partial classification, explicit reversal and replacement',()=>{
 const {binding,classify}=fixture(),a=classify('2','60'),b={...classify('3','40'),cause:'owner_distribution'},undo=reverse(a,'4','20'),replacement={...classify('5','20'),cause:'prepaid'};expect(replay(binding,[a]).unresolvedCents).toBe('40');expect(replay(binding,[a,b,undo]).unresolvedCents).toBe('20');const result=replay(binding,[a,b,undo,replacement]);expect(result.classifiedCents).toBe('100');expect(result.unresolvedCents).toBe('0');expect(result.activeAllocations.map(row=>row.cents)).toEqual(['40','40','20']);expect(result.state).toBe('classified');expect(result.financialHistoryVerified).toBe(false);expect(result.cleanCloseEligible).toBe(false);expect(result.postingAuthorized).toBe(false);
});
it('refuses excess classification, over-reversal, changed source references and reversal cycles',()=>{
 const {binding,classify}=fixture(),a=classify('2','60'),undo=reverse(a,'3','20');for(const entries of [[a,classify('3','41')],[a,reverse(a,'3','61')],[a,undo,reverse(a,'4','41')],[a,{...undo,originalSourceSha256:'c'.repeat(64)}],[a,{...undo,cause:'owner_distribution'}],[a,{...undo,economicOn:'2026-01-02'}],[a,undo,{...reverse(undo,'4','1')}],[{...undo,reversesId:a.id},a]])expect(()=>replay(binding,entries)).toThrow();
});
it('supports atomic reversal and replacement components while enforcing one correction date',()=>{
 const {binding,classify}=fixture(),a=classify(),undo=reverse(a),replacement={...classify('3'),operationId:undo.operationId,eventId:undo.eventId,componentSequence:2,cause:'fixed_asset'};expect(replay(binding,[a,undo,replacement]).unresolvedCents).toBe('0');expect(()=>replay(binding,[a,undo,{...replacement,effectiveOn:'2026-01-03'}])).toThrow();expect(()=>replay(binding,[a,undo,{...replacement,componentSequence:1}])).toThrow();
});
it('rejects foreign, repeated, out-of-order, future and pre-source records',()=>{
 const {binding,classify}=fixture(),a=classify('2','50'),b=classify('3','50');for(const entries of [[{...a,businessId:id()}],[{...a,itemId:id()}],[a,{...b,id:a.id}],[b,a],[{...a,groupSequence:'1'}],[{...a,effectiveOn:'2025-12-31'}],[{...a,effectiveOn:'2026-02-02'}],[{...a,economicOn:'2026-02-02'}],[a,{...b,operationId:a.operationId}],[a,{...b,eventId:a.eventId}]])expect(()=>replay(binding,entries)).toThrow();
});
it('requires separately named actual money for bank returns and real return reversals',()=>{
 const {binding,classify}=fixture(),a={...classify(),cause:'bank_error_return',moneyEvidence:{externalEvidenceId:id(),moneyMovementId:id(),signedCents:'100'}},undo={...reverse(a),moneyEvidence:{externalEvidenceId:id(),moneyMovementId:id(),signedCents:'-100'}};expect(replay(binding,[a,undo]).unresolvedCents).toBe('100');for(const entry of [{...a,moneyEvidence:null},{...a,moneyEvidence:{...a.moneyEvidence,signedCents:'-100'}},{...classify(),moneyEvidence:a.moneyEvidence}])expect(()=>replay(binding,[entry])).toThrow();expect(()=>replay(binding,[a,{...undo,moneyEvidence:{...a.moneyEvidence,signedCents:'-100'}}])).toThrow();
});
it('preserves int64 cents exactly and detaches supplied values',()=>{
 const {binding,classify}=fixture();binding.originalCents='9223372036854775807';const a=classify('2',binding.originalCents),result=replay(binding,[a]);a.cents='1';expect(result.classifiedCents).toBe(binding.originalCents);expect(Object.isFrozen(result.entries[0])).toBe(true);expect(replay(binding,[{...a,cents:binding.originalCents},reverse({...a,cents:binding.originalCents})]).unresolvedCents).toBe(binding.originalCents);
});
it('rejects a backdated replacement that overuses capacity on earlier report dates, even if repaired later',()=>{
 const {binding,classify}=fixture(),a={...classify(),effectiveOn:'2026-01-20'},undo={...reverse(a),effectiveOn:'2026-01-30'},replacement={...classify('4'),effectiveOn:'2026-01-10'},laterRepair={...reverse(replacement,'5'),effectiveOn:'2026-01-15'};
 expect(()=>replay(binding,[a,undo,replacement])).toThrow();expect(()=>replay(binding,[a,undo,replacement,laterRepair])).toThrow();
});
it('accepts legitimate out-of-order posting dates and atomic same-date replacement',()=>{
 const {binding,classify}=fixture(),a={...classify('2','60'),effectiveOn:'2026-01-20'},b={...classify('3','40'),effectiveOn:'2026-01-10'},undo={...reverse(a,'4'),effectiveOn:'2026-01-20'},replacement={...classify('4','60'),operationId:undo.operationId,eventId:undo.eventId,componentSequence:2,effectiveOn:undo.effectiveOn,cause:'prepaid'};expect(replay(binding,[a,b,undo,replacement]).unresolvedCents).toBe('0');
});
