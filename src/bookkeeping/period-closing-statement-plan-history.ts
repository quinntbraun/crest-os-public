import 'server-only';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerInstant} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import {postgresJsonb} from './postgres-jsonb.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];type Obj=Record<string,unknown>;
function require(value:unknown):asserts value{if(!value)throw Error('PERIOD_CLOSING_STATEMENT_PLAN_HISTORY_REQUIRED');}
function object(value:unknown):Obj{require(value&&typeof value==='object'&&!Array.isArray(value));return value as Obj;}
function text(row:Row,key:string){const value=row[key];require(typeof value==='string');return value;}
function list(value:unknown){require(Array.isArray(value));return value.map(object);}
const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
const digest=(value:unknown)=>createHash('sha256').update(postgresJsonb(value)).digest('hex');
const amount=(value:unknown)=>{require(typeof value==='string'&&/^(0|-?[1-9][0-9]*)$/.test(value));return BigInt(value);};
const sign=(n:bigint)=>n<0n?-1:n>0n?1:0,abs=(n:bigint)=>n<0n?-n:n;
const key=(kind:unknown,movement:unknown,reference:unknown,sha:unknown)=>JSON.stringify([kind,movement??null,reference??null,sha??null]);
type Timing={kind:string;movementId:string|null;reference:string|null;sha256:string|null;eventId:string|null;effectiveOn:string;cents:bigint};
// Replay registered initial/opening/continuing statement calculations from the
// business-only basis already accepted by the complete source/domain verifier.
export function verifyPeriodClosingStatementPlanHistory(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>,snapshot:Obj,closedAt:string,operations:ReadonlyMap<string,Row>){
 require(snapshot.businessId===capture.businessId&&customerInstant(closedAt)&&typeof snapshot.timeZone==='string');
 const source=(name:string)=>{const found=capture.sources.find(s=>s.source===name);require(found);return found.rows;};
 function historical(row:Row){const op=operations.get(text(row,'operation_id'));require(op&&op.business_id===capture.businessId&&op.state==='committed'&&customerInstant(op.committed_at));return op.committed_at<=closedAt;}
 const index=(name:string,hist=false)=>new Map(source(name).filter(r=>!hist||historical(r)).map(r=>[text(r,'id'),r]));
 const statements=index('crest.statement_imports',true),channels=index('crest.money_channel_versions',true),reconciliations=index('crest.statement_reconciliations',true),approvals=index('crest.opening_journal_approvals',true),cutovers=source('crest.opening_cutovers').filter(historical);
 const plans=new Map([...reconciliations].map(([id,r])=>[id,object(parseRecoveryJson(text(r,'plan')))]));
 const latest=new Map<string,Row>(),drafts=new Map<string,Row>();for(const r of reconciliations.values()){const id=text(r,'statement_id'),prior=latest.get(id);if(!prior||BigInt(text(r,'generation'))>BigInt(text(prior,'generation')))latest.set(id,r);}
 for(const r of source('crest.statement_match_draft_revisions').filter(historical)){const id=text(r,'statement_id'),prior=drafts.get(id);if(!prior||BigInt(text(r,'revision'))>BigInt(text(prior,'revision')))drafts.set(id,r);}
 const events=new Map(source('crest.financial_events').filter(e=>{require(customerInstant(e.posted_at));return e.posted_at<=closedAt;}).map(e=>[text(e,'id'),e])),entries=new Map(source('crest.journal_entries').filter(j=>events.has(text(j,'event_id'))).map(j=>[text(j,'id'),j]));
 const lines=source('crest.journal_lines').filter(l=>entries.has(text(l,'entry_id'))),movements=source('crest.money_movements').filter(m=>events.has(text(m,'event_id'))),rows=source('crest.statement_import_rows');
 const calendar=new Intl.DateTimeFormat('en-US',{timeZone:snapshot.timeZone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'}),parts=Object.fromEntries(calendar.formatToParts(new Date(closedAt)).map(p=>[p.type,p.value])),today=parts.year+'-'+parts.month+'-'+parts.day;
 let replayed=0;
 function calculate(r:Row,original:Obj):Obj{
  const statement=statements.get(text(r,'statement_id')),draft=drafts.get(text(r,'statement_id'));require(statement&&draft);const channel=channels.get(text(statement,'channel_version_id'));require(channel);const start=text(statement,'starts_on'),end=text(statement,'ends_on'),account=text(statement,'account_id');require(end<=today);
  const legacy=original.scope==='initial_dedicated_statement_review',continuing=original.scope==='continuous_dedicated_statement_review'&&original.previousReconciliationId!==null;
  require(legacy||original.scope==='opening_dedicated_statement_review'||original.scope==='continuous_dedicated_statement_review');
  const ordinary=list(parseRecoveryJson(text(draft,'allocations'))),openingMatches=legacy?[]:list(original.openingAllocations),notes=list(original.timingItems).map(item=>legacy?{movementId:item.movementId,expectedClearOn:item.expectedClearOn,reason:item.reason}:{kind:item.kind,movementId:item.movementId??null,reference:item.reference??null,sha256:item.sha256??null,expectedClearOn:item.expectedClearOn,reason:item.reason});
  require(notes.every(n=>typeof n.expectedClearOn==='string'&&n.expectedClearOn>end));
  const accountLines=lines.filter(l=>l.account_id===account&&text(events.get(text(entries.get(text(l,'entry_id'))!,'event_id'))!,'effective_on')<=end),eventFor=(l:Row)=>events.get(text(entries.get(text(l,'entry_id'))!,'event_id'))!;
  const book=accountLines.reduce((sum,l)=>sum+amount(l.debit_cents)-amount(l.credit_cents),0n),statementRows=rows.filter(row=>row.statement_id===statement.id),rowById=new Map(statementRows.map(row=>[row.id,row]));
  const selected:Timing[]=[];let bridge:boolean,openingFields:Obj={},priorPlan:Obj|null=null,priorStatement:Row|undefined;
  const cutover=cutovers[0];
  if(legacy){bridge=channel.ownership_scope==='dedicated_business'&&channel.opening_state==='verified_zero'&&channel.opening_cents==='0'&&channel.opening_on===start&&statement.opening_cents==='0'&&!accountLines.some(l=>text(eventFor(l),'effective_on')<start);}
  else{
   require(cutover);const approval=approvals.get(text(cutover,'approval_id'));require(approval);const material=object(parseRecoveryJson(text(approval,'source_material'))),banks=list(object(object(material.context).worksheet).banks),bank=banks.find(b=>b.channelId===channel.channel_id&&b.accountId===account);require(bank&&['verified','verified_zero'].includes(String(bank.state))&&channel.ownership_scope==='dedicated_business');
   openingFields={cutoverId:cutover.id,openingApprovalId:approval.id,openingSourceMaterialSha256:approval.source_material_sha256,openingPlanSha256:approval.plan_sha256,openingChannelVersionId:bank.channelVersionId,openingBankEvidenceSha256:digest(bank),openingStockCents:bank.bookCents,openingTimingSources:bank.timing};
   if(continuing){const prior=reconciliations.get(String(original.previousReconciliationId));require(prior&&prior.account_id===account&&prior.statement_id!==statement.id);priorPlan=plans.get(text(prior,'id'))!;priorStatement=statements.get(text(prior,'statement_id'));require(priorStatement&&new Date(Date.parse(text(priorStatement,'ends_on')+'T00:00:00Z')+86400000).toISOString().slice(0,10)===start&&text(cutover,'cutover_on')<start&&priorPlan.cutoverId===cutover.id);bridge=statement.opening_cents===priorStatement.closing_cents&&amount(priorPlan.bookCents)===amount(priorStatement.closing_cents)+list(priorPlan.timingItems).reduce((sum,t)=>sum+amount(t.signedCents),0n);}
   else{require(cutover.cutover_on===start);bridge=amount(statement.opening_cents)===amount(bank.statementCents)&&amount(bank.bookCents)===amount(bank.statementCents)+list(bank.timing).reduce((sum,t)=>sum+amount(t.cents),0n)&&!accountLines.some(l=>text(eventFor(l),'effective_on')<text(cutover,'cutover_on'));}
   const origins=continuing?list(priorPlan!.timingItems).filter(t=>t.kind==='opening'):list(bank.timing);for(const origin of origins)selected.push({kind:'opening',movementId:null,reference:String(origin.reference),sha256:String(origin.sha256),eventId:null,effectiveOn:text(cutover,'cutover_on'),cents:amount(continuing?origin.signedCents:origin.cents)});
  }
  const carried=continuing?new Map(list(priorPlan!.timingItems).filter(t=>t.kind==='movement').map(t=>[String(t.movementId),t])):new Map<string,Obj>();
  for(const m of movements){if(m.account_id!==account)continue;const e=events.get(text(m,'event_id'))!,date=text(e,'effective_on');if(date<=end&&(legacy||date>=start)){selected.push({kind:'movement',movementId:text(m,'id'),reference:null,sha256:null,eventId:text(e,'id'),effectiveOn:date,cents:amount(m.signed_cents)});}if(continuing&&date<=text(priorStatement!,'ends_on')&&carried.has(text(m,'id')))selected.push({kind:'movement',movementId:text(m,'id'),reference:null,sha256:null,eventId:text(e,'id'),effectiveOn:date,cents:amount(carried.get(text(m,'id'))!.signedCents)});}
  require(legacy||selected.filter(s=>s.kind==='movement').length<=1000);
  const sourceByKey=new Map(selected.map(s=>[key(s.kind,s.movementId,s.reference,s.sha256),s])),used=new Map<string,bigint>(),rowUsed=new Map<string,bigint>();let valid=true;
  const allAllocations:Obj[]=[...ordinary.map(a=>({...a,kind:'movement'})),...openingMatches.map(a=>({...a,kind:'opening'}))];for(const allocation of allAllocations){const sourceKey=key(allocation.kind,allocation.movementId,allocation.reference,allocation.sha256),s=sourceByKey.get(sourceKey),row=rowById.get(String(allocation.statementRowId)),n=amount(allocation.signedCents);used.set(sourceKey,(used.get(sourceKey)??0n)+n);const rowId=String(allocation.statementRowId);rowUsed.set(rowId,(rowUsed.get(rowId)??0n)+n);if(!s||!row||sign(n)!==sign(amount(row.signed_cents))||sign(n)!==sign(s.cents)||!legacy&&s.kind==='movement'&&s.effectiveOn>text(row,'statement_on'))valid=false;}
  const noteKey=(n:Obj)=>legacy?key('movement',n.movementId,null,null):key(n.kind,n.movementId,n.reference,n.sha256),noteMap=new Map(notes.map(n=>[noteKey(n),n]));require(noteMap.size===notes.length);
  let supported=0n,missing=0;const timing:Obj[]=[];
  for(const s of selected){const sourceKey=key(s.kind,s.movementId,s.reference,s.sha256),remaining=s.cents-(used.get(sourceKey)??0n),note=noteMap.get(sourceKey);if(abs(remaining)>abs(s.cents)||remaining!==0n&&sign(remaining)!==sign(s.cents))valid=false;if(note)supported+=remaining;if(remaining===0n)continue;if(!note)missing++;const common={movementId:s.movementId,eventId:s.eventId,effectiveOn:s.effectiveOn,signedCents:String(remaining),expectedClearOn:note?.expectedClearOn??null,reason:note?.reason??null};timing.push(legacy?common:{kind:s.kind,reference:s.reference,sha256:s.sha256,...common});}
  timing.sort((a,b)=>legacy?compare(String(a.effectiveOn),String(b.effectiveOn))||compare(String(a.movementId),String(b.movementId)):compare(String(a.kind),String(b.kind))||compare(String(a.movementId??''),String(b.movementId??''))||compare(String(a.reference??''),String(b.reference??''))||compare(String(a.sha256??''),String(b.sha256??'')));
  if(!legacy&&statementRows.some(row=>abs(rowUsed.get(text(row,'id'))??0n)>abs(amount(row.signed_cents))))valid=false;
  const unmatched=statementRows.filter(row=>amount(row.signed_cents)!==(rowUsed.get(text(row,'id'))??0n)).length;
  const notesValid=notes.every(n=>{const k=noteKey(n),s=sourceByKey.get(k);return !!s&&s.cents!==(used.get(k)??0n);});
  const baseline=legacy?0n:continuing?amount(priorPlan!.bookCents):amount(openingFields.openingStockCents),movementSum=selected.filter(s=>s.kind==='movement'&&(!continuing||s.effectiveOn>=start)).reduce((sum,s)=>sum+s.cents,0n);
  const checks={opening_ties:bridge,statement_ties:statement.statement_difference_cents==='0',rows_matched:unmatched===0,timing_supported:missing===0,book_ties:book===amount(statement.closing_cents)+supported,book_sources_tie:book===baseline+movementSum,allocations_valid:valid,notes_valid:notesValid};
  const result:Obj={schemaVersion:legacy?1:original.scope==='opening_dedicated_statement_review'?2:3,scope:original.scope,businessId:capture.businessId,statementId:statement.id,accountId:account,channelVersionId:statement.channel_version_id,startsOn:start,endsOn:end,draftRevision:draft.revision,draftOperationId:draft.operation_id,fileSha256:statement.file_sha256,rowsSha256:statement.rows_sha256,openingCents:statement.opening_cents,closingCents:statement.closing_cents,statementDifferenceCents:statement.statement_difference_cents,...openingFields,bookCents:String(book),supportedOutstandingCents:String(supported),bookDifferenceCents:String(book-amount(statement.closing_cents)-supported),timingItems:timing,allocations:ordinary,checks,readyForApprovalReview:Object.values(checks).every(Boolean)};
  if(legacy)result.unmatchedRows=unmatched;
  else{
   const ledger=accountLines.sort((a,b)=>compare(text(eventFor(a),'effective_on'),text(eventFor(b),'effective_on'))||compare(text(eventFor(a),'id'),text(eventFor(b),'id'))||compare(text(a,'entry_id'),text(b,'entry_id'))||compare(text(a,'id'),text(b,'id'))).map(l=>{const e=eventFor(l);return [e.id,e.group_id,e.template,Number(text(e,'template_version')),e.effective_on,l.entry_id,l.id,l.account_id,l.debit_cents,l.credit_cents];});result.ledgerSourceSha256=digest(ledger);
   result.openingAllocations=[...openingMatches].sort((a,b)=>compare(String(a.statementRowId),String(b.statementRowId))||compare(String(a.reference),String(b.reference))||compare(String(a.sha256),String(b.sha256)));
   if(original.scope==='continuous_dedicated_statement_review'){const prior=continuing?reconciliations.get(String(original.previousReconciliationId))!:null;Object.assign(result,{continuityKind:continuing?'continuing':'initial',previousReconciliationId:prior?.id??null,previousPlanSha256:priorPlan?.planSha256??null,previousGeneration:prior?.generation??null,previousClosingCents:priorStatement?.closing_cents??null,previousThroughOn:priorStatement?.ends_on??null,carriedTimingSources:priorPlan?.timingItems??[]});}
  }
  replayed++;return {...result,planSha256:digest(result)};
 }
 const ancestorMemo=new Map<string,boolean>();
 function ancestorCurrent(id:string){if(ancestorMemo.has(id))return ancestorMemo.get(id)!;const chain:string[]=[],seen=new Set<string>();let selected:string|null=id;while(selected!==null){require(!seen.has(selected)&&chain.length<1200);seen.add(selected);const r=reconciliations.get(selected),p=plans.get(selected);require(r&&p&&['opening_dedicated_statement_review','continuous_dedicated_statement_review'].includes(String(p.scope)));chain.push(selected);selected=p.scope==='continuous_dedicated_statement_review'&&p.previousReconciliationId!==null?String(p.previousReconciliationId):null;}
  let current=true;for(const next of chain.reverse()){if(ancestorMemo.has(next)){current=current&&ancestorMemo.get(next)===true;continue;}const r=reconciliations.get(next)!,p=plans.get(next)!,draft=drafts.get(text(r,'statement_id'));if(current){current=latest.get(text(r,'statement_id'))?.id===r.id&&draft?.revision===r.draft_revision;if(current){const checked=calculate(r,p);current=checked.readyForApprovalReview===true&&isDeepStrictEqual(checked,p);}}ancestorMemo.set(next,current);}return ancestorMemo.get(id)!;
 }
 let approvalsChecked=0;for(const item of list(object(object(snapshot.components).reconciliations).statements)){const proof=object(item.verification);if(proof.state==='absent'||proof.state==='unsupported')continue;const r=reconciliations.get(String(item.latestReconciliationId));require(r);const original=plans.get(text(r,'id'))!,parent=original.scope==='continuous_dedicated_statement_review'?original.previousReconciliationId:null;let expected:Obj;
  if(parent!==null&&!ancestorCurrent(String(parent)))expected={state:'needs_review',receipt:proof.receipt,currentPlanSha256:null,reason:'ancestor'};
  else{const checked=calculate(r,original),current=original.scope==='initial_dedicated_statement_review'?checked.planSha256===original.planSha256:checked.readyForApprovalReview===true&&isDeepStrictEqual(checked,original);expected={state:current?'current':'needs_review',receipt:proof.receipt,currentPlanSha256:checked.planSha256};}
  require(isDeepStrictEqual(proof,expected));approvalsChecked++;
 }
 return Object.freeze({historicalStatementApprovalsChecked:approvalsChecked,statementPlansReplayed:replayed,historicalReconciliationPlanStatusIndependentlyReplayed:true as const,externalSourceCompletenessVerified:false as const});
}
