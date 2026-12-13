import type {ReportCsv} from './report-csv';
import {selectIncome} from './income-statement';
import type {IncomeKind, IncomeSummary} from './income-statement';

// Keep the original seven-column statement and nine-column detail schemas.
// Bigint values stay numeric through the shared spreadsheet-safe CSV writer.
export function incomeDetailCsv(summary: IncomeSummary, kind: IncomeKind): ReportCsv {
  const {report, basis, coverage} = summary;
  const {scope, filename, selected, present, total, totalLabel} = selectIncome(summary, kind);
  const detail = kind !== 'income';
  const rows: ReportCsv['rows'][number][] = [
    ['From', 'Through', 'Currency', 'Timezone', 'Observed UTC', 'Report version', 'Coverage start', 'Basis', 'Coverage'],
    [report.fromOn, report.throughOn, report.currency, report.timeZone, report.observedAt,
      String(report.schemaVersion), report.coverageStart ?? '', basis, coverage],
    [],
    ['Section', ...(detail ? ['Account ID'] : []), 'Account code', 'Account', 'Status',
      'Posted debit cents', 'Posted credit cents', 'Net income contribution cents',
      ...(detail ? ['Report amount cents'] : [])],
  ];
  for (const section of selected) {
    for (const row of section.rows) {
      const contribution = BigInt(row.incomeCents);
      rows.push([section.label, ...(detail ? [row.accountId] : []), row.code, row.name,
        row.active ? 'Active' : 'Archived', BigInt(row.debitCents), BigInt(row.creditCents),
        contribution, ...(detail ? [present(contribution)] : [])]);
    }
    rows.push(detail
      ? [section.label, '', '', 'Subtotal', '', '', '', section.total, present(section.total)]
      : [section.label, '', 'Subtotal', '', '', '', section.total]);
  }
  rows.push(detail
    ? ['', '', '', totalLabel, '', '', '', present(total), total]
    : ['', '', totalLabel, '', '', '', total]);
  return {scope: {...scope, filename: filename + '.csv'}, rows};
}
