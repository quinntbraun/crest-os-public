import 'server-only';
import { fieldSources } from '../bookkeeping/field-source-columns.ts';
import { check, uuid, integer, oneOf, note } from './field-values.ts';
import { fieldEvidence, fieldObject, type FieldRow } from './field-evidence.ts';
import { fieldParents, fieldParentColumns } from './field-history-parents.ts';
import { outreachDraft, outreachEvent, reviewObservation, type OutreachDraft } from './outreach-contract.ts';
import {
  defaultArrivalCopy,
  defaultReviewCopy,
  preferenceVersion,
  validBusinessVersion,
  validWebAddress,
} from './owner-preferences-contract.ts';
import { travelSnapshot } from './quote-travel-contract.ts';

const records = new Set(fieldSources.map((s) => s.source));
function number(v: unknown) {
  check(typeof v === 'string' && /^(0|[1-9][0-9]{0,9})$/.test(v) && integer(Number(v), 2147483647, 0));
  return Number(v);
}
const optional = (v: unknown) => (v === null ? null : number(v));
function flag(v: unknown) {
  check(v === 'true' || v === 'false');
  return v === 'true';
}
function substitution(draft: OutreachDraft, text: unknown) {
  const token =
    draft.purpose === 'appointment' ? '{appointment}' : draft.purpose === 'review' ? '{review_url}' : '{eta}';
  check(note(text, 1200));
  const [before, after, extra] = text.split(token);
  check(before !== undefined && after !== undefined && extra === undefined);
  const { body } = draft;
  if (body === null) return null;
  check(body.startsWith(before) && body.endsWith(after) && body.length > before.length + after.length);
  const inside = body.slice(before.length, body.length - after.length);
  if (draft.purpose === 'review') check(validWebAddress(inside));
  return inside;
}

// A table is exported in primary-key order. UUID order is unrelated to
// revision order, and an event's predecessor may be on another volume.
function revisions() {
  const groups = new Map<string, Map<number, string>>();
  return {
    add(key: string, sequence: number, action = 'record') {
      const group = groups.get(key) ?? new Map<number, string>();
      check(integer(sequence) && !group.has(sequence));
      group.set(sequence, action);
      groups.set(key, group);
    },
    finish() {
      for (const group of groups.values()) {
        let previous: string | undefined;
        for (let sequence = 1; sequence <= group.size; sequence++) {
          const action = group.get(sequence);
          check(action && previous !== 'owner_confirmed_sent');
          if (action === 'launch') check(previous !== 'failed' && previous !== 'skipped');
          previous = action;
        }
      }
      groups.clear();
    },
  };
}

type Copy = Record<OutreachDraft['purpose'], string>;
function templates(booking?: string | null, arrival?: string | null, review?: string | null): Copy {
  return {
    appointment: booking ?? '{appointment}',
    arrival: arrival ?? defaultArrivalCopy,
    pickup: "I'm on the way to collect your vehicle. {eta}",
    return: "I'm on the way to return your vehicle. {eta}",
    review: review ?? defaultReviewCopy,
  };
}

// All 180 captures and their independent readers run this check, including
// businesses larger than the bounded v177 supplementary in-memory replay.
// Parent tables and private operation evidence precede the field sources.
export function fieldHistory(business: string) {
  check(uuid(business));
  const parents = fieldParents(),
    evidence = fieldEvidence(business),
    sequences = revisions();
  const copies = new Map<number, Copy>([[0, templates()]]),
    used = new Map<number, Partial<Copy>>();
  const drafts = new Map<string, { job: string; ready: boolean }>();
  const automatic = new Set<string>();
  const scheduled = new Map<string, { auto?: number; retry?: number }>();
  function profile(r: FieldRow) {
    const entry = preferenceVersion(
      {
        revision: number(r.revision),
        effectiveAt: r.effective_at,
        operationId: r.operation_id,
        businessVersion: r.business_version,
        legalName: r.legal_name,
        timezone: r.timezone,
        reason: r.reason,
        preferences: fieldObject(r.preferences),
      },
      null,
    );
    check(entry && optional(r.previous_revision) === (entry.revision === 1 ? null : entry.revision - 1));
    sequences.add('profile', entry.revision);
    const p = entry.preferences;
    copies.set(entry.revision, templates(p.bookingTemplate, p.arrivalTemplate, p.reviewTemplate));
  }
  function travel(r: FieldRow) {
    const t = travelSnapshot(
      {
        ...r,
        revision: number(r.revision),
        previous_revision: optional(r.previous_revision),
        one_way_seconds: optional(r.one_way_seconds),
        round_trip_seconds: optional(r.round_trip_seconds),
        one_way_hundredths: optional(r.one_way_hundredths),
        round_trip_hundredths: optional(r.round_trip_hundredths),
        reviewed_long_drive: flag(r.reviewed_long_drive),
      },
      business,
    );
    parents.travel(t);
    sequences.add('quote/' + t.choice.revisionId, t.revision);
  }
  function draft(r: FieldRow) {
    check(validBusinessVersion(r.customer_version));
    const d = outreachDraft({
      id: r.id,
      jobId: r.job_id,
      customerId: r.customer_id,
      sequence: number(r.sequence),
      purpose: r.purpose,
      trigger: r.trigger_kind,
      recipient: r.recipient === null ? null : fieldObject(r.recipient),
      body: r.message_body,
      suppression: r.suppression,
      etaAt: r.eta_at,
      profileRevision: optional(r.profile_revision) ?? 0,
      reason: r.reason,
      recordedAt: r.recorded_at,
      action: r.suppression === null ? 'prepared' : 'suppressed',
      revision: 0,
      active: false,
      eligible: false,
    });
    check(!drafts.has(d.id) && (r.profile_revision === null || d.profileRevision > 0));
    drafts.set(d.id, { job: d.jobId, ready: d.suppression === null });
    sequences.add('job/' + d.jobId, d.sequence);
    parents.draft(d, r, substitution(d, r.template));
    const copy = used.get(d.profileRevision) ?? {};
    check(
      typeof r.template === 'string' && (copy[d.purpose] === undefined || copy[d.purpose] === r.template),
    );
    copy[d.purpose] = r.template;
    used.set(d.profileRevision, copy);
    if (d.trigger === 'owner') check(d.body !== null);
    if (d.purpose !== 'review') {
      const target = d.purpose + '/' + (r.leg_id ?? r.job_event_id);
      const sequence = scheduled.get(target) ?? {};
      if (d.trigger === 'automatic') {
        check(sequence.auto === undefined && uuid(r.operation_id) && !automatic.has(r.operation_id));
        automatic.add(r.operation_id);
        sequence.auto = d.sequence;
      } else sequence.retry = Math.min(sequence.retry ?? Infinity, d.sequence);
      scheduled.set(target, sequence);
    }
  }
  function event(r: FieldRow) {
    const e = outreachEvent({
      id: r.id,
      revision: number(r.sequence),
      action: r.action,
      reason: r.reason,
      recordedAt: r.recorded_at,
    });
    check(uuid(r.job_id));
    if (r.primary_message_id !== null) {
      check(uuid(r.primary_message_id) && r.draft_id === null && e.action === 'launch');
      parents.message(r.job_id, r.primary_message_id);
      sequences.add('primary/' + r.primary_message_id, e.revision, e.action);
    } else {
      check(uuid(r.draft_id));
      const d = drafts.get(r.draft_id);
      check(d && d.job === r.job_id && d.ready);
      sequences.add('draft/' + r.draft_id, e.revision, e.action);
    }
  }
  function observe(r: FieldRow) {
    const o = reviewObservation({
      id: r.id,
      revision: number(r.revision),
      received: flag(r.received),
      rating: optional(r.rating),
      reason: r.reason,
      recordedAt: r.recorded_at,
    });
    check(uuid(r.job_id));
    parents.review(r.job_id, r.request_id);
    sequences.add('review/' + r.job_id, o.revision);
  }
  function batch(source: string, rows: readonly FieldRow[]) {
    if (source === 'crest_private.operations') {
      for (const r of rows) evidence.operation(r);
      return;
    }
    if (source === 'crest_private.audit_events') {
      for (const r of rows) evidence.audit(r);
      return;
    }
    if (Object.hasOwn(fieldParentColumns, source)) {
      for (const r of rows) {
        check(r.business_id === business);
        parents.add(source, r);
      }
      return;
    }
    if (!records.has(source)) return;
    for (const r of rows) {
      check(r.business_id === business && uuid(r.created_by));
      evidence.verify(source, r);
      switch (source) {
        case 'crest.owner_preferences':
          profile(r);
          break;
        case 'crest.quote_travel_decisions':
          travel(r);
          break;
        case 'crest.outreach_drafts':
          draft(r);
          break;
        case 'crest.outreach_events':
          event(r);
          break;
        case 'crest.review_observations':
          observe(r);
          break;
        // The original-index validator also checks photo state transitions.
        default:
          check(
            oneOf(source, [
              'crest.service_photo_attempts',
              'crest.service_photo_originals',
              'crest.service_photo_revisions',
            ]),
          );
      }
    }
  }
  return {
    batch,
    finish() {
      evidence.finish();
      sequences.finish();
      for (const { auto, retry } of scheduled.values())
        check(auto !== undefined && (retry === undefined || retry > auto));
      for (const [revision, observed] of used) {
        const expected = copies.get(revision);
        check(expected);
        for (const key of Object.keys(observed) as (keyof Copy)[]) check(observed[key] === expected[key]);
      }
      parents.clear();
      copies.clear();
      used.clear();
      drafts.clear();
      automatic.clear();
      scheduled.clear();
    },
  };
}
