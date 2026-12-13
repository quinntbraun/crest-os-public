import {parseReportDownloadMetadata} from '../bookkeeping/report-download-contract';
import type {ReportPdf} from './report-pdf';

type Metadata = ReturnType<typeof parseReportDownloadMetadata>;
export type PreparedReport = Readonly<{metadata: Metadata; bytes: Uint8Array}>;
export type ReportScope = Omit<Metadata, 'sha256' | 'byteSize'>;
export type Progress = (status: string) => void;
export type PrepareFile = (signal: AbortSignal, progress: Progress) => Promise<PreparedReport>;

export async function sealReportBytes(scope: ReportScope, input: Uint8Array, signal: AbortSignal): Promise<PreparedReport> {
  signal.throwIfAborted();
  if (input.length === 0 || input.length > 16_777_216) throw Error('REPORT_SIZE_LIMIT');
  const bytes = Uint8Array.from(input);
  const snapshot = {...scope};
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  signal.throwIfAborted();
  const sha256 = Array.from(digest, n => n.toString(16).padStart(2, '0')).join('');
  const metadata = parseReportDownloadMetadata({...snapshot, sha256, byteSize: bytes.byteLength});
  return Object.freeze({metadata, bytes});
}

async function font(name: string, signal: AbortSignal) {
  const response = await fetch('/fonts/' + name + '.ttf', {
    signal, mode: 'same-origin', credentials: 'omit', cache: 'force-cache',
  });
  if (!response.ok) throw Error('REPORT_FONT_MISSING');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > 2_097_152) throw Error('REPORT_FONT_INVALID');
  return bytes;
}

export async function prepareReportPdf(input: ReportPdf, signal: AbortSignal, progress: Progress) {
  progress('Preparing the PDF layout…');
  const {renderReportPdf, sealReportPdf} = await import('./report-pdf');
  signal.throwIfAborted();
  const report = sealReportPdf(input);
  const [regular, semibold] = await Promise.all([
    font('CrestReportSans-Regular', signal), font('CrestReportSans-SemiBold', signal),
  ]);
  signal.throwIfAborted();
  const bytes = await renderReportPdf(report, {regular, semibold}, signal);
  const {businessId, kind, period, observedAt, timeZone, filename, units} = report;
  return sealReportBytes({businessId, kind, period, observedAt, timeZone, filename, units}, bytes, signal);
}
