import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import pg from 'pg';
import {it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {ownerFundingPrivateCandidateCatalog as catalog,ownerFundingPrivateCandidateProposals as proposals} from '../../src/tooling/owner-funding-catalog.ts';
import {ownerCustodyPrivateCandidateCatalog as old,ownerCustodyPrivateCandidateProposals as oldProposals} from '../../src/tooling/owner-custody-catalog.ts';
import {captureOwnerFundingPrivateCandidate,verifiedOwnerFundingPrivateCapture} from '../../src/tooling/owner-funding-private-source.ts';
it('binds the independently restored expanded cohort to all13 exact proposal files',async()=>{
 expect(proposals).toHaveLength(13);expect(proposals.slice(0,8)).toEqual(oldProposals);expect(catalog.sourceCount).toBe(230);expect(old.sourceCount).toBe(227);expect(catalog.registered).toBe(false);
 for(const row of proposals)expect(createHash('sha256').update(await readFile(row.file)).digest('hex')).toBe(row.sha256);
 const definition={baseMigrationRegistrySha256:catalog.baseMigrationRegistrySha256,baseMigrationSha256:catalog.baseMigrationSha256,proposals};
 expect(createHash('sha256').update(JSON.stringify(definition)).digest('hex')).toBe(catalog.cohortDefinitionSha256);
 expect(catalog.routineSha256).not.toBe(old.routineSha256);expect(catalog.schemaSha256).not.toBe(old.schemaSha256);
});
it('refuses unbound migrations before querying and closes the transferred backup connection',async()=>{
 const client=new pg.Client(),query=vi.spyOn(client,'query'),end=vi.spyOn(client,'end');
 await expect(captureOwnerFundingPrivateCandidate({client,leaseBusinessId:'10000000-0000-4000-8000-000000000001',migrations:[]},new AbortController().signal)).rejects.toThrow('FUNDING_PINNED_PRIVATE_SOURCE_REQUIRED');
 expect(query).not.toHaveBeenCalled();expect(end).toHaveBeenCalled();expect(()=>verifiedOwnerFundingPrivateCapture({forRecoveryTools:()=>catalog})).toThrow();
});
