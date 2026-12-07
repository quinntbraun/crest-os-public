import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {postgresJsonb} from '../../src/bookkeeping/postgres-jsonb.ts';
import {custodyAliasFixture168} from './period-close-custody-aliases168.mjs';
import {prepareOwnerCustodyIntervalAliasGraph,reviewOwnerCustodyIntervalAliasGraph} from '../../src/bookkeeping/owner-custody-interval-aliases.ts';
import {prepareOwnerCustodyInitialInterval,reviewOwnerCustodyInitialIntervalSources} from '../../src/bookkeeping/owner-custody-initial-interval.ts';
export async function exercisePeriodCloseCustodyGraph168(admin){
 let compared=0,refused=0,positive=0;
 const evidence={reference:'Synthetic source-bound timing review',sha256:'a'.repeat(64)};
 for(const name of ['synthetic-initial-interval','synthetic-initial-one-day']){
  const raw=JSON.parse(await readFile('tests/fixtures/owner-custody167/'+name+'.json','utf8')),source=raw.intervalSource,request={channelId:raw.channelId,throughOn:raw.throughOn},plan=prepareOwnerCustodyInitialInterval(raw,raw.businessId,request);
  const decisions={sourceInventorySha256:raw.sourceInventorySha256,aliasSequence:plan.aliasSequence,attestation:{scope:'crest_business_activity',reviewed:true,evidence,reason:'Synthetic review of documented business activity'},timing:plan.timingEvidenceRequired.map(row=>({...row,expectedClearOn:'2026-08-01',evidence})),exceptions:[]};
  for(const reviewed of [true,false]){
   const sent={...decisions,attestation:{...decisions.attestation,reviewed}},expected=reviewOwnerCustodyInitialIntervalSources(raw,raw.businessId,request,sent),actual=(await admin.query('SELECT crest_private.period_close_custody_graph_v168($1::jsonb,$2::jsonb,$3::jsonb) AS result',[source,{...sent,sourceInventorySha256:source.sourceInventorySha256},raw.cutoverBoundary.boundary])).rows[0].result;
   for(const key of ['controls','totals','timing','movements','suppliedArithmeticVerified','currentMatchingReviewed','decisionCalculationVerified','sourceCompletenessVerified','externalCoverageVerified','closeAuthorized'])assert.deepEqual(actual[key],expected[key]);assert.equal(actual.documentedAllocationCoverageVerified,expected.coverage.documentedAllocationCoverageVerified);compared++;
  }
  for(const patch of [{...decisions,sourceInventorySha256:'f'.repeat(64)},{...decisions,aliasSequence:'999'},{...decisions,timing:[...decisions.timing,{movementId:source.movements[0].id,offsetCents:'0',cents:'1',expectedClearOn:'2026-08-01',evidence}]}]){
   const sent={...patch,sourceInventorySha256:patch.sourceInventorySha256===raw.sourceInventorySha256?source.sourceInventorySha256:patch.sourceInventorySha256};await assert.rejects(admin.query('SELECT crest_private.period_close_custody_graph_v168($1::jsonb,$2::jsonb,$3::jsonb)',[source,sent,raw.cutoverBoundary.boundary]),{code:'22023'});refused++;
  }
 }
 for(const change of [()=>{},raw=>{raw.movements[0].cents='3';raw.endBookCents='97';Object.assign(raw.boundaries.end,{bookCents:'97',remainingLotCents:'97',controlBalanceCents:'97'});},raw=>{raw.movements[0].effectiveOn='2026-08-02';raw.endBookCents='100';Object.assign(raw.boundaries.end,{bookCents:'100',remainingLotCents:'100',controlBalanceCents:'100'});},raw=>{
  const id=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),envelope=raw.envelopes[0],match=envelope.activeMatch;for(const row of raw.envelopes){row.snapshot.receipt.content.signedCents='-3';row.snapshot.receipt.content.allocations[0].signedCents='-3';}Object.assign(raw.aliasActions[0].proof,{signedCents:'-3',businessCents:'-3'});
  match.body.slices.push({allocationId:id(7),allocationOffsetCents:'1',componentKind:'personal_funding',componentId:id(80),componentOffsetCents:'0',cents:'2'});envelope.claims.push({componentKind:'personal_funding',componentId:id(80),componentOffsetCents:'0',cents:'2',currentSourceSha256:'a'.repeat(64),affectedCents:'0',affectedRanges:[]});Object.assign(match.totals,{businessCents:'-3',personalFundingExternalCents:'-2'});
  raw.fundingSplits=[{id:id(80),eventId:id(21),ownerId:raw.ownerId,custodyCents:'1',personalCents:'2',personalKind:'contribution',expenseId:id(81),feeId:null}];raw.fundingBridge=[{id:id(80),eventId:id(21),sourceId:id(81),sourceKind:'expense',effectiveOn:'2026-07-01',sourceTotalCents:'3',custodyCents:'1',personalCents:'2',personalKind:'contribution',sourceSha256:'a'.repeat(64)}];
 }]){
  const raw=custodyAliasFixture168();change(raw);const {sourceInventorySha256,...material}=raw;void sourceInventorySha256;raw.sourceInventorySha256=createHash('sha256').update(postgresJsonb(material)).digest('hex');const request={channelId:raw.channelId,fromExclusiveOn:raw.fromExclusiveOn,throughOn:raw.throughOn},plan=prepareOwnerCustodyIntervalAliasGraph(raw,raw.businessId,request),decisions={sourceInventorySha256:raw.sourceInventorySha256,aliasSequence:raw.aliasSequence,attestation:{scope:'crest_business_activity',reviewed:true,evidence,reason:'Synthetic reviewed documented business activity'},timing:plan.timingEvidenceRequired.map(row=>({...row,expectedClearOn:'2026-08-03',evidence})),exceptions:[]};
  const expected=reviewOwnerCustodyIntervalAliasGraph(raw,raw.businessId,request,decisions),actual=(await admin.query('SELECT crest_private.period_close_custody_graph_v168($1::jsonb,$2::jsonb,NULL) AS result',[raw,decisions])).rows[0].result;
  for(const key of ['controls','totals','timing','movements','suppliedArithmeticVerified','currentMatchingReviewed','decisionCalculationVerified'])assert.deepEqual(actual[key],expected[key]);assert.equal(actual.documentedAllocationCoverageVerified,expected.coverage.documentedAllocationCoverageVerified);assert.equal(actual.decisionCalculationVerified,true);compared++;positive++;
 }
 return{custodyRetainedGraphCasesCompared:compared,custodyPositiveGraphCases:positive,custodyUnboundDecisionsRefused:refused,custodyClosePolicyEnabled:false};
}
