import {calendarRange, shiftCalendarDay} from './schedule-calendar';
import {summaryRequest} from '../reports/owner-activity';

export const ownerPeriods = {
  day: 'Today',
  week: 'This week',
  month: 'This month',
  year: 'Year to date',
} as const;
export type OwnerPeriod = keyof typeof ownerPeriods;

export function ownerPeriod(period: OwnerPeriod, businessDay: string) {
  switch (period) {
    case 'day':
      return summaryRequest(businessDay, businessDay);
    case 'week': {
      const day = new Date(businessDay + 'T12:00:00Z').getUTCDay();
      const start = shiftCalendarDay(businessDay, -((day + 6) % 7));
      return summaryRequest(start, shiftCalendarDay(start, 6));
    }
    case 'month': {
      const {fromDate, throughDate} = calendarRange(businessDay, 'month');
      return summaryRequest(fromDate, throughDate);
    }
    case 'year':
      return summaryRequest(businessDay.slice(0, 4) + '-01-01', businessDay);
  }
}
