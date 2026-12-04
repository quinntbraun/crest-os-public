import {it,expect} from 'vitest';
import {parseOwnerCustodyIntervalMatching} from '../../src/bookkeeping/owner-custody-interval-matching';
import {custodyIntervalMatchingFixture as fixture,custodyIntervalTestId as id,custodyIntervalTestBusinessId as businessId,custodyIntervalTestRequest as request} from '../fixtures/owner-custody-interval';

it('keeps original matching receipts while independently deriving correction status',()=>{
 const input=fixture();expect(parseOwnerCustodyIntervalMatching(input,businessId,request).unresolvedRetainedEnvelopeCount).toBe(0);
 const row=input.envelopes[0]!;row.affectedCents='1';row.correctionAffectedMatch=true;row.matchingState='source_changed';row.claims[0]!.affectedCents='1';row.claims[0]!.affectedRanges=[{offsetCents:'0',cents:'1'}];const proof=parseOwnerCustodyIntervalMatching(input,businessId,request);expect(proof.unresolvedRetainedEnvelopeCount).toBe(1);expect(proof.matching[0]!.activeMatch!.actionId).toBe(row.activeMatch.actionId);expect(proof.closeAuthorized).toBe(false);
});
it('refuses false clean status and out-of-source or duplicate affected ranges',()=>{
 for(const ranges of [[{offsetCents:'1',cents:'1'}],[{offsetCents:'0',cents:'2'}],[{offsetCents:'0',cents:'1'},{offsetCents:'0',cents:'1'}]]){const input=fixture(),row=input.envelopes[0]!;row.claims[0]!.affectedRanges=ranges;expect(()=>parseOwnerCustodyIntervalMatching(input,businessId,request)).toThrow();}
 const input=fixture(),row=input.envelopes[0]!;row.claims[0]!.affectedRanges=[{offsetCents:'0',cents:'1'}];row.claims[0]!.affectedCents='1';expect(()=>parseOwnerCustodyIntervalMatching(input,businessId,request)).toThrow();
});
it('derives stale evidence independently from the provided state',()=>{
 const input=fixture(),row=input.envelopes[0]!;row.snapshot.reference={...row.snapshot.reference,operationId:id(20),revisionId:id(21)};row.snapshot.receipt={...row.snapshot.receipt,operationId:id(20),revisionId:id(21),sequence:'2',previousRevisionId:id(6)};expect(()=>parseOwnerCustodyIntervalMatching(input,businessId,request)).toThrow();row.revisionMatchState='stale';row.matchingState='stale';expect(parseOwnerCustodyIntervalMatching(input,businessId,request).unresolvedRetainedEnvelopeCount).toBe(1);
});
it('refuses claim replacement, duplicate envelopes, foreign scope and unsupported protocols',()=>{
 const input=fixture();input.envelopes[0]!.claims[0]!.componentId=id(99);expect(()=>parseOwnerCustodyIntervalMatching(input,businessId,request)).toThrow();
 const duplicate=fixture();duplicate.envelopes.push(structuredClone(duplicate.envelopes[0]!));expect(()=>parseOwnerCustodyIntervalMatching(duplicate,businessId,request)).toThrow();
 for(const change of [{schemaVersion:2},{schemaVersion:4},{businessId:id(99)},{closeAuthorized:true}])expect(()=>parseOwnerCustodyIntervalMatching({...fixture(),...change},businessId,request)).toThrow();
});
