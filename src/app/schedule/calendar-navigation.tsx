'use client';

import {useMemo} from 'react';
import {
  calendarDays, calendarMarks, calendarRange, calendarRangeLabel, calendarToday, moveCalendarRange,
} from '../../client/schedule-calendar';
import type {CalendarMode, CalendarRange} from '../../client/schedule-calendar';
import type {JobSummary} from '../../operations/confirmed-job-read-contract';

const dayLabel = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
});
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const views = [['day', 'Day'], ['week', '7 days'], ['month', 'Month']] as const;
const periods = {day: 'day', week: 'seven days', month: 'month', custom: 'date range'};
const at = (day: string) => new Date(day + 'T12:00:00Z');

function calendarGrid(days: readonly string[], mode: CalendarMode) {
  const firstColumn = mode === 'month' || !days.length ? 0 : at(days[0]!).getUTCDay();
  const offset = mode === 'month' ? at(days[0]!).getUTCDay() : 0;
  const headings = weekdays.map((_, index) => weekdays[(firstColumn + index) % 7]!);
  const cells: (string | null)[] = [...Array<null>(offset).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({length: cells.length / 7}, (_, i) => cells.slice(i * 7, i * 7 + 7));
  return {headings, weeks};
}

function visitSummary(mark?: {visits: number; cancelled: number}) {
  if (!mark?.visits) return '';
  const visits = mark.visits + ' loaded visit' + (mark.visits === 1 ? '' : 's');
  return ', ' + visits + (mark.cancelled ? ' including ' + mark.cancelled + ' cancelled' : '');
}

type Props = {
  range: CalendarRange;
  mode: CalendarMode;
  timezone: string;
  jobs: readonly JobSummary[];
  incomplete: boolean;
  busy: boolean;
  select: (range: CalendarRange, mode: CalendarMode) => void;
  showDay: (range: CalendarRange) => void;
};

export function CalendarNavigation({range, mode, timezone, jobs, incomplete, busy, select, showDay}: Props) {
  const {fromDate, throughDate} = range;
  const days = useMemo(() => calendarDays({fromDate, throughDate}, mode), [fromDate, throughDate, mode]);
  const marks = useMemo(() => {
    if (!days.length) return null;
    try {
      return calendarMarks(days, jobs, timezone);
    } catch {
      return null;
    }
  }, [days, jobs, timezone]);
  const {headings, weeks} = calendarGrid(days, mode);
  const previous = moveCalendarRange(range, mode, -1);
  const next = moveCalendarRange(range, mode, 1);
  const today = calendarToday(timezone);
  const todayMode = mode === 'custom' ? 'day' : mode;
  const period = periods[mode];

  return <section className="schedule-calendar" aria-label="Saved work calendar">
    <div className="calendar-heading">
      <h2>{calendarRangeLabel(range, mode)}</h2>
      <button type="button" className="secondary" disabled={busy}
        onClick={() => select(calendarRange(today, todayMode), todayMode)}>Today</button>
    </div>
    <div className="calendar-toolbar">
      <div role="group" aria-label="Calendar view">
        {views.map(([value, text]) =>
          <button key={value} type="button" className="secondary" disabled={busy} aria-pressed={mode === value}
            onClick={() => select(calendarRange(fromDate, value), value)}>{text}</button>)}
      </div>
      <div role="group" aria-label="Move calendar">
        <button type="button" className="secondary" aria-label={'Previous ' + period} disabled={busy || !previous}
          onClick={() => previous && select(previous, mode)}>Previous</button>
        <button type="button" className="secondary" aria-label={'Next ' + period} disabled={busy || !next}
          onClick={() => next && select(next, mode)}>Next</button>
      </div>
    </div>
    {days.length > 0 && <table className="calendar-days">
      <caption className="visually-hidden">Choose a date to load its saved visits. Dates use {timezone}.</caption>
      <thead><tr>{headings.map(day =>
        <th key={day} scope="col"><abbr title={day}>{day.slice(0, 3)}</abbr></th>)}</tr></thead>
      <tbody>{weeks.map(week => <tr key={week.find(Boolean)}>
        {week.map((day, column) => {
          if (!day) return <td key={'empty-' + column}/>;
          const mark = marks?.get(day);
          return <td key={day}><div className="calendar-day">
            <button type="button" className={mark?.visits ? 'calendar-day-has-visits' : 'calendar-day-empty'}
              disabled={busy} aria-label={'View ' + dayLabel.format(at(day)) + visitSummary(mark)}
              aria-current={day === today ? 'date' : undefined}
              aria-pressed={mode === 'day' ? day === fromDate : undefined}
              onClick={() => showDay(calendarRange(day, 'day'))}>
              <span>{Number(day.slice(-2))}</span>
            </button>
            {mark && mark.visits > 0 && <span className="calendar-visit-count" aria-hidden="true">{mark.visits}</span>}
          </div></td>;
        })}
      </tr>)}</tbody>
    </table>}
    <p className="field-help">
      {days.length ? 'Counts show loaded saved visits, including cancellations. Select a date to load its work below.'
        : 'Custom dates are shown in the saved-work list below.'}
      {incomplete && ' More visits remain to load; the displayed records are incomplete.'}
      {days.length > 0 && !marks && ' Calendar counts could not be verified.'}
    </p>
  </section>;
}
