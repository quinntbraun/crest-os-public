import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
export async function exerciseAuthenticatedExternalEvidence158({admin,owner,call,post,context}){
 assert.equal(context.headers['x-crest-owner-external-evidence'],'1');
 const channel=(await admin.query("SELECT channel_id,version::text FROM crest.money_channel_versions WHERE business_id=$1 AND ownership_scope='mixed_personal' ORDER BY version DESC LIMIT 1",[owner.business])).rows[0];assert(channel);
 const evidence={reference:'Synthetic provider excerpt',sha256:'a'.repeat(64)},allocation=(scope,signedCents)=>({id:randomUUID(),scope,signedCents,reason:'Synthetic explicit partition',evidence});
 const save={reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,envelopeId:randomUUID(),revisionId:randomUUID()},channelId:channel.channel_id,channelVersion:channel.version,identity:{namespace:'GenuineEvidenceHttp',id:randomUUID()},previousRevisionId:null,content:{externalOn:'2026-07-01',signedCents:'1375',providerStatus:'confirmed',rawReference:'Synthetic retained provider ID',evidence,reason:'Synthetic independently reviewed ownership',allocations:[allocation('business','475'),allocation('personal','900')]}};
 const count=async()=>Number((await admin.query('SELECT count(*)::int AS n FROM crest.owner_external_evidence_revisions WHERE business_id=$1',[owner.business])).rows[0].n),before=await count();
 const postings=async()=>JSON.stringify((await admin.query('SELECT id FROM crest.financial_events WHERE business_id=$1 ORDER BY id',[owner.business])).rows),originalPostings=await postings();
 const body={reviewEpoch:owner.epoch,save};
 for(const headers of[{'x-crest-csrf':'invalid'},{'x-crest-edit-binding':'invalid'},{origin:'https://other.invalid'}]){const refused=await call('owner-external-evidence-save',body,headers);assert.notEqual(refused.status,200);assert.equal(await count(),before);}
 const unbound=await post('owner-external-evidence-save',body);assert.notEqual(unbound.status,200);
 const malformed=await call('owner-external-evidence-save',{...body,save:{...save,content:{...save.content,signedCents:'1376'}}});assert.notEqual(malformed.status,200);assert.equal(await count(),before);
 const created=await call('owner-external-evidence-save',body);assert.equal(created.status,200);const result=await created.json();assert.equal(result.state,'committed');assert.equal(await count(),before+1);
 const retry=await call('owner-external-evidence-save',body);assert.equal(retry.status,200);assert.deepEqual(await retry.json(),result);assert.equal(await count(),before+1);
 const lookup=await call('owner-external-evidence-lookup',{reviewEpoch:owner.epoch,reference:save.reference});assert.equal(lookup.status,200);assert.deepEqual(await lookup.json(),result);
 const revised={...save,reference:{...save.reference,operationId:randomUUID(),revisionId:randomUUID()},previousRevisionId:save.reference.revisionId,content:{...save.content,reason:'Synthetic reviewed unresolved offsetting portions',allocations:[...save.content.allocations,allocation('unknown','1'),allocation('unknown','-1')]}};
 const updated=await call('owner-external-evidence-save',{reviewEpoch:owner.epoch,save:revised});assert.equal(updated.status,200);assert.equal((await updated.json()).receipt.sequence,'2');
 const directory=await call('owner-external-evidence-directory',{channelId:null,filter:'needs_review',afterId:null});assert.equal(directory.status,200);const record=(await directory.json()).rows.find(row=>row.envelopeId===save.reference.envelopeId);assert(record);assert.equal(record.unknownAllocationCount,2);assert.equal(record.totals.unknownCents,'0');assert.equal(record.reviewNeeded,true);
 const history=await call('owner-external-evidence-history',{envelopeId:save.reference.envelopeId,beforeSequence:null});assert.equal(history.status,200);assert.equal((await history.json()).rows.length,2);
 const absent={...save.reference,operationId:randomUUID(),envelopeId:randomUUID(),revisionId:randomUUID()};
 const missing=await call('owner-external-evidence-lookup',{reviewEpoch:owner.epoch,reference:absent});assert.equal(missing.status,200);assert.equal((await missing.json()).state,'absent');
 await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business]);
 try{
  const paused=await call('owner-external-evidence-lookup',{reviewEpoch:owner.epoch,reference:save.reference});assert.equal(paused.status,200);assert.deepEqual(await paused.json(),result);
  const read=await call('owner-external-evidence-history',{envelopeId:save.reference.envelopeId,beforeSequence:null});assert.equal(read.status,200);
  const refused=await call('owner-external-evidence-retire',{reviewEpoch:owner.epoch,reference:absent,reason:'Synthetic absent attempt review'});assert.equal(refused.status,409);assert.equal((await refused.json()).error,'OWNER_EXTERNAL_EVIDENCE_RECOVERY_PAUSED');
  const original=await call('owner-external-evidence-retire',{reviewEpoch:owner.epoch,reference:save.reference,reason:'Synthetic check committed original'});assert.equal(original.status,200);assert.deepEqual(await original.json(),result);
 }finally{await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[owner.business]);}
 const retired=await call('owner-external-evidence-retire',{reviewEpoch:owner.epoch,reference:absent,reason:'Synthetic verified never-saved record'});assert.equal(retired.status,200);assert.equal((await retired.json()).state,'retired');
 const delayed=await call('owner-external-evidence-save',{reviewEpoch:owner.epoch,save:{...save,reference:absent,identity:{namespace:'RetiredEvidenceHttp',id:randomUUID()}}});assert.equal(delayed.status,409);assert.equal((await delayed.json()).state,'conflict');assert.equal(await count(),before+2);
 const stale=await call('owner-external-evidence-lookup',{reviewEpoch:randomUUID(),reference:save.reference});assert.equal(stale.status,200);assert.equal((await stale.json()).state,'review_required');
 // Ten bounded, real revisions exceed the old generic196608-byte HTTP response
 // envelope. The dedicated history path must return all ten, never truncate.
 let previous=revised.reference.revisionId;
 for(let sequence=3;sequence<=12;sequence++){
  const allocations=Array.from({length:20},(_,index)=>({...allocation(index===19?'personal':'business',index===19?'1356':'1'),reason:'Synthetic independently reviewed portion '+String(index)+' '+ 'x'.repeat(850)}));
  const next={...revised,reference:{...revised.reference,operationId:randomUUID(),revisionId:randomUUID()},previousRevisionId:previous,content:{...revised.content,allocations,reason:'Synthetic bounded history version '+sequence}};
  const response=await call('owner-external-evidence-save',{reviewEpoch:owner.epoch,save:next});assert.equal(response.status,200);const stored=await response.json();assert.equal(stored.receipt.sequence,String(sequence));previous=next.reference.revisionId;
 }
 const largeResponse=await call('owner-external-evidence-history',{envelopeId:save.reference.envelopeId,beforeSequence:null});assert.equal(largeResponse.status,200);const large=await largeResponse.json();assert.equal(large.rows.length,10);assert.equal(large.hasMore,true);assert(Buffer.byteLength(JSON.stringify(large))>196608);assert.equal(large.nextBeforeSequence,'3');
 const olderResponse=await call('owner-external-evidence-history',{envelopeId:save.reference.envelopeId,beforeSequence:large.nextBeforeSequence});assert.equal(olderResponse.status,200);const older=await olderResponse.json();assert.equal(older.rows.length,2);assert.equal(older.hasMore,false);assert.equal(await count(),before+12);
 assert.equal(await postings(),originalPostings);
 return {genuineEvidenceRoutes:true,csrfOriginAndBindingRefused:true,exactReplayAndHistory:true,zeroNetUnknownVisible:true,pausedReadAndRetirementFence:true,retirementPreventsDelayedSave:true,boundedLargeHistoryAndCursor:true,noLedgerEffect:true};
}
