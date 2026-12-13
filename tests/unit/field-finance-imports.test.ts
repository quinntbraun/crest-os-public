import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

// The full accounting client pulls unrelated commands into both field screens.
vi.mock('../../src/client/finance-accounts', () => {
  throw new Error('FIELD_SCREEN_LOADED_ACCOUNTING_WORKSPACE');
});

it('shows completed work review without opening accounting or issuing an invoice', async () => {
  const { InvoicePreparation } = await import('../../src/app/schedule/work/invoice-preparation');
  const html = renderToStaticMarkup(
    createElement(InvoicePreparation, { businessId: crypto.randomUUID(), jobId: crypto.randomUUID() }),
  );
  expect(html).toContain('Load completed work');
  expect(html).toContain('No invoice is issued here.');
});

it('keeps mileage PDF controls hidden until the download capability is known', async () => {
  const { ReportPdfDownload } = await import('../../src/app/report-pdf-download');
  const createReport = vi.fn((): never => {
    throw new Error('UNREQUESTED_REPORT');
  });
  const props = { reportName: 'mileage', createReport };
  expect(renderToStaticMarkup(createElement(ReportPdfDownload, props))).toBe('');
  expect(renderToStaticMarkup(createElement(ReportPdfDownload, { ...props, available: true }))).toContain(
    'Download mileage PDF',
  );
  expect(createReport).not.toHaveBeenCalled();
});
