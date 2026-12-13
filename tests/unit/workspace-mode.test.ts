import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { WorkspaceMode } from '../../src/app/workspace-mode';
import { DirectReceipt } from '../../src/app/schedule/work/direct-receipt';
import { OpeningWorksheet } from '../../src/app/settings/accounts/opening-worksheet';
import { InvoiceSetup } from '../../src/app/settings/accounts/invoice-setup';
import { LeadScreen } from '../../src/app/leads/leads';

function initialEditors(mode?: 'test' | 'production') {
  const businessId = '00000000-0000-4000-8000-000000000001';
  const editors = createElement(
    Fragment,
    null,
    createElement(DirectReceipt, { businessId, customerId: '00000000-0000-4000-8000-000000000002' }),
    createElement(OpeningWorksheet, { businessId, arPreview: false }),
    createElement(InvoiceSetup, { businessId }),
    createElement(LeadScreen),
  );
  return renderToStaticMarkup(
    mode ? createElement(WorkspaceMode.Provider, { value: mode }, editors) : editors,
  );
}

it('keeps test-only language in local and unwrapped editors', () => {
  const markup = initialEditors('test'),
    fallback = initialEditors();
  for (const label of [
    'Record a fictional payment',
    'Fictional opening worksheet',
    'Fictional invoice setup',
    'Use fictional contact details',
  ]) {
    expect(markup).toContain(label);
    expect(fallback).toContain(label);
  }
});

it('identifies actual payments and unposted opening drafts accurately in a released workspace', () => {
  const markup = initialEditors('production');
  expect(markup).toContain('Record a payment');
  expect(markup).toContain('Invoice setup');
  expect(markup).toContain('Saving this worksheet has no effect on the ledger.');
  expect(markup).not.toMatch(/fictional|synthetic testing/i);
  expect(initialEditors()).toContain('Record a fictional payment');
});
