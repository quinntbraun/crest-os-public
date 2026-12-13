import 'server-only';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerInstant,customerUuid} from '../customer/customer-contract.ts';
import {parseRecoveryJson} from '../tooling/recovery-json.ts';
import type {CurrentBusinessRows} from '../security/current-business-source.ts';
type Row=CurrentBusinessRows['sources'][number]['rows'][number];type Obj=Record<string,unknown>;
function require(v:unknown):asserts v{if(!v)throw Error('PERIOD_CLOSING_SETUP_HISTORY_REQUIRED');}
function object(v:unknown):Obj{require(v&&typeof v==='object'&&!Array.isArray(v));return v as Obj;}
function text(r:Row,k:string){const v=r[k];require(typeof v==='string');return v;}
const json=(r:Row,k:string)=>object(parseRecoveryJson(text(r,k)));
// Registered setup/opening projections, following full source/domain/audit proofs.
// The epoch is the retained close authority, never today's active epoch.
export function verifyPeriodClosingSetupHistory(capture:Pick<CurrentBusinessRows,'businessId'|'sources'>,snapshot:Obj,closedAt:string,recoveryEpoch:string,operations:ReadonlyMap<string,Row>){
 require(snapshot.businessId===capture.businessId&&customerDate(snapshot.startsOn)&&customerDate(snapshot.throughOn)&&typeof snapshot.timeZone==='string'&&customerInstant(closedAt)&&customerUuid(recoveryEpoch));
 const source=(name:string)=>{const found=capture.sources.find(s=>s.source===name);require(found);return found.rows;};
 function historical(r:Row){const op=operations.get(text(r,'operation_id'));require(op&&op.business_id===capture.businessId&&op.state==='committed'&&customerInstant(op.committed_at));return op.committed_at<=closedAt;}
 const periods=source('crest.accounting_periods').filter(historical),openingPeriods=periods.filter(p=>p.opening_boundary==='true'),selected=periods.filter(p=>p.time_zone===snapshot.timeZone&&text(p,'starts_on')<=snapshot.startsOn!&&text(p,'through_on')>=snapshot.startsOn!);require(openingPeriods.length<=1&&selected.length<=1);
 const projection=(p:Row)=>{require(p.opening_boundary==='true'||p.opening_boundary==='false');return {id:text(p,'id'),startsOn:text(p,'starts_on'),throughOn:text(p,'through_on'),timeZone:text(p,'time_zone'),openingBoundary:p.opening_boundary==='true',operationId:text(p,'operation_id')};};
 let period:Obj|null=null;if(selected[0]){const p=selected[0],locks=source('crest.accounting_period_locks').filter(l=>l.period_id===p.id&&historical(l)).sort((a,b)=>BigInt(text(a,'generation'))>BigInt(text(b,'generation'))?-1:1),head=locks[0];period={...projection(p),state:head?.state==='locked'?'locked':'open',generation:head?text(head,'generation'):'0'};require(p.id===snapshot.periodId&&period.generation===snapshot.periodGeneration&&period.state===snapshot.periodState);}
 const series=source('crest.invoice_series').filter(s=>historical(s)&&s.recovery_epoch===recoveryEpoch);require(series.length<=1);const row=series[0],seriesBody=row?{id:text(row,'id'),label:text(row,'label'),recoveryEpoch:text(row,'recovery_epoch'),kind:text(row,'kind'),operationId:text(row,'operation_id')}:null;
 const setup=object(snapshot.setup),calendar=new Intl.DateTimeFormat('en-US',{timeZone:snapshot.timeZone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit'}),parts=Object.fromEntries(calendar.formatToParts(new Date(closedAt)).map(p=>[p.type,p.value])),closingDay=parts.year+'-'+parts.month+'-'+parts.day;
 // This informational clock field was read before the report/close timestamp.
 // Do not invent an exact read timestamp or reject a valid midnight rollover.
 require(customerDate(setup.today)&&setup.today<=closingDay&&setup.today>=snapshot.throughOn);
 require(isDeepStrictEqual(setup,{schemaVersion:1,businessId:capture.businessId,today:setup.today,requestedOn:snapshot.startsOn,timeZone:snapshot.timeZone,series:seriesBody,openingPeriod:openingPeriods[0]?projection(openingPeriods[0]):null,period}));
 const cutovers=source('crest.opening_cutovers').filter(historical);require(cutovers.length<=1);let opening:Obj={schemaVersion:1,businessId:capture.businessId,state:'not_recorded'};
 if(cutovers[0]){const c=cutovers[0],a=source('crest.opening_journal_approvals').find(a=>a.id===c.approval_id);require(a&&historical(a));const plan=json(a,'plan'),components=source('crest.opening_posted_components').filter(component=>component.cutover_id===c.id);require(typeof plan.totalDebitCents==='string'&&typeof plan.totalCreditCents==='string');const receipt={schemaVersion:1,businessId:capture.businessId,cutoverId:text(c,'id'),approvalId:text(a,'id'),operationId:text(c,'operation_id'),auditEventId:text(c,'audit_event_id'),recoveryEpoch:text(c,'recovery_epoch'),groupId:text(c,'group_id'),eventId:text(c,'event_id'),cutoverOn:text(c,'cutover_on'),cutoverAt:text(c,'cutover_at'),timeZone:text(c,'time_zone'),postedBy:text(c,'posted_by'),postedAt:text(c,'posted_at'),sourceMaterialSha256:text(a,'source_material_sha256'),planSha256:text(a,'plan_sha256'),totalDebitCents:plan.totalDebitCents,totalCreditCents:plan.totalCreditCents,profitAndLossCents:'0',componentCount:components.length,posted:true,primaryCutoverRecorded:true,productionActivated:false,completeOpening:false};require(isDeepStrictEqual(json(operations.get(text(c,'operation_id'))!,'result'),receipt));opening={schemaVersion:1,businessId:capture.businessId,state:'recorded',receipt};}
 require(isDeepStrictEqual(snapshot.opening,opening));return Object.freeze({historicalSeriesPresent:series.length===1,historicalPeriodPresent:period!==null,openingRecorded:cutovers.length===1,retainedSetupAndOpeningProjectionsReconstructed:true as const,exactSetupClockReadTimeReconstructed:false as const,externalOpeningCompletenessVerified:false as const});
}
