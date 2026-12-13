import {randomUUID} from 'node:crypto';
import {expect,it} from 'vitest';
import {reconciliationWorkspaceFixture} from '../fixtures/reconciliation';
import {parseReconciliationStatements,parseReconciliationWorkspace} from '../../src/bookkeeping/reconciliation-workspace-contract';
it('keeps the directory recorded receipt separate from checked selected current status',()=>{
 const f=reconciliationWorkspaceFixture();expect(parseReconciliationStatements(f.directory,f.businessId,null)).toEqual(f.directory);expect(parseReconciliationWorkspace(f.workspace,f.businessId,f.statementId)).toEqual(f.workspace);
 const workspace={...f.workspace,accountGeneration:'1',draft:{schemaVersion:2,businessId:f.businessId,statementId:f.statementId,revision:'1',operationId:randomUUID(),recordedBy:f.actorId,recordedAt:f.receipt.approvedAt,state:'draft',reason:'Reviewed unchanged statement',allocations:[],movementFromOn:'2026-06-01'},current:{state:'current',receipt:f.receipt,currentPlanSha256:f.receipt.planSha256},history:[f.receipt],savedReview:{openingAllocations:[],timingEvidence:[]}};
 expect(parseReconciliationWorkspace(workspace,f.businessId,f.statementId).state).toBe('loaded');
});
it('checks remaining row and actual ordinary source capacity against the saved draft',()=>{
 const f=reconciliationWorkspaceFixture(),rowId=randomUUID(),movementId=randomUUID();
 const allocations=[{statementRowId:rowId,movementId,signedCents:'60'}],workspace={...f.workspace,statement:{...f.workspace.statement,closingCents:'10100',rowCount:1},draft:{schemaVersion:2,businessId:f.businessId,statementId:f.statementId,revision:'1',operationId:randomUUID(),recordedBy:f.actorId,recordedAt:f.receipt.approvedAt,state:'draft',reason:'Reviewed partial match',allocations,movementFromOn:'2026-06-01'},rows:[{id:rowId,statementOn:'2026-06-03',signedCents:'100',matchedCents:'60',remainingCents:'40'}],sources:[{kind:'movement',movementId,eventId:randomUUID(),template:'P03',effectiveOn:'2026-06-02',cents:'100',matchedCents:'60',remainingCents:'40',reference:'TX-1',label:'Customer payment'}]};
 expect(parseReconciliationWorkspace(workspace,f.businessId,f.statementId).state).toBe('loaded');
 expect(()=>parseReconciliationWorkspace({...workspace,sources:workspace.sources.map(row=>({...row,remainingCents:'41'}))},f.businessId,f.statementId)).toThrow();
 expect(()=>parseReconciliationWorkspace({...workspace,rows:workspace.rows.map(row=>({...row,matchedCents:'59'}))},f.businessId,f.statementId)).toThrow();
});
it('retains a stale predecessor visibly blocked and exposes no actionable sources',()=>{
 const f=reconciliationWorkspaceFixture(),workspace={...f.workspace,statement:{...f.workspace.statement,startsOn:'2026-06-07',endsOn:'2026-06-10'},accountGeneration:'1',preparation:{state:'ancestor_review_required',previous:{...f.receipt,statementId:randomUUID()},previousThroughOn:'2026-06-06',previousClosingCents:'10000'},ordinaryMatchesSupported:false};
 expect(parseReconciliationWorkspace(workspace,f.businessId,f.statementId).state).toBe('loaded');
 expect(()=>parseReconciliationWorkspace({...workspace,ordinaryMatchesSupported:true},f.businessId,f.statementId)).toThrow();
});
it.each(['foreign','wrong-count','wrong-statement-total','unknown-field','false-approval','false-page'])('refuses inconsistent %s workspace data',fault=>{
 const f=reconciliationWorkspaceFixture();let workspace:unknown=f.workspace;
 if(fault==='foreign')workspace={...f.workspace,businessId:randomUUID()};
 if(fault==='wrong-count')workspace={...f.workspace,statement:{...f.workspace.statement,rowCount:1}};
 if(fault==='wrong-statement-total')workspace={...f.workspace,statement:{...f.workspace.statement,closingCents:'10001'}};
 if(fault==='unknown-field')workspace={...f.workspace,extra:true};
 if(fault==='false-approval')workspace={...f.workspace,current:{state:'current',receipt:f.receipt,currentPlanSha256:f.receipt.planSha256}};
 if(fault==='false-page')workspace={...f.workspace,historyHasMore:true};
 expect(()=>parseReconciliationWorkspace(workspace,f.businessId,f.statementId)).toThrow();
});
it('refuses a repeated directory cursor and undeclared truncation',()=>{
 const f=reconciliationWorkspaceFixture();expect(()=>parseReconciliationStatements({...f.directory,afterStatementId:f.statementId},f.businessId,f.statementId)).toThrow();expect(()=>parseReconciliationStatements({...f.directory,hasMore:true},f.businessId,null)).toThrow();
});
