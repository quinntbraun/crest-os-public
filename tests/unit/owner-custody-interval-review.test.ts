import {describe,it,expect} from 'vitest';
import {parseOwnerCustodyIntervalAttestation,reviewOwnerCustodyInterval} from '../../src/bookkeeping/owner-custody-interval-review';
const id=(value:number)=>'10000000-0000-4000-8000-'+String(value).padStart(12,'0');
const evidence={reference:'Synthetic business activity excerpt',sha256:'a'.repeat(64)};
function movement(value:number,cents:string,bookOn:string,externalOn:string|null,flow='external'){
 return {id:id(value),kind:flow==='noncash'?'noncash':'custody_movement',eventId:id(value+100),sourceSha256:'b'.repeat(64),effectiveOn:bookOn,signedCents:cents,flow,evidence,settlements:flow==='noncash'?[]:[{offsetCents:'0',cents:(BigInt(cents)<0n?-BigInt(cents):BigInt(cents)).toString(),external:externalOn===null?null:{envelopeId:id(value+200),revisionId:id(value+300),allocationId:id(value+400),allocationOffsetCents:'0',externalOn,providerStatus:'confirmed'},expectedClearOn:externalOn===null||bookOn>'2026-01-31'||externalOn>'2026-01-31'?'2026-02-02':null,evidence}]};
}
function fixture(){return {schemaVersion:1,businessId:id(1),ownerId:id(2),channelId:id(3),accountId:id(4),fromExclusiveOn:'2025-12-31',throughOn:'2026-01-31',financeSequence:'12',evidenceSequence:'9',matchingSequence:'7',sourceInventorySha256:'d'.repeat(64),opening:{kind:'approved_opening',id:id(5),sourceSha256:'c'.repeat(64)},start:{bookCents:'10000',remainingLotCents:'10000',controlBalanceCents:'10000'},end:{bookCents:'11000',remainingLotCents:'11000',controlBalanceCents:'11000'},attestation:{scope:'crest_business_activity',reviewed:true,evidence,reason:'Reviewed Crest activity in this interval'},movements:[movement(10,'5000','2026-01-05','2026-01-06'),movement(11,'-3000','2026-01-10',null),movement(12,'-1000','2026-01-12',null,'noncash'),movement(13,'1000','2025-12-20','2026-01-04'),movement(14,'-1000','2026-02-02','2026-01-20')],exceptions:[] as {id:string;reason:string;evidence:typeof evidence}[]};}
describe('business-only owner custody interval arithmetic',()=>{
 it('ties actual book movement and the C1-C0 bridge with both timing directions',()=>{
  const proof=reviewOwnerCustodyInterval(fixture());
  expect(proof.totals).toEqual({bookChangeCents:'1000',suppliedMovementChangeCents:'1000',externalCustodyCents:'5000',noncashCents:'-1000',outstandingStartCents:'1000',outstandingEndCents:'-2000',bridgeCents:'1000',differenceCents:'0'});
  expect(proof.suppliedArithmeticVerified).toBe(true);expect(proof.timing).toHaveLength(3);
  expect(proof.sourceCompletenessVerified).toBe(false);expect(proof.externalCoverageVerified).toBe(false);expect(proof.closeAuthorized).toBe(false);
 });
 it('exposes a one-cent gap and a separate custody-lot/control mismatch',()=>{
  const input=fixture();input.end.bookCents='11001';const proof=reviewOwnerCustodyInterval(input);
  expect(proof.totals.differenceCents).toBe('1');expect(proof.controls.endLotsAndControlTie).toBe(false);expect(proof.controls.bookMovementChangeTies).toBe(false);expect(proof.suppliedArithmeticVerified).toBe(false);
 });
 it('never treats an omitted owner review or known exception as a clean interval',()=>{
  const input=fixture();input.attestation.reviewed=false;expect(reviewOwnerCustodyInterval(input).suppliedArithmeticVerified).toBe(false);
  input.attestation.reviewed=true;input.exceptions.push({id:id(90),reason:'Unclassified source requires review',evidence});expect(reviewOwnerCustodyInterval(input).suppliedArithmeticVerified).toBe(false);
 });
 it('uses an exclusive start and inclusive end without counting a prior movement twice',()=>{
  const input=fixture();input.movements=[movement(10,'5000','2025-12-31','2025-12-31'),movement(11,'1000','2026-01-31','2026-01-31')];const proof=reviewOwnerCustodyInterval(input);
  expect(proof.totals.externalCustodyCents).toBe('1000');expect(proof.suppliedArithmeticVerified).toBe(true);
 });
 it('requires complete disjoint custody ranges rather than balancing net totals',()=>{
  const input=fixture();input.movements[0]!.settlements[0]!.cents='4999';expect(()=>reviewOwnerCustodyInterval(input)).toThrow();
  const overlap=fixture();overlap.movements[0]!.settlements.push({...overlap.movements[0]!.settlements[0]!});expect(()=>reviewOwnerCustodyInterval(overlap)).toThrow();
 });
 it('refuses reuse of an external allocation range across distinct custody sources',()=>{
  const input=fixture();input.movements[3]!.settlements[0]!.external={...input.movements[0]!.settlements[0]!.external!};expect(()=>reviewOwnerCustodyInterval(input)).toThrow();
 });
 it('allows a split external allocation only at disjoint offsets in one revision',()=>{
  const input=fixture();input.movements=[movement(10,'600','2026-01-05','2026-01-06'),movement(11,'400','2026-01-05','2026-01-06')];input.movements[1]!.settlements[0]!.external={...input.movements[0]!.settlements[0]!.external!,allocationOffsetCents:'600'};
  expect(reviewOwnerCustodyInterval(input).suppliedArithmeticVerified).toBe(true);
  input.movements[1]!.settlements[0]!.external!.revisionId=id(999);expect(()=>reviewOwnerCustodyInterval(input)).toThrow();
 });
 it('does not relabel a correction or personally-funded expense as custody timing',()=>{
  for(const flow of ['correction','personal_funding']){const input=fixture();input.movements[0]!.flow=flow;expect(()=>reviewOwnerCustodyInterval(input)).toThrow();}
  expect(()=>parseOwnerCustodyIntervalAttestation({...fixture().attestation,scope:'whole_personal_account'})).toThrow();
 });
 it('requires future clearing evidence for open timing and rejects fake authority fields',()=>{
  const input=fixture();input.movements[1]!.settlements[0]!.expectedClearOn=null;expect(()=>reviewOwnerCustodyInterval(input)).toThrow();
  expect(()=>reviewOwnerCustodyInterval({...fixture(),closeAuthorized:true})).toThrow();expect(()=>reviewOwnerCustodyInterval({...fixture(),schemaVersion:2})).toThrow();
 });
 it('refuses pending or unknown external provider outcomes even when totals tie',()=>{for(const status of ['unknown','pending','failed','reversed']){const input=fixture();input.movements[0]!.settlements[0]!.external!.providerStatus=status;expect(()=>reviewOwnerCustodyInterval(input)).toThrow();}});
 it('keeps gross and fee components distinct while counting custody net once',()=>{
  const input=fixture(),gross=movement(10,'1200','2026-01-05','2026-01-06'),fee=movement(11,'-200','2026-01-05','2026-01-06');gross.kind='receipt_gross';fee.kind='receipt_fee';fee.eventId=gross.eventId;input.movements=[gross,fee];
  expect(reviewOwnerCustodyInterval(input).suppliedArithmeticVerified).toBe(true);
  input.movements.push({...movement(12,'1000','2026-01-05','2026-01-06'),eventId:gross.eventId});expect(()=>reviewOwnerCustodyInterval(input)).toThrow();
 });
 it('supports fully withheld zero-net receipts without inventing a custody movement',()=>{
  const input=fixture(),gross=movement(10,'1000','2026-01-05','2026-01-06'),fee=movement(11,'-1000','2026-01-05','2026-01-06');gross.kind='receipt_gross';fee.kind='receipt_fee';fee.eventId=gross.eventId;input.movements=[gross,fee];input.end={...input.start};expect(reviewOwnerCustodyInterval(input).suppliedArithmeticVerified).toBe(true);
  input.movements.pop();expect(()=>reviewOwnerCustodyInterval(input)).toThrow();
 });
 it('accepts aggregate custody stock above one source bigint without narrowing cents',()=>{const input=fixture(),stock='92233720368547758080';input.start={bookCents:stock,remainingLotCents:stock,controlBalanceCents:stock};const ending=(BigInt(stock)+1000n).toString();input.end={bookCents:ending,remainingLotCents:ending,controlBalanceCents:ending};expect(reviewOwnerCustodyInterval(input).suppliedArithmeticVerified).toBe(true);});
 it('uses exact integer cents beyond JavaScript safe integers',()=>{
  const input=fixture();input.start={bookCents:'0',remainingLotCents:'0',controlBalanceCents:'0'};input.end={bookCents:'9007199254740993',remainingLotCents:'9007199254740993',controlBalanceCents:'9007199254740993'};input.movements=[movement(10,'9007199254740993','2026-01-05','2026-01-06')];expect(reviewOwnerCustodyInterval(input).suppliedArithmeticVerified).toBe(true);
 });
});
