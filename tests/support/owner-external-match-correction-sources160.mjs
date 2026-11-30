import {exerciseRegisteredExternalMatch160} from './owner-external-match-registered160.mjs';
import {exerciseExternalMatchCorrectionFormats160} from './owner-external-match-correction-formats160.mjs';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {captureOwnerExternalMatchCorrectionSource} from '../../src/bookkeeping/owner-external-match-correction-source.ts';
import {verifyOwnerExternalMatchCorrectionIntegrity} from '../../src/bookkeeping/owner-external-match-correction-integrity.ts';
import {verifyOwnerExternalMatchRecoveryConsistency} from '../../src/bookkeeping/owner-external-match-recovery-consistency.ts';
import {resign} from './owner-external-match-integrity159.mjs';
import {exerciseExternalMatchCorrectionRestore160} from './owner-external-match-correction-restore160.mjs';
export async function exerciseExternalMatchCorrectionSources160({sandbox,target,admin,business,registered=false}){
 const reader=await sandbox.connect(target);let capture,envelope;
 await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 try{envelope=await captureOwnerExternalMatchCorrectionSource(business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});capture=envelope.forRecoveryTools();}finally{await reader.query('ROLLBACK');await reader.end();}
 const proof=verifyOwnerExternalMatchCorrectionIntegrity(capture);assert.equal(proof.correctionVersionMatches,3);assert.equal(proof.legacyMatches,1);assert.equal(proof.legacyClaimsCorrectedAtSave,1);assert.equal(proof.affectedActiveMatches,0);assert.equal(proof.correctedMovements,3);assert.equal(proof.correctedCents,'6');assert.throws(()=>verifyOwnerExternalMatchRecoveryConsistency({...capture,profile:'crest.owner-external-match-business-candidate.v1'}));
 const actions=value=>value.sources.find(row=>row.source==='crest.owner_external_match_actions').rows,operations=value=>value.sources.find(row=>row.source==='crest_private.operations').rows;
 const newest=actions(capture).filter(row=>row.action_kind==='match').sort((a,b)=>BigInt(a.sequence)<BigInt(b.sequence)?-1:1).at(-1).id;
 const changed=structuredClone(capture),action=actions(changed).find(row=>row.id===newest),body=JSON.parse(action.body);body.slices[0].componentOffsetCents=body.slices[0].componentOffsetCents==='0'?'1':'0';action.body=JSON.stringify(body);resign(changed,action);
 // The old interval-only proof still accepts the re-signed edit. The new replay
 // must reject the corrected portion using the retained financial source rows.
 verifyOwnerExternalMatchRecoveryConsistency({...changed,profile:'crest.owner-external-match-business-candidate.v1'},{allowCorrectionCommands:true});assert.throws(()=>verifyOwnerExternalMatchCorrectionIntegrity(changed));
 const unknown=structuredClone(capture),op=operations(unknown).find(row=>row.operation_id===action.operation_id);op.schema_version='3';resign(unknown,actions(unknown).find(row=>row.id===newest));assert.throws(()=>verifyOwnerExternalMatchCorrectionIntegrity(unknown));
 const directory='.local/owner-matching-correction-sources160-'+randomUUID();await mkdir(directory);await writeFile(directory+'/capture.json',JSON.stringify(capture)+'\n');const formats=await exerciseExternalMatchCorrectionFormats160({sandbox,target,admin,business,envelope,capture,directory});const normal=registered?await exerciseRegisteredExternalMatch160({sandbox,target,admin,business,directory,expectedCapture:capture}):null;const restore=await exerciseExternalMatchCorrectionRestore160({sandbox,target,admin,business,capture,directory,registered});await writeFile(directory+'/result.json',JSON.stringify({proof,resignedCorrectedRangeRefused:true,unknownCommandVersionRefused:true,olderVerifierRefusesNewCommands:true,normal160Export:registered,normal,formats,restore},null,2)+'\n');return {directory,proof,resignedCorrectedRangeRefused:true,unknownCommandVersionRefused:true,olderVerifierRefusesNewCommands:true,normal,formats,restore};
}
