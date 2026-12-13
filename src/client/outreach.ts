import {
  outreachPage,
  outreachQuery,
  type OutreachQuery,
  type Recipient,
} from '../operations/outreach-contract.ts';
import type { BookingLocation } from '../operations/confirmed-booking-contract';
import { customerPhoneLinks } from './customer-phone-links';
import { ownerJson, type OwnerSession } from './owner-records';

export async function readOutreach(session: OwnerSession, request: OutreachQuery) {
  const query = outreachQuery(request);
  return outreachPage(await ownerJson(session, 'outreach', query), session.scope.businessId, query);
}
// Native links carry a single destination. Message content is never put in
// the URL. A user can explicitly copy it and paste in their messaging app.
export function nativeAddress(recipient: Recipient) {
  const value = recipient.value;
  if (recipient.kind === 'phone') return customerPhoneLinks(value)?.text ?? null;
  if (value.length > 254 || !/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(value)) return null;
  return 'mailto:' + value;
}
export function directionsLink(location: BookingLocation) {
  const destination =
    location.kind === 'manual'
      ? location.locationText
      : location.snapshot.exact_location_text ||
        [
          location.snapshot.line1,
          location.snapshot.line2,
          location.snapshot.city,
          location.snapshot.region,
          location.snapshot.postal_code,
          location.snapshot.country,
        ]
          .filter(Boolean)
          .join(', ');
  if (!destination.trim()) return null;
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('destination', destination.trim());
  return url.href.length <= 2048 ? url.href : null;
}
