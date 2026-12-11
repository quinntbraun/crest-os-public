import {describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {parseOwnerExternalEvidenceContent,parseOwnerExternalEvidenceSave,reviewOwnerExternalEvidence} from '../../src/bookkeeping/owner-external-evidence-contract.ts';

const evidence={reference:'Synthetic minimized business excerpt',sha256:'a'.repeat(64)};
const allocation=(scope:'business'|'personal'|'unknown',signedCents:string)=>({id:randomUUID(),scope,signedCents,reason:'Synthetic explicitly reviewed portion',evidence});
const content=(allocations=[allocation('business','475'),allocation('personal','900')],signedCents='1375')=>({externalOn:'2026-11-01',signedCents,providerStatus:'confirmed',rawReference:'Synthetic transaction reference',evidence,reason:'Synthetic business boundary review',allocations});

describe('business-only external evidence',()=>{
 it('excludes personal money from the ledger even when the provider amount is larger',()=>{
  const review=reviewOwnerExternalEvidence(content());expect(review.totals).toEqual({businessCents:'475',excludedPersonalCents:'900',unknownCents:'0'});
  expect(review.confirmedBusinessEvidence).toBe(true);expect(review.personalLedgerEffectCents).toBe('0');
  expect(review.postingAuthorized).toBe(false);expect(review.custodyReconciled).toBe(false);expect(review.closeAuthorized).toBe(false);
 });
 it('never treats a missing allocation as a personal remainder',()=>{
  expect(()=>parseOwnerExternalEvidenceContent(content([allocation('business','475')]))).toThrow();
 });
 it('retains an investigation when unknown amounts net to zero',()=>{
  const review=reviewOwnerExternalEvidence(content([allocation('business','475'),allocation('unknown','10'),allocation('unknown','-10')],'475'));
  expect(review.totals.unknownCents).toBe('0');expect(review.investigationIds).toHaveLength(2);expect(review.ownershipReviewed).toBe(false);expect(review.confirmedBusinessEvidence).toBe(false);
 });
 it('preserves gross and fee signs and negative outflow partitions exactly',()=>{
  expect(reviewOwnerExternalEvidence(content([allocation('business','475'),allocation('business','-10')],'465')).totals.businessCents).toBe('465');
  expect(reviewOwnerExternalEvidence(content([allocation('business','-60'),allocation('personal','-40')],'-100')).totals.excludedPersonalCents).toBe('-40');
 });
 it('uses exact cents beyond JavaScript safe integers',()=>{
  const review=reviewOwnerExternalEvidence(content([allocation('business','9007199254740993'),allocation('personal','1')],'9007199254740994'));
  expect(review.totals.businessCents).toBe('9007199254740993');
 });
 it.each(['unknown','pending','failed','reversed'])('does not confirm provider status %s',providerStatus=>{
  expect(reviewOwnerExternalEvidence({...content(),providerStatus}).confirmedBusinessEvidence).toBe(false);
 });
 it('requires evidence and a reason for explicitly excluded personal amounts',()=>{
  const input=content();expect(()=>parseOwnerExternalEvidenceContent({...input,allocations:input.allocations.map(row=>row.scope==='personal'?{...row,evidence:null}:row)})).toThrow();
  expect(()=>parseOwnerExternalEvidenceContent({...input,allocations:input.allocations.map(row=>row.scope==='personal'?{...row,reason:''}:row)})).toThrow();
 });
 it('refuses duplicate partitions, noncanonical cents, overflow and personal-balance fields',()=>{
  const item=allocation('business','1');
  for(const value of [content([item,item],'2'),content([allocation('business','01')],'1'),content([allocation('business','9223372036854775808')],'9223372036854775808'),{...content(),personalClosingBalanceCents:'900'}])expect(()=>parseOwnerExternalEvidenceContent(value)).toThrow();
 });
 it('binds revision identity separately from the provider identity',()=>{
  const reference={operationId:randomUUID(),recoveryEpoch:randomUUID(),envelopeId:randomUUID(),revisionId:randomUUID()};
  const save={reference,channelId:randomUUID(),channelVersion:'1',identity:{namespace:'Provider',id:'ExactCase'},previousRevisionId:null,content:content()};
  expect(parseOwnerExternalEvidenceSave(save).identity.id).toBe('ExactCase');
  expect(()=>parseOwnerExternalEvidenceSave({...save,previousRevisionId:reference.revisionId})).toThrow();
  expect(()=>parseOwnerExternalEvidenceSave({...save,reference:{...reference,revisionId:reference.envelopeId}})).toThrow();
 });
});
