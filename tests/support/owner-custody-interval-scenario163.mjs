import {exerciseOwnerExternalAlias163} from './owner-external-alias163.mjs';
import {exerciseOwnerExternalAliasIdentity163} from './owner-external-alias-identity163.mjs';
import {exerciseOwnerExternalAliasSource163} from './owner-external-alias-source163.mjs';
import {exerciseCustodyIntervalGraph163,seedCustodyIntervalExpense163} from './owner-custody-interval-graph163.mjs';
import {exerciseCustodyReceiptHttp163} from './owner-custody-receipt-http163.mjs';
import {seedCustodyIntervalReceipts} from './owner-custody-interval-receipts163.mjs';
import {parseOwnerCustodyIntervalReceipts} from '../../src/bookkeeping/owner-custody-interval-receipts.ts';
import {captureFeeOriginalBusinessRows162} from '../../src/security/current-business-source.ts';
import {verifyOwnerMixedFeeSource} from '../../src/bookkeeping/owner-mixed-fee-source.ts';
import {seedCustodyIntervalCorrection} from './owner-custody-interval-correction163.mjs';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {exerciseExternalMatchHttp159} from './owner-external-match-http-scenario159.mjs';
import {exerciseOwnerFeeRuntime161} from './owner-fee-runtime161.mjs';
import {command} from './invoice-outstanding-fixture.mjs';
async function transaction(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseCustodyIntervalInventory({boundaries=false,matching=false,embedded=false,httpReceipts=false,browserReceipts=false,plainReceipts=false,openingGraph=false,aliases=false}={}){return exerciseExternalMatchHttp159({custodyCash:plainReceipts,onlyCustodyFee161:async context=>{
 const {sandbox,target,admin,finance,owner}=context,result=await exerciseOwnerFeeRuntime161({...context,registeredSource:true});
 await sandbox.apply(target,await sandbox.prefix(162));
 await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_custody_interval163_inventory.sql','utf8'));
 if(aliases)openingGraph=true;
 if(openingGraph)embedded=true;
 if(plainReceipts){browserReceipts=true;await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_custody_receipt163_plain_options.sql','utf8'));await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_custody_receipt163_cash_guard.sql','utf8'));}
 if(browserReceipts)httpReceipts=true;
 if(httpReceipts)embedded=true;
 if(httpReceipts)await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_custody_receipt163_options.sql','utf8'));
 if(embedded)matching=true;
 if(matching)boundaries=true;
 if(boundaries)await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_custody_interval163_boundaries.sql','utf8'));
 if(matching)await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_custody_interval163_matching.sql','utf8'));
 if(openingGraph)await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_custody_interval163_opening.sql','utf8'));
 if(embedded){
  const receiptSignature='crest_commands.record_direct_fictional_custody_receipt_with_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb)';
  assert.equal((await admin.query("SELECT has_function_privilege('crest_finance_preview',$1,'EXECUTE') AS allowed",[receiptSignature])).rows[0].allowed,false);
  await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_custody_receipt163_runtime.sql','utf8'));
  for(const role of ['crest_finance_preview','crest_web','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,receiptSignature])).rows[0].allowed,role==='crest_finance_preview');
 }
 const commandName=matching?'read_fictional_owner_custody_interval_matching_inventory':boundaries?'read_fictional_owner_custody_interval_boundary_inventory':'read_fictional_owner_custody_interval_inventory';
 const signature='crest_commands.'+commandName+'(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date)';
 for(const role of ['crest_finance_preview','crest_web','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);
 const channel=(await admin.query("SELECT m.channel_id FROM crest.owner_custody_movements m WHERE m.business_id=$1 GROUP BY m.channel_id ORDER BY count(*) DESC,m.channel_id LIMIT 1",[owner.business])).rows[0].channel_id;
 const epoch=(await admin.query('SELECT active_epoch FROM crest_private.business_recovery_authorities WHERE business_id=$1',[owner.business])).rows[0].active_epoch;
 const correctionFixture=matching?await seedCustodyIntervalCorrection({admin,finance,owner,epoch,channel}):null;
 const receiptFixture=embedded?await seedCustodyIntervalReceipts({admin,finance,owner,epoch,channel}):null;
 if(openingGraph)await seedCustodyIntervalExpense163({admin,finance,web:context.web,owner,epoch,channel});
 const source=(await admin.query("SELECT m.id,m.direction,m.cents::text,m.channel_id,v.version::text,x.id_namespace,x.external_id,e.effective_on::text FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(m.business_id,m.channel_version_id) JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(m.business_id,m.evidence_id) WHERE m.business_id=$1 AND m.channel_id=$2 AND m.flow='external' AND m.cause NOT IN('capital_return','receipt') ORDER BY e.effective_on DESC,m.id LIMIT 1",[owner.business,channel])).rows[0];assert(source);
 const signed=source.direction==='increase'?source.cents:(-BigInt(source.cents)).toString(),evidence={reference:'Synthetic interval source excerpt',sha256:'a'.repeat(64)},envelopeId=randomUUID(),revisionId=randomUUID(),allocationId=randomUUID();
 const save={reference:{operationId:randomUUID(),recoveryEpoch:epoch,envelopeId,revisionId},channelId:channel,channelVersion:source.version,identity:{namespace:source.id_namespace,id:source.external_id},previousRevisionId:null,content:{externalOn:source.effective_on,signedCents:signed,providerStatus:'confirmed',rawReference:'Synthetic custody source review',evidence,reason:'Synthetic actual business movement',allocations:[{id:allocationId,scope:'business',signedCents:signed,reason:'Synthetic business allocation',evidence}]}};
 const record=body=>transaction(finance,()=>command(finance,'save_fictional_owner_external_evidence',[...owner.auth(),epoch,body]));assert.equal((await record(save)).state,'committed');
 const financeSequence=(await admin.query('SELECT max(commit_sequence)::text AS sequence FROM crest.atomic_finance_groups WHERE business_id=$1',[owner.business])).rows[0].sequence;
 const match={reference:{operationId:randomUUID(),recoveryEpoch:epoch,matchId:randomUUID()},envelopeId,revisionId,expectedFinanceSequence:financeSequence,reason:'Synthetic actual interval matching',slices:[{allocationId,allocationOffsetCents:'0',componentKind:'custody_movement',componentId:source.id,componentOffsetCents:'0',cents:source.cents}]};
 assert.equal((await transaction(finance,()=>command(finance,'save_fictional_owner_external_match',[...owner.auth(),epoch,match]))).state,'committed');
 let before=(await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].count;
 await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');
 let inventory;try{
  const read=(auth=owner.auth(),selected=channel,from='2026-06-30',through='2026-07-31')=>transaction(finance,()=>command(finance,commandName,[...auth,selected,from,through]));
  inventory=await read();assert.equal(inventory.purpose,'owner.custody.interval.inventory');assert.equal(inventory.businessId,owner.business);assert.equal(inventory.channelId,channel);assert.equal(inventory.sourceInventoryRead,true);
  assert.match(inventory.sourceInventorySha256,/^[a-f0-9]{64}$/);assert.equal(inventory.envelopes.length,(matching?2:1)+(receiptFixture?.receipts.length??0));assert.equal(inventory.envelopes.find(row=>row.envelopeId===envelopeId).revisionMatchState,'active');assert.equal(inventory.envelopes.find(row=>row.envelopeId===envelopeId).activeMatch.actionId,match.reference.matchId);
  if(matching){
   const original=inventory.envelopes.find(row=>row.envelopeId===correctionFixture.envelopeId);assert.equal(original.matchingState,'active');assert.equal(original.correctionAffectedMatch,false);assert.equal(original.affectedCents,'0');
   const originalInventory=inventory;await correctionFixture.correct();inventory=await read();
   const changedMatch=inventory.envelopes.find(row=>row.envelopeId===correctionFixture.envelopeId);assert.equal(changedMatch.revisionMatchState,'active');assert.equal(changedMatch.matchingState,'source_changed');assert.equal(changedMatch.correctionAffectedMatch,true);assert.equal(changedMatch.affectedCents,'1');assert.deepEqual(changedMatch.claims[0].affectedRanges,[{offsetCents:'0',cents:'1'}]);assert.notEqual(inventory.sourceInventorySha256,originalInventory.sourceInventorySha256);
   const count=(await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].count;assert.equal(count,before+1);before=count;
  }
  const second={...save,reference:{operationId:randomUUID(),recoveryEpoch:epoch,envelopeId:randomUUID(),revisionId:randomUUID()},identity:{namespace:'SyntheticIntervalAdditional',id:randomUUID()},content:{...save.content,allocations:[{...save.content.allocations[0],id:randomUUID(),scope:'unknown'}]}};
  assert.equal((await record(second)).state,'committed');const changed=await read();assert.equal(changed.evidenceSequence,inventory.evidenceSequence);assert.notEqual(changed.sourceInventorySha256,inventory.sourceInventorySha256);assert.equal(changed.envelopes.length,(matching?3:2)+(receiptFixture?.receipts.length??0));assert.equal(changed.envelopes.find(row=>row.envelopeId===second.reference.envelopeId).revisionMatchState,'unmatched');
  assert.equal((await record({...save,reference:{...save.reference,operationId:randomUUID(),revisionId:randomUUID()},previousRevisionId:revisionId,content:{...save.content,reason:'Synthetic revised business excerpt'}})).state,'committed');inventory=await read();assert.equal(inventory.envelopes.find(row=>row.envelopeId===envelopeId).revisionMatchState,'stale');assert.notEqual(inventory.sourceInventorySha256,changed.sourceInventorySha256);
  for(const field of ['sourceCompletenessVerified','externalCoverageVerified','closeAuthorized'])assert.equal(inventory[field],false);
  const rows=(await admin.query('SELECT m.id,e.id AS event_id,e.effective_on::text,m.cents::text,m.direction,m.flow FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) WHERE m.business_id=$1 AND m.channel_id=$2 ORDER BY m.id',[owner.business,channel])).rows;
  assert(rows.length>0);assert.deepEqual(inventory.movements.map(row=>row.id).sort(),rows.map(row=>row.id));
  for(const source of rows){const found=inventory.movements.find(row=>row.id===source.id);assert.equal(found.eventId,source.event_id);assert.equal(found.effectiveOn,source.effective_on);assert.equal(found.cents,source.cents);assert.equal(found.direction,source.direction);assert.equal(found.flow,source.flow);assert.match(found.sourceSha256,/^[a-f0-9]{64}$/);}
  const book=boundary=>rows.filter(row=>row.effective_on<=boundary).reduce((sum,row)=>sum+(row.direction==='increase'?1n:-1n)*BigInt(row.cents),0n).toString();assert.equal(inventory.startBookCents,book('2026-06-30'));assert.equal(inventory.endBookCents,book('2026-07-31'));
  if(boundaries){
   assert.equal(inventory.schemaVersion,matching?3:2);
   const lots=(await admin.query('SELECT l.id,l.cents::text,e.effective_on::text FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) WHERE l.business_id=$1 AND m.channel_id=$2',[owner.business,channel])).rows;
   const ranges=(await admin.query('SELECT r.id,r.lot_id,r.kind,r.cents::text,e.effective_on::text FROM crest.owner_custody_range_movements r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) WHERE r.business_id=$1 AND r.channel_id=$2',[owner.business,channel])).rows;
   for(const [name,on]of [['start','2026-06-30'],['end','2026-07-31']]){
    const boundary=inventory.boundaries[name];assert.equal(boundary.on,on);assert.equal(boundary.bookCents,book(on));assert.equal(boundary.currentRangeHistoryVerified,true);assert.equal(boundary.lotsAndControlTie,true);assert.match(boundary.lotSourceSha256,/^[a-f0-9]{64}$/);assert.match(boundary.journalSourceSha256,/^[a-f0-9]{64}$/);
    const selected=lots.filter(row=>row.effective_on<=on),selectedIds=new Set(selected.map(row=>row.id)),asOfRanges=ranges.filter(row=>selectedIds.has(row.lot_id)&&row.effective_on<=on);
    const remaining=selected.reduce((sum,row)=>sum+BigInt(row.cents),0n)+asOfRanges.reduce((sum,row)=>sum+(row.kind==='restore'?1n:-1n)*BigInt(row.cents),0n);assert.equal(boundary.remainingLotCents,remaining.toString());assert.equal(boundary.lotCount,selected.length);assert.equal(boundary.rangeCount,asOfRanges.length);
    const control=(await admin.query('SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents::numeric),0)::text AS cents FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE l.business_id=$1 AND l.account_id=$2 AND e.effective_on<=$3::date',[owner.business,inventory.accountId,on])).rows[0].cents;assert.equal(boundary.controlBalanceCents,control);
   }
   assert(inventory.boundaries.end.lotCount>0);assert(inventory.boundaries.end.rangeCount>0);
   if(matching)assert(ranges.some(row=>row.kind==='restore'));
  }
  if(embedded){
   const proof=parseOwnerCustodyIntervalReceipts(inventory,owner.business,{channelId:channel,fromExclusiveOn:'2026-06-30',throughOn:'2026-07-31'});assert.equal(proof.receipts.length,2);assert.equal(proof.receiptAttributionReviewCount,0);
   for(const expected of receiptFixture.receipts){const receipt=proof.receipts.find(row=>row.paymentId===expected.paymentId);assert(receipt);assert.equal(receipt.grossCents,expected.grossCents);assert.equal(receipt.feeCents,expected.feeCents);assert.equal(receipt.netCents,expected.netCents);assert.equal(receipt.matchingBasis,'gross_fee');assert.deepEqual(receipt.components.map(row=>row.kind).sort(),['receipt_fee','receipt_gross']);assert.equal(receipt.components.reduce((sum,row)=>sum+BigInt(row.signedCents),0n).toString(),expected.netCents);assert.equal(receipt.custodyMovementId===null,expected.netCents==='0');}
   const reader=await sandbox.connect(target);try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');const capture=await captureFeeOriginalBusinessRows162(owner.business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});assert.equal(verifyOwnerMixedFeeSource(capture).fullOwnerSourceConsistencyVerified,true);}finally{await reader.query('ROLLBACK');await reader.end();}
  }
  if(httpReceipts){const proof=await exerciseCustodyReceiptHttp163(context,receiptFixture.receipts[0].input);assert.equal(proof.newFinancialEvents,1);before++;inventory=await read();await writeFile(result.directory+'/custody-receipt-http.json',JSON.stringify(proof,null,2)+'\n');}
  if(browserReceipts){const browserProof=await context.reviewCustodyReceiptBrowser({businessId:owner.business,customerId:owner.customer,channelId:channel,directory:result.directory,plainReceipts});assert.equal(browserProof.newFinancialEvents,plainReceipts?3:1);before+=browserProof.newFinancialEvents;inventory=await read();await writeFile(result.directory+'/custody-receipt-browser.json',JSON.stringify(browserProof,null,2)+'\n');}
  if(plainReceipts){const reader=await sandbox.connect(target);try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');const capture=await captureFeeOriginalBusinessRows162(owner.business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});assert.equal(verifyOwnerMixedFeeSource(capture).fullOwnerSourceConsistencyVerified,true);}finally{await reader.query('ROLLBACK');await reader.end();}}
  if(openingGraph)await exerciseCustodyIntervalGraph163({admin,finance,owner,channel,directory:result.directory});
  if(aliases){await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_external_alias163.sql','utf8'));await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_external_alias163_retirement.sql','utf8'));await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_external_alias163_workspace.sql','utf8'));await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_custody_interval163_aliases.sql','utf8'));const canonical=inventory.envelopes.find(row=>row.envelopeId===receiptFixture.receipts[0].envelopeId);assert(canonical);await exerciseOwnerExternalAlias163({admin,finance,owner,epoch,canonical,directory:result.directory,httpContext:context});inventory=await read();}
  if(aliases){await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_external_alias163_identity.sql','utf8'));await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_external_alias163_matching.sql','utf8'));await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_external_alias163_match_workspace.sql','utf8'));const canonical=inventory.envelopes.find(row=>row.envelopeId===receiptFixture.receipts[0].envelopeId);await exerciseOwnerExternalAliasIdentity163({admin,finance,owner,canonical,directory:result.directory,httpContext:context});inventory=await read();}
  if(aliases){await sandbox.applyHeldSql(admin,await readFile('planning/proposals/owner_external_alias163_source.sql','utf8'));await exerciseOwnerExternalAliasSource163({sandbox,target,admin,owner,directory:result.directory});}
  await assert.rejects(read(owner.auth(),randomUUID()));await assert.rejects(read(owner.auth(),channel,'2026-07-31','2026-07-31'));
  const foreign=owner.auth();foreign[7]=randomUUID();await assert.rejects(read(foreign));const expired=owner.auth();expired[6]=new Date(0);await assert.rejects(read(expired));
  await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business]);try{assert.deepEqual(await read(),inventory);}finally{await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=true,version=version+1 WHERE business_id=$1',[owner.business]);}
  assert.equal((await admin.query('SELECT count(*)::integer AS count FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].count,before);
 }finally{await admin.query('REVOKE EXECUTE ON FUNCTION '+signature+' FROM crest_finance_preview');}
 for(const role of ['crest_finance_preview','crest_web','crest_export','crest_backup_reader'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);
 await writeFile(result.directory+(httpReceipts?'/custody-interval-receipt-http.json':embedded?'/custody-interval-receipts.json':matching?'/custody-interval-matching.json':boundaries?'/custody-interval-boundaries.json':'/custody-interval-inventory.json'),JSON.stringify({sourceSchemaVersion:162,proposalRegistered:false,populatedEmbeddedReceiptBranchVerified:embedded,correctionAwareMatchingVerified:matching,boundariesVerified:boundaries,inventory,exactRetainedMovementRowsVerified:true,selectedDateBookSumsVerified:true,pausedReadVerified:true,foreignAndExpiredAndInvalidWindowRefused:true,financialEventsUnchanged:true,fixtureGrantRevoked:true,productionActivation:false},null,2)+'\n');return result;
}});}
