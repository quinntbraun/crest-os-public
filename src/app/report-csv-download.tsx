'use client';

import {prepareReportCsv, type ReportCsv} from '../client/report-csv';
import type {Progress} from '../client/report-handoff';
import {ReportFileDownload} from './report-file-download';

type Props = {
  reportName: string;
  createReport: (signal: AbortSignal, progress: Progress) => ReportCsv | Promise<ReportCsv>;
  disabled?: boolean;
  label?: string;
};
export function ReportCsvDownload({reportName, createReport, disabled = false,
  label = 'Download ' + reportName + ' CSV'}: Props) {
  return <ReportFileDownload format="CSV" label={label} disabled={disabled} prepare={(signal, progress) => {
    const report = createReport(signal, progress);
    return report instanceof Promise ? report.then(input => prepareReportCsv(input, signal)) : prepareReportCsv(report, signal);
  }}/>;
}
