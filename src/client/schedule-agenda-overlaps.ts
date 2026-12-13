import type {JobSummary} from '../operations/confirmed-job-read-contract';
import {scheduleInstantMicroseconds} from '../operations/schedule-time';

type Visit = Pick<JobSummary, 'jobId' | 'operatorId' | 'state' | 'startAt' | 'endAt'>;
type Interval = {id: string; start: bigint; end: bigint};

function compareStart(a: Interval, b: Interval) {
  if (a.start !== b.start) return a.start < b.start ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// Only mark loaded appointments. The scheduling command still checks reservations and travel.
export function loadedAppointmentOverlaps(visits: readonly Visit[]): ReadonlySet<string> {
  const byOperator = new Map<string, Interval[]>();
  for (const visit of visits) {
    if (visit.state === 'cancelled') continue;
    const intervals = byOperator.get(visit.operatorId) ?? [];
    intervals.push({
      id: visit.jobId,
      start: scheduleInstantMicroseconds(visit.startAt),
      end: scheduleInstantMicroseconds(visit.endAt),
    });
    byOperator.set(visit.operatorId, intervals);
  }

  const overlapping = new Set<string>();
  for (const intervals of byOperator.values()) {
    let latestEnding: Interval | undefined;
    for (const current of intervals.sort(compareStart)) {
      // Any other still-active visit already overlapped the one ending last.
      // Touching endpoints are separate appointments.
      if (latestEnding && current.start < latestEnding.end) {
        overlapping.add(latestEnding.id);
        overlapping.add(current.id);
      }
      if (!latestEnding || current.end > latestEnding.end) latestEnding = current;
    }
  }
  return overlapping;
}
