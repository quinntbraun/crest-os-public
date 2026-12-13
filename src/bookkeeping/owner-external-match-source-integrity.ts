import {ownerMixedFeeSourceInventory} from './owner-mixed-fee-source-columns.ts';
// Independent reconstruction of supplied matching records. This proves internal
// consistency, not past authorization, provider completeness or a clean close.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerInstant,customerUuid,customerVersion} from '../customer/customer-contract.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {feeSourceJsonb} from './fee-source-hashes.ts';
import {verifyRetainedFinancialSourceAudit} from './retained-financial-source-audit.ts';
import {parseOwnerExternalEvidenceContent} from './owner-external-evidence-contract.ts';
import {parseOwnerExternalMatchSave,parseOwnerExternalMatchRelease,parseOwnerExternalMatchResult} from './owner-external-match-contract.ts';
import {ownerExternalMatchBusinessSourceInventory} from './owner-external-match-source-columns.ts';
import {prepareOwnerExternalAliasSourceProofs} from './owner-external-alias-source-integrity.ts';

type Capture=Omit<CurrentBusinessRows,'profile'>&Readonly<{profile:string}>;
type Row=CurrentBusinessRows['sources'][number]['rows'][number];
type MatchBody=ReturnType<typeof parseOwnerExternalMatchSave>;
type Kind=MatchBody['slices'][number]['componentKind'];
type Component=Readonly<{key:string;event:Row;channel:Row;cents:bigint;evidenceId:string|null;receiptId:string|null;basis:'net'|'gross_fee'|null;fee:Row|null}>;
type Claim=Readonly<{matchId:string;start:bigint;end:bigint}>;
function require(value:unknown):asserts value{if(!value)throw Error('OWNER_EXTERNAL_MATCH_SOURCE_REQUIRED');}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function json(value:string|null|undefined){require(typeof value==='string');return parseRecoveryJson(value);}
function units(row:Row,key:string,positive=false){const value=text(row,key);require(customerVersion(value,true)&&(!positive||value!=='0'));return BigInt(value);}
const digest=(value:unknown)=>createHash('sha256').update(feeSourceJsonb(value)).digest('hex');
const magnitude=(value:bigint)=>value<0n?-value:value;
function disjoint(ranges:readonly Readonly<{start:bigint;end:bigint}>[]){let end=0n;for(const range of [...ranges].sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:0)){require(range.start>=end&&range.end>range.start);end=range.end;}}

export function verifyOwnerExternalMatchSourceIntegrity(capture:Capture,{allowCorrectionCommands=false,allowMixedFees=false,aliasSource}:Readonly<{allowCorrectionCommands?:boolean;allowMixedFees?:boolean;aliasSource?:CurrentBusinessRows['sources'][number]}>={}){
 require((capture.profile==='crest.owner-external-match-business-candidate.v1'||capture.profile==='crest.current-business-rows.v17')&&customerUuid(capture.businessId)&&capture.sources.length===214);
 const sources=new Map(capture.sources.map(source=>[source.source,source]));require(sources.size===214);let records=0;
 for(const descriptor of ownerMixedFeeSourceInventory(ownerExternalMatchBusinessSourceInventory,allowMixedFees)){
  const source=sources.get(descriptor.source);require(source&&isDeepStrictEqual(source.columns,descriptor.columns));records+=source.rows.length;require(records<=100000);
  for(const row of source.rows)require((source.source==='crest.businesses'?row.id:row.business_id)===capture.businessId&&isDeepStrictEqual(Object.keys(row).sort(),[...source.columns].sort())&&Object.values(row).every(value=>value===null||typeof value==='string'&&!value.includes('\0')&&Buffer.from(value).toString('utf8')===value));
 }
 require(records===capture.recordCount);
 const aliasProofs=aliasSource?prepareOwnerExternalAliasSourceProofs({...capture,profile:'crest.current-business-rows.v20',sources:[...capture.sources,aliasSource],recordCount:capture.recordCount+aliasSource.rows.length}):null;
 const rows=(name:string)=>{const source=sources.get('crest.'+name)??sources.get(name);require(source);return source.rows;};
 function index(name:string,key='id'){const result=new Map<string,Row>();for(const row of rows(name)){const id=text(row,key);require(customerUuid(id)&&!result.has(id));result.set(id,row);}return result;}
 function get(map:Map<string,Row>,id:string|null|undefined){require(typeof id==='string');const row=map.get(id);require(row);return row;}
 const actions=index('owner_external_match_actions'),roots=index('owner_external_envelopes'),revisions=index('owner_external_evidence_revisions'),channels=index('money_channel_versions');
 const operations=index('crest_private.operations','operation_id'),events=index('financial_events'),groups=index('atomic_finance_groups'),movements=index('owner_custody_movements'),splits=index('owner_funding_splits'),expenses=index('posted_expenses'),payments=index('payments'),embedded=index('receipt_embedded_fees','payment_id'),fees=index('fee_components'),external=index('external_money_evidence'),lines=index('journal_lines'),entries=index('journal_entries'),mappings=index('account_mapping_versions');
 const standaloneFees=index('money_account_fees');
 const groupSequences=new Set<string>();let latestFinance=0n;
 for(const group of groups.values()){const sequence=units(group,'commit_sequence',true);require(!groupSequences.has(sequence.toString()));groupSequences.add(sequence.toString());if(sequence>latestFinance)latestFinance=sequence;}
 const componentCache=new Map<string,Component>();
 function component(kind:Kind,id:string):Component{
  const key=kind+':'+id,prior=componentCache.get(key);if(prior)return prior;
  let event:Row,channel:Row,cents:bigint,evidenceId:string|null,receiptId:string|null=null,basis:Component['basis']=null,fee:Row|null=null;
  if(kind==='custody_movement'){
   const movement=get(movements,id);event=get(events,movement.event_id);channel=get(channels,movement.channel_version_id);
   require(movement.flow==='external'&&(movement.direction==='increase'||movement.direction==='decrease')&&movement.channel_id===channel.channel_id&&movement.owner_actor_id===channel.owner_actor_id&&movement.account_id===channel.account_id);
   cents=units(movement,'cents',true)*(movement.direction==='increase'?1n:-1n);evidenceId=movement.evidence_id??null;
   const withheld=event.payment_id===null?undefined:embedded.get(text(event,'payment_id'));
   if(withheld){const payment=get(payments,event.payment_id);require(withheld.net_cents===movement.cents&&units(payment,'gross_cents',true)===units(withheld,'net_cents')+units(withheld,'cents',true)&&movement.direction==='increase'&&movement.cause==='receipt');receiptId=text(payment,'id');basis='net';}
  }else if(kind==='personal_funding'){
   const split=get(splits,id);event=get(events,split.event_id);
   if(allowMixedFees&&split.money_account_fee_id!==null){
    const feeSource=get(standaloneFees,split.money_account_fee_id);channel=get(channels,feeSource.channel_version_id);
    require(split.posted_expense_id===null&&event.template==='P20'&&event.money_account_fee_id===feeSource.id&&event.effective_on===feeSource.actual_on&&get(operations,feeSource.operation_id).command_type==='finance.owner.mixed_fee.record'&&units(split,'custody_cents')+units(split,'personal_cents',true)===units(feeSource,'cents',true));
    evidenceId=feeSource.debit_evidence_id??null;
   }else{const expense=get(expenses,split.posted_expense_id);channel=get(channels,expense.channel_version_id);
    require((!allowMixedFees||split.money_account_fee_id===null)&&event.template==='P12'&&event.effective_on===expense.paid_on&&units(split,'custody_cents')+units(split,'personal_cents',true)===units(expense,'gross_cents',true));evidenceId=expense.evidence_id??null;
   }
   require(split.owner_actor_id===channel.owner_actor_id&&(split.personal_kind==='contribution'||split.personal_kind==='reimbursement_due')&&split.dedicated_cents==='0');cents=-units(split,'personal_cents',true);
  }else{
   fee=kind==='receipt_fee'?get(fees,id):null;
   const payment=kind==='receipt_gross'?get(payments,id):get(payments,get(events,fee!.event_id).payment_id),withheld=get(embedded,payment.id);
   const matchingEvents=[...events.values()].filter(row=>row.payment_id===payment.id&&row.template==='P03');require(matchingEvents.length===1);event=matchingEvents[0]!;channel=get(channels,payment.channel_version_id);
   require(channel.account_id===payment.account_id&&event.effective_on===payment.actual_on&&units(payment,'gross_cents',true)===units(withheld,'net_cents')+units(withheld,'cents',true));
   const cash=[...movements.values()].filter(row=>row.event_id===event.id&&row.channel_id===channel.channel_id),net=units(withheld,'net_cents');
   require(net===0n?cash.length===0:cash.length===1&&cash[0]!.cents===withheld.net_cents&&cash[0]!.direction==='increase'&&cash[0]!.flow==='external'&&cash[0]!.cause==='receipt');
   evidenceId=withheld.zero_net_evidence_id??cash[0]?.evidence_id??null;receiptId=text(payment,'id');basis='gross_fee';
   const feeLines=[...lines.values()].filter(line=>get(entries,line.entry_id).event_id===event.id&&line.purpose==='receipt_fee'&&line.fixed_mapping_id===withheld.mapping_id&&line.debit_cents===withheld.cents&&line.credit_cents==='0'&&get(mappings,line.fixed_mapping_id).account_id===line.account_id);require(feeLines.length===1);
   if(fee){require(fee.event_id===event.id&&fee.mode==='embedded'&&fee.economic_account_id===channel.account_id&&fee.provider_namespace===channel.provider_namespace&&fee.journal_line_id===feeLines[0]!.id&&units(fee,'expected_remaining_cents',true)>=units(fee,'cents',true)&&units(fee,'expected_remaining_cents',true)<=units(withheld,'cents',true));cents=-units(fee,'cents',true);}
   else cents=units(payment,'gross_cents',true);
  }
  require(channel.ownership_scope==='mixed_personal'&&customerUuid(channel.owner_actor_id)&&customerUuid(channel.account_id)&&customerUuid(channel.channel_id));
  if(evidenceId!==null)get(external,evidenceId);
  const result=Object.freeze({key,event,channel,cents,evidenceId,receiptId,basis,fee});componentCache.set(key,result);return result;
 }
 const ordered=[...actions.values()];for(const action of ordered)require(customerVersion(action.sequence)&&action.sequence!=='0');ordered.sort((a,b)=>BigInt(text(a,'sequence'))<BigInt(text(b,'sequence'))?-1:1);
 const active=new Map<string,{row:Row;body:MatchBody;components:readonly Component[]}>(),claims=new Map<string,Claim[]>(),families=new Map<string,{basis:Component['basis'];matches:Set<string>}>(),seenOperations=new Set<string>();
 let matched=0,released=0,retired=0,sliceCount=0;
 for(const [position,action]of ordered.entries()){
  require(action.sequence===String(position+1)&&customerInstant(action.created_at)&&customerUuid(action.created_by)&&customerUuid(action.recovery_epoch));
  const op=get(operations,action.operation_id),root=get(roots,action.envelope_id),revision=get(revisions,action.revision_id),channel=get(channels,revision.channel_version_id);require(revision.envelope_id===root.id&&root.channel_id===channel.channel_id&&channel.ownership_scope==='mixed_personal');
  const kind=action.action_kind;require(kind==='match'||kind==='release');const rawBody=json(action.body);let totals:unknown,body:ReturnType<typeof parseOwnerExternalMatchSave>|ReturnType<typeof parseOwnerExternalMatchRelease>;
  if(kind==='match'){
   const saved=parseOwnerExternalMatchSave(rawBody);body=saved;require((saved.aliasReview===undefined||aliasProofs!==null)&&saved.reference.matchId===action.id&&saved.envelopeId===root.id&&saved.revisionId===revision.id&&action.target_match_id===null&&!active.has(text(root,'id'))&&BigInt(saved.expectedFinanceSequence)<=latestFinance&&(saved.expectedFinanceSequence==='0'||groupSequences.has(saved.expectedFinanceSequence)));
   const identities=[{namespace:root.id_namespace,id:root.external_id},...(saved.aliasReview?aliasProofs!.resolve(text(root,'id'),text(revision,'id'),saved.aliasReview.sequence,saved.aliasReview.linkIds):[])];
   const content=parseOwnerExternalEvidenceContent(json(revision.content));require(content.providerStatus==='confirmed'&&content.allocations.every(row=>row.scope!=='unknown'));
   const allocations=new Map(content.allocations.map(row=>[row.id,row])),allocationRanges=new Map<string,{start:bigint;end:bigint}[]>(),selected:Component[]=[];let custody=0n,funding=0n;
   for(const slice of saved.slices){
    sliceCount++;require(sliceCount<=100000);const allocation=allocations.get(slice.allocationId),source=component(slice.componentKind,slice.componentId),amount=BigInt(slice.cents),start=BigInt(slice.componentOffsetCents),end=start+amount,aStart=BigInt(slice.allocationOffsetCents),aEnd=aStart+amount;
    require(allocation?.scope==='business'&&source.channel.channel_id===channel.channel_id&&source.channel.owner_actor_id===channel.owner_actor_id&&source.channel.account_id===channel.account_id&&(source.cents>0n)===(BigInt(allocation.signedCents)>0n)&&end<=magnitude(source.cents)&&aEnd<=magnitude(BigInt(allocation.signedCents))&&units(get(groups,source.event.group_id),'commit_sequence',true)<=BigInt(saved.expectedFinanceSequence));
    const separateFee=slice.componentKind==='receipt_fee'&&!saved.slices.some(row=>row.componentKind==='receipt_gross'&&row.componentId===source.receiptId);
    if(separateFee)require(source.fee&&identities.some(identity=>source.fee!.id_namespace===identity.namespace&&source.fee!.external_id===identity.id));
    else if(source.evidenceId!==null){const evidence=get(external,source.evidenceId);require(evidence.provider_namespace===channel.provider_namespace&&evidence.external_account_id===channel.account_id&&identities.some(identity=>evidence.id_namespace===identity.namespace&&evidence.external_id===identity.id)&&evidence.confirmed_on===content.externalOn);}
    const used=claims.get(source.key)??[];require(used.every(range=>start>=range.end||end<=range.start));used.push({matchId:text(action,'id'),start,end});claims.set(source.key,used);
    const ranges=allocationRanges.get(slice.allocationId)??[];ranges.push({start:aStart,end:aEnd});allocationRanges.set(slice.allocationId,ranges);
    if(source.receiptId!==null){const family=families.get(source.receiptId);require(!family||family.basis===source.basis);if(family)family.matches.add(text(action,'id'));else families.set(source.receiptId,{basis:source.basis,matches:new Set([text(action,'id')])});}
    const signed=allocation.signedCents.startsWith('-')?-amount:amount;if(slice.componentKind==='personal_funding')funding+=signed;else custody+=signed;selected.push(source);
   }
   for(const allocation of content.allocations)if(allocation.scope==='business'){const ranges=allocationRanges.get(allocation.id)??[];disjoint(ranges);require(ranges.reduce((sum,row)=>sum+row.end-row.start,0n)===magnitude(BigInt(allocation.signedCents)));}
   const business=content.allocations.filter(row=>row.scope==='business').reduce((sum,row)=>sum+BigInt(row.signedCents),0n),personal=content.allocations.filter(row=>row.scope==='personal').reduce((sum,row)=>sum+BigInt(row.signedCents),0n);require(custody+funding===business);
   totals={businessCents:business.toString(),custodyExternalCents:custody.toString(),personalFundingExternalCents:funding.toString(),excludedPersonalCents:personal.toString()};active.set(text(root,'id'),{row:action,body:saved,components:selected});matched++;
  }else{
   const release=parseOwnerExternalMatchRelease(rawBody);body=release;const target=get(actions,action.target_match_id),current=active.get(text(root,'id'));
   require(release.reference.releaseId===action.id&&release.matchId===target.id&&target.action_kind==='match'&&BigInt(text(target,'sequence'))<BigInt(text(action,'sequence'))&&target.envelope_id===root.id&&target.revision_id===revision.id&&current?.row.id===target.id);
   for(const source of new Map(current.components.map(source=>[source.key,source])).values())claims.set(source.key,(claims.get(source.key)??[]).filter(row=>row.matchId!==target.id));
   for(const receiptId of new Set(current.components.map(source=>source.receiptId).filter(id=>id!==null))){const family=families.get(receiptId);require(family);family.matches.delete(text(target,'id'));if(family.matches.size===0)families.delete(receiptId);}
   active.delete(text(root,'id'));totals={};released++;
  }
  require(isDeepStrictEqual(rawBody,body)&&body.reference.operationId===action.operation_id&&body.reference.recoveryEpoch===action.recovery_epoch);
  const command=kind==='match'?'finance.owner.external_match.save':'finance.owner.external_match.release',expected={schemaVersion:1,businessId:capture.businessId,actionId:action.id,actionKind:kind,sequence:action.sequence,operationId:action.operation_id,recoveryEpoch:action.recovery_epoch,envelopeId:root.id,revisionId:revision.id,targetMatchId:action.target_match_id,body,totals};
  require(op.command_type===command&&op.state==='committed'&&(op.schema_version==='1'||allowCorrectionCommands&&kind==='match'&&op.schema_version==='2'||aliasProofs&&kind==='match'&&op.schema_version==='3')&&((kind==='match'&&'aliasReview' in body&&body.aliasReview!==undefined)===(op.schema_version==='3'))&&op.result_schema_version==='1'&&op.actor_id===action.created_by&&op.created_by===action.created_by&&op.recovery_epoch===action.recovery_epoch&&op.origin==='manual'&&op.import_row_id===null&&!seenOperations.has(text(op,'operation_id'))&&isDeepStrictEqual(json(op.result),expected)&&op.payload_hash===digest([command,Number(op.schema_version),capture.businessId,op.actor_id,op.recovery_epoch,body])&&![...groups.values()].some(group=>group.operation_id===op.operation_id));
  const result=parseOwnerExternalMatchResult({state:'committed',receipt:expected},capture.businessId,{kind,operationId:text(op,'operation_id'),recoveryEpoch:text(op,'recovery_epoch'),actionId:text(action,'id')});require(result.state==='committed');
  verifyRetainedFinancialSourceAudit(rows('crest_private.audit_events'),op,'owner_external_match_actions',text(action,'id'),kind==='match'?'record':'release',body.reason,expected);seenOperations.add(text(op,'operation_id'));
 }
 for(const op of operations.values())if(op.command_type==='finance.owner.external_match.retire'){
  const raw=json(op.result);require(raw!==null&&typeof raw==='object'&&!Array.isArray(raw));const saved=raw as Record<string,unknown>;
  const result=parseOwnerExternalMatchResult({state:'retired',receipt:raw},capture.businessId,{kind:saved.originalKind,operationId:op.operation_id,recoveryEpoch:saved.originalEpoch,actionId:saved.actionId} as Parameters<typeof parseOwnerExternalMatchResult>[2]);require(result.state==='retired');const receipt=result.receipt;
  require(op.state==='committed'&&op.schema_version==='1'&&op.result_schema_version==='1'&&customerUuid(op.actor_id)&&op.created_by===op.actor_id&&op.origin==='manual'&&op.import_row_id===null&&op.recovery_epoch===receipt.reviewEpoch&&receipt.originalEpoch===receipt.reviewEpoch&&!seenOperations.has(text(op,'operation_id'))&&!actions.has(receipt.actionId)&&![...actions.values()].some(action=>action.operation_id===op.operation_id)&&![...groups.values()].some(group=>group.operation_id===op.operation_id)&&op.payload_hash===digest([op.command_type,1,capture.businessId,op.actor_id,op.recovery_epoch,receipt.originalEpoch,receipt.operationId,receipt.actionId,receipt.originalKind,receipt.reason]));
  const audit=verifyRetainedFinancialSourceAudit(rows('crest_private.audit_events'),op,'owner_external_match_actions',receipt.actionId,'retire',receipt.reason,receipt);require(audit.id===receipt.auditEventId);seenOperations.add(text(op,'operation_id'));retired++;
 }
 for(const op of operations.values())if(op.command_type?.startsWith('finance.owner.external_match.'))require(seenOperations.has(text(op,'operation_id')));
 for(const audit of rows('crest_private.audit_events'))if(audit.entity_kind==='owner_external_match_actions')require(seenOperations.has(text(audit,'operation_id')));
 let stale=0;for(const current of active.values()){const sequence=units(get(revisions,current.row.revision_id),'sequence',true);if([...revisions.values()].some(row=>row.envelope_id===current.row.envelope_id&&units(row,'sequence',true)>sequence))stale++;}
 return Object.freeze({profile:'crest.supplied-owner-external-match-sources.v1' as const,actions:actions.size,matches:matched,releases:released,retirements:retired,activeMatches:active.size,staleActiveMatches:stale,sliceCount,exactBusinessCoverageVerified:true as const,componentCapacityAndReceiptBasisReplayed:true as const,originalReceiptsPayloadsAndAuditsVerified:true as const,financialPostingsAbsentVerified:true as const,historicalAuthorizationVerified:false as const,externalCoverageVerified:false as const,closeAuthorized:false as const,assurance:'internal_consistency_only' as const,completeBackup:false as const});
}
