'use client';

import type { LegacyPage, LegacyEntry } from '../../../../bookkeeping/legacy-read';
import { financeAccounts } from '../../../../client/finance-accounts';
import { earlierPaymentPending } from '../../../../client/reviewed-book-pending';
import { ReviewedWorkspace, type ReviewedFlow } from '../books/reviewed-workspace';
import { formInput, type Entry, type Preview } from './entry';
import { DirectoryView, RecordView } from './records';
import { Editor } from './editor';
type Page = { businessOn: string; directory: LegacyPage; entry?: LegacyEntry };
const flow: ReviewedFlow<Page, Entry, Preview['input'], Preview> = {
  title: 'Earlier payments',
  enabled: (context) => !!context.earlierPayments,
  pending: earlierPaymentPending,
  async load({ context, today }, signal, proof) {
    const directory = await financeAccounts.earlierPayments(
      context,
      { section: 'history', offset: 0, filter: '', effectiveOn: today },
      signal,
      proof,
    );
    return { page: { businessOn: directory.businessOn, directory } };
  },
  formInput,
  editor: Editor,
  review: financeAccounts.reviewEarlierPayment,
  save: financeAccounts.saveEarlierPayment,
  recover: financeAccounts.recoverEarlierPayment,
  records: ({ session: { context, today }, page: { entry, directory }, start, visit }) => {
    const list = (section: 'customers' | 'history', filter = '', offset = 0) =>
      visit(async (signal) => {
        const next = await financeAccounts.earlierPayments(
          context,
          { section, offset, filter, effectiveOn: today },
          signal,
        );
        return { businessOn: next.businessOn, directory: next };
      });
    const open = (id: string) =>
      visit(async (signal) => {
        const next = await financeAccounts.earlierPayment(
          context,
          { section: 'entry', id, effectiveOn: today },
          signal,
        );
        return { businessOn: next.businessOn, directory, entry: next };
      });
    const navigation = { list, open, start };
    return entry ? (
      <RecordView
        entry={entry}
        {...navigation}
        back={() => list('history', directory.request.filter, directory.request.offset)}
      />
    ) : (
      <DirectoryView page={directory} {...navigation} />
    );
  },
};
export function EarlierPayments() {
  return <ReviewedWorkspace flow={flow} />;
}
