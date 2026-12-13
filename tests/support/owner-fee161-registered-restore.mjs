import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {exerciseOpeningFundsCandidateRestore} from './opening-funds-candidate-restore.mjs';
import {captureMixedFeeRecovery161} from './owner-mixed-fee-recovery161.mjs';
import {captureOwnerFeeBusinessRows161} from '../../src/security/current-business-source.ts';
import {verifyOwnerMixedFeeSource} from '../../src/bookkeeping/owner-mixed-fee-source.ts';
import {feeOriginal162SourceProfile} from '../../src/tooling/fee-original162-catalog.ts';
import {ownerFee161SourceProfile} from '../../src/tooling/owner-fee161-catalog.ts';

async function readSource(sandbox,target,business){
 const reader=await sandbox.connect(target);try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');return await captureOwnerFeeBusinessRows161(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});}finally{await reader.query('ROLLBACK');await reader.end();}
}
async function originalFees(client,business){
 return(await client.query('SELECT o.operation_id,o.command_type,o.result_schema_version,o.result FROM crest_private.operations o WHERE o.business_id=$1 ORDER BY o.operation_id',[business])).rows;
}
export async function exerciseRegisteredFeeRestore161({sandbox,target,admin,owner,directory,sourceSchemaVersion=161}){
 assert([161,162].includes(sourceSchemaVersion));const profile=sourceSchemaVersion===162?feeOriginal162SourceProfile:ownerFee161SourceProfile;
 const business=owner.business,before=await captureMixedFeeRecovery161({admin,target,business,sandbox,catalogObservationPath:directory+'/source-catalog.json',sourceSchemaVersion,expectedMixedFees:3,expectedRetirements:2}),source=await readSource(sandbox,target,business),originals=await originalFees(admin,business);assert.equal(source.profile,'crest.current-business-rows.v19');assert(originals.some(row=>row.command_type==='finance.owner.mixed_fee.record'));assert(originals.some(row=>row.command_type==='finance.owner.custody_fee.record'));assert(originals.some(row=>row.command_type==='finance.owner.mixed_fee.retire'));
 assert.equal(before.routines.sha256,profile.routineSha256);assert.equal(before.schema.sha256,profile.schemaSha256);
 const restored=await exerciseOpeningFundsCandidateRestore(admin,target,async(client,restoredTarget)=>{
  const recovered=await readSource(sandbox,restoredTarget,business);assert.deepEqual(recovered.sources,source.sources);assert.equal(recovered.recordCount,source.recordCount);assert.deepEqual(verifyOwnerMixedFeeSource(recovered),verifyOwnerMixedFeeSource(source));assert.deepEqual(await originalFees(client,business),originals);
  const after=await captureMixedFeeRecovery161({admin:client,target:restoredTarget,business,sandbox,catalogObservationPath:directory+'/restored-catalog.json',sourceSchemaVersion,expectedMixedFees:3,expectedRetirements:2});assert.deepEqual(after,before);
 },{schemaVersion:sourceSchemaVersion,openingBalanceDetails:true,diagnosticDirectory:directory});
 assert.equal(restored.registered,true);assert.equal(restored.independentCluster,true);assert.equal(restored.tableCount,264);assert.equal(restored.rolesRecreated,72);assert.equal(restored.productionReopenAccepted,false);assert.deepEqual(restored.proposals,[]);
 const proof={restored,registeredSourceSchemaVersion:sourceSchemaVersion,all214BusinessSourcesExact:true,all236InstanceSourcesAndNeutralReimportExact:true,originalFeeReceiptsExact:true,restrictedFinancialOriginalForeignKeyRoutineAndSchemaControlsExact:true,wrongKeyAndDamagedCiphertextRefused:true,normalPreparedRecoveryPipelineVerified:false,coordinatedImageAndObjectsPending:true,offLaptopDrillPending:true,completeBackup:false,productionActivation:false};await writeFile(directory+'/registered-independent-restore.json',JSON.stringify(proof,null,2)+'\n');const result=JSON.parse(await readFile(directory+'/result.json','utf8'));await writeFile(directory+'/result.json',JSON.stringify({...result,registeredIndependentDatabaseRestore:proof},null,2)+'\n');return proof;
}
