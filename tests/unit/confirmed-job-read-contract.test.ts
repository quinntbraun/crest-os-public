import {it,expect,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {confirmedJobRecords} from '../fixtures/confirmed-job-records.ts';
import {parseJobListRequest,parseJobListPage,parseJobDetail,parseJobHistoryPage} from '../../src/operations/confirmed-job-read-contract.ts';
it('keeps a pending proposal separate from the confirmed slot and seals nested saved records',()=>{
 const {q,head}=confirmedJobRecords(),pendingId=randomUUID();head.job.version='2';Object.assign(head.latestAppointment,{id:pendingId,sequence:'2',replaces_id:head.appointment.id,confirmation_state:'proposed',customer_confirmation:null,reason:'Customer requested a new time',operation_id:randomUUID()});Object.assign(head.confirmationDraft,{appointmentId:pendingId,confirmationState:'proposed'});const saved=parseJobDetail(head,q.businessId,q.jobId);if('state'in saved)throw Error();expect(saved.appointment.id).toBe(head.appointment.id);expect(saved.latestAppointment.id).toBe(pendingId);expect(saved.latestAppointment.confirmation_state).toBe('proposed');expect(saved.confirmationDraft?.state).toBe('prepared');head.confirmationDraft.bodyText='Changed after retrieval';expect(saved.confirmationDraft?.bodyText).not.toBe(head.confirmationDraft.bodyText);expect(Object.isFrozen(saved.latestAppointment.contact_snapshot)).toBe(true);
});
it('rejects a foreign detail, mixed immutable appointment values, or a draft pretending to be sent',()=>{
 const {q,head}=confirmedJobRecords();expect(()=>parseJobDetail(head,randomUUID(),q.jobId)).toThrow();expect(()=>parseJobDetail({...head,latestAppointment:{...head.latestAppointment,end_at:'2026-11-03T12:00:00.123456Z',local_end:'2026-11-03T12:00:00.123456'}},q.businessId,q.jobId)).toThrow();expect(()=>parseJobDetail({...head,confirmationDraft:{...head.confirmationDraft,state:'sent'}},q.businessId,q.jobId)).toThrow();expect(parseJobDetail({state:'absent'},q.businessId,q.jobId)).toEqual({state:'absent'});
});
it('checks exact microsecond calendar bounds, chronological cursor order and truthful travel state',()=>{
 const {q,summary}=confirmedJobRecords(),request={businessId:q.businessId,from:'2026-11-01T00:00:00.000000Z',until:'2026-11-04T00:00:00.000000Z',afterStart:null,afterJob:null,pageSize:20},page={schemaVersion:1,businessId:q.businessId,jobs:[summary],hasMore:false};expect(parseJobListPage(page,request).jobs[0]!.startAt).toBe(summary.startAt);expect(()=>parseJobListPage({...page,jobs:[{...summary,unknownTravel:'false'}]},request)).toThrow();expect(()=>parseJobListPage({...page,jobs:[summary,summary]},request)).toThrow();expect(()=>parseJobListRequest({...request,until:'2027-02-02T00:00:00.000001Z'})).toThrow();
});
it('validates a saved or proposed zone once per page, then discards the validated set', () => {
  const {q, summary} = confirmedJobRecords();
  const request = {
    businessId: q.businessId, from: '2026-11-01T00:00:00.000000Z', until: '2026-11-04T00:00:00.000000Z',
    afterStart: null, afterJob: null, pageSize: 20,
  };
  const jobs = Array.from({length: 10}, (_, i) => ({
    ...summary, version: '2', timezone: 'UTC', jobId: '11111111-1111-4111-8111-11111111111' + i,
    pendingAppointment: {
      appointmentId: randomUUID(), sequence: '2', startAt: summary.startAt, endAt: summary.endAt,
      timezone: i % 2 ? 'UTC' : 'America/Indiana/Indianapolis',
    },
  }));
  const page = {schemaVersion: 1, businessId: q.businessId, jobs, hasMore: false};
  const dates = vi.spyOn(Intl, 'DateTimeFormat');
  try {
    expect(parseJobListPage(page, request).jobs).toHaveLength(10);
    expect(dates).toHaveBeenCalledTimes(2);
    expect(parseJobListPage(page, request).jobs).toHaveLength(10);
    expect(dates).toHaveBeenCalledTimes(4);
    const last = jobs.at(-1)!;
    last.pendingAppointment.timezone = 'Invalid/Proposal';
    expect(() => parseJobListPage(page, request)).toThrow();
    last.pendingAppointment.timezone = 'UTC';
    last.timezone = 'Invalid/Appointment';
    expect(() => parseJobListPage(page, request)).toThrow();
  } finally {
    dates.mockRestore();
  }
});

it('requires a complete consecutive immutable history prefix and matching appointment actor/operation',()=>{
 const {q,event}=confirmedJobRecords(),request={businessId:q.businessId,jobId:q.jobId,throughVersion:'1',afterVersion:'0',pageSize:20},page={schemaVersion:1,businessId:q.businessId,jobId:q.jobId,throughVersion:'1',observedVersion:'2',events:[event],hasMore:false};const parsed=parseJobHistoryPage(page,request);expect(parsed).toHaveProperty('observedVersion','2');expect(()=>parseJobHistoryPage({...page,events:[]},request)).toThrow();expect(()=>parseJobHistoryPage({...page,events:[{...event,appointment:{...event.appointment,created_by:randomUUID()}}]},request)).toThrow();expect(()=>parseJobHistoryPage({...page,hasMore:true},request)).toThrow();expect(parseJobHistoryPage({state:'conflict',currentVersion:'1'},{...request,throughVersion:'2'})).toEqual({state:'conflict',currentVersion:'1'});
});
