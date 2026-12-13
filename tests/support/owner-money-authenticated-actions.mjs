import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {command} from './invoice-outstanding-fixture.mjs';
import {ownerFundingEditSignatures} from '../../src/bookkeeping/owner-funding-edit-capability.ts';
import {ownerCapitalReturnSignatures} from '../../src/bookkeeping/owner-capital-return-capability.ts';
import {ownerReturnReversalSignatures} from '../../src/bookkeeping/owner-return-reversal-capability.ts';
import {prepareOwnerFundingEdit} from '../../src/bookkeeping/owner-funding-edit-selection.ts';
import {selectOwnerCapitalReturnSources} from '../../src/bookkeeping/owner-capital-return-selection.ts';
import {prepareOwnerReturnReversal} from '../../src/bookkeeping/owner-return-review-contract.ts';
async function tx(client,work){await client.query('BEGIN');try{const value=await work();await client.query('COMMIT');return value;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseAuthenticatedOwnerActions({admin,finance,owner,call,registeredPermissions=false}){
 const on='2026-07-01',references=[],originals=[];
 for(const signature of [...ownerFundingEditSignatures,...ownerCapitalReturnSignatures,...ownerReturnReversalSignatures]){if(registeredPermissions)assert.equal((await admin.query("SELECT has_function_privilege('crest_finance_preview',to_regprocedure($1),'EXECUTE') AS allowed",[signature])).rows[0].allowed,true);else await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');}
 const read=async kind=>{const response=await call('owner-money-directory',{kind,actualOn:on,afterId:null});assert.equal(response.status,200);return response.json();};
 const options=async()=>{const response=await call('owner-money-options',{actualOn:on});assert.equal(response.status,200);return response.json();};
 const before=await read('obligation'),equity=randomUUID();
 await tx(finance,()=>command(finance,'save_finance_account',[...owner.auth(),owner.epoch,randomUUID(),1,equity,'0',{identity:{code:'3100',accountType:'equity',normalSide:'credit',controlKind:null,reportRole:'equity'},name:'Synthetic owner capital',active:true,reason:null}]));
 await tx(finance,()=>command(finance,'approve_fixed_finance_mapping',[...owner.auth(),owner.epoch,randomUUID(),'owner_contribution','0',equity,'2026-01-01','Synthetic explicit capital mapping']));
 const history=async()=>{const result=[];for(const table of ['financial_events','journal_entries','journal_lines','owner_obligations','owner_custody_lots'])result.push({table,rows:(await admin.query('SELECT id::text,row_to_json(t)::text AS value FROM crest.'+table+' t WHERE business_id=$1 ORDER BY id',[owner.business])).rows});return result;};
 const retained=await history();
 async function funding(direction,root,cents='1'){
  const setup=await options(),input=prepareOwnerFundingEdit({direction,root,cents,actualOn:on,recoveryEpoch:owner.epoch,operationId:randomUUID(),correctionId:randomUUID(),resultId:randomUUID(),payableMappingId:setup.payableMappingId,contributionMappingId:setup.contributionMappingId,evidence:{reference:'Synthetic reviewed funding classification',sha256:'a'.repeat(64)},reason:'Synthetic explicit source classification correction'}),reference={direction,reference:input.save.reference},payload={reviewEpoch:owner.epoch,save:input};
  const response=await call('owner-money-funding-edit-save',payload);assert.equal(response.status,200);const saved=await response.json();assert.equal(saved.state,'committed');assert.equal(saved.receipt.cents,cents);
  const lookup=await call('owner-money-funding-edit-lookup',{reviewEpoch:owner.epoch,reference});const lookupBody=await lookup.json();assert.equal(lookup.status,200,typeof lookupBody?.error==='string'&&/^[A-Z_]+$/.test(lookupBody.error)?lookupBody.error:'OWNER_RETURN_LOOKUP_REFUSED');assert.deepEqual(lookupBody,saved);
  const replay=await call('owner-money-funding-edit-save',payload);assert.equal(replay.status,200);assert.deepEqual(await replay.json(),saved);
  references.push({family:'funding-edit',reference,saved});return {input,saved};
 }
 const direct=await funding('obligation_to_contribution',before.rows.find(row=>row.sourceKind==='approved_opening'&&BigInt(row.availableCents)>=3n),'3');assert.equal(direct.saved.receipt.newContributionCents,'3');
 const capital=await read('contribution'),root=capital.rows.find(row=>row.id===direct.input.save.reference.contributionId);assert(root);
 const setup=await options(),unopened=prepareOwnerFundingEdit({direction:'contribution_to_obligation',root,cents:'1',actualOn:'2026-08-01',recoveryEpoch:owner.epoch,operationId:randomUUID(),correctionId:randomUUID(),resultId:randomUUID(),payableMappingId:setup.payableMappingId,contributionMappingId:setup.contributionMappingId,evidence:{reference:'Synthetic unavailable period review',sha256:'d'.repeat(64)},reason:'Synthetic period refusal check'}),beforeRefusal=(await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n;
 const refused=await call('owner-money-funding-edit-save',{reviewEpoch:owner.epoch,save:unopened});assert.equal(refused.status,409);assert.deepEqual(await refused.json(),{error:'OWNER_FUNDING_EDIT_SETUP_REQUIRED'});assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n,beforeRefusal);
 const forward=await funding('contribution_to_obligation',root),debts=await read('obligation'),converted=debts.rows.find(row=>row.id===forward.input.save.reference.obligationId);
 const restored=await funding('obligation_to_contribution',converted);assert.equal(restored.input.save.reference.contributionId,null);assert.equal(restored.saved.receipt.newContributionCents,'0');assert.deepEqual((await read('contribution')).summary,capital.summary);
 const returns=[];
 for(const flow of ['external','noncash_designation']){
  const contributions=await read('contribution'),funds=await read('custody'),setup=await options(),source=contributions.rows.find(row=>BigInt(row.availableCents)>0n),channel=setup.channels.find(channel=>channel.ownerId===source.ownerId&&funds.rows.some(row=>row.channelId===channel.id&&BigInt(row.availableCents)>0n));assert(source&&channel);
  const reference={operationId:randomUUID(),recoveryEpoch:owner.epoch,settlementId:randomUUID()},save={reference,channelId:channel.id,channelVersion:channel.version,actualOn:on,flow,...selectOwnerCapitalReturnSources(source,funds.rows,channel,'1'),evidence:{reference:'Synthetic confirmed owner capital return',sha256:'b'.repeat(64)},reason:'Synthetic explicit one-cent capital return',externalIdentity:flow==='external'?{namespace:'OwnerCapitalReturn',id:randomUUID(),rawReference:'Synthetic return transaction'}:null},payload={reviewEpoch:owner.epoch,save};
  if(flow==='external'){const count=(await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n,refusal=await call('owner-money-capital-return-save',{reviewEpoch:owner.epoch,save:{...save,reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,settlementId:randomUUID()},actualOn:'2026-08-01'}});assert.equal(refusal.status,409);assert.deepEqual(await refusal.json(),{error:'OWNER_CAPITAL_RETURN_SETUP_REQUIRED'});assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.financial_events WHERE business_id=$1',[owner.business])).rows[0].n,count);}
  const response=await call('owner-money-capital-return-save',payload);assert.equal(response.status,200,JSON.stringify(await response.json()));const saved=await response.json();assert.equal(saved.state,'committed');assert.equal(saved.receipt.cents,'1');
  const lookup=await call('owner-money-capital-return-lookup',{reviewEpoch:owner.epoch,reference});assert.equal(lookup.status,200);assert.deepEqual(await lookup.json(),saved);
  const replay=await call('owner-money-capital-return-save',payload);assert.equal(replay.status,200);assert.deepEqual(await replay.json(),saved);
  references.push({family:'capital-return',reference,saved});returns.push(saved);
 }
 const original=returns[0],reviewResponse=await call('owner-money-return-reversal-review',{settlementId:original.receipt.settlementId,actualOn:on});assert.equal(reviewResponse.status,200);const review=await reviewResponse.json();assert.equal(review.availableCents,'1');
 const reversal=prepareOwnerReturnReversal(review,{cents:'1',reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,reversalId:randomUUID()},evidence:{reference:'Synthetic verification: no movement actually took place',sha256:'c'.repeat(64)},reason:'Synthetic correction of erroneously recorded return'});
 const response=await call('owner-money-return-reversal-save',{reviewEpoch:owner.epoch,save:reversal});assert.equal(response.status,200);const saved=await response.json();assert.equal(saved.state,'committed');
 const reference=reversal.reference,lookup=await call('owner-money-return-reversal-lookup',{reviewEpoch:owner.epoch,reference});assert.equal(lookup.status,200);assert.deepEqual(await lookup.json(),saved);
 const replay=await call('owner-money-return-reversal-save',{reviewEpoch:owner.epoch,save:reversal});assert.equal(replay.status,200);assert.deepEqual(await replay.json(),saved);references.push({family:'return-reversal',reference,saved});
 const after=await read('contribution');assert.equal(BigInt(after.summary.contributionCents)-BigInt(before.summary.contributionCents),2n);assert.equal(BigInt(before.summary.owedToOwnerCents)-BigInt(after.summary.owedToOwnerCents),3n);assert.equal(BigInt(before.summary.businessCustodyCents)-BigInt(after.summary.businessCustodyCents),1n);
 for(const source of retained)for(const row of source.rows){const current=(await admin.query('SELECT row_to_json(t)::text AS value FROM crest.'+source.table+' t WHERE business_id=$1 AND id=$2',[owner.business,row.id])).rows[0];assert.equal(current.value,row.value);originals.push(row.id);}
 return {references,proof:{genuineFundingCorrectionAndExactRestoration:true,directOpeningDebtReclassification:true,externalAndNoncashCapitalReturns:true,recordedNoMovementReturnReversal:true,missingPeriodRefusalsBeforeSubmission:true,originalHistoryPreserved:true,originalRowsChecked:originals.length,postedActions:6}};
}
