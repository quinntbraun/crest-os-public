import {agendaClock, calendarRangeLabel} from '../../client/schedule-calendar';
import type {CalendarMode,CalendarRange} from '../../client/schedule-calendar';
import type {JobSummary} from '../../operations/confirmed-job-read-contract';
import {useMemo} from 'react';
import type {Ref} from 'react';
import {loadedAppointmentOverlaps} from '../../client/schedule-agenda-overlaps';

const states={
 scheduled:'Scheduled',en_route:'En route',in_progress:'In progress',paused:'Paused',
 completed:'Completed',cancelled:'Cancelled',
};
const agendaDay=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'short',day:'numeric'});
function groupVisits(rows: readonly JobSummary[], timezone: string) {
  const business = agendaClock(timezone);
  const clocks = new Map([[timezone, business]]);
  const days = new Map<string, {job: JobSummary; time: string}[]>();
  for (const job of rows) {
    const start = new Date(job.startAt);
    const day = business.day(start);
    const clock = clocks.get(job.timezone) ?? agendaClock(job.timezone);
    clocks.set(job.timezone, clock);
    const time = clock.range(start, new Date(job.endAt), clock === business ? day : undefined);
    const group = days.get(day) ?? [];
    group.push({job, time});
    days.set(day, group);
  }
  return days;
}

export function ScheduleAgenda({dates,mode,timezone,rows,hasMore,busy,selectedId,open,more,headingRef}:{
 dates:CalendarRange;mode:CalendarMode;timezone:string;rows:readonly JobSummary[];hasMore:boolean;busy:boolean;
 selectedId?:string|undefined;open:(id:string,source:HTMLButtonElement)=>void;more:()=>void;
 headingRef:Ref<HTMLHeadingElement>;
}){
 // Selecting a job or toggling a loading state keeps the same loaded rows.
 const days = useMemo(() => groupVisits(rows, timezone), [rows, timezone]);
 const overlapping = useMemo(() => loadedAppointmentOverlaps(rows), [rows]);
 return <section aria-label="Jobs in selected dates" className="schedule-agenda">
  <h2 ref={headingRef} tabIndex={-1}>Scheduled work</h2>
  <p className="schedule-agenda-range">{calendarRangeLabel(dates,mode)}</p>
  {overlapping.size>0&&<p className="schedule-overlap-note">{overlapping.size} loaded visits have overlapping appointment times. Open a saved job to review its scheduling history.</p>}
  {rows.length===0?<p>No saved jobs in this range.</p>:<div className="schedule-agenda-days">
   {[...days].map(([day,jobs])=><div key={day}>
    {(dates.fromDate!==dates.throughDate||day!==dates.fromDate)&&
     <h3><time dateTime={day}>{agendaDay.format(new Date(day+'T12:00:00Z'))}</time></h3>}
    <ul className="customer-list schedule-job-list">{jobs.map(({job, time})=><li key={job.jobId} aria-current={selectedId===job.jobId?'true':undefined}>
     <button type="button" data-schedule-job={job.jobId} className="secondary" disabled={busy}
      aria-label={job.customerName+' · '+states[job.state]+(job.state==='cancelled'?'':' · View job')}
      aria-describedby={'schedule-time-'+job.jobId+' schedule-vehicle-'+job.jobId}
      onClick={event=>open(job.jobId,event.currentTarget)}>
      {job.customerName}{' '}<span id={'schedule-state-'+job.jobId} className="schedule-visit-state" data-state={job.state}>{states[job.state]}</span>
     </button>
     <p className="schedule-agenda-time" id={'schedule-time-'+job.jobId}><time dateTime={job.startAt}>{time}</time>{job.timezone!==timezone?' · '+job.timezone:''}{overlapping.has(job.jobId)&&<span className="schedule-time-overlap">Time overlap</span>}</p>
     <p className="field-help" id={'schedule-vehicle-'+job.jobId}>{job.vehicleLabels.join(' · ')}{job.vehicleCount > job.vehicleLabels.length && ' · '+(job.vehicleCount-job.vehicleLabels.length)+' more vehicles'}{job.pendingAppointment?' · Time change proposed':''}{job.unknownTravel?' · Travel needs review':''}</p>
    </li>)}</ul>
   </div>)}
  </div>}
  {hasMore&&<button type="button" className="secondary" disabled={busy} onClick={more}>Load more saved jobs</button>}
 </section>;
}
