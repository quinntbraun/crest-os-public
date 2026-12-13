// Browser-safe display projections. Source exports retain original SQL JSON
// separately; these values must never be used to recompute original hashes.
import {customerUuid,customerVersion,customerInstant,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {parseBookingLocation,parseBookingCommunication,requireBooking} from './confirmed-booking-contract.ts';
import type {BookingLocation,BookingCommunication} from './confirmed-booking-contract.ts';
import {parseBookingRecord,bookingRecordSchema,jobStates,appointmentStates} from './confirmed-booking-records.ts';
import type {BookingRecord} from './confirmed-booking-records.ts';
import {scheduleInstantMicroseconds} from './schedule-time.ts';
type Appointment=BookingRecord<'appointments'>;
export type JobListRequest=Readonly<{businessId:string;from:string;until:string;afterStart:string|null;afterJob:string|null;pageSize:number}>;
export type JobHistoryRequest=Readonly<{businessId:string;jobId:string;throughVersion:string;afterVersion:string;pageSize:number}>;
type Pending=Readonly<{appointmentId:string;sequence:string;startAt:string;endAt:string;timezone:string}>;
export type JobSummary=Readonly<{jobId:string;version:string;state:typeof jobStates[number];customerId:string;customerName:string;operatorId:string;fulfillmentMode:'mobile'|'dropoff'|'pickup_return';appointmentId:string;appointmentSequence:string;startAt:string;endAt:string;timezone:string;confirmationState:typeof appointmentStates[number];unknownTravel:boolean|null;workLocation:BookingLocation;vehicleCount:number;pendingAppointment:Pending|null;vehicleLabels:readonly string[]}>;
function text(v:unknown,max:number):v is string{return typeof v==='string'&&v.trim().length>0&&[...v].length<=max&&[...v].every(c=>{const n=c.codePointAt(0)!;return !(n>=0xd800&&n<=0xdfff)&&(!(n<32||n===127)||[9,10,13].includes(n));});}
function zone(v:unknown):v is string{if(typeof v!=='string'||v.length>100)return false;try{new Intl.DateTimeFormat('en-US',{timeZone:v});return true;}catch{return false;}}
export {zone as isSavedJobTimezone};
function count(v:unknown,minimum=0):v is number{return typeof v==='number'&&Number.isSafeInteger(v)&&v>=minimum&&v<=2147483647;}
export function parseJobListRequest(v:unknown):JobListRequest{
 requireBooking(exact(v,['businessId','from','until','afterStart','afterJob','pageSize'])&&customerUuid(v.businessId)&&customerInstant(v.from)&&customerInstant(v.until)&&(v.afterStart===null)===(v.afterJob===null)&&(v.afterStart===null||customerInstant(v.afterStart)&&customerUuid(v.afterJob))&&count(v.pageSize,1)&&v.pageSize<=50);
 const elapsed=scheduleInstantMicroseconds(v.until)-scheduleInstantMicroseconds(v.from);requireBooking(elapsed>0n&&elapsed<=93n*86400n*1000000n);return Object.freeze({...v}) as JobListRequest;
}
export function parseJobHistoryRequest(v:unknown):JobHistoryRequest{
 requireBooking(exact(v,['businessId','jobId','throughVersion','afterVersion','pageSize'])&&customerUuid(v.businessId)&&customerUuid(v.jobId)&&customerVersion(v.throughVersion)&&customerVersion(v.afterVersion,true)&&BigInt(v.afterVersion)<=BigInt(v.throughVersion)&&count(v.pageSize,1)&&v.pageSize<=20);return Object.freeze({...v}) as JobHistoryRequest;
}
// Only successful checks live in this set. It is local to one bounded page
// and shared by confirmed slots and their pending replacements.
function validPageZone(value: unknown, verified: Set<string>): value is string {
  if (typeof value !== 'string') return false;
  if (verified.has(value)) return true;
  if (!zone(value)) return false;
  verified.add(value);
  return true;
}

function pending(value: unknown, current: string, head: string, zones: Set<string>): Pending | null {
  if (value === null) return null;
  requireBooking(exact(value, ['appointmentId', 'sequence', 'startAt', 'endAt', 'timezone'])
    && customerUuid(value.appointmentId) && customerVersion(value.sequence)
    && BigInt(value.sequence) > BigInt(current) && BigInt(value.sequence) <= BigInt(head)
    && customerInstant(value.startAt) && customerInstant(value.endAt) && value.endAt > value.startAt
    && validPageZone(value.timezone, zones));
  return Object.freeze({...value}) as Pending;
}

const jobSummaryFields = [
  'jobId', 'version', 'state', 'customerId', 'customerName', 'operatorId', 'fulfillmentMode',
  'appointmentId', 'appointmentSequence', 'startAt', 'endAt', 'timezone', 'confirmationState',
  'unknownTravel', 'workLocation', 'vehicleCount', 'pendingAppointment', 'vehicleLabels',
] as const;

export function parseJobListPage(value: unknown, input: JobListRequest) {
  const request = parseJobListRequest(input);
  requireBooking(exact(value, ['schemaVersion', 'businessId', 'jobs', 'hasMore'])
    && value.schemaVersion === 1 && value.businessId === request.businessId
    && Array.isArray(value.jobs) && value.jobs.length <= request.pageSize
    && typeof value.hasMore === 'boolean' && (!value.hasMore || value.jobs.length === request.pageSize));

  const zones = new Set<string>();
  let previousStart = request.afterStart, previousJob = request.afterJob;
  const jobs = Array.from(value.jobs, (row: unknown) => {
    requireBooking(exact(row, jobSummaryFields)
      && customerUuid(row.jobId) && customerUuid(row.customerId)
      && customerUuid(row.operatorId) && customerUuid(row.appointmentId)
      && customerVersion(row.version) && customerVersion(row.appointmentSequence)
      && BigInt(row.appointmentSequence) <= BigInt(row.version)
      && jobStates.includes(row.state as typeof jobStates[number]) && text(row.customerName, 200)
      && ['mobile', 'dropoff', 'pickup_return'].includes(row.fulfillmentMode as string));
    requireBooking(customerInstant(row.startAt) && customerInstant(row.endAt) && row.endAt > row.startAt
      && row.endAt > request.from && row.startAt < request.until && validPageZone(row.timezone, zones)
      && appointmentStates.includes(row.confirmationState as typeof appointmentStates[number]));
    requireBooking((typeof row.unknownTravel === 'boolean' || row.unknownTravel === null)
      && count(row.vehicleCount, 1) && Array.isArray(row.vehicleLabels)
      && row.vehicleLabels.length === Math.min(3, row.vehicleCount)
      && row.vehicleLabels.every(label => text(label, 200)));

    if (row.state === 'cancelled') {
      requireBooking(row.confirmationState === 'cancelled' && row.unknownTravel === null && row.pendingAppointment === null);
    } else {
      requireBooking(row.confirmationState === 'confirmed');
      if (row.state === 'scheduled') requireBooking(typeof row.unknownTravel === 'boolean');
    }
    requireBooking(previousStart === null || row.startAt > previousStart
      || row.startAt === previousStart && previousJob !== null && row.jobId > previousJob);
    previousStart = row.startAt;
    previousJob = row.jobId;

    const proposal = pending(row.pendingAppointment, row.appointmentSequence, row.version, zones);
    requireBooking(proposal === null || proposal.appointmentId !== row.appointmentId);
    return Object.freeze({
      ...row,
      workLocation: parseBookingLocation(row.workLocation, request.businessId, row.customerId),
      pendingAppointment: proposal,
      vehicleLabels: Object.freeze([...row.vehicleLabels]),
    }) as JobSummary;
  });
  return Object.freeze({schemaVersion: 1 as const, businessId: request.businessId, jobs: Object.freeze(jobs), hasMore: value.hasMore});
}
export type ConfirmationDraft=Readonly<{schemaVersion:1;kind:'appointment_confirmation';state:'prepared';businessId:string;jobId:string;appointmentId:string;confirmationState:'proposed'|'confirmed';customerId:string;customerName:string;fulfillmentMode:'mobile'|'dropoff'|'pickup_return';workLocation:BookingLocation;startAt:string;endAt:string;timezone:string;vehicles:readonly Readonly<{vehicleId:string;label:string}>[];scope:readonly Readonly<{sourceAllocationId:string;partitionId:string;scopeDescription:string;amountCents:string}>[];bodyText:string}>;
function draft(v:unknown,j:BookingRecord<'jobs'>,a:Appointment):ConfirmationDraft|null{
 if(v===null)return null;requireBooking(exact(v,['schemaVersion','kind','state','businessId','jobId','appointmentId','confirmationState','customerId','customerName','fulfillmentMode','workLocation','startAt','endAt','timezone','vehicles','scope','bodyText'])&&v.schemaVersion===1&&v.kind==='appointment_confirmation'&&v.state==='prepared'&&v.businessId===j.business_id&&v.jobId===j.id&&v.appointmentId===a.id&&v.customerId===j.customer_id&&v.fulfillmentMode===j.fulfillment_mode&&v.confirmationState===a.confirmation_state&&['proposed','confirmed'].includes(v.confirmationState as string)&&v.startAt===a.start_at&&v.endAt===a.end_at&&v.timezone===a.timezone&&text(v.customerName,200)&&text(v.bodyText,6000)&&Array.isArray(v.vehicles)&&v.vehicles.length>0&&Array.isArray(v.scope)&&v.scope.length>0);
 const vehicles=v.vehicles.map(row=>{requireBooking(exact(row,['vehicleId','label'])&&customerUuid(row.vehicleId)&&text(row.label,200));return Object.freeze({...row}) as Readonly<{vehicleId:string;label:string}>;});requireBooking(new Set(vehicles.map(row=>row.vehicleId)).size===vehicles.length);
 const scope=v.scope.map(row=>{requireBooking(exact(row,['sourceAllocationId','partitionId','scopeDescription','amountCents'])&&customerUuid(row.sourceAllocationId)&&customerUuid(row.partitionId)&&text(row.scopeDescription,2000)&&customerVersion(row.amountCents,true));return Object.freeze({...row}) as Readonly<{sourceAllocationId:string;partitionId:string;scopeDescription:string;amountCents:string}>;});requireBooking(new Set(scope.map(row=>row.partitionId)).size===scope.length);
 const workLocation=parseBookingLocation(v.workLocation,j.business_id,j.customer_id);requireBooking(JSON.stringify(workLocation)===JSON.stringify(j.work_location_snapshot));return Object.freeze({...v,workLocation,vehicles:Object.freeze(vehicles),scope:Object.freeze(scope)}) as ConfirmationDraft;
}
export function parseJobDetail(v:unknown,businessId:string,jobId:string){
 requireBooking(customerUuid(businessId)&&customerUuid(jobId));if(exact(v,['state'])&&v.state==='absent')return Object.freeze({state:'absent' as const});
 requireBooking(exact(v,['schemaVersion','businessId','job','appointment','latestAppointment','confirmationDraft','vehicleCount','encounterCount','allocationCount'])&&v.schemaVersion===1&&v.businessId===businessId&&count(v.vehicleCount,1)&&count(v.encounterCount,1)&&count(v.allocationCount,0));const job=parseBookingRecord('jobs',v.job,businessId),appointment=parseBookingRecord('appointments',v.appointment,businessId),latest=parseBookingRecord('appointments',v.latestAppointment,businessId);requireBooking(v.allocationCount>0||job.state==='cancelled');
 requireBooking(job.id===jobId&&appointment.job_id===jobId&&latest.job_id===jobId&&appointment.id===job.current_appointment_id&&BigInt(latest.sequence)>=BigInt(appointment.sequence)&&BigInt(latest.sequence)<=BigInt(job.version)&&(job.state==='cancelled'?appointment.confirmation_state==='cancelled'&&appointment.id===latest.id:appointment.confirmation_state==='confirmed'));if(appointment.id===latest.id)requireBooking(Object.keys(bookingRecordSchema.appointments).every(key=>JSON.stringify((appointment as unknown as Record<string,unknown>)[key])===JSON.stringify((latest as unknown as Record<string,unknown>)[key])));
 return Object.freeze({schemaVersion:1 as const,businessId,job,appointment,latestAppointment:latest,confirmationDraft:draft(v.confirmationDraft,job,latest),vehicleCount:v.vehicleCount,encounterCount:v.encounterCount,allocationCount:v.allocationCount});
}
export type JobHistoryReview=Readonly<{appointmentIds:readonly string[];unknownTravel:boolean;unknownTravelReviewed:boolean;overrideReason:string|null}>;
export type JobHistoryEvent=Readonly<{id:string;sequence:string;operationId:string;actorId:string;recordedAt:string;effectiveAt:string;fromState:typeof jobStates[number]|null;toState:typeof jobStates[number];reason:string|null;action:'book'|'propose'|'confirm'|'withdraw'|'cancel'|'state_change';appointment:Appointment|null;draft:Readonly<{state:'prepared';appointmentId:string;confirmationState:'proposed'|'confirmed';bodyText:string}>|null;customerCommunication:BookingCommunication|null;conflictReview?:JobHistoryReview|null}>;
function event(v:unknown,businessId:string,jobId:string):JobHistoryEvent{
 const fields=['id','sequence','operationId','actorId','recordedAt','effectiveAt','fromState','toState','reason','action','appointment','draft','customerCommunication'];
 // Registered50 display archives have no review field. Keep that absence
 // explicit; never infer that an unavailable historical review was clear.
 requireBooking((exact(v,fields)||exact(v,[...fields,'conflictReview']))&&[v.id,v.operationId,v.actorId].every(customerUuid)&&customerVersion(v.sequence)&&customerInstant(v.recordedAt)&&customerInstant(v.effectiveAt)&&v.effectiveAt<=v.recordedAt&&(v.fromState===null||jobStates.includes(v.fromState as typeof jobStates[number]))&&jobStates.includes(v.toState as typeof jobStates[number])&&(v.reason===null||text(v.reason,1000))&&['book','propose','confirm','withdraw','cancel','state_change'].includes(v.action as string));
 const appointment=v.appointment===null?null:parseBookingRecord('appointments',v.appointment,businessId);requireBooking(v.action==='state_change'||appointment!==null);if(appointment)requireBooking(appointment.job_id===jobId&&appointment.operation_id===v.operationId&&appointment.created_by===v.actorId);
 let prepared=null;if(v.draft!==null){const d=v.draft;requireBooking(appointment&&exact(d,['state','appointmentId','confirmationState','bodyText'])&&d.state==='prepared'&&d.appointmentId===appointment.id&&d.confirmationState===appointment.confirmation_state&&['proposed','confirmed'].includes(d.confirmationState as string)&&text(d.bodyText,6000));prepared=Object.freeze({...d}) as NonNullable<JobHistoryEvent['draft']>;}
 let conflictReview:JobHistoryReview|null=null;const review=v.conflictReview;
 if(review!==undefined&&review!==null){requireBooking(appointment&&(v.action==='book'||v.action==='confirm')&&exact(review,['appointmentIds','unknownTravel','unknownTravelReviewed','overrideReason'])&&Array.isArray(review.appointmentIds)&&review.appointmentIds.length<=1000&&review.appointmentIds.every((id,index,ids)=>customerUuid(id)&&id!==appointment.id&&(index===0||id>ids[index-1]))&&typeof review.unknownTravel==='boolean'&&typeof review.unknownTravelReviewed==='boolean'&&review.unknownTravelReviewed===appointment.unknown_travel_reviewed&&(!review.unknownTravel||review.unknownTravelReviewed)&&(review.unknownTravel||appointment.travel_before_seconds!==null&&appointment.travel_after_seconds!==null)&&(review.appointmentIds.length>0?text(review.overrideReason,1000):review.overrideReason===null));conflictReview=Object.freeze({...review,appointmentIds:Object.freeze([...review.appointmentIds])}) as JobHistoryReview;}
 const communication=v.customerCommunication===null?null:parseBookingCommunication(v.customerCommunication);if(communication?.effectiveAt)requireBooking(communication.effectiveAt<=v.recordedAt);requireBooking(communication===null||v.action==='cancel');return Object.freeze({...v,...Object.hasOwn(v,'conflictReview')?{conflictReview}:{},appointment,draft:prepared,customerCommunication:communication}) as JobHistoryEvent;
}
export function parseJobHistoryPage(v:unknown,input:JobHistoryRequest){
 const r=parseJobHistoryRequest(input);if(exact(v,['state'])&&v.state==='absent')return Object.freeze({state:'absent' as const});if(exact(v,['state','currentVersion'])&&v.state==='conflict'&&customerVersion(v.currentVersion)&&BigInt(v.currentVersion)<BigInt(r.throughVersion))return Object.freeze({state:'conflict' as const,currentVersion:v.currentVersion});
 requireBooking(exact(v,['schemaVersion','businessId','jobId','throughVersion','observedVersion','events','hasMore'])&&v.schemaVersion===1&&v.businessId===r.businessId&&v.jobId===r.jobId&&v.throughVersion===r.throughVersion&&customerVersion(v.observedVersion)&&BigInt(v.observedVersion)>=BigInt(r.throughVersion)&&Array.isArray(v.events)&&typeof v.hasMore==='boolean');const remaining=BigInt(r.throughVersion)-BigInt(r.afterVersion);requireBooking(BigInt(v.events.length)===(remaining>BigInt(r.pageSize)?BigInt(r.pageSize):remaining)&&v.hasMore===(remaining>BigInt(r.pageSize)));
 let previous=BigInt(r.afterVersion);let state:string|null=null;const events=v.events.map(value=>{const e=event(value,r.businessId,r.jobId);requireBooking(BigInt(e.sequence)===previous+1n&&(previous===0n?e.fromState===null&&e.action==='book':e.fromState!==null)&&(state===null||e.fromState===state));previous++;state=e.toState;return e;});return Object.freeze({schemaVersion:1 as const,businessId:r.businessId,jobId:r.jobId,throughVersion:r.throughVersion,observedVersion:v.observedVersion,events:Object.freeze(events),hasMore:v.hasMore});
}
