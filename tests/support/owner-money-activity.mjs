import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {readOwnerMoneyHistory,readOwnerMoneyActionOptions} from '../../src/bookkeeping/owner-money-activity.ts';
import {ownerMoneyAvailable} from '../../src/bookkeeping/owner-money-capability.ts';
const base='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid',signatures=[`crest_commands.read_fictional_owner_money_directory(${base},date,text,uuid)`,`crest_commands.read_fictional_owner_money_history(${base},date,text,uuid,bigint,bigint)`,`crest_commands.read_fictional_owner_money_action_options(${base},date)`];
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOwnerMoneyActivity({sandbox,admin,finance,owner,directory,onStage}){
 onStage('owner-money-activity-schema');await sandbox.applyHeldSql(admin,await readFile('planning/proposals/20270510180000_owner_money_history_options.sql','utf8'));
 const query=async(sql,args)=>{const result=(await finance.query(sql,args)).rows[0].result;if(sql.includes('read_fictional_owner_money_action_options'))await writeFile(directory+'/owner-money-options-capture.json',JSON.stringify(result,null,2)+'\n');return result;};
 assert.equal(await ownerMoneyAvailable(query),false);
 for(const signature of signatures){assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',['crest_finance_preview',signature,'EXECUTE'])).rows[0].allowed,false);await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');}
 assert.equal(await ownerMoneyAvailable(query),true);
 const capture=JSON.parse(await readFile(directory+'/opening-source-capture.json','utf8')),rows=name=>capture.sources.find(source=>source.source==='crest.'+name).rows,events=new Map(rows('financial_events').map(e=>[e.id,e])),groups=new Map(rows('atomic_finance_groups').map(g=>[g.id,g]));
 const eventFor=(key,id)=>{const found=[...events.values()].filter(e=>e[key]===id);assert.equal(found.length,1);return found[0].id;};
 function expected(kind,root){
  const uses=[];let eventId=root.event_id;
  if(kind==='custody')eventId=rows('owner_custody_movements').find(m=>m.id===root.movement_id).event_id;
  uses.push({eventId,kind:'origin',effect:'created',cents:root.cents});
  if(kind==='contribution')for(const m of rows('owner_contribution_movements').filter(m=>m.contribution_lot_id===root.id))uses.push({eventId:m.event_id,kind:m.kind,effect:['conversion_restore','capital_return_restore'].includes(m.kind)?'restored':'used',cents:m.cents});
  if(kind==='obligation'){
   for(const m of rows('owner_obligation_consumptions').filter(m=>m.obligation_id===root.id))uses.push({eventId:eventFor('owner_settlement_id',m.settlement_id),kind:'repayment',effect:'used',cents:m.cents});
   for(const m of rows('owner_funding_correction_consumptions').filter(m=>m.obligation_id===root.id))uses.push({eventId:eventFor('owner_funding_correction_id',m.source_correction_id),kind:'correction',effect:'used',cents:m.cents});
  }
  if(kind==='custody')for(const m of rows('owner_custody_range_movements').filter(m=>m.lot_id===root.id))uses.push({eventId:m.event_id,kind:m.kind,effect:m.kind==='restore'?'restored':'used',cents:m.cents});
  const aggregated=new Map();for(const use of uses){const e=events.get(use.eventId),g=groups.get(e.group_id);if(e.effective_on>'2026-06-30')continue;const key=[use.eventId,use.kind,use.effect].join(':'),old=aggregated.get(key);if(old)old.cents=(BigInt(old.cents)+BigInt(use.cents)).toString();else aggregated.set(key,{...use,effectiveOn:e.effective_on,commitSequence:g.commit_sequence,eventSequence:e.event_sequence,recordedAt:g.created_at,actorId:g.created_by});}
  return [...aggregated.values()].sort((a,b)=>BigInt(a.commitSequence)>BigInt(b.commitSequence)?-1:BigInt(a.commitSequence)<BigInt(b.commitSequence)?1:BigInt(a.eventSequence)>BigInt(b.eventSequence)?-1:1);
 }
 const summaries=[];
 onStage('owner-money-activity-history');
 for(const [kind,table]of [['contribution','owner_contribution_lots'],['obligation','owner_obligations'],['custody','owner_custody_lots']]){
  const origins=rows(table),root=kind==='obligation'?origins.find(r=>r.source_opening_component_id!==null):origins.slice().sort((a,b)=>expected(kind,b).length-expected(kind,a).length)[0];assert(root);
  const input={kind,rootId:root.id,actualOn:'2026-06-30',beforeCursor:null},result=await tx(finance,()=>readOwnerMoneyHistory(query,owner.auth(),owner.business,input)),wanted=expected(kind,root);
  const actual=result.rows.map(({eventId,kind,effect,cents,effectiveOn,commitSequence,eventSequence,recordedAt,actorId})=>({eventId,kind,effect,cents,effectiveOn,commitSequence,eventSequence,recordedAt,actorId}));await writeFile(directory+'/owner-money-'+kind+'-history-comparison.json',JSON.stringify({actual,expected:wanted},null,2)+'\n');
  assert.equal(result.nextCursor,null);assert.deepEqual(actual,wanted);
  assert(result.rows.some(row=>row.kind==='origin'));if(kind!=='obligation')assert(result.rows.some(row=>row.effect==='restored'));
  const first=result.rows[0],older=await tx(finance,()=>readOwnerMoneyHistory(query,owner.auth(),owner.business,{...input,beforeCursor:{commitSequence:first.commitSequence,eventSequence:first.eventSequence}}));assert.deepEqual(older.rows,result.rows.slice(1));
  summaries.push({kind,events:result.rows.length,originalCents:result.originalCents,availableCents:result.availableCents});
 }
 onStage('owner-money-activity-options');
 const options=await tx(finance,()=>readOwnerMoneyActionOptions(query,owner.auth(),owner.business,'2026-06-30'));
 assert(options.channels.length>0);assert(options.period);assert.equal(options.completeBooks,false);
 for(const channel of options.channels){assert.equal((await admin.query("SELECT crest_private.owner_custody_receipt_channel($1,$2,DATE '2026-06-30',$3) AS id",[owner.business,channel.id,options.timeZone])).rows[0].id,channel.versionId);}
 const today=await tx(finance,()=>readOwnerMoneyActionOptions(query,owner.auth(),owner.business,null));assert.equal(today.actualOn,today.businessOn);
 onStage('owner-money-activity-access');
 const other=(await admin.query('SELECT id FROM crest.businesses WHERE id<>$1 LIMIT 1',[owner.business])).rows[0].id;
 await assert.rejects(tx(finance,()=>readOwnerMoneyActionOptions(query,[...owner.auth().slice(0,7),other],other,'2026-06-30')));
 const root=rows('owner_obligations')[0];await assert.rejects(tx(finance,()=>readOwnerMoneyHistory(query,[...owner.auth().slice(0,7),other],other,{kind:'obligation',rootId:root.id,actualOn:'2026-06-30',beforeCursor:null})));
 await assert.rejects(tx(finance,()=>readOwnerMoneyActionOptions(query,owner.auth(),owner.business,'2099-01-01')));
 await assert.rejects(tx(finance,()=>finance.query("SELECT crest_private.owner_money_history($1,'obligation',$2,DATE '2026-06-30',NULL,NULL)",[owner.business,root.id])),e=>e.code==='42501');
 for(const signature of signatures)await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_finance_preview');assert.equal(await ownerMoneyAvailable(query),false);
 await writeFile(directory+'/owner-money-activity-proof.json',JSON.stringify({resourceHistories:summaries,originalAndMovementEventsMatchRetainedSource:true,partialRestorationAndReusePreserved:true,recordingTimesAndActorsRetained:true,compositeCursorExcludesOriginalPage:true,datedEligibleChoices:true,realPeriodStateRetained:true,businessDateDefault:true,capabilityRequiresAllScopedRoutines:true,crossBusinessFutureDateAndDirectPrivateAccessRefused:true,normalRuntimeEnabled:false,completeBackup:false,realUseReady:false},null,2)+'\n');
}
