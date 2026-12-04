import {it,expect} from 'vitest';
import {randomUUID,createHash} from 'node:crypto';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb';
import {verifyUnclassifiedResolutionChain as verify} from '../../src/tooling/recovery-unclassified-resolution-history';

const hash=(value:unknown)=>createHash('sha256').update(postgresJsonb(value)).digest('hex');
function fixture(){
 const root={profile:'crest.unclassified-resolution-root.v1',businessId:randomUUID(),itemId:randomUUID(),originalCents:'100',actualOn:'2026-01-01',originalEventId:randomUUID(),originalOperationId:randomUUID(),originalGroupSequence:'1',originalCaptureSha256:'a'.repeat(64),clearingMappingId:randomUUID()};
 const entry={id:randomUUID(),businessId:root.businessId,itemId:root.itemId,operationId:randomUUID(),eventId:randomUUID(),groupSequence:'2',eventSequence:1,componentSequence:1,action:'classify',cause:'ordinary_expense',cents:'60',effectiveOn:'2026-01-02',economicOn:'2026-01-01',reversesId:null,originalSourceSha256:null,sourceSha256:'b'.repeat(64),moneyEvidence:null};
 const prior=hash(root),rows=[{entry,revision:'1',previous_revision:null as string|null,unresolved_after:'40',previous_history_sha256:prior,history_sha256:hash(['crest.unclassified-resolution-chain.v1',prior,entry])}];
 return {root,rows};
}
it('checks the retained root, chain and remaining cents without granting posting or full financial proof',()=>{
 const {root,rows}=fixture(),proof=verify(root,'2026-01-31',rows);expect(proof.classifiedCents).toBe('60');expect(proof.unresolvedCents).toBe('40');expect(proof.revision).toBe('1');expect(proof.financialHistoryVerified).toBe(false);expect(proof.completeBackup).toBe(false);
 expect(verify(root,'2026-01-31',[]).unresolvedCents).toBe('100');
});
it('rejects changed retained hashes, predecessor revision and saved remaining amount',()=>{
 for(const patch of [{revision:'2'},{previous_revision:'0'},{unresolved_after:'41'},{previous_history_sha256:'c'.repeat(64)},{history_sha256:'d'.repeat(64)}]){const {root,rows}=fixture();Object.assign(rows[0]!,patch);expect(()=>verify(root,'2026-01-31',rows)).toThrow();}
});
it('binds the entire root material instead of trusting a supplied root hash',()=>{
 for(const field of ['originalEventId','originalOperationId','clearingMappingId']as const){const {root,rows}=fixture();root[field]=randomUUID();expect(()=>verify(root,'2026-01-31',rows)).toThrow();}
 const {root,rows}=fixture();root.originalCaptureSha256='c'.repeat(64);expect(()=>verify(root,'2026-01-31',rows)).toThrow();
});
it('refuses missing/repeated entries, future dates and causes without implemented posting branches',()=>{
 const {root,rows}=fixture();expect(()=>verify(root,'2026-01-31',[rows[0]!,rows[0]!])).toThrow();expect(()=>verify(root,'2026-01-01',rows)).toThrow();
 for(const cause of ['debt_principal','tax_payable_settlement']){const copy=structuredClone(rows);copy[0]!.entry.cause=cause;copy[0]!.history_sha256=hash(['crest.unclassified-resolution-chain.v1',copy[0]!.previous_history_sha256,copy[0]!.entry]);expect(()=>verify(root,'2026-01-31',copy)).toThrow();}
});
