import { randomBytes } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { scheduling } from '../../src/client/scheduling';
import { syntheticBookingRequest } from '../fixtures/confirmed-booking';

// Public workspace keys are independently enumerated here. A server hint can
// only advertise the presence of a service. Every action still checks access.
const capabilities = [
  ['pickup-returns', 'pickupReturnsAvailable'],
  ['pickup-release', 'pickupReleaseAvailable'],
  ['amended-scheduling', 'amendedSchedulingAvailable'],
  ['field-session', 'fieldSessionAvailable'],
  ['job-completion', 'jobCompletionAvailable'],
  ['job-mileage', 'jobMileageAvailable'],
  ['finance-accounts', 'financeAccountsAvailable'],
  ['pickup-work', 'pickupWorkAvailable'],
  ['pickup-photos', 'pickupPhotosAvailable'],
  ['pickup-policy', 'pickupPolicyAvailable'],
  ['pickup-collection', 'pickupCollectionAvailable'],
  ['pickup-trips', 'pickupTripsAvailable'],
  ['support-trips', 'supportTripsAvailable'],
  ['unfulfilled-cancellation', 'unfulfilledCancellationAvailable'],
  ['work-time', 'workTimeAvailable'],
  ['work-boundary', 'workBoundaryAvailable'],
  ['work-start', 'workStartAvailable'],
  ['work-end', 'workEndAvailable'],
  ['mobile-departure', 'mobileDepartureAvailable'],
  ['review-outcome', 'reviewOutcomeAvailable'],
  ['review-history', 'reviewHistoryAvailable'],
  ['maintenance-follow-up', 'maintenanceFollowUpAvailable'],
  ['invoice-preparation', 'invoicePreparationAvailable'],
  ['google-calendar-setup', 'googleCalendarAvailable'],
  ['invoice-drafts', 'invoiceDraftsAvailable'],
  ['dropoff-custody', 'dropoffCustodyAvailable'],
  ['dropoff-policy-revision', 'dropoffPolicyRevisionAvailable'],
] as const;
const binding = randomBytes(32).toString('base64url');
const booking = syntheticBookingRequest();
const body = {
  schemaVersion: 1,
  businessId: booking.businessId,
  operatorId: booking.payload.operatorId,
  timezone: 'UTC',
  modeVersion: null,
  writeState: 'ready',
  recoveryEpoch: booking.recoveryEpoch,
};

afterEach(() => vi.unstubAllGlobals());

function openWorkspace(headers: Record<string, string>, value: unknown = body) {
  const response = new Response(JSON.stringify(value), {
    headers: {
      'content-type': 'application/json',
      'cache-control': 'private, no-store',
      'x-crest-edit-binding': binding,
      ...headers,
    },
  });
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValueOnce(response));
  const proof = { csrfToken: randomBytes(32).toString('base64url'), expiresAt: Date.now() + 60_000 };
  return scheduling.workspace(proof, new AbortController().signal);
}

it.each(capabilities)('maps only the %s workspace header to %s', async (header, key) => {
  const workspace = await openWorkspace({ ['x-crest-' + header]: '1' });
  expect(Object.keys(workspace).sort()).toEqual(['binding', 'context', key].sort());
  expect(workspace).toHaveProperty(key, true);
  expect(workspace.binding).toBe(binding);
  expect(workspace.context.businessId).toBe(booking.businessId);
});

it('ignores missing, malformed and unrelated feature headers, including PDF access', async () => {
  const headers = Object.fromEntries(capabilities.map(([name]) => ['x-crest-' + name, 'true']));
  const workspace = await openWorkspace({
    ...headers,
    'x-crest-finance-accounts': '1, 1',
    'x-crest-report-pdf-downloads': '1',
    'x-crest-dropoff-photos': '1',
  });
  expect(Object.keys(workspace).sort()).toEqual(['binding', 'context']);
  expect(await openWorkspace({})).toEqual(workspace);
});

it('does not accept a service flag inside the workspace body', async () => {
  await expect(openWorkspace({}, { ...body, financeAccountsAvailable: true })).rejects.toThrow();
});
