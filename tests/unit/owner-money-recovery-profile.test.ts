import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {ownerMoneyPrivateCandidateCatalog as catalog,ownerMoneyPrivateCandidateProposals as proposals} from '../../src/tooling/owner-money-catalog';
import {ownerOpeningPrivateCandidateCatalog,ownerOpeningPrivateCandidateProposals} from '../../src/tooling/owner-opening-catalog';
import {verifiedOwnerMoneyPrivateCapture} from '../../src/tooling/owner-money-private-source';
import {verifiedOwnerMoneyRestoredComparison} from '../../src/tooling/owner-money-restored-comparison';
import {verifiedOwnerMoneyPreparedObjects} from '../../src/tooling/owner-custody-object-restore';
import {verifiedOwnerMoneyRetainedArchive} from '../../src/tooling/recovery-retained-archive';
it('pins all23 exact proposal bytes while retaining the frozen20 identity',async()=>{
 expect(proposals).toHaveLength(23);expect(proposals.slice(0,20)).toEqual(ownerOpeningPrivateCandidateProposals);expect(ownerOpeningPrivateCandidateProposals).toHaveLength(20);
 for(const row of proposals)expect(createHash('sha256').update(await readFile(row.file)).digest('hex')).toBe(row.sha256);
 expect(createHash('sha256').update(JSON.stringify(proposals)).digest('hex')).toBe(catalog.cohortDefinitionSha256);
 expect(catalog.routineCount).toBe(1643);expect(ownerOpeningPrivateCandidateCatalog.routineCount).toBe(1634);expect(catalog.profile).not.toBe(ownerOpeningPrivateCandidateCatalog.profile);
 expect(catalog.registered).toBe(false);
});
it('rejects copied inspection data as capture, comparison, file or archive authority',()=>{
 for(const verify of [verifiedOwnerMoneyPrivateCapture,verifiedOwnerMoneyRestoredComparison,verifiedOwnerMoneyPreparedObjects,verifiedOwnerMoneyRetainedArchive])for(const forged of [{},{profile:catalog.profile,catalog,forRecoveryTools:()=>({catalog})}])expect(()=>verify(forged)).toThrow();
});

