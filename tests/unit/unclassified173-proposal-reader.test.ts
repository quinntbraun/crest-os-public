import {afterEach,expect,it,vi} from 'vitest';
import {currentUnclassified173Rehearsal,unclassified173ProposalReader} from '../support/unclassified173-proposal-reader.mjs';

afterEach(()=>vi.unstubAllEnvs());
it('keeps the forward mode explicit and confined to the test environment',()=>{
 vi.stubEnv('CREST_TEST_UNCLASSIFIED_CURRENT',undefined);expect(currentUnclassified173Rehearsal()).toBe(false);
 vi.stubEnv('CREST_TEST_UNCLASSIFIED_CURRENT','other');expect(()=>currentUnclassified173Rehearsal()).toThrow();
 vi.stubEnv('CREST_TEST_UNCLASSIFIED_CURRENT','173');vi.stubEnv('CREST_ENV','production');expect(()=>currentUnclassified173Rehearsal()).toThrow();
 vi.stubEnv('CREST_ENV','test');expect(currentUnclassified173Rehearsal()).toBe(true);
});
it('adapts only declared immutable proposal parts and preserves unrelated fixture reads',async()=>{
 const original=vi.fn(async()=>Buffer.from('fixture')),read=unclassified173ProposalReader(original);
 expect(await read('synthetic-fixture.json',undefined)).toEqual(Buffer.from('fixture'));expect(original).toHaveBeenCalledOnce();
 const source=await read(new URL('../../planning/proposals/unclassified_money_source.sql',import.meta.url),'utf8');expect(source).toContain('schema_migrations)<>172');expect(source).not.toContain('schema_migrations)<>167');
 await expect(read(new URL('../../planning/proposals/unreviewed.sql',import.meta.url),'utf8')).rejects.toThrow('UNCLASSIFIED173_DECLARED_PROPOSAL_REQUIRED');
 expect(original).toHaveBeenCalledOnce();
});
