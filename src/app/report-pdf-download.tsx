'use client';

import {useEffect, useState} from 'react';
import type {ReportPdf} from '../client/report-pdf';
import {prepareReportPdf} from '../client/report-handoff';
import type {Progress} from '../client/report-handoff';
import {financeAccounts} from '../client/finance-accounts';
import {ReportFileDownload} from './report-file-download';

type Props = {
  reportName: string;
  createReport: (signal: AbortSignal, progress: Progress) => ReportPdf | Promise<ReportPdf>;
  disabled?: boolean;
  available?: boolean;
  label?: string;
};

export function ReportPdfDownload({reportName, createReport, disabled = false, available,
  label = 'Download ' + reportName + ' PDF'}: Props) {
  const [discovered, setDiscovered] = useState(false);
  useEffect(() => {
    if (available !== undefined) return;
    const controller = new AbortController();
    void financeAccounts.context(controller.signal).then(context => {
      if (!controller.signal.aborted) setDiscovered(context.reportPdfDownloads === true);
    }).catch(() => {});
    return () => controller.abort();
  }, [available]);

  if (!(available ?? discovered)) return null;
  return <ReportFileDownload format="PDF" label={label} disabled={disabled} prepare={async (signal, progress) => {
    const report = await createReport(signal, progress);
    return prepareReportPdf(report, signal, progress);
  }}/>;
}
