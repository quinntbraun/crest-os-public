import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareOwnerCustodyInitialInterval} from '../../src/bookkeeping/owner-custody-initial-interval.ts';
import {prepareOwnerCustodyIntervalAliasGraph} from '../../src/bookkeeping/owner-custody-interval-aliases.ts';
import {reviewOwnerCustodyInterval,reviewOwnerCustodyIntervalSourceWindow,reviewOwnerCustodyInitialInterval} from '../../src/bookkeeping/owner-custody-interval-review.ts';
const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0');
const evidence={reference:'Synthetic custody bridge evidence',sha256:'a'.repeat(64)};
function movement(n,cents,bookOn,externalOn,flow='external'){
 return {id:id(n),kind:flow==='noncash'?'noncash':'custody_movement',eventId:id(n+100),sourceSha256:'b'.repeat(64),effectiveOn:bookOn,signedCents:cents,flow,evidence,settlements:flow==='noncash'?[]:[{offsetCents:'0',cents:(BigInt(cents)<0n?-BigInt(cents):BigInt(cents)).toString(),external:externalOn===null?null:{envelopeId:id(n+200),revisionId:id(n+300),allocationId:id(n+400),allocationOffsetCents:'0',externalOn,providerStatus:'confirmed'},expectedClearOn:externalOn===null||bookOn>'2026-01-31'||externalOn>'2026-01-31'?'2026-02-02':null,evidence}]};
}
function fixture(){return {schemaVersion:1,businessId:id(1),ownerId:id(2),channelId:id(3),accountId:id(4),fromExclusiveOn:'2025-12-31',throughOn:'2026-01-31',financeSequence:'12',evidenceSequence:'9',matchingSequence:'7',sourceInventorySha256:'d'.repeat(64),opening:{kind:'approved_opening',id:id(5),sourceSha256:'c'.repeat(64)},start:{bookCents:'10000',remainingLotCents:'10000',controlBalanceCents:'10000'},end:{bookCents:'11000',remainingLotCents:'11000',controlBalanceCents:'11000'},attestation:{scope:'crest_business_activity',reviewed:true,evidence,reason:'Reviewed synthetic Crest activity'},movements:[movement(10,'5000','2026-01-05','2026-01-06'),movement(11,'-3000','2026-01-10',null),movement(12,'-1000','2026-01-12',null,'noncash'),movement(13,'1000','2025-12-20','2026-01-04'),movement(14,'-1000','2026-02-02','2026-01-20')],exceptions:[]};}
export async function exercisePeriodCloseCustodyMath168(admin){
 let compared=0,refused=0;
 async function compare(raw,include=false,empty=false){
  let expected;if(include){const {fromExclusiveOn,...rest}=raw;expected=reviewOwnerCustodyInitialInterval({...rest,schemaVersion:2,cutover:{kind:'approved_opening_before_activity',on:fromExclusiveOn,openingId:raw.opening.id,openingCommitSequence:'1',sourceSha256:'e'.repeat(64)}});}else expected=(empty?reviewOwnerCustodyIntervalSourceWindow:reviewOwnerCustodyInterval)(raw);
  const actual=(await admin.query('SELECT crest_private.period_close_custody_math_v168($1::jsonb,$2::boolean,$3::boolean) AS result',[raw,include,empty])).rows[0].result;
  for(const key of ['controls','totals','timing','suppliedArithmeticVerified','sourceCompletenessVerified','externalCoverageVerified','closeAuthorized'])assert.deepEqual(actual[key],expected[key]);compared++;
 }
 await compare(fixture());
 for(const patch of [row=>{row.end.bookCents='11001';},row=>{row.attestation.reviewed=false;},row=>{row.exceptions.push({id:id(90),reason:'Unresolved synthetic issue',evidence});},row=>{row.end.remainingLotCents='10999';},row=>{row.start.controlBalanceCents='9999';}]){const raw=fixture();patch(raw);await compare(raw);}
 const atBoundary=fixture();atBoundary.movements=[movement(10,'5000','2025-12-31','2025-12-31'),movement(11,'1000','2026-01-31','2026-01-31')];await compare(atBoundary);
 const split=fixture();split.movements=[movement(10,'600','2026-01-05','2026-01-06'),movement(11,'400','2026-01-05','2026-01-06')];split.movements[1].settlements[0].external={...split.movements[0].settlements[0].external,allocationOffsetCents:'600'};await compare(split);
 const receipt=fixture();receipt.movements=[{...movement(10,'1200','2026-01-05','2026-01-06'),kind:'receipt_gross'},{...movement(11,'-200','2026-01-05','2026-01-06'),kind:'receipt_fee',eventId:id(110)}];await compare(receipt);
 const zero=structuredClone(receipt);zero.movements[0].signedCents='200';zero.movements[0].settlements[0].cents='200';zero.end={...zero.start};await compare(zero);
 const large=fixture(),stock='92233720368547758080';large.start={bookCents:stock,remainingLotCents:stock,controlBalanceCents:stock};const ending=(BigInt(stock)+1000n).toString();large.end={bookCents:ending,remainingLotCents:ending,controlBalanceCents:ending};await compare(large);
 const exact=fixture();exact.start={bookCents:'0',remainingLotCents:'0',controlBalanceCents:'0'};exact.end={bookCents:'9007199254740993',remainingLotCents:'9007199254740993',controlBalanceCents:'9007199254740993'};exact.movements=[movement(10,'9007199254740993','2026-01-05','2026-01-06')];await compare(exact);
 const initial=fixture();initial.fromExclusiveOn='2026-01-01';initial.movements=[movement(10,'1000','2026-01-01','2026-01-01')];await compare(initial,true);await compare(initial,false);
 const oneDay=fixture();oneDay.fromExclusiveOn=oneDay.throughOn;oneDay.movements=[movement(10,'1000',oneDay.throughOn,oneDay.throughOn)];await compare(oneDay,true);await compare(oneDay,false,true);
 const invalid=[row=>{row.movements[0].settlements[0].cents='4999';},row=>{row.movements[0].settlements.push({...row.movements[0].settlements[0]});},row=>{row.movements[3].settlements[0].external={...row.movements[0].settlements[0].external};},row=>{row.movements[1].settlements[0].expectedClearOn=null;},row=>{row.movements[0].flow='personal_funding';},row=>{row.closeAuthorized=true;},row=>{row.movements[0].kind=null;},row=>{row.movements[0].flow=null;},row=>{row.movements[0].signedCents='9223372036854775808';},row=>{row.attestation.scope='whole_personal_account';},row=>{row.movements.push(structuredClone(row.movements[0]));},row=>{row.exceptions=[{id:id(90),reason:'Synthetic issue',evidence},{id:id(90),reason:'Synthetic issue',evidence}];}];
 for(const status of ['pending','unknown','failed','reversed'])invalid.push(row=>{row.movements[0].settlements[0].external.providerStatus=status;});
 for(const change of invalid){const raw=fixture();change(raw);assert.throws(()=>reviewOwnerCustodyInterval(raw));await assert.rejects(admin.query('SELECT crest_private.period_close_custody_math_v168($1::jsonb,false,false)',[raw]),{code:'22023'});refused++;}
 for(const role of ['crest_web','crest_finance_preview','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,'crest_private.period_close_custody_math_v168(jsonb,boolean,boolean)','EXECUTE') AS allowed",[role])).rows[0].allowed,false);
 return{custodyArithmeticCompared:compared,custodyInvalidInputsRefused:refused,custodyArithmeticGrantsAbsent:true,custodySourceGraphPolicyEnabled:false};
}
export async function exercisePeriodCloseCustodyComponents168(admin){
 let compared=0,refused=0;
 for(const name of ['synthetic-initial-interval','synthetic-initial-one-day']){
  const raw=JSON.parse(await readFile('tests/fixtures/owner-custody167/'+name+'.json','utf8')),source=raw.intervalSource,plan=prepareOwnerCustodyInitialInterval(raw,raw.businessId,{channelId:raw.channelId,throughOn:raw.throughOn}),graph=prepareOwnerCustodyIntervalAliasGraph(source,raw.businessId,{channelId:raw.channelId,fromExclusiveOn:source.fromExclusiveOn,throughOn:raw.throughOn},'initial_cutover_source');
  const excluded=new Set(plan.coverage.duplicateObservations.filter(row=>row.current).map(row=>row.aliasEnvelopeId)),canonical=source.envelopes.filter(row=>!excluded.has(row.envelopeId));
  const actual=(await admin.query('SELECT crest_private.period_close_custody_components_v168($1::jsonb,$2::jsonb) AS result',[source,JSON.stringify(canonical)])).rows[0].result;
  const expectedIds=new Set(plan.components.map(row=>row.id)),selected=actual.components.filter(row=>expectedIds.has(row.id)),future=actual.components.filter(row=>!expectedIds.has(row.id));assert.equal(future.length,graph.ignoredFutureComponentCount);assert(future.every(row=>row.effectiveOn>raw.throughOn));
  assert.deepEqual(selected.map(({settlements,...row})=>{assert.deepEqual(settlements,[]);return row;}),plan.components.map(({settlements,...row})=>{void settlements;return row;}));assert.equal(actual.closeAuthorized,false);compared++;
  for(const change of [value=>{value.retainedMovementCount++;},value=>{value.openingBasis.ownerId=id(999);},value=>{value.registeredCustodySourcesVerified=false;},value=>{value.embeddedReceipts[0].feeComponents[0].cents='1';},value=>{value.fundingBridge[0].sourceTotalCents=(BigInt(value.fundingBridge[0].sourceTotalCents)+1n).toString();},value=>{value.movements.push(structuredClone(value.movements[0]));value.retainedMovementCount++;}]){
   const changed=structuredClone(source);change(changed);await assert.rejects(admin.query('SELECT crest_private.period_close_custody_components_v168($1::jsonb,$2::jsonb)',[changed,JSON.stringify(canonical)]),{code:'22023'});refused++;
  }
 }
 return{custodyOriginalComponentFixturesCompared:compared,custodyMalformedComponentInputsRefused:refused,custodyAliasAndMatchGraphEnabled:false};
}
