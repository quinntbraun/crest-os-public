'use client';
import type { ComponentProps } from 'react';
import { AccountingReports } from './accounting-reports';
import { OwnerMoney } from './owner-money';
import { PeriodCloseCounts } from './period-close-counts';

type Props = ComponentProps<typeof AccountingReports> & { active: boolean };

// The report picker retains its dates. Period and owner records still close
// when leaving Reports, as they did before the panel was loaded on demand.
export function ReportTools({ active, ...props }: Props) {
  const { context, onAccessDenied } = props;
  return (
    <>
      <AccountingReports {...props} />
      {active && context.periodCloseControls && <PeriodCloseCounts context={context} />}
      {active && context.ownerMoney && <OwnerMoney context={context} onAccessDenied={onAccessDenied} />}
    </>
  );
}
