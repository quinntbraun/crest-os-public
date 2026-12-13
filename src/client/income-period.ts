import {calendarRange, calendarToday, shiftCalendarDay} from './schedule-calendar';

export const incomePeriods = {
  day: 'Today',
  week: 'Week to date',
  month: 'Month to date',
  year: 'Year to date',
} as const;
export type IncomePeriod = keyof typeof incomePeriods;

// Posted reports reject future cutoffs. The business day is inclusive,
// and BR14 starts each accounting week on Monday.
export function incomePeriod(period: IncomePeriod, timeZone: string, now: Date) {
  const today = calendarToday(timeZone, now);
  switch (period) {
    case 'day':
      return {fromDate: today, throughDate: today};
    case 'month':
      return {fromDate: calendarRange(today, period).fromDate, throughDate: today};
    case 'week': {
      const weekday = new Date(today + 'T12:00:00Z').getUTCDay();
      const monday = shiftCalendarDay(today, -((weekday + 6) % 7));
      return {fromDate: monday, throughDate: today};
    }
    case 'year':
      return {fromDate: today.slice(0, 4) + '-01-01', throughDate: today};
  }
}
