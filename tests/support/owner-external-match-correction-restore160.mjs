import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {exerciseOpeningFundsCandidateRestore} from './opening-funds-candidate-restore.mjs';
import {captureExternalMatchCorrectionControls160} from './owner-external-match-correction-controls160.mjs';
import {captureOwnerExternalMatchCorrectionSource} from '../../src/bookkeeping/owner-external-match-correction-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from '../../src/bookkeeping/owner-external-match-correction-integrity.ts';
async function receipts(client,business){return(await client.query('SELECT crest_private.owner_external_match_action_receipt(business_id,id) AS receipt FROM crest.owner_external_match_actions WHERE business_id=$1 ORDER BY sequence',[business])).rows.map(row=>row.receipt);}
export async function exerciseExternalMatchCorrectionRestore160({sandbox,target,admin,business,capture,directory,registered=false}){
 const plan=JSON.parse(await readFile('planning/OWNER_EXTERNAL_MATCH160_CORRECTIONS.json','utf8'));assert.equal(plan.registered,false);assert.equal(plan.baseSourceSchemaVersion,159);
 const before=await captureExternalMatchCorrectionControls160({admin,target,business,registered}),originals=await receipts(admin,business);assert.equal(originals.length,8);assert.equal(before.routines.routineCount,1732);assert.equal(before.schema.objectCount,19279);
 await writeFile(directory+'/restricted-controls.json',JSON.stringify(before,null,2)+'\n');
 const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async(client,restoredTarget)=>{
  const reader=await sandbox.connect(restoredTarget);let restoredCapture;
  try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');restoredCapture=(await captureOwnerExternalMatchCorrectionSource(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{})).forRecoveryTools();}finally{await reader.query('ROLLBACK');await reader.end();}
  assert.deepEqual(restoredCapture.sources,capture.sources);assert.equal(restoredCapture.recordCount,capture.recordCount);assert.deepEqual(verifyOwnerExternalMatchCorrectionIntegrity(restoredCapture),verifyOwnerExternalMatchCorrectionIntegrity(capture));assert.deepEqual(await receipts(client,business),originals);
  const after=await captureExternalMatchCorrectionControls160({admin:client,target:restoredTarget,business,registered});assert.deepEqual(after,before);
 },{schemaVersion:registered?160:159,openingBalanceDetails:true,additionalProposals:registered?[]:[plan.file],ownerExternalMatchCorrections:!registered,diagnosticDirectory:directory});
 assert.equal(restored.registered,registered);assert.equal(restored.independentCluster,true);assert.equal(restored.productionReopenAccepted,false);await writeFile(directory+'/independent-restore.json',JSON.stringify(restored,null,2)+'\n');return {restored,sourceRowsExact:true,restrictedFinancialOriginalRoutineAndSchemaControlsExact:true,originalReceiptsExact:true,all214BusinessSourcesExact:true,wrongKeyAndDamagedCiphertextRefused:true,registered160:registered,normalRecoveryAdmission:registered,coordinatedImageAndObjectsPending:true,offLaptopDrillPending:true,completeBackup:false};
}
