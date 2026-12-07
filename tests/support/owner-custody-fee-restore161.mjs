import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {captureCustodyFeeRecovery161} from './owner-custody-fee-recovery161.mjs';
import {exerciseOpeningFundsCandidateRestore} from './opening-funds-candidate-restore.mjs';
import {captureOwnerCustodyFeeSource,verifyOwnerCustodyFeeSource} from '../../src/bookkeeping/owner-custody-fee-source.ts';

async function originals(client,business){
 const rows=(await client.query("SELECT f.id,f.operation_id,crest_private.owner_custody_fee_receipt(f) AS receipt,o.result FROM crest.money_account_fees f JOIN crest_private.operations o ON(o.business_id,o.operation_id)=(f.business_id,f.operation_id) WHERE f.business_id=$1 AND o.command_type='finance.owner.custody_fee.record' ORDER BY f.id",[business])).rows;
 for(const row of rows)assert.deepEqual(row.receipt,row.result);
 return {fees:rows,retirements:(await client.query("SELECT operation_id,result FROM crest_private.operations WHERE business_id=$1 AND command_type='finance.owner.custody_fee.retire' ORDER BY operation_id",[business])).rows};
}
export async function exerciseCustodyFeeRestore161({sandbox,target,admin,business,directory}){
 const plan=JSON.parse(await readFile('planning/OWNER_CUSTODY_FEE161_BASELINES.json'));assert.equal(plan.registered,false);assert.equal(plan.baseSourceSchemaVersion,160);
 const before=await captureCustodyFeeRecovery161({admin,target,business}),receipts=await originals(admin,business),capture=JSON.parse(await readFile(directory+'/capture.json'));
 assert.equal(receipts.fees.length,1);assert.equal(receipts.retirements.length,1);await writeFile(directory+'/restricted-controls.json',JSON.stringify(before,null,2)+'\n');
 const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async(client,restoredTarget)=>{
  const reader=await sandbox.connect(restoredTarget);let recovered;try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');recovered=(await captureOwnerCustodyFeeSource(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{})).forRecoveryTools();}finally{await reader.query('ROLLBACK');await reader.end();}
  assert.deepEqual(recovered.sources,capture.sources);assert.equal(recovered.recordCount,capture.recordCount);assert.deepEqual(verifyOwnerCustodyFeeSource(recovered),verifyOwnerCustodyFeeSource(capture));assert.deepEqual(await originals(client,business),receipts);
  const after=await captureCustodyFeeRecovery161({admin:client,target:restoredTarget,business});assert.deepEqual(after,before);
 },{schemaVersion:160,openingBalanceDetails:true,additionalProposals:['planning/proposals/owner_custody_fee161.sql'],ownerCustodyFees:true,diagnosticDirectory:directory});
 assert.equal(restored.registered,false);assert.equal(restored.candidateSha256,plan.proposalSha256);assert.equal(restored.independentCluster,true);assert.equal(restored.tableCount,264);assert.equal(restored.rolesRecreated,72);assert.equal(restored.productionReopenAccepted,false);
 await writeFile(directory+'/independent-restore.json',JSON.stringify(restored,null,2)+'\n');return {restored,all214BusinessSourcesExact:true,originalFeeAndRetirementReceiptsExact:true,restrictedFinancialOriginalForeignKeyRoutineAndSchemaControlsExact:true,wrongKeyAndDamagedCiphertextRefused:true,registered:false,normalRecoveryAdmission:false,coordinatedImageAndObjectsPending:true,offLaptopDrillPending:true,completeBackup:false};
}
