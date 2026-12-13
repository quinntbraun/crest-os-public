import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {readOwnerExternalMatchWorkspace,readOwnerExternalMatchHistory} from '../../src/bookkeeping/owner-external-match-workspace.ts';
import {parseOwnerExternalMatchWorkspace,parseOwnerExternalMatchHistory} from '../../src/bookkeeping/owner-external-match-workspace-contract.ts';
import {saveOwnerExternalMatch,releaseOwnerExternalMatch} from '../../src/bookkeeping/owner-external-match-command.ts';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseEmptyExternalMatchWorkspace159({admin,finance,owner,envelopeId}){
 const signatures=['crest_commands.read_fictional_owner_external_match_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date)','crest_commands.read_fictional_owner_external_match_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)'];
 for(const signature of signatures)assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',['crest_finance_preview',signature,'EXECUTE'])).rows[0].allowed,true);
 const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
  const workspace=await tx(finance,()=>readOwnerExternalMatchWorkspace(query,owner.auth(),owner.business,{envelopeId,fromOn:'2026-06-02',throughOn:'2026-06-02'}));
  assert.equal(workspace.matchingSequence,'0');assert.equal(workspace.matchingState,'unmatched');assert.equal(workspace.activeMatch,null);assert(workspace.inventory.components.length>=2);
  const history=await tx(finance,()=>readOwnerExternalMatchHistory(query,owner.auth(),owner.business,{envelopeId,beforeSequence:null}));assert.equal(history.latestSequence,'0');assert.deepEqual(history.rows,[]);assert.equal(history.hasMore,false);assert.equal(history.nextBeforeSequence,null);
}
export async function exerciseExternalMatchWorkspace159({admin,finance,other,owner,current,retiredMatchId}){
 const query=connection=>async(sql,args)=>(await connection.query(sql,args)).rows[0].result;
 const request={envelopeId:current.envelopeId,fromOn:'2026-06-02',throughOn:'2026-06-02'},historyRequest={envelopeId:current.envelopeId,beforeSequence:null};
 for(const [name,suffix]of[['workspace',',date,date'],['history',',bigint']]){
  const signature='crest_commands.read_fictional_owner_external_match_'+name+'(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid'+suffix+')';
  for(const role of['crest_finance_preview','crest_web','crest_export'])assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',[role,signature,'EXECUTE'])).rows[0].allowed,role==='crest_finance_preview');
 }
 const events=async()=>JSON.stringify((await admin.query('SELECT id FROM crest.financial_events WHERE business_id=$1 ORDER BY id',[owner.business])).rows),before=await events();
 const workspace=(input=request)=>tx(finance,()=>readOwnerExternalMatchWorkspace(query(finance),owner.auth(),owner.business,input));
 const history=(input=historyRequest)=>tx(finance,()=>readOwnerExternalMatchHistory(query(finance),owner.auth(),owner.business,input));
 const first=await workspace();assert.equal(first.state,'workspace');assert.equal(first.matchingState,'active');assert.equal(first.activeMatch.actionId,current.reference.matchId);assert.equal(first.matchingSequence,'17');assert.equal(first.coverageVerified,false);assert.equal(first.closeAuthorized,false);assert.deepEqual(first.unattributedFees,[]);
 for(const slice of current.slices){const component=first.inventory.components.find(row=>row.kind===slice.componentKind&&row.id===slice.componentId);assert(component);assert.deepEqual(component.available,[]);}
 assert(first.componentStates.some(row=>row.kind==='custody_movement'&&row.basisBlocked));assert(first.inventory.components.some(row=>row.kind==='receipt_gross'));assert(first.inventory.components.some(row=>row.kind==='receipt_fee'));
 await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business]);
 try{assert.deepEqual(await workspace(),first);assert.equal((await history()).state,'history');}finally{await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[owner.business]);}
 // A blocked reader must rebuild its inventory after the writer commits; it
 // must not combine the old active match with newly released source capacity.
 const readerPid=(await finance.query('SELECT pg_backend_pid() AS id')).rows[0].id;
 await other.query('BEGIN');let pending;
 try{
  const release=await releaseOwnerExternalMatch(query(other),owner.auth(),owner.business,owner.epoch,{reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,releaseId:randomUUID()},matchId:current.reference.matchId,reason:'Synthetic release while matching inventory waits'});assert.equal(release.state,'committed');
  pending=workspace();pending.catch(()=>{});let waiting=false;
  for(let attempt=0;attempt<100;attempt++){const state=(await admin.query('SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1',[readerPid])).rows[0];if(state?.wait_event_type==='Lock'){waiting=true;break;}await delay(20);}
  assert.equal(waiting,true,'matching workspace waits for the shared finance fence');await other.query('COMMIT');
 }catch(error){await other.query('ROLLBACK');if(pending)await pending.catch(()=>{});throw error;}
 const released=await pending;assert.equal(released.matchingSequence,'18');assert.equal(released.activeMatch,null);assert.equal(released.matchingState,'unmatched');
 for(const slice of current.slices){const component=released.inventory.components.find(row=>row.kind===slice.componentKind&&row.id===slice.componentId);assert.deepEqual(component.available,[{offsetCents:'0',cents:slice.cents}]);}
 const fresh=()=>({...structuredClone(current),reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,matchId:randomUUID()},expectedFinanceSequence:released.inventory.financeSequence});
 const reuse=fresh();reuse.reference.matchId=retiredMatchId;await assert.rejects(tx(finance,()=>saveOwnerExternalMatch(query(finance),owner.auth(),owner.business,owner.epoch,reuse)),error=>error.code==='40001'&&error.message==='OWNER_EXTERNAL_MATCH_ACTION_RETIRED');
 for(let index=0;index<5;index++){
  const body=fresh();assert.equal((await tx(finance,()=>saveOwnerExternalMatch(query(finance),owner.auth(),owner.business,owner.epoch,body))).state,'committed');
  assert.equal((await tx(finance,()=>releaseOwnerExternalMatch(query(finance),owner.auth(),owner.business,owner.epoch,{reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,releaseId:randomUUID()},matchId:body.reference.matchId,reason:'Synthetic retained correction history'}))).state,'committed');
 }
 const final=fresh();assert.equal((await tx(finance,()=>saveOwnerExternalMatch(query(finance),owner.auth(),owner.business,owner.epoch,final))).state,'committed');assert.equal((await workspace()).activeMatch.actionId,final.reference.matchId);
 const page1=await history();assert.equal(page1.latestSequence,'29');assert.equal(page1.rows.length,10);assert.equal(page1.hasMore,true);
 const next={...historyRequest,beforeSequence:page1.nextBeforeSequence},page2=await history(next);assert.equal(page2.rows.length,7);assert.equal(page2.hasMore,false);assert.equal(page2.nextBeforeSequence,null);
 const rows=[...page1.rows,...page2.rows];assert.equal(new Set(rows.map(row=>row.receipt.actionId)).size,17);assert(rows.some(row=>row.releaseReceipt!==null));assert.equal(rows.at(-1).receipt.sequence,'1');
 await assert.rejects(history({...historyRequest,beforeSequence:'17'}),error=>error.code==='22023');
 const absent=randomUUID();assert.equal((await workspace({...request,envelopeId:absent})).state,'absent');assert.equal((await history({...historyRequest,envelopeId:absent})).state,'absent');await assert.rejects(workspace({...request,fromOn:'2026-06-03'}));
 for(const mutate of[value=>value.closeAuthorized=true,value=>value.coverageVerified=true,value=>value.matchingState='unmatched',value=>value.componentStates.pop(),value=>value.inventory.revisionId=randomUUID(),value=>{const state=value.componentStates.find(row=>row.basisBlocked),component=value.inventory.components.find(row=>row.kind===state.kind&&row.id===state.id);component.available=[{offsetCents:'0',cents:'1'}];}]){const value=structuredClone(first);mutate(value);assert.throws(()=>parseOwnerExternalMatchWorkspace(value,owner.business,request));}
 for(const mutate of[value=>value.rows.reverse(),value=>value.nextBeforeSequence='1',value=>{const row=value.rows.find(row=>row.releaseReceipt);row.releaseReceipt.targetMatchId=randomUUID();}]){const value=structuredClone(page1);mutate(value);assert.throws(()=>parseOwnerExternalMatchHistory(value,owner.business,historyRequest));}
 assert.equal(await events(),before);
 return {protectedInventory:true,pausedReads:true,writerWaitRefresh:true,receiptPresentationCapacity:true,historyPages:[10,7],interleavedSequenceGaps:true,retainedReleaseLinks:true,foreignCursorRefused:true,absentScopedRoots:true,strictResponseBinding:true,noNewFinancialEvents:true,addedActions:12};
}
