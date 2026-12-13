'use client';

import { useEffect, useRef, useState } from 'react';
import { authentication } from '../client/authentication';
import { financeReports, type FinanceAccountContext } from '../client/finance-reports';
import type { PrepareFile } from '../client/report-handoff';
import styles from './report-pdf-download.module.css';

const formats = {
  PDF: ['application/pdf', '.pdf'],
  CSV: ['text/csv;charset=utf-8', '.csv'],
  Excel: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.xlsx'],
} as const;
type Props = {
  format: keyof typeof formats;
  label: string;
  disabled?: boolean;
  reportContext?: FinanceAccountContext;
  prepare: PrepareFile;
};

function failure(error: unknown, format: string) {
  const code = error instanceof Error ? error.message : '';
  if (code === 'REPORT_PDF_FONT_COVERAGE_REQUIRED')
    return 'The PDF font cannot preserve every character. Choose CSV to keep the original text.';
  if (code.endsWith('SNAPSHOT_CHANGED') || code === 'OWNER_ACTIVITY_CHANGED')
    return 'Records changed during preparation. Refresh and try again.';
  if (code === 'REPORT_SIZE_LIMIT')
    return 'This file exceeds the safe download size. Choose a shorter period or use Data exports.';
  return (
    'Couldn’t prepare or authorize the ' +
    format +
    '. Nothing was downloaded. Try again or refresh the report.'
  );
}

export function ReportFileDownload({ format, label, disabled, reportContext, prepare }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const active = useRef<AbortController | null>(null);
  const downloadUrl = useRef<string | null>(null);

  useEffect(() => {
    const release = () => {
      active.current?.abort();
      active.current = null;
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
      downloadUrl.current = null;
    };
    const clear = () => {
      release();
      setBusy(false);
      setMessage('');
    };
    const hidden = () => {
      if (document.hidden) clear();
    };
    window.addEventListener('pagehide', clear);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      release();
      window.removeEventListener('pagehide', clear);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);

  async function download() {
    if (active.current || disabled) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    const progress = (status: string) => {
      if (!signal.aborted) setMessage(status);
    };
    setBusy(true);
    progress('Preparing your ' + format + '…');
    try {
      const { metadata, bytes } = await prepare(signal, progress);
      signal.throwIfAborted();
      const [type, extension] = formats[format];
      if (!metadata.filename.endsWith(extension) || metadata.byteSize !== bytes.byteLength)
        throw Error('REPORT_FILE_REQUIRED');
      progress('Checking export permission…');
      const proof = await authentication.session(signal);
      // Preserve the report's original binding and epoch through final audit.
      // The access command verifies both against the live session. A new
      // context here could silently authorize an old file after recovery.
      const context = reportContext ?? (await financeReports.context(signal, proof));
      if (
        context.businessId !== metadata.businessId ||
        !context.reportPdfDownloads ||
        context.writeState !== 'ready'
      ) {
        throw Error('REPORT_DOWNLOAD_ACCESS_REQUIRED');
      }
      const receipt = await financeReports.authorizeReportPdfDownload(context, metadata, signal, proof);
      signal.throwIfAborted();
      if (receipt.scope.recoveryEpoch !== context.recoveryEpoch) throw Error('REPORT_DOWNLOAD_EPOCH_CHANGED');

      // Do not expose a Blob URL until the server commits the exact-byte handoff.
      if (downloadUrl.current) URL.revokeObjectURL(downloadUrl.current);
      const url = URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer], { type }));
      downloadUrl.current = url;
      const link = document.createElement('a');
      link.href = url;
      link.download = metadata.filename;
      link.hidden = true;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
      }
      window.setTimeout(() => {
        if (downloadUrl.current === url) {
          URL.revokeObjectURL(url);
          downloadUrl.current = null;
        }
      }, 60000);
      progress('Download requested.');
    } catch (error) {
      progress(failure(error, format));
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return (
    <span className={styles.control}>
      <button
        className="secondary"
        type="button"
        aria-label={busy ? 'Preparing ' + format + '…' : label}
        disabled={busy || disabled}
        onClick={() => void download()}
      >
        {busy ? 'Preparing ' + format + '…' : label}
      </button>
      {message && (
        <small className={styles.feedback} role="status">
          {message}
        </small>
      )}
    </span>
  );
}
