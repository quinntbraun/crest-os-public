import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {feeSourceJsonb} from '../../src/bookkeeping/fee-source-hashes.ts';
import {verifyOwnerExternalMatchRecoveryConsistency} from '../../src/bookkeeping/owner-external-match-recovery-consistency.ts';
const digest=value=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
function rows(capture,name){return capture.sources.find(source=>source.source===(name.startsWith('crest')?name:'crest.'+name)).rows;}
export function resign(capture,action){
 const op=rows(capture,'crest_private.operations').find(row=>row.operation_id===action.operation_id),body=JSON.parse(action.body),receipt={...JSON.parse(op.result),actionId:action.id,actionKind:action.action_kind,sequence:action.sequence,envelopeId:action.envelope_id,revisionId:action.revision_id,targetMatchId:action.target_match_id,body};
 op.result=JSON.stringify(receipt);op.payload_hash=digest([op.command_type,Number(op.schema_version),op.business_id,op.actor_id,op.recovery_epoch,body]);
 const audit=rows(capture,'crest_private.audit_events').find(row=>row.operation_id===action.operation_id),delta={schemaVersion:1,before:null,after:receipt},payload=JSON.parse(audit.payload);payload.delta=delta;
 audit.delta=JSON.stringify(delta);audit.hash_input=feeSourceJsonb(payload);audit.payload=audit.hash_input;audit.event_hash=createHash('sha256').update(audit.hash_input).digest('hex');
}
export function exerciseExternalMatchIntegrity159(capture){
 const proof=verifyOwnerExternalMatchRecoveryConsistency(capture);assert.equal(proof.matching.actions,29);assert.equal(proof.matching.matches,17);assert.equal(proof.matching.releases,12);assert.equal(proof.matching.retirements,2);assert.equal(proof.matching.activeMatches,5);assert.equal(proof.matching.staleActiveMatches,0);assert.equal(proof.sourceConsistencyVerified,true);assert.equal(proof.externalCoverageVerified,false);assert.equal(proof.closeAuthorized,false);
 const first=value=>rows(value,'owner_external_match_actions').find(row=>row.sequence==='1');
 const changeBody=(value,change)=>{const action=first(value),body=JSON.parse(action.body);change(body,value);action.body=JSON.stringify(body);resign(value,action);};
 const changes={
  missing_action:value=>{rows(value,'owner_external_match_actions').splice(0,1);value.recordCount--;},
  missing_column:value=>{value.sources.find(source=>source.source==='crest.owner_external_match_actions').columns.pop();},
  foreign_business:value=>{first(value).business_id=randomUUID();},
  missing_business_coverage:value=>changeBody(value,body=>body.slices.pop()),
  allocation_overlap:value=>changeBody(value,body=>body.slices[1].allocationOffsetCents='5'),
  component_capacity:value=>changeBody(value,body=>body.slices[0].cents='7'),
  component_offset:value=>changeBody(value,body=>body.slices[0].componentOffsetCents='1'),
  unknown_component:value=>changeBody(value,body=>body.slices[0].componentId=randomUUID()),
  not_a_custody_movement:value=>changeBody(value,body=>{body.slices[1].componentKind='custody_movement';}),
  source_not_yet_posted:value=>changeBody(value,body=>body.expectedFinanceSequence='0'),
  nonexistent_finance_sequence:value=>changeBody(value,body=>body.expectedFinanceSequence='99999'),
  personal_allocation:value=>changeBody(value,(body,value)=>{const action=first(value),revision=rows(value,'owner_external_evidence_revisions').find(row=>row.id===action.revision_id);body.slices[0].allocationId=JSON.parse(revision.content).allocations.find(row=>row.scope==='personal').id;}),
  orphan_revision:value=>{const action=first(value);action.revision_id=randomUUID();resign(value,action);},
  sequence_gap:value=>{const action=first(value);action.sequence='30';resign(value,action);},
  duplicate_sequence:value=>{const action=rows(value,'owner_external_match_actions').find(row=>row.sequence==='2');action.sequence='1';resign(value,action);},
  already_released_target:value=>{const action=rows(value,'owner_external_match_actions').find(row=>row.sequence==='4'),target=first(value),body=JSON.parse(action.body);action.target_match_id=target.id;action.revision_id=target.revision_id;body.matchId=target.id;action.body=JSON.stringify(body);resign(value,action);},
  net_and_gross_reuse:value=>{const release=rows(value,'owner_external_match_actions').find(row=>row.sequence==='9'),net=rows(value,'owner_external_match_actions').find(row=>row.sequence==='10');release.sequence='10';net.sequence='9';resign(value,release);resign(value,net);},
  wrong_fee_identity:value=>{const action=rows(value,'owner_external_match_actions').find(row=>{if(row.action_kind!=='match')return false;const slices=JSON.parse(row.body).slices;return slices.length===1&&slices[0].componentKind==='receipt_fee';}),componentId=JSON.parse(action.body).slices[0].componentId;rows(value,'fee_components').find(row=>row.id===componentId).external_id=randomUUID();},
  original_payload:value=>{const op=rows(value,'crest_private.operations').find(row=>row.operation_id===first(value).operation_id);op.payload_hash='0'.repeat(64);},
  original_result:value=>{const op=rows(value,'crest_private.operations').find(row=>row.operation_id===first(value).operation_id),result=JSON.parse(op.result);result.totals.businessCents='-1';op.result=JSON.stringify(result);},
  retained_audit:value=>{rows(value,'crest_private.audit_events').find(row=>row.operation_id===first(value).operation_id).event_hash='0'.repeat(64);},
  untracked_operation:value=>{const op=rows(value,'crest_private.operations').find(row=>row.operation_id===first(value).operation_id);rows(value,'crest_private.operations').push({...op,id:randomUUID(),operation_id:randomUUID()});value.recordCount++;},
  unexpected_financial_posting:value=>{rows(value,'atomic_finance_groups')[0].operation_id=first(value).operation_id;},
  retired_action_reused:value=>{const op=rows(value,'crest_private.operations').find(row=>row.command_type==='finance.owner.external_match.retire'),result=JSON.parse(op.result);result.actionId=first(value).id;op.result=JSON.stringify(result);},
  retired_payload:value=>{rows(value,'crest_private.operations').find(row=>row.command_type==='finance.owner.external_match.retire').payload_hash='0'.repeat(64);},
  retired_audit:value=>{const op=rows(value,'crest_private.operations').find(row=>row.command_type==='finance.owner.external_match.retire');rows(value,'crest_private.audit_events').find(row=>row.operation_id===op.operation_id).event_hash='0'.repeat(64);},
 };
 for(const[name,change]of Object.entries(changes)){const value=structuredClone(capture);change(value);assert.throws(()=>verifyOwnerExternalMatchRecoveryConsistency(value),undefined,name);}
 const regressed=structuredClone(capture);for(const row of rows(regressed,'owner_external_match_actions'))row.created_at='1900-01-01T00:00:00.000000Z';assert.deepEqual(verifyOwnerExternalMatchRecoveryConsistency(regressed),proof);
 return {proof,mutationsRefused:Object.keys(changes).length,resignedArithmeticAndReleaseMutations:true,actionOrderIndependentOfClock:true};
}
