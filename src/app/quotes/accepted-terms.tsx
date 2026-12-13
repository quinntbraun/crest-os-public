'use client';
import { quotes } from '../../client/quotes';
import { quoteAmendments } from '../../client/quote-amendments';
import type { OwnerSession } from '../../client/owner-records';
import { businessSettings } from '../../client/business-settings';
import type { Relationship } from '../../operations/relationship-contract';
import { QuoteDocument } from './quote-document';
import { QuoteAmendmentDocument } from './quote-amendment-document';

type Agreement = Extract<Relationship, { section: 'quotes' }>;

// The timeline is a locator. The quote readers independently revalidate
// the saved terms and calculations before anything is rendered.
export async function acceptedTerms({ proof, scope, signal }: OwnerSession, entry: Agreement) {
  const { businessId } = scope;
  const query = { familyId: entry.familyId, revisionId: entry.revisionId, afterVersion: '0', pageSize: 5 };
  const read =
    entry.kind === 'initial'
      ? await quotes.history(businessId, query, proof, signal)
      : await quoteAmendments.read({ businessId, ...query }, proof, signal);
  signal.throwIfAborted();
  if (
    'state' in read ||
    read.family.id !== entry.familyId ||
    read.revision.state !== 'Accepted' ||
    read.revision.id !== entry.revisionId ||
    read.revision.content_hash !== entry.contentHash ||
    read.revision.total_cents !== entry.totalCents ||
    read.revision.sequence !== entry.sequence ||
    read.revision.kind !== entry.kind ||
    read.revision.customer_safe_snapshot.title !== entry.title ||
    read.revision.customer_safe_snapshot.recipient.displayName !== entry.recipient ||
    ('comparison' in read && read.schemaVersion !== 2)
  )
    throw Error('AGREEMENT_CHANGED');
  const verified = await businessSettings.settings(proof, signal);
  signal.throwIfAborted();
  if (
    !verified.ownerRecords ||
    verified.binding !== scope.binding ||
    verified.context.businessId !== businessId
  )
    throw Error('AGREEMENT_CONTEXT_CHANGED');
  return 'comparison' in read ? (
    <QuoteAmendmentDocument comparison={read.comparison.customer} accepted />
  ) : (
    <QuoteDocument quote={read.revision.customer_safe_snapshot} stage="accepted" />
  );
}
