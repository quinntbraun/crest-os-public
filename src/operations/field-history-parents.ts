import 'server-only';
import { createHash } from 'node:crypto';
import { check, uuid, instant, micros } from './field-values.ts';
import { fieldObject, type FieldRow } from './field-evidence.ts';
import type { OutreachDraft } from './outreach-contract.ts';
import type { TravelSnapshot } from './quote-travel-contract.ts';

// Only keys and digests survive a batch. In particular no list of addresses,
// customer contacts, confirmation bodies or quote snapshots stays in memory.
const hash = (value: string) => createHash('sha256').update(value).digest('base64url');
function address(contact: unknown) {
  if (!contact || typeof contact !== 'object' || !('kind' in contact) || !('value' in contact)) return null;
  return hash(JSON.stringify([contact.kind, contact.value]));
}
function stamp(value: string | null | undefined) {
  if (value === null) return null;
  check(instant(value));
  return micros(value);
}
type ById<T> = Map<string, T>;
const legs = { arrival: 'mobile_work_site', pickup: 'pickup', return: 'return_to_customer' };
export const fieldParentColumns = Object.freeze({
  'crest.jobs': 'id customer_id',
  'crest.appointments': 'id job_id contact_snapshot',
  'crest.job_events': 'id job_id operation_id evidence',
  'crest.travel_legs': 'id job_context_id purpose operation_id eta_at',
  'crest.review_requests': 'id job_id is_primary',
  'crest.messages': 'id job_id request_id',
  'crest.quote_revisions': 'id family_id content_version content_hash',
});
export function fieldParents() {
  const jobs: ById<string> = new Map();
  const visits: ById<{ job: string; contact: string | null }> = new Map();
  const confirmations: ById<{ job: string; visit: string; operation: string; body: string }> = new Map();
  const departures: ById<{ job: string; purpose: string; operation: string; eta: bigint | null }> = new Map();
  const reviews: ById<string> = new Map();
  const messages: ById<{ job: string; request: string }> = new Map();
  const quotes: ById<{ family: string; version: string; fingerprint: string }> = new Map();
  const parents = [jobs, visits, confirmations, departures, reviews, messages, quotes];
  function add(source: string, r: FieldRow) {
    const { id, job_id: job, operation_id: operation } = r;
    check(uuid(id));
    switch (source) {
      case 'crest.jobs':
        check(uuid(r.customer_id));
        jobs.set(id, r.customer_id);
        break;
      case 'crest.appointments':
        check(uuid(job));
        visits.set(id, {
          job,
          contact: r.contact_snapshot === null ? null : address(fieldObject(r.contact_snapshot)),
        });
        break;
      case 'crest.job_events': {
        if (!r.evidence?.includes('"confirmationDraft"')) break;
        const d = fieldObject(r.evidence).confirmationDraft;
        if (!d || typeof d !== 'object' || !('appointmentId' in d) || !('bodyText' in d)) break;
        check(uuid(job) && uuid(operation) && uuid(d.appointmentId) && typeof d.bodyText === 'string');
        confirmations.set(id, { job, operation, visit: d.appointmentId, body: hash(d.bodyText) });
        break;
      }
      case 'crest.travel_legs':
        if (r.job_context_id && r.purpose && uuid(operation))
          departures.set(id, { job: r.job_context_id, operation, purpose: r.purpose, eta: stamp(r.eta_at) });
        break;
      case 'crest.review_requests':
        if (r.is_primary === 'true' && job) reviews.set(id, job);
        break;
      case 'crest.messages':
        if (job && r.request_id) messages.set(id, { job, request: r.request_id });
        break;
      case 'crest.quote_revisions':
        if (r.family_id && r.content_version && r.content_hash)
          quotes.set(id, { family: r.family_id, version: r.content_version, fingerprint: r.content_hash });
        break;
    }
  }
  function review(job: string, request: unknown) {
    check(uuid(request) && reviews.get(request) === job);
  }
  function draft(d: OutreachDraft, r: FieldRow, substitution: string | null) {
    const automatic = d.trigger === 'automatic';
    check(jobs.get(d.jobId) === d.customerId);
    if (d.purpose === 'review') {
      check(!automatic && r.appointment_id === null && r.job_event_id === null && r.leg_id === null);
      review(d.jobId, r.request_id);
      return;
    }
    check(r.request_id === null && uuid(r.appointment_id));
    const appointment = visits.get(r.appointment_id);
    check(appointment && appointment.job === d.jobId);
    if (automatic && d.recipient !== null) check(appointment.contact === address(d.recipient));
    if (d.purpose === 'appointment') {
      check(uuid(r.job_event_id) && r.leg_id === null);
      const event = confirmations.get(r.job_event_id);
      check(event && event.job === d.jobId && event.visit === r.appointment_id);
      if (automatic) check(event.operation === r.operation_id);
      if (substitution !== null) check(hash(substitution) === event.body);
    } else {
      check(uuid(r.leg_id) && r.job_event_id === null);
      const trip = departures.get(r.leg_id);
      check(trip && trip.job === d.jobId && trip.purpose === legs[d.purpose]);
      if (automatic) check(trip.operation === r.operation_id && trip.eta === stamp(d.etaAt));
    }
  }
  return {
    add,
    review,
    draft,
    message(job: string, id: string) {
      const msg = messages.get(id);
      check(msg && msg.job === job);
      review(job, msg.request);
    },
    travel({ choice }: TravelSnapshot) {
      const q = quotes.get(choice.revisionId);
      check(q && q.family === choice.familyId && BigInt(q.version) >= BigInt(choice.contentVersion));
      if (q.version === choice.contentVersion) check(q.fingerprint === choice.contentHash);
    },
    clear() {
      for (const group of parents) group.clear();
    },
  };
}
