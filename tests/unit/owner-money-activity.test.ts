import {expect,it} from 'vitest';
import {parseOwnerMoneyHistoryScope,parseOwnerMoneyHistory,parseOwnerActualReturnHistory,parseOwnerMoneyActionOptions} from '../../src/bookkeeping/owner-money-activity-contract';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const scope=parseOwnerMoneyHistoryScope({kind:'contribution',rootId:id(2),actualOn:'2026-06-30',beforeCursor:null});
const row=(n:number,kind='capital_return',effect='used')=>({eventId:id(n),effectiveOn:'2026-06-02',commitSequence:String(n),eventSequence:'1',recordedAt:'2026-11-27T12:00:00.000001Z',actorId:id(90),kind,effect,cents:'20',sourceKind:'owner_settlement',sourceId:id(n+100),reason:'Reviewed original money movement',evidence:{reference:'Original statement',sha256:'a'.repeat(64)}});
const fixture=()=>({schemaVersion:1,businessId:id(1),rootId:id(2),kind:'contribution',actualOn:'2026-06-30',originalCents:'100',availableCents:'80',financeSequence:'10',completeBooks:false,nextCursor:null,rows:[row(10),{...row(9,'capital_return_restore','restored'),sourceKind:'capital_return_reversal',recordedAt:'2026-11-27T13:00:00.000001Z'}]});
it('retains partial return, exact restoration and regressed recording clocks in commit order',()=>{const result=parseOwnerMoneyHistory(fixture(),id(1),scope);expect(result.rows.map(r=>r.effect)).toEqual(['used','restored']);expect(result.rows[1]!.recordedAt>result.rows[0]!.recordedAt).toBe(true);expect(result.completeBooks).toBe(false);});
it('refuses duplicate events, unordered pages, wrong source families and changed origin amounts',()=>{
 for(const change of [(v:ReturnType<typeof fixture>)=>{v.rows.push({...v.rows[0]!});},(v:ReturnType<typeof fixture>)=>{v.rows.reverse();},(v:ReturnType<typeof fixture>)=>{v.rows[1]!.sourceKind='owner_settlement';},(v:ReturnType<typeof fixture>)=>{v.rows[0]!.cents='101';},(v:ReturnType<typeof fixture>)=>{v.rows[0]!.effect='created';},(v:ReturnType<typeof fixture>)=>{v.rows[0]!.commitSequence='11';}]){const v=fixture();change(v);expect(()=>parseOwnerMoneyHistory(v,id(1),scope)).toThrow();}
});
it('binds resource, business, business date, evidence and strict composite cursors',()=>{
 expect(()=>parseOwnerMoneyHistoryScope({...scope,beforeCursor:{commitSequence:'1'}})).toThrow();
 expect(()=>parseOwnerMoneyHistory(fixture(),id(3),scope)).toThrow();
 expect(()=>parseOwnerMoneyHistory({...fixture(),kind:'custody'},id(1),scope)).toThrow();
 expect(()=>parseOwnerMoneyHistory({...fixture(),nextCursor:{commitSequence:'9',eventSequence:'1'}},id(1),scope)).toThrow();
 expect(()=>parseOwnerMoneyHistory(fixture(),id(1),{...scope,beforeCursor:{commitSequence:'10',eventSequence:'1'}})).toThrow();
 const v=fixture();v.rows[0]!.evidence.sha256='invalid';expect(()=>parseOwnerMoneyHistory(v,id(1),scope)).toThrow();
});
const options=()=>({schemaVersion:1,businessId:id(1),actualOn:'2026-06-02',businessOn:'2026-11-27',timeZone:'America/Indiana/Indianapolis',financeSequence:'10',completeBooks:false,payableMappingId:null,contributionMappingId:id(30),period:{id:id(40),startsOn:'2026-06-01',throughOn:'2026-06-30',timeZone:'America/Indiana/Indianapolis',generation:'3',state:'locked'},channels:[{id:id(3),versionId:id(4),version:'2',label:'Business cash held by owner',kind:'cash',ownerId:id(5),accountId:id(6),providerNamespace:null as string|null,maskedSuffix:null as string|null}]});
it('preserves the options wire version through server validation and client validation',()=>{
 const server=parseOwnerMoneyActionOptions(options(),id(1),'2026-06-02'),wire=JSON.parse(JSON.stringify(server));
 expect(parseOwnerMoneyActionOptions(wire,id(1),'2026-06-02')).toEqual(server);
});
it('traces actual receipt to separate new roots without claiming restoration of an original amount',()=>{
 const info={...row(10,'actual_return_received','new_contribution'),sourceKind:'actual_capital_return',originalSettlementId:id(40),contributionLotId:id(50),custodyLotId:id(51)},value={...fixture(),schemaVersion:2,rows:[info]},parsed=parseOwnerActualReturnHistory(value,id(1),scope);expect(parsed.availableCents).toBe('80');expect(parsed.rows[0]!.effect).toBe('new_contribution');expect(parsed.rows[0]!.contributionLotId).toBe(id(50));expect(()=>parseOwnerMoneyHistory(value,id(1),scope)).toThrow();
 const origin={...value,rootId:id(50),originalCents:'20',availableCents:'20',rows:[{...info,kind:'origin',effect:'created'}]};expect(parseOwnerActualReturnHistory(origin,id(1),{...scope,rootId:id(50)}).rows[0]!.sourceId).toBe(info.sourceId);
 for(const change of [{effect:'restored'},{sourceKind:'original'},{originalSettlementId:null},{contributionLotId:scope.rootId},{evidence:null},{reason:null},{kind:'consume'}])expect(()=>parseOwnerActualReturnHistory({...value,rows:[{...info,...change}]},id(1),scope)).toThrow();
 expect(()=>parseOwnerActualReturnHistory({...value,kind:'obligation'},id(1),{...scope,kind:'obligation'})).toThrow();expect(()=>parseOwnerActualReturnHistory(fixture(),id(1),scope)).toThrow();
 const ordinary={...fixture(),schemaVersion:2,rows:fixture().rows.map(row=>({...row,originalSettlementId:null,contributionLotId:null,custodyLotId:null}))};expect(parseOwnerActualReturnHistory(ordinary,id(1),scope).rows).toHaveLength(2);expect(()=>parseOwnerActualReturnHistory({...ordinary,rows:[{...ordinary.rows[0],originalSettlementId:id(40)}]},id(1),scope)).toThrow();
});
it('retains real locked/missing setup and cash choices without fabricating posting readiness',()=>{const result=parseOwnerMoneyActionOptions(options(),id(1),'2026-06-02');expect(result.period!.state).toBe('locked');expect(result.payableMappingId).toBeNull();expect(result.channels[0]!.kind).toBe('cash');});
it('rejects duplicate channels, wrong periods, invalid dated identities and false complete-book claims',()=>{
 for(const change of [(v:ReturnType<typeof options>)=>{v.channels.push({...v.channels[0]!});},(v:ReturnType<typeof options>)=>{v.period.generation='2';},(v:ReturnType<typeof options>)=>{v.period.startsOn='2026-06-03';},(v:ReturnType<typeof options>)=>{v.channels[0]!.ownerId='invalid';},(v:ReturnType<typeof options>)=>{v.completeBooks=true;}]){const v=options();change(v);expect(()=>parseOwnerMoneyActionOptions(v,id(1),'2026-06-02')).toThrow();}
 expect(()=>parseOwnerMoneyActionOptions(options(),id(1),null)).toThrow();
});

it('requires cash to retain its real null provider and mask while bank channels retain provider identity',()=>{const cash=options();expect(parseOwnerMoneyActionOptions(cash,id(1),cash.actualOn).channels[0]!.providerNamespace).toBeNull();for(const patch of [{providerNamespace:'manual'},{maskedSuffix:'1234'}]){const invalid=options();Object.assign(invalid.channels[0]!,patch);expect(()=>parseOwnerMoneyActionOptions(invalid,id(1),invalid.actualOn)).toThrow();}const bank=options();Object.assign(bank.channels[0]!,{kind:'bank',providerNamespace:'synthetic',maskedSuffix:'1234'});expect(parseOwnerMoneyActionOptions(bank,id(1),bank.actualOn).channels[0]!.providerNamespace).toBe('synthetic');bank.channels[0]!.providerNamespace=null;expect(()=>parseOwnerMoneyActionOptions(bank,id(1),bank.actualOn)).toThrow();});
