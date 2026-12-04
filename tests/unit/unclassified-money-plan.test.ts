import {expect,it} from 'vitest';
import {prepareUnclassifiedMoney as prepare} from '../../src/bookkeeping/unclassified-money-plan';
import {fixture,id} from '../support/unclassified-money-fixture';
type Fixture=ReturnType<typeof fixture>;
it.each(['outflow','inflow'] as const)('keeps %s uncertain, balanced and separate from verified profit',kind=>{
 const f=fixture(kind),p=prepare(f.input,f.context),out=kind==='outflow';expect(p.template).toBe(out?'P33':'P35');expect(p.journal).toEqual([{accountId:f.context.clearingMapping.accountId,role:f.context.clearingMapping.purpose,debitCents:out?'1000':'0',creditCents:out?'0':'1000'},{accountId:f.context.channel.channel.accountId,role:'actual_money',debitCents:out?'0':'1000',creditCents:out?'1000':'0'}]);expect(p.moneyMovements).toEqual([{accountId:f.context.channel.channel.accountId,signedCents:out?'-1000':'1000'}]);expect(p.classificationResolved).toBe(false);expect(p.cleanCloseEligible).toBe(false);expect(p.postingAuthorized).toBe(false);expect(p.completeBooks).toBe(false);expect(p.fundingOrigin).toEqual(out?null:{originId:f.input.reference.fundingOriginId,kind:'unidentified_inflow',rootCents:'1000',heldCents:'1000'});expect(Object.isFrozen(p.externalEvidence.identity)).toBe(true);expect(p.planSha256).toMatch(/^[a-f0-9]{64}$/);
});
it('refuses duplicate transaction identities across economic families and reused envelopes',()=>{
 const f=fixture(),entry={businessId:f.input.businessId,providerNamespace:f.context.channel.channel.providerNamespace,accountId:f.context.channel.channel.accountId,envelopeId:id(),identity:{...f.input.externalEvidence.identity}};f.context.externalEvidence=[entry];expect(()=>prepare(f.input,f.context)).toThrow();entry.identity.id='Txn-Bb02';expect(prepare(f.input,f.context).cents).toBe('1000');entry.envelopeId=f.input.externalEvidence.envelopeId;expect(()=>prepare(f.input,f.context)).toThrow();
});
it('preserves provider identity case and exact account/namespace boundaries',()=>{
 const f=fixture();f.context.externalEvidence=[{businessId:f.input.businessId,providerNamespace:f.context.channel.channel.providerNamespace,accountId:f.context.channel.channel.accountId,envelopeId:id(),identity:{namespace:'BankTransaction',id:'Txn-aa01'}}];expect(prepare(f.input,f.context).externalEvidence.identity.id).toBe('Txn-Aa01');f.input.externalEvidence.identity.id='Txn-aa01';expect(()=>prepare(f.input,f.context)).toThrow();
});
it('requires actual confirmed money, explicit owner evidence and an assigned resolution task',()=>{
 const edits:((f:Fixture)=>void)[]=[f=>{f.input.cents='0';},f=>{f.input.externalEvidence.signedCents='1000';},f=>{f.input.externalEvidence.providerStatus='pending';},f=>{f.input.externalEvidence.confirmedOn='2026-01-14';},f=>{f.input.externalEvidence.evidence.sha256='';},f=>{f.input.externalEvidence.rawReference='';},f=>{f.input.approval.actorId=id();},f=>{f.input.approval.evidence.reference='';},f=>{f.input.resolutionTask.assignedActorId=id();},f=>{f.input.resolutionTask.reason='';},f=>{f.input.reason='';},f=>{f.input.reference.fundingOriginId=id();}];
 for(const edit of edits){const f=fixture();edit(f);expect(()=>prepare(f.input,f.context)).toThrow();}
 const incoming=fixture('inflow');incoming.input.reference.fundingOriginId=null;expect(()=>prepare(incoming.input,incoming.context)).toThrow();
});
it('refuses stale authority, locked periods, wrong controls, arbitrary postings and mixed personal accounts',()=>{
 const edits:((f:Fixture)=>void)[]=[f=>{f.context.recoveryEpoch=id();},f=>{f.context.sourceSha256='c'.repeat(64);},f=>{f.context.businessOn='2026-01-14';},f=>{f.context.period.state='locked';},f=>{f.context.period.generation='1';},f=>{f.context.channel.channel.active=false;},f=>{f.context.channel.channel.ownershipScope='mixed_personal';},f=>{f.context.channel.effectiveUntil=f.input.actualOn;},f=>{f.input.channel.version='2';},f=>{f.context.clearingMapping.controlKind='ar';},f=>{f.context.clearingMapping.accountCode='1200';},f=>{f.context.clearingMapping.effectiveUntil=f.input.actualOn;},f=>{Object.assign(f.input,{journal:[]});}];
 for(const edit of edits){const f=fixture();edit(f);expect(()=>prepare(f.input,f.context)).toThrow();}
});
it('retains int64 cent precision and detaches the prepared review from later caller edits',()=>{
 const f=fixture('inflow');f.input.cents='9223372036854775807';f.input.externalEvidence.signedCents=f.input.cents;const p=prepare(f.input,f.context);expect(p.fundingOrigin?.rootCents).toBe(f.input.cents);f.input.externalEvidence.identity.id='Changed';f.input.resolutionTask.reason='Changed';expect(p.externalEvidence.identity.id).toBe('Txn-Aa01');expect(p.resolutionTask.reason).not.toBe('Changed');
});
