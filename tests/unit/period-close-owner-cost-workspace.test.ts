import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {parsePeriodCloseOwnerWorkspace} from '../../src/bookkeeping/period-close-owner-workspace-contract';
const original=JSON.parse(readFileSync('tests/fixtures/period-close167/synthetic-owner-cost-workspace.json','utf8'));
const parse=(value:unknown)=>parsePeriodCloseOwnerWorkspace(value,original.businessId,original.requestedOn,true,'actualReturn',true);
it('accepts the serialized real test-database closing response with all unfinished costs',()=>{const view=parse(original);expect(view.state).toBe('review');if(view.state==='review'){expect(view.costs?.pendingExpenses).toHaveLength(1);expect(view.costs?.pendingBills).toHaveLength(1);expect(view.lockAuthorized).toBe(false);}});
it('requires the negotiated cost section rather than silently accepting an older incomplete response',()=>{const {costs,...without}=original;void costs;expect(()=>parse(without)).toThrow();});
it('refuses an omitted known expense and a cost inventory from another period generation',()=>{const without=structuredClone(original);const expenseId=without.costs.expenseRevisions[0].expenseId;without.review.basis.exceptions=without.review.basis.exceptions.filter((row:{evidence:{reference:string}})=>row.evidence.reference!=='Retained expense '+expenseId);expect(()=>parse(without)).toThrow();const stale=structuredClone(original);stale.costs.periodGeneration=String(BigInt(stale.costs.periodGeneration)+2n);expect(()=>parse(stale)).toThrow();});
