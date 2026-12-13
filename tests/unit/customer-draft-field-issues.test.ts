import {it,expect} from 'vitest';
import {customerDraftFieldIssues,parseCustomerDraft} from '../../src/customer/customer-contract.ts';
import {emptyCustomerDraft} from '../../src/client/customer-editor-controller.ts';
const valid=()=>({...emptyCustomerDraft,displayName:'Fictional customer'});
it('uses the same authoritative checks for field guidance and save validation',()=>{
 for(const [field,value] of [['displayName',' '],['displayName','😀'.repeat(201)],['phone','x'.repeat(513)],['email','\u0000'],['contactPreference','x'.repeat(201)],['notes','x'.repeat(2001)],['customerSince','2026-02-30']] as const){
  const draft={...valid(),[field]:value};expect(customerDraftFieldIssues(draft)[field]).toBeTruthy();expect(()=>parseCustomerDraft(draft)).toThrow();
 }
});
it('retains raw contact text, Unicode boundaries and explicit unknown values',()=>{
 const draft={...valid(),displayName:'😀'.repeat(200),phone:'Unknown number recorded by owner',email:'Not verified',notes:'Line one\nLine two',customerSince:'2024-02-29'};
 expect(customerDraftFieldIssues(draft)).toEqual({});expect(parseCustomerDraft(draft)).toEqual(draft);expect(customerDraftFieldIssues(valid())).toEqual({});
});
it('associates archiving failures with the required reason without relaxing reopening',()=>{
 expect(customerDraftFieldIssues({...valid(),archived:true}).archiveReason).toBeTruthy();
 expect(customerDraftFieldIssues({...valid(),archived:true,archiveReason:'Retained history'})).toEqual({});
 expect(customerDraftFieldIssues({...valid(),archiveReason:'Unexpected reason'}).archiveReason).toBeTruthy();
 expect(()=>parseCustomerDraft({...valid(),archiveReason:'Unexpected reason'})).toThrow();
});
