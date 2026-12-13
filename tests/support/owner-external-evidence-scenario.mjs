import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {recoveryCluster} from './recovery-drill.mjs';
import {migrationSandbox} from './migration-sandbox.mjs';
import {installProviderSchema} from './provider-schema.mjs';
import {createConfirmedBookingFixture} from './confirmed-booking-fixture.mjs';
import {seedPostedOpeningRecovery} from './posted-opening-recovery-fixture.mjs';
import {saveOwnerExternalEvidence,lookupOwnerExternalEvidence} from '../../src/bookkeeping/owner-external-evidence-command.ts';
import {reviewOwnerExternalEvidence} from '../../src/bookkeeping/owner-external-evidence-contract.ts';
import {exerciseOwnerExternalEvidenceSources} from './owner-external-evidence-source-candidate.mjs';
import {exerciseOwnerExternalEvidenceWorkspace} from './owner-external-evidence-workspace-candidate.mjs';
import {exerciseOwnerExternalEvidenceNormalFormats} from './owner-external-evidence-normal-formats.mjs';
import {captureOwnerExternalEvidenceRuntimeCatalog} from './owner-external-evidence-runtime-catalog.mjs';
import {ownerExternalEvidenceAvailable} from '../../src/bookkeeping/owner-external-evidence-capability.ts';
import {captureExternalEvidenceInstance158,exerciseExternalEvidenceInstance158} from './owner-external-evidence-instance158.mjs';
import {captureActualReturnInstance157} from './owner-actual-return-instance157.mjs';

const signature='crest_commands.save_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',lookupSignature='crest_commands.lookup_fictional_owner_external_evidence(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid)';
async function tx(client,work){await client.query('BEGIN');try{const result=await work();await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}}
export async function exerciseOwnerExternalEvidenceScenario({registered=false}={}){
 const directory=(registered?'.local/owner-external-evidence158-registered-':'.local/owner-external-evidence158-')+randomUUID();await mkdir(directory);let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);
  const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(157));
  const finance=await sandbox.connect(target),web=await sandbox.connect(target);await finance.query('SET ROLE crest_finance_preview');await web.query('SET ROLE crest_web');
  const bootstrap=(await admin.query("SELECT id FROM crest_private.actors WHERE system_key='security_bootstrap'")).rows[0].id,owner=await createConfirmedBookingFixture({client:admin,web,bootstrap})();
  await seedPostedOpeningRecovery({admin,web,finance,owner});
  const plan=JSON.parse(await readFile('planning/OWNER_EXTERNAL_EVIDENCE158_PLAN.json')),sql=await readFile(plan.file,'utf8');
  assert.equal(createHash('sha256').update(sql).digest('hex'),plan.sha256);assert.equal(plan.registered,false);
  if(registered){
   const priorRegistry=JSON.parse(await readFile('tests/support/registered157-migration-checksums.json')),before=await captureActualReturnInstance157({admin,target,business:owner.business,registry:priorRegistry});
   await sandbox.apply(target,await sandbox.prefix(158));
   const after=await captureExternalEvidenceInstance158({admin,target,business:owner.business,expectedEvidence:{envelopes:0,revisions:0,investigationItems:0}});
   for(const source of before.capture.sources){const next=after.capture.sources.find(row=>row.source===source.source);assert(next);assert.deepEqual(next,source,source.source);}
   const priorNames=new Set(before.capture.sources.map(source=>source.source));assert.deepEqual(after.capture.foreignKeys.filter(key=>priorNames.has(key.source)),before.capture.foreignKeys);
   await writeFile(directory+'/registered-upgrade-preservation.json',JSON.stringify({priorSourceCount:233,newSourceCount:235,everyPriorSourceRowAndColumnUnchanged:true,priorForeignKeysUnchanged:true,newEvidenceInitiallyEmpty:true},null,2)+'\n');
  }else await sandbox.applyHeldSql(admin,sql);
  for(const functionName of[signature,lookupSignature]){
   assert.equal((await admin.query('SELECT has_function_privilege($1,$2,$3) AS allowed',['crest_finance_preview',functionName,'EXECUTE'])).rows[0].allowed,true);
  }
  const channel=(await admin.query("SELECT channel_id,version::text,id FROM crest.money_channel_versions WHERE business_id=$1 AND ownership_scope='mixed_personal' ORDER BY version DESC LIMIT 1",[owner.business])).rows[0];assert(channel);
  const doc={reference:'Synthetic redacted external excerpt',sha256:'a'.repeat(64)},allocation=(scope,signedCents)=>({id:randomUUID(),scope,signedCents,reason:'Synthetic explicit business boundary',evidence:doc});
  const first={reference:{operationId:randomUUID(),recoveryEpoch:owner.epoch,envelopeId:randomUUID(),revisionId:randomUUID()},channelId:channel.channel_id,channelVersion:channel.version,identity:{namespace:'EvidenceTest',id:'=SUM(1,2)-'+randomUUID()},previousRevisionId:null,content:{externalOn:'2026-07-01',signedCents:'1375',providerStatus:'confirmed',rawReference:'Synthetic provider reference',evidence:doc,reason:'Synthetic explicit partition review',allocations:[allocation('business','475'),allocation('personal','900')]}};
  const query=async(sql,args)=>(await finance.query(sql,args)).rows[0].result;
  assert.equal(await tx(finance,()=>ownerExternalEvidenceAvailable(query)),true);
  assert.equal(await tx(web,()=>ownerExternalEvidenceAvailable(async(sql,args)=>(await web.query(sql,args)).rows[0].result)),false);
  const save=input=>tx(finance,()=>saveOwnerExternalEvidence(query,owner.auth(),owner.business,owner.epoch,input));
  const lookup=reference=>tx(finance,()=>lookupOwnerExternalEvidence(query,owner.auth(),owner.business,owner.epoch,reference));
  const before=await admin.query('SELECT count(*)::int AS n FROM crest.financial_events');
  const saved=await save(first);assert.equal(saved.state,'committed');assert.equal(saved.receipt.sequence,'1');
  assert.equal(reviewOwnerExternalEvidence(saved.receipt.content).totals.excludedPersonalCents,'900');
  assert.deepEqual(await save(first),saved);assert.deepEqual(await lookup(first.reference),saved);
  assert.equal((await save({...first,content:{...first.content,reason:'Synthetic changed original operation payload'}})).state,'conflict');
  const raw=async input=>tx(finance,async()=>query('SELECT crest_commands.save_fictional_owner_external_evidence($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb) AS result',[...owner.auth(),owner.epoch,JSON.stringify(input)]));
  const duplicate={...first,reference:{...first.reference,operationId:randomUUID(),envelopeId:randomUUID(),revisionId:randomUUID()}};
  await assert.rejects(raw(duplicate),error=>error.code==='23505'&&error.message==='OWNER_EXTERNAL_EVIDENCE_ALREADY_RETAINED');
  const unallocated=structuredClone(duplicate);unallocated.identity.id=randomUUID();unallocated.content.allocations.pop();
  await assert.rejects(raw(unallocated),error=>error.code==='23514'&&error.message==='OWNER_EXTERNAL_EVIDENCE_PARTITION_REQUIRED');
  const missing=structuredClone(duplicate);missing.content.allocations[1].evidence=null;
  await assert.rejects(raw(missing),error=>error.code==='22023'&&error.message==='OWNER_EXTERNAL_EVIDENCE_INPUT_REQUIRED');
  const updated={...first,reference:{...first.reference,operationId:randomUUID(),revisionId:randomUUID()},previousRevisionId:first.reference.revisionId,content:{...first.content,reason:'Synthetic unknown ownership remains under investigation',allocations:[allocation('business','475'),allocation('unknown','900')]}};
  const next=await save(updated);assert.equal(next.state,'committed');assert.equal(next.receipt.sequence,'2');assert.equal(reviewOwnerExternalEvidence(next.receipt.content).ownershipReviewed,false);
  assert.deepEqual(await lookup(first.reference),saved);
  await assert.rejects(save({...updated,reference:{...updated.reference,operationId:randomUUID(),revisionId:randomUUID()}}),error=>error.code==='40001'&&error.message==='OWNER_EXTERNAL_EVIDENCE_REVISION_CHANGED');
  const peer=await sandbox.connect(target);await peer.query('SET ROLE crest_finance_preview');
  const successor=()=>({...updated,reference:{...updated.reference,operationId:randomUUID(),revisionId:randomUUID()},previousRevisionId:updated.reference.revisionId});
  const racing=await Promise.allSettled([save(successor()),tx(peer,()=>saveOwnerExternalEvidence(async(sql,args)=>(await peer.query(sql,args)).rows[0].result,owner.auth(),owner.business,owner.epoch,successor()))]);
  assert.equal(racing.filter(result=>result.status==='fulfilled'&&result.value.state==='committed').length,1);
  assert.equal(racing.filter(result=>result.status==='rejected'&&result.reason.code==='40001'&&result.reason.message==='OWNER_EXTERNAL_EVIDENCE_REVISION_CHANGED').length,1);
  assert.deepEqual(await lookup(first.reference),saved);
  const forged=await sandbox.connect(target);await forged.query('SET ROLE crest_finance_account_owner');
  await assert.rejects(forged.query('UPDATE crest.owner_external_evidence_revisions SET content=content'),error=>error.code==='42501');
  await assert.rejects(admin.query('DELETE FROM crest.owner_external_evidence_revisions'),error=>error.code==='55000'&&error.message==='CREST_RETAINED_COMMAND_HISTORY');
  const workspace=await exerciseOwnerExternalEvidenceWorkspace({sandbox,target,admin,finance,owner,first,saved,directory});
  const normalFormats=await exerciseOwnerExternalEvidenceNormalFormats({sandbox,target,web,owner,directory});
  await admin.query('UPDATE crest_private.business_recovery_authorities SET writes_enabled=false,version=version+1 WHERE business_id=$1',[owner.business]);
  assert.deepEqual(await lookup(first.reference),saved);await assert.rejects(save({...updated,reference:{...updated.reference,operationId:randomUUID(),revisionId:randomUUID()},previousRevisionId:updated.reference.revisionId}));
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.financial_events')).rows[0].n,before.rows[0].n);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.owner_external_envelopes')).rows[0].n,42);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM crest.owner_external_evidence_revisions')).rows[0].n,53);
  const instance=registered?await exerciseExternalEvidenceInstance158({sandbox,admin,target,business:owner.business,directory}):undefined;
  const portability=await exerciseOwnerExternalEvidenceSources({sandbox,target,admin,business:owner.business,directory,registered,instance});
  const runtimeCatalog=await captureOwnerExternalEvidenceRuntimeCatalog({sandbox,target,directory,registered});
  await writeFile(directory+'/result.json',JSON.stringify({registered,baseVersion:157,sourceSchemaVersion:registered?158:157,migrationSha256:createHash('sha256').update(sql).digest('hex'),canonicalIdentityRetained:true,exactPartitions:true,unknownNotExcluded:true,appendOnlyRevisionChain:true,originalLookupAfterRevision:true,staleRevisionRefused:true,concurrentRevisionOneWinner:true,pausedLookupAndWriteRefusal:true,financialEventsUnchanged:true,temporaryTestGrants:false,businessSourceExportAccepted:true,independentRestoreAccepted:true,workspace,normalFormats,portability,runtimeCatalog,ownerRuntimeAdmitted:false,productionActivation:false},null,2)+'\n');
  console.log(JSON.stringify({directory}));
 }finally{await sandbox?.close();await cluster?.close();}
}
