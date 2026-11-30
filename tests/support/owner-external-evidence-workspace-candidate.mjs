import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {saveOwnerExternalEvidence,lookupOwnerExternalEvidence,retireOwnerExternalEvidence} from '../../src/bookkeeping/owner-external-evidence-command.ts';
import {readOwnerExternalEvidenceDirectory,readOwnerExternalEvidenceHistory} from '../../src/bookkeeping/owner-external-evidence-workspace.ts';
import {parseOwnerExternalEvidenceDirectory,parseOwnerExternalEvidenceHistory} from '../../src/bookkeeping/owner-external-evidence-workspace-contract.ts';

async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
const signatures=[
 'crest_commands.retire_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
 'crest_commands.read_fictional_owner_external_evidence_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid)',
 'crest_commands.read_fictional_owner_external_evidence_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
];
export async function exerciseOwnerExternalEvidenceWorkspace({sandbox,target,admin,finance,owner,first,saved,directory}){
 for(const signature of signatures){
  assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',['crest_finance_preview',signature,'EXECUTE'])).rows[0].allowed,true);
 }
 assert.equal((await admin.query("SELECT has_function_privilege('crest_finance_preview','crest_private.owner_external_evidence_snapshot(uuid,uuid)','EXECUTE') AS allowed")).rows[0].allowed,false);
 const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result,reference=(envelopeId=randomUUID())=>({operationId:randomUUID(),recoveryEpoch:owner.epoch,envelopeId,revisionId:randomUUID()});
 const save=input=>tx(finance,()=>saveOwnerExternalEvidence(query,owner.auth(),owner.business,owner.epoch,input));
 const lookup=ref=>tx(finance,()=>lookupOwnerExternalEvidence(query,owner.auth(),owner.business,owner.epoch,ref));
 const retire=(ref,reason='Synthetic explicit abandonment after absent original review')=>tx(finance,()=>retireOwnerExternalEvidence(query,owner.auth(),owner.business,owner.epoch,ref,reason));
 const list=request=>tx(finance,()=>readOwnerExternalEvidenceDirectory(query,owner.auth(),owner.business,request));
 const history=request=>tx(finance,()=>readOwnerExternalEvidenceHistory(query,owner.auth(),owner.business,request));
 const absent=reference();assert.equal((await lookup(absent)).state,'absent');
 const retired=await retire(absent);assert.equal(retired.state,'retired');assert.deepEqual(await lookup(absent),retired);
 assert.deepEqual(await retire(absent,'Synthetic second reason cannot replace the retained retirement'),retired);
 assert.deepEqual(await retire(first.reference),saved);
 assert.equal((await save({...first,reference:absent,identity:{...first.identity,id:randomUUID()}})).state,'conflict');
 assert.equal((await lookup({...reference(),recoveryEpoch:randomUUID()})).state,'review_required');
 assert.equal((await lookup({...first.reference,revisionId:randomUUID()})).state,'review_required');
 let current=await history({envelopeId:first.reference.envelopeId,beforeSequence:null});assert.equal(current.state,'history');
 const latest=current.rows[0],raceReference=reference(first.reference.envelopeId),racing={...first,reference:raceReference,previousRevisionId:latest.reference.revisionId,content:latest.receipt.content};
 const peer=await sandbox.connect(target);await peer.query('SET ROLE crest_finance_preview');
 const raced=await Promise.all([
  save(racing),
  tx(peer,()=>retireOwnerExternalEvidence(async(sql,args)=>(await peer.query(sql,args)).rows[0].result,owner.auth(),owner.business,owner.epoch,raceReference,'Synthetic concurrent original-attempt retirement')),
 ]);
 if(raced[0].state==='committed'){assert.deepEqual(raced[1],raced[0]);assert.deepEqual(await lookup(raceReference),raced[0]);}
 else{assert.equal(raced[0].state,'conflict');assert.equal(raced[1].state,'retired');assert.deepEqual(await lookup(raceReference),raced[1]);}
 current=await history({envelopeId:first.reference.envelopeId,beforeSequence:null});let prior=current.rows[0];
 while(BigInt(prior.receipt.sequence)<12n){
  const input={...first,reference:reference(first.reference.envelopeId),previousRevisionId:prior.reference.revisionId,content:prior.receipt.content};
  const result=await save(input);assert.equal(result.state,'committed');prior={reference:input.reference,receipt:result.receipt};
 }
 const evidence=first.content.evidence,allocation=(scope,signedCents)=>({id:randomUUID(),scope,signedCents,reason:'Synthetic explicitly supported portion',evidence});
 let netZeroUnknownId;
 for(let i=0;i<41;i++){
  const ref=reference(),content=i===0?{...first.content,allocations:[allocation('business','1375'),allocation('unknown','10'),allocation('unknown','-10')]}:{...first.content,providerStatus:i===1?'pending':'confirmed'};
  const result=await save({...first,reference:ref,identity:{namespace:'Workspace',id:randomUUID()},content});assert.equal(result.state,'committed');
  if(i===0)netZeroUnknownId=ref.envelopeId;
 }
 const request={channelId:null,filter:'all',afterId:null},page=await list(request);assert.equal(page.rows.length,40);assert.equal(page.hasMore,true);
 const second=await list({...request,afterId:page.nextAfterId});assert.equal(second.rows.length,2);assert.equal(second.hasMore,false);
 assert.equal(new Set([...page.rows,...second.rows].map(row=>row.envelopeId)).size,42);
 const investigation=await list({...request,filter:'needs_review'});assert.equal(investigation.rows.length,3);
 const zero=investigation.rows.find(row=>row.envelopeId===netZeroUnknownId);assert(zero);assert.equal(zero.unknownAllocationCount,2);assert.equal(zero.totals.unknownCents,'0');assert.equal(zero.reviewNeeded,true);
 const selected=await history({envelopeId:first.reference.envelopeId,beforeSequence:null});assert.equal(selected.state,'history');assert.equal(selected.rows.length,10);assert.equal(selected.latestSequence,'12');assert.equal(selected.nextBeforeSequence,'3');
 const older=await history({envelopeId:first.reference.envelopeId,beforeSequence:selected.nextBeforeSequence});assert.equal(older.state,'history');assert.equal(older.rows.length,2);assert.equal(older.hasMore,false);assert.deepEqual(older.rows[1].receipt,saved.receipt);
 assert.equal((await history({envelopeId:randomUUID(),beforeSequence:null})).state,'absent');
 await assert.rejects(list({...request,afterId:randomUUID()}),error=>error.code==='22023'&&error.message==='OWNER_EXTERNAL_EVIDENCE_CURSOR_REQUIRED');
 await assert.rejects(history({envelopeId:first.reference.envelopeId,beforeSequence:'9223372036854775807'}),error=>error.code==='22023'&&error.message==='OWNER_EXTERNAL_EVIDENCE_CURSOR_REQUIRED');
 const foreign=randomUUID(),foreignAuth=owner.auth();foreignAuth[7]=foreign;
 await assert.rejects(tx(finance,()=>readOwnerExternalEvidenceDirectory(query,foreignAuth,foreign,request)),error=>error.code==='42501');
 for(const change of[
  value=>{value.businessId=randomUUID();},
  value=>{value.rows[0].reference.envelopeId=randomUUID();},
  value=>{value.rows[0].totals.businessCents='1';},
  value=>{value.nextAfterId=randomUUID();},
 ]){
  const changed=structuredClone(page);change(changed);assert.throws(()=>parseOwnerExternalEvidenceDirectory(changed,owner.business,request));
 }
 for(const change of[
  value=>{value.rows.pop();},
  value=>{value.rows[0].receipt.previousRevisionId=randomUUID();},
  value=>{value.rows[0].channel.versionId=randomUUID();},
 ]){
  const changed=structuredClone(selected);change(changed);assert.throws(()=>parseOwnerExternalEvidenceHistory(changed,owner.business,{envelopeId:first.reference.envelopeId,beforeSequence:null}));
 }
 await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business]);
 assert.deepEqual(await retire(first.reference),saved);assert.deepEqual(await lookup(absent),retired);
 assert.equal((await list({...request,filter:'needs_review'})).rows.length,3);
 assert.equal((await history({envelopeId:first.reference.envelopeId,beforeSequence:null})).state,'history');
 await assert.rejects(retire(reference()),error=>error.code==='P0001'&&error.message==='RECOVERY_REVIEW_REQUIRED');
 await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[owner.business]);
 const proof={directoryRows:42,directoryPages:2,historyVersions:12,historyPages:2,investigationEnvelopes:3,unknownZeroNetRetained:true,canonicalOriginalUnchanged:true,absentRetirementRetained:true,delayedSaveCannotRevive:true,saveRetireRace:raced[0].state==='committed'?'save':'retirement',foreignScopeAndCursorRefusal:true,forgedWorkspaceResponsesRefused:7,pausedReadsAndRetirementRefusal:true,temporaryFixtureGrants:false,ownerRuntimeAdmitted:false,financialPostingAuthorized:false};
 await writeFile(directory+'/workspace-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
}
