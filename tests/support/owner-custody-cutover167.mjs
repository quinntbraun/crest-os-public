import {exerciseCommittedInitialReviews167} from './owner-custody-initial-committed167.mjs';
import {exerciseHeldInitialReviews167} from './owner-custody-initial-reviews167.mjs';
import {prepareCustodyInitialSnapshotSourceVerifier} from '../../src/bookkeeping/owner-custody-initial-snapshot-sources.ts';
import {captureCustodyIntervalReviewRows165} from '../../src/security/current-business-source.ts';
import {readOwnerCustodyInitialInterval,reviewOwnerCustodyInitialIntervalSources} from '../../src/bookkeeping/owner-custody-initial-interval.ts';
import {parseOwnerCustodyCutoverBoundary} from '../../src/bookkeeping/owner-custody-cutover-boundary.ts';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID,createHash} from 'node:crypto';
import {saveOwnerCustodyFee} from '../../src/bookkeeping/owner-custody-fee-command.ts';
export async function exerciseHeldCutover167({sandbox,target,admin,finance,owner,directory,context,committed=false}){
 const bytes=await readFile('planning/proposals/owner_custody_cutover167.sql'),signature='crest_commands.read_fictional_owner_custody_cutover_boundary(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)';
 const catalog=async()=>(await admin.query("SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS args,p.proowner::text,p.proacl::text,pg_get_functiondef(p.oid) AS definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest','crest_private','crest_commands') AND p.prokind IN('f','p') ORDER BY p.oid")).rows;
 const initialBytes=await readFile('planning/proposals/owner_custody_initial_interval167.sql'),initialSignature='crest_commands.read_fictional_owner_custody_initial_interval(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)';
 const v2Bytes=await readFile('planning/proposals/owner_custody_initial_interval167_v2.sql'),v2Signature=initialSignature.replace('initial_interval(', 'initial_interval_v2(');
 const before=await catalog();await sandbox.applyHeldSql(admin,bytes.toString());await sandbox.applyHeldSql(admin,initialBytes.toString());await sandbox.applyHeldSql(admin,v2Bytes.toString());
 try{
  for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,signature])).rows[0].allowed,false);
  await admin.query('GRANT EXECUTE ON FUNCTION '+signature+' TO crest_finance_preview');
  for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,initialSignature])).rows[0].allowed,false);
  await admin.query('GRANT EXECUTE ON FUNCTION '+initialSignature+' TO crest_finance_preview');
  for(const role of ['crest_web','crest_export','crest_backup_reader','crest_finance_preview'])assert.equal((await admin.query("SELECT has_function_privilege($1,$2,'EXECUTE') AS allowed",[role,v2Signature])).rows[0].allowed,false);
  await admin.query('GRANT EXECUTE ON FUNCTION '+v2Signature+' TO crest_finance_preview');
  const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
  const cutover=(await admin.query('SELECT cutover_on::text FROM crest.opening_cutovers WHERE business_id=$1',[owner.business])).rows[0];assert(cutover);
  const funds=await query('SELECT crest_commands.read_fictional_owner_money_directory_v2($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::date,$10::text,$11::uuid) AS result',[...owner.auth(),'2026-07-01','custody',null]);
  const openingLots=(await admin.query('SELECT l.id FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) JOIN crest.opening_cutovers c ON(c.business_id,c.event_id)=(m.business_id,m.event_id) WHERE l.business_id=$1',[owner.business])).rows;
  const lot=funds.rows.find(row=>openingLots.some(x=>x.id===row.id)&&BigInt(row.availableCents)>0n);assert(lot,'real globally unconsumed opening custody slice required');
  const channel=(await admin.query('SELECT * FROM crest.money_channel_versions WHERE business_id=$1 AND channel_id=$2 AND effective_from<=$3 ORDER BY effective_from DESC,version DESC LIMIT 1',[owner.business,lot.channelId,cutover.cutover_on])).rows[0];assert(channel);
  const call=auth=>query('SELECT crest_commands.read_fictional_owner_custody_cutover_boundary($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid) AS result',[...auth,lot.channelId]);
  await finance.query('BEGIN');let opening,sentFee;
  try{
   opening=await call(owner.auth());parseOwnerCustodyCutoverBoundary(opening,owner.business,lot.channelId);assert.equal(opening.kind,'cutover_before_ordinary_activity');assert.equal(opening.boundary.lotsAndControlTie,true);assert.equal(opening.closeAuthorized,false);
   const request={channelId:lot.channelId,throughOn:'2026-07-31'},beforeInitial=await readOwnerCustodyInitialInterval(query,owner.auth(),owner.business,request);
   const epoch=(await admin.query('SELECT active_epoch FROM crest_private.business_recovery_authorities WHERE business_id=$1',[owner.business])).rows[0].active_epoch,feeId=randomUUID(),componentId=randomUUID();
   const sent={operation:{operationId:randomUUID(),recoveryEpoch:epoch,feeId,componentId},body:{feeId,componentId,actualOn:cutover.cutover_on,channelId:channel.channel_id,channelVersion:String(channel.version),cents:'1',economicFee:{businessId:owner.business,providerNamespace:channel.provider_namespace,externalAccountId:channel.account_id,namespace:'SyntheticCutover167',id:randomUUID(),normalizationRule:'exact_case_v1'},debitEvidence:{namespace:'SyntheticCutover167Debit',id:randomUUID(),rawReference:'Synthetic ordinary cutover-day fee',confirmation:'Reviewed actual debit'},feeEvidence:{reference:'Synthetic cutover boundary regression',sha256:'e'.repeat(64)},reason:'Synthetic same-day opening separation',selectedSlices:[{lotId:lot.id,offsetCents:lot.slices[0].offsetCents,cents:'1'}]}};
   sentFee=sent;assert.equal((await saveOwnerCustodyFee(query,owner.auth(),owner.business,epoch,sent)).state,'committed');
   await finance.query('SET CONSTRAINTS ALL IMMEDIATE');
   assert.deepEqual(await call(owner.auth()),opening,'ordinary same-date posting must not change original opening boundary');
   const afterInitial=await readOwnerCustodyInitialInterval(query,owner.auth(),owner.business,request),evidence={reference:'Synthetic initial-period source review',sha256:'f'.repeat(64)};
   const reviewed=reviewOwnerCustodyInitialIntervalSources(afterInitial.raw,owner.business,request,{sourceInventorySha256:afterInitial.plan.sourceInventorySha256,aliasSequence:afterInitial.plan.aliasSequence,attestation:{scope:'crest_business_activity',reviewed:true,evidence,reason:'Synthetic review of documented initial business activity'},timing:afterInitial.plan.timingEvidenceRequired.map(part=>({...part,expectedClearOn:'2026-08-01',evidence})),exceptions:[]});
   assert.equal(reviewed.suppliedArithmeticVerified,true);assert.equal(reviewed.closeAuthorized,false);
   assert.equal(BigInt(reviewed.totals.bookChangeCents),BigInt(beforeInitial.plan.components.filter(row=>row.effectiveOn>=opening.cutoverOn&&row.effectiveOn<=request.throughOn).reduce((sum,row)=>sum+BigInt(row.signedCents),0n))-1n);
   await writeFile(directory+'/held167-initial-interval-response.json',JSON.stringify(afterInitial.raw)+'\n');
   // The existing day-end boundary deliberately includes the ordinary posting.
   await finance.query('SET LOCAL ROLE crest_finance_account_owner');
   const actual=await query('SELECT crest_private.owner_custody_interval_boundary_data($1::uuid,$2::uuid,$3::uuid,$4::date) AS result',[owner.business,lot.channelId,channel.account_id,cutover.cutover_on]);
   assert.equal(BigInt(actual.bookCents),BigInt(opening.boundary.bookCents)-1n);assert.equal(actual.lotsAndControlTie,true);
  }finally{await finance.query('ROLLBACK');}
  const foreign=owner.auth();foreign[7]=randomUUID();await assert.rejects(call(foreign));const expired=owner.auth();expired[6]=new Date(0);await assert.rejects(call(expired));
  assert.deepEqual(await call(owner.auth()),opening,'rollback must restore all genuine posting effects');
  // A second genuine posting is committed only in this disposable synthetic
  // database, so a real read-only full-source snapshot can reconstruct it.
  await finance.query('BEGIN');try{assert.equal((await saveOwnerCustodyFee(query,owner.auth(),owner.business,sentFee.operation.recoveryEpoch,sentFee)).state,'committed');await finance.query('COMMIT');}catch(error){await finance.query('ROLLBACK');throw error;}
  const sameRequest={channelId:lot.channelId,throughOn:opening.cutoverOn},same=await readOwnerCustodyInitialInterval(query,owner.auth(),owner.business,sameRequest),evidence={reference:'Synthetic one-day initial source review',sha256:'f'.repeat(64)};
  const dayReview=reviewOwnerCustodyInitialIntervalSources(same.raw,owner.business,sameRequest,{sourceInventorySha256:same.plan.sourceInventorySha256,aliasSequence:same.plan.aliasSequence,attestation:{scope:'crest_business_activity',reviewed:true,evidence,reason:'Synthetic one-day initial activity review'},timing:same.plan.timingEvidenceRequired.map(part=>({...part,expectedClearOn:'2026-08-01',evidence})),exceptions:[]});
  assert.equal(dayReview.suppliedArithmeticVerified,true);assert.equal(dayReview.totals.bookChangeCents,'-1');assert.equal(dayReview.totals.outstandingStartCents,'0');assert.equal(dayReview.totals.outstandingEndCents,'-1');
  const reader=await sandbox.connect(target);let capture;try{await reader.query('SET ROLE crest_export');await reader.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');capture=await captureCustodyIntervalReviewRows165(owner.business,async(sql,args)=>(await reader.query(sql,args)).rows,()=>{});}finally{await reader.query('ROLLBACK');await reader.end();}
  const verify=prepareCustodyInitialSnapshotSourceVerifier(capture);assert.equal(verify(same.raw).initialOpeningBoundaryReconstructed,true);
  const monthly=await readOwnerCustodyInitialInterval(query,owner.auth(),owner.business,{channelId:lot.channelId,throughOn:'2026-07-31'});const verifiedMonthly=verify(monthly.raw);assert.equal(verifiedMonthly.initialRetainedSnapshotSourcesVerified,true);assert.equal(verifiedMonthly.historicalEvidenceMembershipCompletenessVerified,false);assert.equal(verifiedMonthly.initialFullRetainedSnapshotSourceVerified,false);
  const forged=structuredClone(same.raw);forged.cutoverBoundary.openingCommitSequence=forged.intervalSource.financeSequence;let {sourceSha256,...inner}=forged.cutoverBoundary;void sourceSha256;forged.cutoverBoundary.sourceSha256=createHash('sha256').update((await import('../../src/bookkeeping/fee-source-hashes.ts')).feeSourceJsonb(inner)).digest('hex');const {sourceInventorySha256,...outer}=forged;void sourceInventorySha256;forged.sourceInventorySha256=createHash('sha256').update((await import('../../src/bookkeeping/fee-source-hashes.ts')).feeSourceJsonb(outer)).digest('hex');assert.throws(()=>verify(forged));
  await writeFile(directory+'/held167-initial-one-day-response.json',JSON.stringify(same.raw)+'\n');await writeFile(directory+'/held167-initial-source-capture.json',JSON.stringify(capture)+'\n');
  const persistence=await exerciseHeldInitialReviews167({client:finance,owner,initial:same,directory,context});
  const committedProof=committed?await exerciseCommittedInitialReviews167({sandbox,target,admin,finance,owner,initial:same,directory,context}):null;
  const proof={committed:committedProof,persistence,oneDayInitialSourceAndDecisionVerified:true,independentInitialBoundaryAndHistoryReconstructed:true,resealedWrongOpeningCutoffRefused:true,secondFeeCommittedOnlyDisposableSyntheticDatabase:true,initialIntervalV2CandidateSha256:createHash('sha256').update(v2Bytes).digest('hex'),initialIntervalCandidateSha256:createHash('sha256').update(initialBytes).digest('hex'),initialSourceAndDecisionAdapterVerified:true,cutoverAdapterVerified:true,initialBookAndTimingArithmeticVerified:true,candidateSha256:createHash('sha256').update(bytes).digest('hex'),registeredBase:166,openingPostingVerified:true,sameDateOrdinaryPostingExcluded:true,legacyDayEndIncludesOrdinaryPosting:true,originalApprovedOpeningStable:true,noNormalRoleGrants:true,foreignAndExpiredAccessRefused:true,syntheticPostingRolledBack:true,normalRegistryChanged:false,closeAuthorized:false,realUseReady:false};
  await writeFile(directory+'/held167-cutover-proof.json',JSON.stringify(proof,null,2)+'\n');return proof;
 }finally{if(!committed){
  await admin.query('DROP FUNCTION '+v2Signature);await admin.query('DROP FUNCTION '+initialSignature);await admin.query('DROP FUNCTION '+signature);await admin.query('DROP FUNCTION crest_private.owner_custody_cutover_boundary_data(uuid,uuid)');await admin.query('DROP FUNCTION crest_private.owner_custody_sequence_boundary_data(uuid,uuid,uuid,date,bigint)');assert.deepEqual(await catalog(),before);
 }}
}
