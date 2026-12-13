import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {customerUuid,customerVersion} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {parseOwnerExternalMatchSave} from './owner-external-match-contract.ts';
import {verifyOwnerExternalMatchRecoveryConsistency} from './owner-external-match-recovery-consistency.ts';
type Capture=Omit<CurrentBusinessRows,'profile'>&Readonly<{profile:string}>;
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
type Cut=Readonly<{start:bigint;end:bigint;sequence:bigint}>;
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_MATCH_CORRECTION_SOURCE_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function units(row:Row,key:string,positive=false){const value=text(row,key);require(customerVersion(value,true)&&(!positive||value!=='0'));return BigInt(value);}
// Replay supplied rows independently of the SQL projection. Older recorded
// matches remain evidence of their original rules; new command-version2 matches
// must not claim portions already corrected at their pinned finance sequence.
export function verifyOwnerExternalMatchCorrectionIntegrity(capture:Capture,options:Readonly<{allowCustodyFees?:boolean;allowMixedFees?:boolean;aliasSource?:CurrentBusinessRows['sources'][number]}>={}){
 const baseline=verifyOwnerExternalMatchRecoveryConsistency((capture.profile==='crest.owner-external-match-corrections-business-candidate.v1'||capture.profile==='crest.current-business-rows.v18')?{...capture,profile:'crest.owner-external-match-business-candidate.v1'}:capture,{allowCorrectionCommands:true,...options});
 const tables=new Map(capture.sources.map(source=>[source.source,source.rows]));
 const rows=(name:string)=>{const value=tables.get(name.includes('.')?name:'crest.'+name);require(value);return value;};
 const index=(name:string,key='id')=>new Map(rows(name).map(row=>[text(row,key),row]));
 const get=(map:Map<string,Row>,id:string|null|undefined)=>{require(typeof id==='string');const row=map.get(id);require(row);return row;};
 const events=index('financial_events'),groups=index('atomic_finance_groups'),reversals=index('owner_capital_return_reversals'),operations=index('crest_private.operations','operation_id');
 const consumptions=new Map<string,Row[]>(),restorations=new Map<string,Row[]>();
 for(const range of rows('owner_custody_range_movements')){
  const target=range.kind==='consume'?consumptions:range.kind==='restore'&&range.source_return_reversal_id!==null?restorations:null;if(!target)continue;
  const key=range.kind==='consume'?text(range,'movement_id'):text(range,'restoration_of_id'),prior=target.get(key)??[];prior.push(range);target.set(key,prior);
 }
 const cuts=new Map<string,Cut[]>();let correctedCents=0n;
 for(const movement of rows('owner_custody_movements')){
  if(movement.flow!=='external'||movement.cause!=='capital_return')continue;
  const event=get(events,movement.event_id),originals=[...(consumptions.get(text(movement,'id'))??[])].sort((a,b)=>text(a,'id')<text(b,'id')?-1:1),projected:Cut[]=[];let prefix=0n;
  require(movement.direction==='decrease'&&customerUuid(event.owner_settlement_id));
  for(const original of originals){
   const originalOffset=units(original,'offset_cents'),originalCents=units(original,'cents',true);
   for(const restoration of restorations.get(text(original,'id'))??[]){
    const reversal=get(reversals,restoration.source_return_reversal_id),restoredEvent=get(events,restoration.event_id),group=get(groups,restoredEvent.group_id),offset=units(restoration,'offset_cents'),cents=units(restoration,'cents',true),sequence=units(group,'commit_sequence',true);
    require(reversal.original_settlement_id===event.owner_settlement_id&&restoredEvent.owner_capital_return_reversal_id===reversal.id&&reversal.correction_kind==='erroneous_no_movement'&&restoration.lot_id===original.lot_id&&offset>=originalOffset&&offset+cents<=originalOffset+originalCents&&sequence>units(get(groups,event.group_id),'commit_sequence',true));
    projected.push(Object.freeze({start:prefix+offset-originalOffset,end:prefix+offset-originalOffset+cents,sequence}));correctedCents+=cents;
   }
   prefix+=originalCents;
  }
  require(prefix===units(movement,'cents',true));projected.sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:0);let end=0n;
  for(const part of projected){require(part.start>=end&&part.end>part.start&&part.end<=prefix);end=part.end;}
  if(projected.length)cuts.set(text(movement,'id'),projected);
 }
 const released=new Set(rows('owner_external_match_actions').filter(row=>row.action_kind==='release').map(row=>text(row,'target_match_id')));let correctionVersionMatches=0,legacyMatches=0,legacyClaimsCorrectedAtSave=0,affectedActiveMatches=0;
 for(const action of rows('owner_external_match_actions')){
  if(action.action_kind!=='match')continue;
  const body=parseOwnerExternalMatchSave(parseRecoveryJson(text(action,'body'))),operation=get(operations,action.operation_id),version=text(operation,'schema_version');let affected=false,legacyUnsupported=false;
  require(version==='1'||version==='2'||version==='3');if(version==='2'||version==='3')correctionVersionMatches++;else legacyMatches++;
  for(const slice of body.slices){
   if(slice.componentKind!=='custody_movement')continue;const start=BigInt(slice.componentOffsetCents),end=start+BigInt(slice.cents);
   for(const cut of cuts.get(slice.componentId)??[]){
    if(start>=cut.end||end<=cut.start)continue;affected=true;
    if(cut.sequence<=BigInt(body.expectedFinanceSequence)){require(version==='1');legacyUnsupported=true;}
   }
  }
  if(legacyUnsupported)legacyClaimsCorrectedAtSave++;if(affected&&!released.has(text(action,'id')))affectedActiveMatches++;
 }
 return Object.freeze({profile:'crest.supplied-owner-external-match-corrections.v1' as const,baseline,correctedMovements:cuts.size,correctedCents:correctedCents.toString(),correctionVersionMatches,legacyMatches,legacyClaimsCorrectedAtSave,affectedActiveMatches,exactCorrectionRangesReplayed:true as const,originalRulesPreserved:true as const,sourceConsistencyVerified:true as const,historicalAuthorizationVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const,completeBackup:false as const});
}
