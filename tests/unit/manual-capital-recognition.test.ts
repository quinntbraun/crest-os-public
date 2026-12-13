import {it,expect} from 'vitest';
import {manualRecognitionFixture} from '../support/manual-capital-recognition-fixture';
import {prepareManualCapitalRecognition,parseCapitalRecognitionReviewSource,CapitalRecognitionEntryError} from '../../src/client/capital-recognition-entry';
it.each(['fixed_asset','prepaid'] as const)('prepares reviewed %s recognition using the existing financial contract without another payment',kind=>{
 const f=manualRecognitionFixture(kind),body=f.prepare();expect(body.kind).toBe(kind==='fixed_asset'?'depreciation':'prepaid_release');expect(body.originId).toBe(f.originId);expect(body.cents).toBe('20');expect(body.review.basisCents).toBe('150');expect(body.review.method).toBeNull();expect(body.review.usefulLifeMonths).toBeNull();expect(body.review.calculationEvidence).toEqual(f.evidence);expect(f.source().postingAuthorized).toBe(false);expect(f.source().verifiedCarryingValue).toBe(false);if(kind==='prepaid')expect(body.controlMappingId).toBe(f.mappingId);
});
it.each([
 ['recognition-amount',{cents:'0'}],['recognition-amount',{cents:'141'}],['recognition-amount',{cents:'-1'}],['recognition-amount',{cents:'1.5'}],
 ['recognition-on',{effectiveOn:'2026-02-31'}],['recognition-on',{effectiveOn:'2026-10-31'}],['recognition-start',{startsOn:'2026-10-31'}],['recognition-through',{throughOn:'2026-12-01'}],['recognition-through',{startsOn:'2026-11-30',throughOn:'2026-11-01'}],
 ['recognition-residual',{residualCents:''}],['recognition-residual',{residualCents:'151'}],['recognition-policy',{usefulLifeMonths:'0'}],['recognition-policy',{policyVersion:''}]
] as const)('identifies %s before an invalid calculation can be reviewed',(field,change)=>{
 const f=manualRecognitionFixture();try{f.prepare(change);throw Error('INVALID_RECOGNITION_ACCEPTED');}catch(error){expect(error).toBeInstanceOf(CapitalRecognitionEntryError);expect((error as CapitalRecognitionEntryError).field).toBe(field);}
});
it('requires established in-service facts and preserves an explicitly approved zero residual',()=>{
 const f=manualRecognitionFixture();f.raw.origin.schedule.placedInServiceOn=null;expect(()=>f.prepare()).toThrow('in-service');f.raw.origin.schedule.placedInServiceOn='2026-11-01';f.raw.origin.schedule.residualCents='0';expect(f.prepare({residualCents:'0'}).review.residualCents).toBe('0');expect(()=>f.prepare()).toThrow('residual value approved');
});
it('retains prepaid benefit dates and the original prepaid control mapping',()=>{
 const f=manualRecognitionFixture('prepaid');expect(()=>f.prepare({startsOn:'2026-10-31'})).toThrow('benefit dates');expect(()=>f.prepare({throughOn:'2027-01-01',effectiveOn:'2027-01-01'})).toThrow('benefit dates');expect(()=>f.prepare({}, {control:{id:f.authority.expense.id,purpose:'prepaid'}})).toThrow('dated expense and control');expect(()=>f.prepare({}, {expense:{id:f.authority.expense.id,purpose:'category_fuel'}})).toThrow('dated expense and control');
});
it('pins an existing recognition policy and reverses its exact review, interval and mappings',()=>{
 const f=manualRecognitionFixture(),first=f.receipt();f.raw.entries=[first];f.raw.revision='1';f.raw.capacity={...f.raw.capacity,recognizedCents:'20',residualCents:'10',availableCents:'120',recordedCarryingCents:'130'};
 expect(()=>f.prepare({policyVersion:'Different policy'})).toThrow('policy already used');expect(()=>f.prepare({residualCents:'0'})).toThrow('policy already used');
 const reversed=f.prepare({action:'reverse',cents:'5',reversesId:first.recognitionId,startsOn:'2026-01-01',throughOn:'2026-01-02',policyVersion:'Unused replacement text',effectiveOn:'2026-12-01'});expect(reversed.review).toEqual(first.body.review);expect(reversed.startsOn).toBe(first.body.startsOn);expect(reversed.throughOn).toBe(first.body.throughOn);expect(reversed.expenseMappingId).toBe(first.body.expenseMappingId);expect(reversed.controlMappingId).toBe(first.body.controlMappingId);expect(reversed.originalSourceSha256).toBe(first.sourceSha256);expect(reversed.reversesId).toBe(first.recognitionId);
 const receipt=f.receipt(reversed);f.raw.entries.push(receipt);f.raw.revision='2';f.raw.capacity={...f.raw.capacity,recognizedCents:'15',availableCents:'125',recordedCarryingCents:'135'};expect(()=>f.prepare({action:'reverse',cents:'16',reversesId:first.recognitionId,effectiveOn:'2026-12-01'})).toThrow('amount still recognized');
});
it('rejects a foreign withdrawal, business, recognition root and substituted entry revision',()=>{
 const f=manualRecognitionFixture();expect(()=>f.prepare({itemId:f.originId})).toThrow('this withdrawal');expect(()=>f.prepare({}, {businessId:f.originId})).toThrow('this withdrawal');
 const original=f.receipt();for(const body of [{...original.body,originId:f.itemId},{...original.body,expectedRevision:'1'}]){const value={...f.raw,entries:[{...original,body}],revision:'1'};expect(()=>parseCapitalRecognitionReviewSource(value,f.business,f.epoch,f.originId)).toThrow();}
 expect(()=>prepareManualCapitalRecognition(f.source(),{...f.input,action:'reverse',reversesId:f.itemId},f.authority)).toThrow('Choose a recorded recognition');
});
