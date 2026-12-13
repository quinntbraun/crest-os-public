import pg from 'pg';
import {randomUUID} from 'node:crypto';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {fenceRestoredDatabase,fenceOwnerCustodyCandidateDatabase} from '../../src/tooling/recovery-restored-fence.ts';
import {compareOwnerCustodyRestoredDatabase} from '../../src/tooling/owner-custody-restored-comparison.ts';
import {recoveryFinanceProofMatches} from '../../src/tooling/recovery-restored-finance.ts';
import {fenceOwnerFundingCandidateDatabase} from '../../src/tooling/recovery-restored-fence.ts';
import {compareOwnerFundingRestoredDatabase} from '../../src/tooling/owner-funding-restored-comparison.ts';

it('refuses plausible copied financial/data proofs before any privileged query or journal dispatch',async()=>{
 const client=new pg.Client(),catalogClient=new pg.Client(),query=vi.spyOn(client,'query'),catalogQuery=vi.spyOn(catalogClient,'query'),recordIntent=vi.fn(),recordCommitted=vi.fn();
 const comparison={forRecoveryTools:()=>({exactTableContentsVerified:true})},financialProof={forRecoveryTools:()=>({canonicalPostingRulesVerified:true})};
 expect(recoveryFinanceProofMatches(financialProof,comparison)).toBe(false);
 await expect(fenceRestoredDatabase({client,catalogClient,comparison,financialProof,incidentId:randomUUID(),operationId:randomUUID(),journal:{recordIntent,recordCommitted}},new AbortController().signal)).rejects.toMatchObject({message:'RECOVERY_RESTORED_FENCE_REVIEW_REQUIRED',stage:'proof'});
 expect(query).not.toHaveBeenCalled();expect(catalogQuery).not.toHaveBeenCalled();expect(recordIntent).not.toHaveBeenCalled();expect(recordCommitted).not.toHaveBeenCalled();
});

it('pre-dispatch cancellation closes both transferred connections without touching data',async()=>{
 const client=new pg.Client(),catalogClient=new pg.Client(),query=vi.spyOn(client,'query'),end=vi.spyOn(client,'end'),catalogEnd=vi.spyOn(catalogClient,'end'),controller=new AbortController();controller.abort();
 await expect(fenceRestoredDatabase({client,catalogClient,comparison:null,financialProof:null,incidentId:randomUUID(),operationId:randomUUID(),journal:{recordIntent:vi.fn(),recordCommitted:vi.fn()}},controller.signal)).rejects.toMatchObject({stage:'proof'});
 expect(query).not.toHaveBeenCalled();expect(end).toHaveBeenCalled();expect(catalogEnd).toHaveBeenCalled();
});

it('held custody fencing refuses copied comparison evidence before privileged queries or journal writes',async()=>{
 const client=new pg.Client(),catalogClient=new pg.Client(),query=vi.spyOn(client,'query'),catalogQuery=vi.spyOn(catalogClient,'query'),recordIntent=vi.fn(),recordCommitted=vi.fn();
 const comparison={forRecoveryTools:()=>({profile:'crest.held-custody-restored-comparison.v1',allDatabaseRowsCompared:true,financialControlsCompared:true})};
 await expect(fenceOwnerCustodyCandidateDatabase({client,catalogClient,comparison,incidentId:randomUUID(),operationId:randomUUID(),journal:{recordIntent,recordCommitted}},new AbortController().signal)).rejects.toMatchObject({stage:'proof'});
 expect(query).not.toHaveBeenCalled();expect(catalogQuery).not.toHaveBeenCalled();expect(recordIntent).not.toHaveBeenCalled();expect(recordCommitted).not.toHaveBeenCalled();
});

it('held custody comparison refuses observations that did not pass the pinned live source capture',()=>{
 const source={forRecoveryTools:()=>({endpoint:'a'.repeat(64),financial:{journalBalanced:true}})},restored={forRecoveryTools:()=>({endpoint:'b'.repeat(64),financial:{journalBalanced:true}})};
 expect(()=>compareOwnerCustodyRestoredDatabase({source,restored,pointId:randomUUID()})).toThrow('CUSTODY_PRIVATE_SOURCE_REVIEW_REQUIRED');
});

it('expanded funding fencing refuses copied comparisons before queries or external journal dispatch',async()=>{
 const client=new pg.Client(),catalogClient=new pg.Client(),query=vi.spyOn(client,'query'),catalogQuery=vi.spyOn(catalogClient,'query'),recordIntent=vi.fn(),recordCommitted=vi.fn();
 const comparison={forRecoveryTools:()=>({profile:'crest.held-funding-restored-comparison.v1',allDatabaseRowsCompared:true,financialControlsCompared:true})};
 await expect(fenceOwnerFundingCandidateDatabase({client,catalogClient,comparison,incidentId:randomUUID(),operationId:randomUUID(),journal:{recordIntent,recordCommitted}},new AbortController().signal)).rejects.toMatchObject({stage:'proof'});
 expect(query).not.toHaveBeenCalled();expect(catalogQuery).not.toHaveBeenCalled();expect(recordIntent).not.toHaveBeenCalled();expect(recordCommitted).not.toHaveBeenCalled();
 expect(()=>compareOwnerFundingRestoredDatabase({source:comparison,restored:{...comparison},pointId:randomUUID()})).toThrow('FUNDING_PINNED_PRIVATE_SOURCE_REQUIRED');
});
