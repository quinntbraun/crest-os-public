'use client';

import { authentication } from '../../client/authentication';
import { financeReports } from '../../client/finance-reports';
import type { FinanceAccountContext } from '../../client/finance-reports';
import type { ActivityReport } from '../../reports/owner-activity';
import type { ActivityFile } from '../../client/owner-exports';
import { completeSources } from '../../reports/complete-sources';
import type { PageReader } from '../../reports/complete-sources';
import { prepareReportPdf } from '../../client/report-handoff';
import type { Progress } from '../../client/report-handoff';
import { prepareReportCsv } from '../../client/report-csv';
import { ReportFileDownload } from '../report-file-download';
import styles from './reports.module.css';

type Props = { report: ActivityReport; context: FinanceAccountContext };
const files: readonly [ActivityFile, string][] = [
  ['summary', 'Operating review'],
  ['journalLines', 'General ledger'],
  ['trips', 'Mileage log'],
];

export function ExportTools({ report, context }: Props) {
  if (!context.reportPdfDownloads || context.writeState !== 'ready') return null;
  // One foreground proof per collection. The final handoff checks fresh access
  // separately, after the file has been prepared and hashed.
  const reader = async (signal: AbortSignal): Promise<PageReader> => {
    const proof = await authentication.session(signal);
    return (page, request) => financeReports.readOwnerActivity(context, page, request, true, proof);
  };
  const collect = async (file: ActivityFile, signal: AbortSignal, progress: Progress) => ({
    report,
    file,
    rows:
      file === 'summary' ? [] : await completeSources(report, file, await reader(signal), signal, progress),
  });
  return (
    <details className={styles.downloads}>
      <summary>Download reports</summary>
      <p className={styles.muted}>
        All records in the selected period. Each file is checked against the same snapshot. A recent sign-in
        is required.
      </p>
      <div className={styles.fileRow}>
        <div>
          <strong>Analysis workbook</strong>
          <p>Ledger, revenue, expenses, collections, open balances and mileage.</p>
        </div>
        <ReportFileDownload
          format="Excel"
          reportContext={context}
          label="Download Excel"
          prepare={async (signal, progress) => {
            const { operatingWorkbook } = await import('../../client/owner-exports');
            return operatingWorkbook(report, await reader(signal), signal, progress);
          }}
        />
      </div>
      {files.map(([file, name]) => (
        <div className={styles.fileRow} key={file}>
          <strong>{name}</strong>
          <div className={styles.inline}>
            <ReportFileDownload
              format="PDF"
              reportContext={context}
              label={name + ' PDF'}
              prepare={async (signal, progress) => {
                const { operatingPdf } = await import('../../client/owner-exports');
                const data = await collect(file, signal, progress);
                return prepareReportPdf(operatingPdf(data), signal, progress);
              }}
            />
            <ReportFileDownload
              format="CSV"
              reportContext={context}
              label={name + ' CSV'}
              prepare={async (signal, progress) => {
                const { operatingCsv } = await import('../../client/owner-exports');
                const data = await collect(file, signal, progress);
                return prepareReportCsv(operatingCsv(data), signal);
              }}
            />
          </div>
        </div>
      ))}
      <p className={styles.muted}>
        Maximum 9,999 detail rows per PDF and 16 MB per file. Choose a shorter period for large reports. Data
        exports preserve the underlying source history.
      </p>
    </details>
  );
}
