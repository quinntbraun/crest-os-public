import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createHash} from 'node:crypto';
import {feeSourceJsonb} from '../../src/bookkeeping/fee-source-hashes';
import {parsePeriodCloseSuspenseInventory} from '../../src/bookkeeping/period-close-suspense-inventory';
import {periodCloseKnownExceptions} from '../../src/bookkeeping/period-close-known-exceptions';
const id=(n:number)=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),binding={businessId:id(1),periodId:id(2),generation:'0',state:'open' as const,startsOn:'2026-07-01',throughOn:'2026-07-31',timeZone:'UTC'};
const line=(n:number,debit='0',credit='0')=>({lineId:id(n),eventId:id(n+100),effectiveOn:'2026-06-01',debitCents:debit,creditCents:credit});
function fixture(){return {profile:'crest.period-close-suspense-inventory.v1',businessId:binding.businessId,periodId:binding.periodId,periodGeneration:binding.generation,periodState:binding.state,startsOn:binding.startsOn,throughOn:binding.throughOn,timeZone:binding.timeZone,rows:[{accountId:id(3),code:'1190',name:'Unresolved outgoing money',accountType:'asset',normalSide:'debit',controlKind:'suspense_outflow',reportRole:'other_asset',active:false,version:'2',netDebitCents:'0',lines:[line(10,'100'),line(11,'0','100')]}],knownSuspenseAccountsRead:true,typedResolutionSupported:false,completeExceptionInventory:false,lockAuthorized:false,lockPerformed:false};}
const seal=(v:unknown)=>({...v as object,sourceSha256:createHash('sha256').update(feeSourceJsonb(v)).digest('hex')});
it('keeps archived and offsetting suspense entries visible as nonwaivable exceptions',()=>{const result=parsePeriodCloseSuspenseInventory(seal(fixture()),binding);expect(result.needsReview).toBe(true);expect(result.rows[0]!.netDebitCents).toBe('0');expect(result.rows[0]!.active).toBe(false);expect(periodCloseKnownExceptions(null,null,result)).toMatchObject([{id:id(3),kind:'suspense'}]);expect(result.lockAuthorized).toBe(false);});
it('distinguishes checked empty accounts from complete exception coverage',()=>{const input=fixture();input.rows[0]!.lines=[];const result=parsePeriodCloseSuspenseInventory(seal(input),binding);expect(result.needsReview).toBe(false);expect(result.knownSuspenseAccountsRead).toBe(true);expect(result.completeExceptionInventory).toBe(false);expect(periodCloseKnownExceptions(null,null,result)).toEqual([]);});
it('refuses incorrect totals, duplicate lines, future entries and unsupported identities',()=>{const input=fixture();for(const row of [{...input.rows[0],netDebitCents:'1'},{...input.rows[0],lines:[line(10,'100'),line(10,'0','100')]},{...input.rows[0],lines:[{...line(10,'100'),effectiveOn:'2026-08-01'}],netDebitCents:'100'},{...input.rows[0],controlKind:'bank'},{...input.rows[0],normalSide:'credit'}])expect(()=>parsePeriodCloseSuspenseInventory(seal({...input,rows:[row]}),binding)).toThrow();});
it('refuses altered fingerprints, stale or foreign scope and invented close authority',()=>{const wire=seal(fixture());for(const patch of [{businessId:id(9)},{periodGeneration:'2'},{lockAuthorized:true},{typedResolutionSupported:true},{sourceSha256:'a'.repeat(64)}])expect(()=>parsePeriodCloseSuspenseInventory({...wire,...patch},binding)).toThrow();});

it('normalizes the selected scope rather than copying unrelated caller fields into the verified result',()=>{const selected={...binding,openingBoundary:false};const parsed=parsePeriodCloseSuspenseInventory(seal(fixture()),selected);expect(Object.hasOwn(parsed,'openingBoundary')).toBe(false);expect(parsed).toEqual(parsePeriodCloseSuspenseInventory(seal(fixture()),binding));});
it('accepts a completed classification history only with a typed and reconciled inventory',()=>{
 const v2={...fixture(),profile:'crest.period-close-suspense-inventory.v2',typedResolutionSupported:true,openItems:[]};
 const closed=parsePeriodCloseSuspenseInventory(seal(v2),binding);
 expect(closed.rows[0]?.lines).toHaveLength(2);
 expect(closed.needsReview).toBe(false);
 expect(periodCloseKnownExceptions(null,null,closed)).toEqual([]);
 const item={itemId:id(91),accountId:id(3),kind:'outflow',remainingCents:'10'};
 const partial={...v2,openItems:[item],rows:[{...v2.rows[0],netDebitCents:'10',lines:[line(10,'100'),line(11,'0','90')]}]};
 expect(parsePeriodCloseSuspenseInventory(seal(partial),binding).needsReview).toBe(true);
 for(const patch of [{openItems:[]},{openItems:[item,item]},{openItems:[{...item,remainingCents:'9'}]},
   {openItems:[{...item,kind:'inflow'}]},{openItems:[{...item,accountId:id(4)}]},{typedResolutionSupported:false}]){
  expect(()=>parsePeriodCloseSuspenseInventory(seal({...partial,...patch}),binding)).toThrow();
 }
});
