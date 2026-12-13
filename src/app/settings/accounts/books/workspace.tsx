'use client';

import { customerUuid } from '../../../../customer/customer-contract';
import { bookDay, bookKind } from '../../../../bookkeeping/reviewed-book-input';
import { type Proof } from '../../../../client/authentication';
import { bookkeepingClient } from '../../../../client/owner-bookkeeping';
import { bookPending } from '../../../../client/reviewed-book-pending';
import { formInput, type Entry, type BookSession } from './entry';
import { Editor } from './editor';
import { Records, Menu, sections, type Directory, type Section } from './records';
import type { Preview } from './review';

import { ReviewedWorkspace, type ReviewedFlow } from './reviewed-workspace';
function linkedEntry(today: string): Entry | null {
  const params = new URLSearchParams(window.location.search),
    kind = params.get('entry'),
    id = params.get('item'),
    day = params.get('date');
  if (!bookKind(kind) || kind === 'prior_reversal' || kind === 'recognition_reversal') return null;
  return {
    kind,
    ...(customerUuid(id) ? { initialId: id } : {}),
    ...(bookDay(day) && day <= today ? { initialOn: day } : {}),
  };
}
function listing(
  session: BookSession,
  signal: AbortSignal,
  section: Section = 'history',
  filter = '',
  offset = 0,
  proof?: Proof,
) {
  return bookkeepingClient.bookPage(
    session.context,
    { section, filter, offset, effectiveOn: session.today },
    signal,
    proof,
  );
}

const flow: ReviewedFlow<Directory, Entry, Preview['input'], Preview> = {
  title: 'Book entries and equipment',
  enabled: (context) => !!context.reviewedBooks,
  pending: bookPending,
  async load({ context }, signal, proof, links) {
    const params = new URLSearchParams(window.location.search);
    const key = links ? params.get('list') : null;
    const section = key && Object.hasOwn(sections, key) ? (key as Section) : 'history';
    const id = params.get('item');
    const page = await listing(
      {
        context,
        today:
          section === 'history'
            ? '1900-01-01'
            : (await listing({ context, today: '1900-01-01' }, signal, 'history', '', 0, proof)).businessOn,
      },
      signal,
      section,
      links && key && customerUuid(id) ? id : '',
      0,
      proof,
    );

    return { page, entry: links ? linkedEntry(page.businessOn) : null, focusResults: !!key };
  },
  formInput,
  review: bookkeepingClient.previewBook,
  save: bookkeepingClient.postBook,
  recover: bookkeepingClient.recoverBook,
  editor: Editor,
  records: ({ page, session, start, visit }) => (
    <>
      <Menu start={start} />
      <Records
        page={page}
        key={page.request.section}
        start={start}
        search={(section, filter = '', offset = 0) =>
          visit((signal) => listing(session, signal, section, filter, offset))
        }
      />
    </>
  ),
};
export function BooksWorkspace() {
  return <ReviewedWorkspace flow={flow} />;
}
