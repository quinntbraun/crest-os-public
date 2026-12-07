import {describe,it,expect} from 'vitest';
import {prepareBusinessMoneyTransfer} from '../../src/bookkeeping/business-money-transfer.ts';
import type {MoneyChannel} from '../../src/bookkeeping/finance-money-channel-contract.ts';
let serial=0;const id=()=>`00000000-0000-4000-8000-${String(++serial).padStart(12,'0')}`;
const proof=()=>({reference:'Synthetic retained provider confirmation',sha256:'b'.repeat(64)});
const evidence=(signedCents:string)=>({namespace:'TransferID',id:'Batch-Aa01',rawReference:'Original case-sensitive provider reference',confirmedOn:'2026-01-15',signedCents,confirmation:'Synthetic actual settled movement verified'});
function mapping(purpose:'fee'|'transfer_transit'){return{schemaVersion:1,id:id(),purpose,version:'1',accountId:id(),effectiveFrom:'2026-01-01',reason:'Synthetic approved mapping',auditEventId:id(),accountCode:purpose==='fee'?'5300':'1060',effectiveUntil:null,accountType:purpose==='fee'?'expense':'asset',normalSide:'debit',controlKind:purpose==='fee'?null:'transfer_transit',reportRole:purpose==='fee'?'expense_operating':'transfer_transit',currency:'USD'};}
function fixture(){
 const businessId=id(),reference={operationId:id(),recoveryEpoch:id(),transferId:id(),legId:id()};
 const channel=(kind:'bank'|'wallet'):MoneyChannel=>({schemaVersion:1,businessId,channelId:id(),ownerActorId:id(),version:'1',auditEventId:id(),accountId:id(),kind,ownershipScope:'dedicated_business',providerNamespace:kind,maskedSuffix:'1234',label:'Synthetic '+kind,effectiveFrom:'2026-01-01',ownershipEvidence:'Synthetic dedicated business account',openingState:'verified_zero',openingOn:'2026-01-01',openingCents:'0',openingEvidence:'Synthetic verified zero opening',active:true,reason:'Synthetic retained setup'});
 const origin={versionId:id(),effectiveUntil:null as string|null,channel:channel('wallet')},destination={versionId:id(),effectiveUntil:null as string|null,channel:channel('bank')},transit=mapping('transfer_transit');
 const context={businessId,recoveryEpoch:reference.recoveryEpoch,businessOn:'2026-02-01',sourceSha256:'a'.repeat(64),period:{id:id(),startsOn:'2026-01-01',throughOn:'2026-01-31',timeZone:'America/Indiana/Indianapolis',openingBoundary:false,operationId:id(),state:'open',generation:'0'},origin,destination,transitMapping:transit as unknown,feeMapping:null as unknown,lot:null as unknown};
 const input={schemaVersion:1,businessId,reference,kind:'dispatch' as 'dispatch'|'arrival'|'return'|'same_day',actualOn:'2026-01-15',sourceSha256:context.sourceSha256,origin:{channelId:origin.channel.channelId,version:'1'},destination:{channelId:destination.channel.channelId,version:'1'},grossCents:'50000',netCents:null as string|null,fee:null as unknown,feeExpectationCents:null as string|null,outflowEvidence:evidence('-50000') as ReturnType<typeof evidence>|null,inflowEvidence:null as ReturnType<typeof evidence>|null,settlementEvidence:proof(),reason:'Synthetic reviewed actual business transfer'};
 return{input,context,transit};
}
type Fixture=ReturnType<typeof fixture>;
function existing(f:Fixture,legs:unknown[]=[]){return{businessId:f.input.businessId,transferId:f.input.reference.transferId,dispatchLegId:id(),dispatchOperationId:id(),dispatchOn:'2026-01-14',grossCents:'50000',originChannelId:f.context.origin.channel.channelId,originAccountId:f.context.origin.channel.accountId,destinationChannelId:f.context.destination.channel.channelId,destinationAccountId:f.context.destination.channel.accountId,transitAccountId:f.transit.accountId,feeExpectationCents:'1000',legs};}
function prior(principalCents:string,netCents=principalCents,feeCents='0',feeState='confirmed'){return{legId:id(),operationId:id(),eventId:id(),kind:'arrival',actualOn:'2026-01-14',principalCents,netCents,feeCents,feeState,sourceSha256:'c'.repeat(64)};}
function settle(f:Fixture,kind:'arrival'|'return'|'same_day',gross='50000',net='49000',feeCents:string|null='1000'){
 Object.assign(f.input,{kind,grossCents:gross,netCents:net,fee:feeCents===null?{state:'unconfirmed',cents:null,confirmation:null}:{state:'confirmed',cents:feeCents,confirmation:'Provider explicitly confirmed the embedded fee'},feeExpectationCents:null,outflowEvidence:kind==='same_day'?evidence('-'+gross):null,inflowEvidence:net==='0'?null:evidence(net)});
 f.context.feeMapping=feeCents!==null&&feeCents!=='0'?mapping('fee'):null;f.context.lot=kind==='same_day'?null:existing(f);if(kind==='same_day')f.context.transitMapping=null;return f;
}
const totals=(plan:ReturnType<typeof prepareBusinessMoneyTransfer>)=>plan.journal.reduce((v,row)=>({debit:v.debit+BigInt(row.debitCents),credit:v.credit+BigInt(row.creditCents)}),{debit:0n,credit:0n});

describe('typed business transfer preparation (not posting authority)',()=>{
 it('dispatches into transit without inventing an arrival or an expected fee expense',()=>{
  const f=fixture();f.input.feeExpectationCents='1000';const plan=prepareBusinessMoneyTransfer(f.input,f.context);expect(plan.template).toBe('P17');expect(plan.journal.map(row=>[row.role,row.debitCents,row.creditCents])).toEqual([['transit','50000','0'],['origin_money','0','50000']]);expect(plan.moneyMovements).toEqual([{accountId:f.context.origin.channel.accountId,signedCents:'-50000'}]);expect(plan.remainingTransitCents).toBe('50000');expect(plan.postingAuthorized).toBe(false);
 });
 it('records the 500 less 10 same-day example once, without revenue or transit',()=>{
  const f=settle(fixture(),'same_day'),plan=prepareBusinessMoneyTransfer(f.input,f.context);expect(plan.template).toBe('P19');expect(plan.journal.map(row=>row.role)).toEqual(['destination_money','fee','origin_money']);expect(totals(plan)).toEqual({debit:50000n,credit:50000n});expect(plan.moneyMovements.map(row=>row.signedCents)).toEqual(['-50000','49000']);expect(plan.remainingTransitCents).toBe('0');expect(plan.warnings).toEqual([]);
 });
 it('leaves an unexplained ten in transit instead of deriving a fee from subtraction',()=>{
  const f=settle(fixture(),'arrival','49000','49000',null),plan=prepareBusinessMoneyTransfer(f.input,f.context);expect(plan.journal.map(row=>row.role)).toEqual(['destination_money','transit']);expect(plan.remainingTransitCents).toBe('1000');expect(plan.feeExpectationCents).toBe('1000');expect(plan.warnings).toEqual(['unconfirmed_transfer_fee','transfer_in_transit']);
 });
 it('settles a later explicitly confirmed fee without a fake zero-dollar bank movement',()=>{
  const f=settle(fixture(),'arrival','1000','0','1000');f.context.lot=existing(f,[prior('49000','49000','0','unconfirmed')]);const plan=prepareBusinessMoneyTransfer(f.input,f.context);expect(plan.remainingTransitCents).toBe('0');expect(plan.moneyMovements).toEqual([]);expect(plan.journal.map(row=>row.role)).toEqual(['fee','transit']);expect(plan.priorLegs[0]!.feeState).toBe('unconfirmed');expect(plan.warnings).toEqual([]);
 });
 it('returns only actual returned cash to the original account and retains a withheld fee',()=>{
  const f=settle(fixture(),'return','20000','19500','500');f.context.lot=existing(f,[prior('30000')]);const plan=prepareBusinessMoneyTransfer(f.input,f.context);expect(plan.template).toBe('P18');expect(plan.moneyMovements).toEqual([{accountId:f.context.origin.channel.accountId,signedCents:'19500'}]);expect(plan.remainingTransitCents).toBe('0');expect(plan.journal.map(row=>row.role)).toEqual(['origin_money','fee','transit']);
 });
 it('rejects overconsumption, reused legs and reused original operation IDs',()=>{
  const f=settle(fixture(),'arrival','20000','20000','0'),old=prior('40000'),lot=existing(f,[old]);f.context.lot=lot;expect(()=>prepareBusinessMoneyTransfer(f.input,f.context)).toThrow();f.input.grossCents=f.input.netCents='10000';f.input.inflowEvidence=evidence('10000');f.input.reference.legId=old.legId;expect(()=>prepareBusinessMoneyTransfer(f.input,f.context)).toThrow();f.input.reference.legId=id();f.input.reference.operationId=lot.dispatchOperationId;expect(()=>prepareBusinessMoneyTransfer(f.input,f.context)).toThrow();
 });
 it('rejects a corrupted prior lot even when the new leg would fit a claimed balance',()=>{
  const f=settle(fixture(),'arrival','100','100','0'),old=prior('40000');f.context.lot=existing(f,[old,{...old,legId:id(),operationId:id(),eventId:id()}]);expect(()=>prepareBusinessMoneyTransfer(f.input,f.context)).toThrow();f.context.lot=existing(f,[{...old,netCents:'39999'}]);expect(()=>prepareBusinessMoneyTransfer(f.input,f.context)).toThrow();
 });
 it('requires exact source, recovery epoch, channel version and open dated period',()=>{
  for(const change of [(f:Fixture)=>{f.input.sourceSha256='d'.repeat(64);},(f:Fixture)=>{f.input.reference.recoveryEpoch=id();},(f:Fixture)=>{f.input.origin.version='2';},(f:Fixture)=>{f.context.period.state='locked';f.context.period.generation='1';},(f:Fixture)=>{f.context.businessOn='2026-01-14';},(f:Fixture)=>{f.context.origin.effectiveUntil='2026-01-15';}]){const f=fixture();change(f);expect(()=>prepareBusinessMoneyTransfer(f.input,f.context)).toThrow();}
 });
 it('does not treat mixed personal custody or checks as ordinary dedicated bank money',()=>{
  for(const patch of [{ownershipScope:'mixed_personal'},{kind:'checks',ownershipScope:'check_custody',providerNamespace:null,maskedSuffix:null}]){const f=fixture();Object.assign(f.context.origin.channel,patch);expect(()=>prepareBusinessMoneyTransfer(f.input,f.context)).toThrow();}
 });
 it('preserves provider identity case and scopes the same provider ID to the actual account',()=>{
  const f=settle(fixture(),'same_day');f.context.destination.channel={...f.context.destination.channel,providerNamespace:f.context.origin.channel.providerNamespace};const plan=prepareBusinessMoneyTransfer(f.input,f.context);expect(plan.outflowEvidence?.id).toBe('Batch-Aa01');expect(plan.inflowEvidence?.id).toBe('Batch-Aa01');expect(plan.outflowEvidence?.externalAccountId).not.toBe(plan.inflowEvidence?.externalAccountId);expect(plan.outflowEvidence?.normalizationRule).toBe('exact_case_v1');
 });
 it('balances amounts above JavaScript safe integer range without rounding',()=>{
  const gross='9223372036854775807',net='9223372036854775790',f=settle(fixture(),'same_day',gross,net,'17'),plan=prepareBusinessMoneyTransfer(f.input,f.context);expect(totals(plan)).toEqual({debit:9223372036854775807n,credit:9223372036854775807n});expect(plan.netCents).toBe(net);
 });
 it('refuses inferred fees, stale mappings, same-account transfers and caller-written journals',()=>{
  const f=settle(fixture(),'same_day');f.input.fee={state:'unconfirmed',cents:null,confirmation:null};f.context.feeMapping=null;expect(()=>prepareBusinessMoneyTransfer(f.input,f.context)).toThrow();const g=settle(fixture(),'same_day');g.context.feeMapping={...mapping('fee'),effectiveUntil:'2026-01-15'};expect(()=>prepareBusinessMoneyTransfer(g.input,g.context)).toThrow();const h=fixture();h.context.destination.channel={...h.context.destination.channel,accountId:h.context.origin.channel.accountId};expect(()=>prepareBusinessMoneyTransfer(h.input,h.context)).toThrow();const j=fixture();expect(()=>prepareBusinessMoneyTransfer({...j.input,journal:[]},j.context)).toThrow();
 });
 it('keeps the prepared source and its derived lines immutable and explicitly unposted',()=>{
  const f=settle(fixture(),'same_day'),plan=prepareBusinessMoneyTransfer(f.input,f.context);expect(Object.isFrozen(plan.journal)).toBe(true);expect(Object.isFrozen(plan.journal[0])).toBe(true);expect(Object.isFrozen(plan.reference)).toBe(true);expect(plan.planSha256).toMatch(/^[a-f0-9]{64}$/);expect(plan.postingAuthorized).toBe(false);expect(plan.completeBooks).toBe(false);
 });
});
