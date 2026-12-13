import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {parseOwnerExternalMatchInventory,parseOwnerExternalMatchSave,parseOwnerExternalMatchReference,parseOwnerExternalMatchResult,reviewOwnerExternalMatchPlan} from '../../src/bookkeeping/owner-external-match-contract';
import {saveOwnerExternalMatch} from '../../src/bookkeeping/owner-external-match-command';
const id=(n:number)=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),business=id(1),proof={reference:'Synthetic redacted source',sha256:'a'.repeat(64)};
function fixture(){
 const reference={operationId:id(2),recoveryEpoch:id(3),envelopeId:id(4),revisionId:id(5)},channelId=id(6),ownerId=id(7),accountId=id(8),channelVersionId=id(9);
 const snapshot={reference,receipt:{schemaVersion:1,businessId:business,...reference,previousRevisionId:null,sequence:'1',channelId,channelVersionId,identity:{namespace:'SyntheticProvider',id:'mixed-outflow'},content:{externalOn:'2026-07-01',signedCents:'-12000',providerStatus:'confirmed',rawReference:'Synthetic explicit business boundary',evidence:proof,reason:'Synthetic ownership review',allocations:[{id:id(10),scope:'business',signedCents:'-10000',reason:'Synthetic supplies',evidence:proof},{id:id(11),scope:'personal',signedCents:'-2000',reason:'Synthetic unrelated personal purchase',evidence:proof}]}},channel:{channelId,versionId:channelVersionId,version:'1',label:'Synthetic personal account',kind:'bank',providerNamespace:'synthetic',maskedSuffix:'1234'},unknownAllocationCount:0,reviewNeeded:false};
 // The receipt representation has original epoch only in the outer reference.
 const {recoveryEpoch:_,...receipt}=snapshot.receipt;void _;
 const component=(kind:string,n:number,signedCents:string)=>({kind,id:id(n),eventId:id(12),channelId,ownerId,accountId,effectiveOn:'2026-07-01',signedCents,flow:'external',fundingElection:kind==='personal_funding'?'reimbursement_due':null,available:[{offsetCents:'0',cents:String(-BigInt(signedCents))}]});
 const inventory={schemaVersion:1,businessId:business,envelopeId:reference.envelopeId,revisionId:reference.revisionId,channelId,ownerId,accountId,financeSequence:'20',components:[component('custody_movement',13,'-6000'),component('personal_funding',14,'-4000')]};
 const save={reference:{operationId:id(15),recoveryEpoch:id(3),matchId:id(16)},envelopeId:reference.envelopeId,revisionId:reference.revisionId,expectedFinanceSequence:'20',reason:'Synthetic reviewed cash-side match',slices:[{allocationId:id(10),allocationOffsetCents:'0',componentKind:'custody_movement',componentId:id(13),componentOffsetCents:'0',cents:'6000'},{allocationId:id(10),allocationOffsetCents:'6000',componentKind:'personal_funding',componentId:id(14),componentOffsetCents:'0',cents:'4000'}]};
 return {snapshot:{...snapshot,receipt},inventory,save};
}
it('bridges one $120 personal-account outflow to $60 custody, $40 elected personal funding and $20 excluded personal activity',()=>{
 const f=fixture(),result=reviewOwnerExternalMatchPlan(f.snapshot,f.inventory,f.save,business);expect(result).toMatchObject({businessCents:'-10000',custodyExternalCents:'-6000',personalFundingExternalCents:'-4000',excludedPersonalCents:'-2000',reservationPerformed:false,postingAuthorized:false,custodyReconciled:false,closeAuthorized:false});expect(Object.isFrozen(result.save.slices)).toBe(true);
});
it.each(['missing','overlap','overclaim','personal','opposite','noncash','scope','election','stale','already_used'] as const)('refuses %s rather than plugging or reusing a business amount',kind=>{
 const f=fixture();
 if(kind==='missing')f.save.slices.pop();
 if(kind==='overlap')f.save.slices[1]!.allocationOffsetCents='5999';
 if(kind==='overclaim')f.save.slices[0]!.cents='6001';
 if(kind==='personal')f.save.slices[1]!.allocationId=id(11);
 if(kind==='opposite')f.inventory.components[0]!.signedCents='6000';
 if(kind==='noncash')f.inventory.components[0]!.flow='noncash_designation';
 if(kind==='scope')f.inventory.components[0]!.channelId=id(90);
 if(kind==='election')f.inventory.components[1]!.fundingElection=null;
 if(kind==='stale')f.save.expectedFinanceSequence='19';
 if(kind==='already_used')f.inventory.components[0]!.available=[];
 expect(()=>reviewOwnerExternalMatchPlan(f.snapshot,f.inventory,f.save,business)).toThrow();
});
it('rejects overlapping component capacity even when separate evidence allocations individually add up',()=>{
 const f=fixture(),allocation=f.snapshot.receipt.content.allocations[0]!;allocation.signedCents='-6000';f.snapshot.receipt.content.allocations.push({...allocation,id:id(17),signedCents:'-4000'});f.save.slices[1]={...f.save.slices[1]!,allocationId:id(17),allocationOffsetCents:'0',componentKind:'custody_movement',componentId:id(13)};expect(()=>reviewOwnerExternalMatchPlan(f.snapshot,f.inventory,f.save,business)).toThrow();
});
it('keeps offsetting unknown portions unresolved even when their signed net is zero',()=>{
 const f=fixture(),allocation=f.snapshot.receipt.content.allocations[0]!;f.snapshot.receipt.content.allocations.push({...allocation,id:id(18),scope:'unknown',signedCents:'1'},{...allocation,id:id(19),scope:'unknown',signedCents:'-1'});f.snapshot.unknownAllocationCount=2;f.snapshot.reviewNeeded=true;expect(()=>reviewOwnerExternalMatchPlan(f.snapshot,f.inventory,f.save,business)).toThrow();
});
it('refuses provider uncertainty and malformed or duplicated source components',()=>{
 const f=fixture();f.snapshot.receipt.content.providerStatus='pending';f.snapshot.reviewNeeded=true;expect(()=>reviewOwnerExternalMatchPlan(f.snapshot,f.inventory,f.save,business)).toThrow();
 const g=fixture();g.inventory.components.push(g.inventory.components[0]!);expect(()=>parseOwnerExternalMatchInventory(g.inventory,business)).toThrow();
 const h=fixture();h.save.slices[0]!.cents='9223372036854775808';expect(()=>parseOwnerExternalMatchSave(h.save)).toThrow();
});
it('binds committed wire receipts to the original match and refuses altered ownership, scope and totals',()=>{
 const f=fixture(),reference=parseOwnerExternalMatchReference({kind:'match',operationId:f.save.reference.operationId,recoveryEpoch:f.save.reference.recoveryEpoch,actionId:f.save.reference.matchId});
 const result={state:'committed',receipt:{schemaVersion:1,businessId:business,actionId:reference.actionId,actionKind:'match',sequence:'1',operationId:reference.operationId,recoveryEpoch:reference.recoveryEpoch,envelopeId:f.save.envelopeId,revisionId:f.save.revisionId,targetMatchId:null,body:f.save,totals:{businessCents:'-10000',custodyExternalCents:'-6000',personalFundingExternalCents:'-4000',excludedPersonalCents:'-2000'}}};
 expect(parseOwnerExternalMatchResult(result,business,reference).state).toBe('committed');
 for(const mutate of[(r:typeof result)=>{r.receipt.businessId=id(90);},(r:typeof result)=>{r.receipt.body.reference.matchId=id(90);},(r:typeof result)=>{r.receipt.totals.businessCents='-9999';},(r:typeof result)=>{r.receipt.sequence='0';}]){const altered=structuredClone(result);mutate(altered);expect(()=>parseOwnerExternalMatchResult(altered,business,reference)).toThrow();}
});
it('does not accept a different retained body merely because its result is committed under the same references',async()=>{
 const f=fixture(),reference=f.save.reference,query=vi.fn(async()=>({state:'committed',receipt:{schemaVersion:1,businessId:business,actionId:reference.matchId,actionKind:'match',sequence:'1',operationId:reference.operationId,recoveryEpoch:reference.recoveryEpoch,envelopeId:f.save.envelopeId,revisionId:f.save.revisionId,targetMatchId:null,body:{...f.save,reason:'Different retained reason'},totals:{businessCents:'-10000',custodyExternalCents:'-6000',personalFundingExternalCents:'-4000',excludedPersonalCents:'-2000'}}}));
 await expect(saveOwnerExternalMatch(query,[Buffer.alloc(32),id(20),id(21),'synthetic',id(22),id(23),new Date(),business],business,reference.recoveryEpoch,f.save)).rejects.toThrow('OWNER_EXTERNAL_MATCH_COMMAND_REVIEW_REQUIRED');expect(query).toHaveBeenCalledTimes(1);
});
function feeFixture(net='9700'){
 const f=fixture(),gross='10000',fee=String(BigInt(gross)-BigInt(net)),base=f.inventory.components[0]!;
 f.snapshot.receipt.content.signedCents=net;f.snapshot.receipt.content.allocations=[{id:id(10),scope:'business',signedCents:gross,reason:'Synthetic gross customer receipt',evidence:proof},{id:id(11),scope:'business',signedCents:'-'+fee,reason:'Synthetic fee withheld from receipt',evidence:proof}];
 f.inventory.components=[{...base,kind:'receipt_gross',id:id(30),signedCents:gross,fundingElection:null,available:[{offsetCents:'0',cents:gross}]},{...base,kind:'receipt_fee',id:id(32),signedCents:'-'+fee,fundingElection:null,available:[{offsetCents:'0',cents:fee}]}];
 if(net!=='0')f.inventory.components.push({...base,signedCents:net,fundingElection:null,available:[{offsetCents:'0',cents:net}]});
 f.save.slices=[{allocationId:id(10),allocationOffsetCents:'0',componentKind:'receipt_gross',componentId:id(30),componentOffsetCents:'0',cents:gross},{allocationId:id(11),allocationOffsetCents:'0',componentKind:'receipt_fee',componentId:id(32),componentOffsetCents:'0',cents:fee}];return f;
}
it.each(['9700','0'])('preserves gross receipt and negative fee while adding only net%s to custody',net=>{
 const f=feeFixture(net),result=reviewOwnerExternalMatchPlan(f.snapshot,f.inventory,f.save,business);expect(result).toMatchObject({businessCents:net,custodyExternalCents:net,personalFundingExternalCents:'0',excludedPersonalCents:'0',postingAuthorized:false,closeAuthorized:false});expect(result.save.slices).toHaveLength(2);
});
it('also supports the net presentation without inventing another fee cash movement',()=>{
 const f=feeFixture();f.snapshot.receipt.content.allocations=[{...f.snapshot.receipt.content.allocations[0]!,signedCents:'9700'}];f.save.slices=[{allocationId:id(10),allocationOffsetCents:'0',componentKind:'custody_movement',componentId:id(13),componentOffsetCents:'0',cents:'9700'}];expect(reviewOwnerExternalMatchPlan(f.snapshot,f.inventory,f.save,business).custodyExternalCents).toBe('9700');
});
it('refuses to claim net and gross/fee presentations together even when the evidence totals would otherwise balance',()=>{
 const f=feeFixture();f.snapshot.receipt.content.signedCents='19400';f.snapshot.receipt.content.allocations.push({id:id(31),scope:'business',signedCents:'9700',reason:'Synthetic duplicate net claim',evidence:proof});f.save.slices.push({allocationId:id(31),allocationOffsetCents:'0',componentKind:'custody_movement',componentId:id(13),componentOffsetCents:'0',cents:'9700'});expect(()=>reviewOwnerExternalMatchPlan(f.snapshot,f.inventory,f.save,business)).toThrow();
});
it('requires complete source families while permitting separate provider entries or partial source capacity',()=>{
 const f=feeFixture();f.inventory.components.shift();expect(()=>parseOwnerExternalMatchInventory(f.inventory,business)).toThrow();
 const g=feeFixture();g.snapshot.receipt.content.signedCents='9000';g.snapshot.receipt.content.allocations=[{...g.snapshot.receipt.content.allocations[0]!,signedCents:'9000'}];g.save.slices=[{...g.save.slices[0]!,cents:'9000'}];expect(reviewOwnerExternalMatchPlan(g.snapshot,g.inventory,g.save,business)).toMatchObject({custodyExternalCents:'9000',custodyReconciled:false,closeAuthorized:false});
 const h=feeFixture();h.snapshot.receipt.content.signedCents='-300';h.snapshot.receipt.content.allocations=[h.snapshot.receipt.content.allocations[1]!];h.save.slices=[h.save.slices[1]!];expect(reviewOwnerExternalMatchPlan(h.snapshot,h.inventory,h.save,business).custodyExternalCents).toBe('-300');
});
