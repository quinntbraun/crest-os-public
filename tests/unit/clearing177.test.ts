import {randomUUID} from 'node:crypto';
import {describe,expect,it,vi} from 'vitest';
import {accountPresets,templateForMapping} from '../../src/bookkeeping/chart-of-accounts';
import {fixedFinanceMappingLabels} from '../../src/bookkeeping/finance-mapping-contract';
import {parseFinanceAccountDraft} from '../../src/bookkeeping/finance-account-contract';
import {
  parseClearingInput,parseClearingPage,parseClearingPreview,parseClearingQuery,type ClearingQuery,
} from '../../src/bookkeeping/clearing-contract';
import {parseClearingAttempt,parseClearingOutcome,parseClearingSubmission} from '../../src/bookkeeping/clearing-attempt';
import {ClearingRefusal,createClearingApi} from '../../src/client/clearing-api';
import {clearingPending,clearingPendingKey} from '../../src/client/clearing-pending';
import {financePendingInventory} from '../../src/client/finance-pending-inventory';

const businessId=randomUUID(),actor=randomUUID(),epoch=randomUUID(),binding='p'.repeat(43);
const context={businessId,recoveryEpoch:epoch,writeState:'ready' as const,binding,clearing:true,
  fixedMappings:true,taxProfiles:true,categoryMappings:true,moneyChannels:true,invoicePreparation:true,
  invoiceDrafts:true,invoiceIssueTaxReview:true};
const operationId=randomUUID(),id=randomUUID(),itemId=randomUUID(),targetId=randomUUID();
const evidence={reference:'Verified statement reference',sha256:'d'.repeat(64)};
const input={
  kind:'inflow',cause:'customer_payment',action:'classify',itemId,targetId,reversesId:null,
  detail:null,cents:'301',effectiveOn:'2026-07-01',reason:'Owner confirmed payment',evidence,
};
const body={id,operationId,input,reviewSha256:'a'.repeat(64)};
const submission=parseClearingSubmission('decision',body,businessId,actor,epoch);
const {attempt}=submission;
const account=(code:string)=>({code,name:'Account '+code,version:'1',mappingId:randomUUID(),id:randomUUID()});
const preview={
  businessId,actorId:actor,recoveryEpoch:epoch,businessOn:'2026-09-01',actualOn:'2026-06-30',sourceLabel:'Deposit',
  targetLabel:'Synthetic customer',unresolvedCents:'401',remainingCents:'100',capacityCents:null,
  sha256:body.reviewSha256,holding:account('2390'),target:account('2000'),
};
const query={kind:'inflow',section:'directory',filter:'',offset:0,cause:null,itemId:null} as const;
const row={id:itemId,eventId:randomUUID(),effectiveOn:input.effectiveOn,dueOn:input.effectiveOn,cents:'402',
  remainingCents:'100',label:'Synthetic reference',channel:'Bank',channelId:randomUUID(),fundingOriginId:randomUUID()};
const page={businessId,recoveryEpoch:epoch,businessOn:preview.businessOn,total:1,request:query,rows:[row]};
const signal=new AbortController().signal;
const outcome={state:'committed',operationId,eventId:randomUUID()};

describe('typed chart and approval surfaces',()=>{
  it('offers every mapped control without approving a mapping',()=>{
    expect(new Set(accountPresets.map(p=>p.identity.code)).size).toBe(accountPresets.length);
    expect(accountPresets.filter(p=>p.purpose).map(p=>p.purpose).sort()).toEqual(Object.keys(fixedFinanceMappingLabels).sort());
    for(const {identity,name} of accountPresets)expect(parseFinanceAccountDraft({name,identity,active:true,reason:null},'0').identity).toEqual(identity);
    expect(templateForMapping('debt')?.identity).toMatchObject({code:'2300',controlKind:'debt',normalSide:'credit'});
    expect(templateForMapping('other_income')?.identity).toMatchObject({code:'4200',controlKind:null,accountType:'revenue'});
    expect(templateForMapping('owner_draw')?.identity.normalSide).toBe('debit');
    expect(templateForMapping('accumulated_depreciation')?.identity.normalSide).toBe('credit');
    expect(templateForMapping('unreviewed')).toBeUndefined();
  });
});
describe('strict clearing boundaries',()=>{
  it.each([
    {accountId:randomUUID()},{amount:301},{cents:'0'},{cents:'-1'},{cents:'1.5'},{cents:'01'},
    {targetId:null},{itemId:null},{kind:'outflow'},{cause:'tax_payable_settlement'},{cause:'toString'},
    {action:'reverse'},{reversesId:randomUUID()},{detail:'bank_interest'},{reason:'  '},{effectiveOn:'2026-02-29'},
    {evidence:{...evidence,sha256:'a'.repeat(63)}},{evidence:{...evidence,document:'hidden'}},
  ])('rejects a conflicting request %j',patch=>{
    expect(()=>parseClearingInput({...input,...patch})).toThrow();
  });
  it('requires explicit debt, claim and income evidence',()=>{
    const debt={...input,cause:'borrowing',targetId:null,detail:{lender:'Bank',agreementReference:'B1'}};
    const claim={...input,kind:'claim',cause:'supplier_refund_cost',itemId:null,
      detail:{supplier:'Supplier',claimReference:'S1',unconditional:true}};
    const income={...input,cause:'other_income',targetId:null,detail:'bank_interest'};
    for(const entry of [debt,claim,income]){
      expect(parseClearingInput(entry)).toEqual(entry);
      expect(()=>parseClearingInput({...entry,detail:null})).toThrow();
      expect(()=>parseClearingInput({...entry,action:'reverse',reversesId:id})).toThrow();
    }
    expect(()=>parseClearingInput({...claim,detail:{...claim.detail,unconditional:false}})).toThrow();
    expect(()=>parseClearingSubmission('decision',{...body,input:{...input,cause:'owner_contribution'}},businessId,actor,epoch)).toThrow();
  });
  it('binds a preview to the signed-in owner and exact cents',()=>{
    const parse=(patch:object)=>parseClearingPreview({...preview,...patch},businessId,actor,epoch,parseClearingInput(input));
    expect(parse({})).toEqual(preview);
    for(const change of [{businessId:randomUUID()},{actorId:randomUUID()},{recoveryEpoch:randomUUID()},
      {remainingCents:'99'},{holding:account('1190')},{target:account('2300')},{actualOn:'2026-08-02'},
      {capacityCents:'300'},{ranges:[]}])expect(()=>parse(change)).toThrow();
  });
  it('bounds and checks the complete typed page',()=>{
    const parse=(patch:object)=>parseClearingPage({...page,...patch},businessId,epoch,query);
    expect(parse({}).rows).toEqual([row]);
    for(const change of [{rows:[]},{total:2,rows:[row,row]},{businessId:randomUUID()},
      {request:{...query,filter:'changed'}},{rows:[{...row,remainingCents:'403'}]}])expect(()=>parse(change)).toThrow();
    for(const patch of [{offset:1},{offset:-25},{section:'history'},{filter:'\n'},{kind:'claim'},{itemId}]){
      expect(()=>parseClearingQuery({...query,...patch})).toThrow();
    }
  });
  it('never accepts foreign attempts, eventless receipts or unreviewed revisions',()=>{
    expect(parseClearingOutcome(outcome,attempt)).toEqual(outcome);
    for(const patch of [{eventId:null},{state:'conflict'},{operationId:randomUUID()},{detail:evidence}])
      expect(()=>parseClearingOutcome({...outcome,...patch},attempt)).toThrow();
    for(const patch of [{kind:'bank'},{binding},{reference:{...attempt.reference,id:operationId}}])
      expect(()=>parseClearingAttempt({...attempt,...patch})).toThrow();
  });
});
describe('server response and recovery interlock',()=>{
  it('checks request scope before sending and exposes only an exact receipt',async()=>{
    const post=vi.fn(async()=>({status:200,value:outcome}));
    const client=createClearingApi(post);
    await expect(client.saveClearing(context,actor,submission,signal)).resolves.toEqual(outcome);
    expect(post).toHaveBeenCalledWith('unclassified-incoming-save',{intent:'decision',reviewEpoch:epoch,payload:body},signal,binding);
    await expect(client.saveClearing({...context,recoveryEpoch:randomUUID()},actor,submission,signal)).rejects.toThrow();
    await expect(client.recoverClearing(context,{...attempt,businessId:randomUUID()},signal)).rejects.toThrow();
    await expect(client.clearingPage({...context,clearing:false},query as ClearingQuery,signal)).rejects.toThrow();
    expect(post).toHaveBeenCalledTimes(1);
  });
  it('distinguishes known rollbacks from failures with unknown outcomes',async()=>{
    for(const [code,reason,known] of [[409,'CLEARING_REVIEW_CHANGED',true],[409,'DATABASE_ERROR',false],
      [503,'CLEARING_REVIEW_CHANGED',false],[503,'FINANCE_ACCOUNT_OUTCOME_UNKNOWN',false]] as const){
      const client=createClearingApi(async()=>({status:code,value:{error:reason}}));
      const request=client.saveClearing(context,actor,submission,signal);
      await expect(request).rejects.toThrow();
      await expect(request.catch(error=>error instanceof ClearingRefusal)).resolves.toBe(known);
    }
  });
  it('keeps only references in the tab and refuses stale or duplicated keys',()=>{
    const local=new Map<string,string>();
    const storage={getItem:(key:string)=>local.get(key)??null,setItem:(key:string,data:string)=>void local.set(key,data),
      removeItem:(key:string)=>void local.delete(key),get length(){return local.size;},key:(i:number)=>[...local.keys()][i]??null};
    const store=clearingPending(storage);
    const original=store.write({attempt,binding});
    expect(store.read()).toEqual(original);
    const raw=local.get(clearingPendingKey)!;
    expect(raw).not.toContain(evidence.reference);
    expect(raw).not.toContain('"cents"');
    expect(raw).not.toContain(targetId);
    expect(financePendingInventory(storage)).toMatchObject({state:'checked',items:[{id:'clearing'}]});
    expect(()=>store.write(original)).toThrow();
    expect(()=>store.clear({...original,binding:'x'.repeat(43)})).toThrow();
    local.set(clearingPendingKey,raw.replace('{"binding"', '{"binding":"duplicate","binding"'));
    expect(()=>store.read()).toThrow();
    local.set(clearingPendingKey,raw);
    store.clear(original);
    expect(store.read()).toBeNull();
  });
});
