import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {captureHeldOwnerCandidateSource} from '../../src/bookkeeping/held-owner-source.ts';
import {verifyPeriodClosingWorkflowHistory} from '../../src/bookkeeping/period-closing-workflow-history.ts';
import {verifyPeriodClosingBalanceHistory} from '../../src/bookkeeping/period-closing-balance-history.ts';
import {verifyPeriodClosingRefundHistory} from '../../src/bookkeeping/period-closing-refund-history.ts';
import {verifyPeriodClosingReconciliationHistory} from '../../src/bookkeeping/period-closing-reconciliation-history.ts';
import {verifyPeriodClosingStatementPlanHistory} from '../../src/bookkeeping/period-closing-statement-plan-history.ts';
import {verifyPeriodClosingClassificationHistory} from '../../src/bookkeeping/period-closing-classification-history.ts';
import {verifyPeriodClosingOwnerHistory} from '../../src/bookkeeping/period-closing-owner-history.ts';
import {verifyPeriodClosingCustodyStatusHistory} from '../../src/bookkeeping/period-closing-custody-status-history.ts';
import {verifyPeriodClosingSetupHistory} from '../../src/bookkeeping/period-closing-setup-history.ts';
import {verifyPeriodClosingComponentFingerprints} from '../../src/bookkeeping/period-closing-component-fingerprints.ts';
import {verifyPeriodClosingCustodyOriginalHistory} from '../../src/bookkeeping/period-closing-custody-original-history.ts';
export async function exerciseRetainedWorkflow168({sandbox,target,owner,wire,directory}){
 const reader=await sandbox.connect(target);
 try{
  await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');const envelope=await captureHeldOwnerCandidateSource('closing',owner.business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{}),capture=envelope.forRecoveryTools(),operations=new Map(capture.sources.find(s=>s.source==='crest_private.operations').rows.map(r=>[r.operation_id,r]));
  // Synthetic business rows only: cache privately for bounded offline diagnosis,
  // never provider/session credentials or raw database error output.
  await writeFile(directory+'/retained-close-source-basis.synthetic.json',JSON.stringify({capture,wire})+'\n');
  const proof=verifyPeriodClosingWorkflowHistory(capture,wire.snapshot,wire.observedAt,operations);assert(proof.historicalJobHeads>0);assert(proof.historicalInvoices>0);
  const balance=verifyPeriodClosingBalanceHistory(capture,wire.snapshot,wire.observedAt,operations);assert(balance.postedEvents>0);assert(balance.journalLines>0);
  const refund=verifyPeriodClosingRefundHistory(capture,wire.snapshot,wire.observedAt,operations);
  const reconciliation=verifyPeriodClosingReconciliationHistory(capture,wire.snapshot,wire.observedAt,operations);
  const statementPlans=verifyPeriodClosingStatementPlanHistory(capture,wire.snapshot,wire.observedAt,operations);
  const classifications=verifyPeriodClosingClassificationHistory(capture,wire.snapshot,wire.observedAt,operations);
  const ownerHistory=verifyPeriodClosingOwnerHistory(capture,wire.snapshot,wire.observedAt,operations);
  const custodyStatus=verifyPeriodClosingCustodyStatusHistory(capture,wire.snapshot,wire.observedAt,operations);
  const setupHistory=verifyPeriodClosingSetupHistory(capture,wire.snapshot,wire.observedAt,owner.epoch,operations);
  const componentFingerprints=verifyPeriodClosingComponentFingerprints(wire.snapshot);
  const originalCustodyHistory=verifyPeriodClosingCustodyOriginalHistory(capture,operations);
  return {...proof,balance,refund,reconciliation,statementPlans,classifications,ownerHistory,custodyStatus,setupHistory,componentFingerprints,originalCustodyHistory,actualSqlCollectorComparedToRetainedHistory:true,normalRuntimeAdmission:false,realUseReady:false};
 // eslint-disable-next-line preserve-caught-error -- Raw source rows and identifiers must remain private.
 }catch(error){const sourceFrames=[...String(error.stack??'').matchAll(/[\\/]([a-z][a-z0-9-]+)\.ts:(\d+):/g)].map(m=>({module:m[1],line:Number(m[2])}));console.log(JSON.stringify({retainedWorkflowStage:'captureOrVerify',sourceFrames}));throw Error('RETAINED_WORKFLOW168_REQUIRED',{cause:{sourceFrames}});}finally{await reader.query('ROLLBACK').catch(()=>{});await reader.end();}
}
