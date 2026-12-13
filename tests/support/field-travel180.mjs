import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { prepareQuoteReviewContent } from '../../src/commercial/quote-review-content.ts';
export async function quoteTravelDraft({ owner, auth, web, epoch, call }) {
  const lineKey = randomUUID(),
    familyId = randomUUID(),
    revisionId = randomUUID();
  const content = {
    schemaVersion: 2,
    title: 'Synthetic offer',
    recipient: {
      customerId: owner.customer,
      leadId: null,
      displayName: 'Synthetic lifecycle customer',
      phone: null,
      email: null,
    },
    workLocation: 'Synthetic garage',
    terms: '',
    timezone: 'America/Indiana/Indianapolis',
    expiryAt: null,
    proposedSchedule: null,
    internalNotes: 'Private',
    documentDiscount: null,
    lines: [
      {
        id: lineKey,
        vehicleId: null,
        jobWide: true,
        vehicleLabel: null,
        serviceVersionId: null,
        description: 'Travel to site',
        inclusions: 'Travel for both cars',
        exclusions: '',
        condition: null,
        grossCents: '2500',
        lineDiscount: null,
        documentDiscountEligible: true,
        complimentaryReason: null,
        category: null,
        assessment: null,
        categoryOverrideNote: null,
      },
    ],
  };
  const save = async (version = '0', draft = content) => {
    const r = await call(web, 'save_quote_draft', [
      ...auth(),
      epoch,
      randomUUID(),
      2,
      familyId,
      revisionId,
      version,
      version,
      prepareQuoteReviewContent(draft),
    ]);
    assert.equal(r.state, 'committed');
    return r.receipt;
  };
  const original = await save();
  const draft = {
    familyId,
    revisionId,
    contentVersion: original.contentVersion,
    contentHash: original.contentHash,
    revision: 0,
    origin: 'Private origin',
    source: 'Manual',
    departure: 'Leave after previous job',
    oneWayMinutes: 36,
    roundTripMinutes: 76,
    oneWayHundredths: 950,
    roundTripHundredths: 2075,
    longDriveChecked: true,
    treatment: 'explicit',
    lineKey,
    cents: '2500',
    reason: 'One trip to both vehicles',
  };

  return { lineKey, familyId, revisionId, content, save, draft };
}
