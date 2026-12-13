import { it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { fieldHistory } from '../../src/operations/field-history';
import { emptyPreferences } from '../../src/operations/owner-preferences-contract';
import type { FieldRow } from '../../src/operations/field-evidence';
vi.mock('server-only', () => ({}));

const business_id = randomUUID(),
  created_by = randomUUID(),
  job_id = randomUUID(),
  customer_id = randomUUID();
const recorded_at = '2026-12-11T17:19:10.012345Z';
const appointment = randomUUID(),
  jobEvent = randomUUID(),
  operation = randomUUID();
const contact = { kind: 'phone', value: '+12025550100' };
const draft = {
  business_id,
  id: randomUUID(),
  job_id,
  customer_id,
  customer_version: '1',
  sequence: '1',
  purpose: 'appointment',
  trigger_kind: 'automatic',
  appointment_id: appointment,
  job_event_id: jobEvent,
  leg_id: null,
  request_id: null,
  profile_revision: null,
  template: '{appointment}',
  recipient: JSON.stringify(contact),
  message_body: 'Synthetic visit at 1 PM',
  suppression: null,
  eta_at: null,
  reason: null,
  recorded_at,
  operation_id: operation,
  created_by,
};
function visit(patch: FieldRow, parents: FieldRow = {}) {
  const replay = fieldHistory(business_id);
  replay.batch('crest.jobs', [{ business_id, id: job_id, customer_id }]);
  replay.batch('crest.appointments', [
    { business_id, id: appointment, job_id, contact_snapshot: draft.recipient },
  ]);
  replay.batch('crest.job_events', [
    {
      business_id,
      id: jobEvent,
      job_id,
      operation_id: operation,
      evidence: JSON.stringify({
        confirmationDraft: { appointmentId: appointment, bodyText: draft.message_body },
      }),
      ...parents,
    },
  ]);
  replay.batch('crest.outreach_drafts', [{ ...draft, ...patch }]);
  replay.finish();
}
it('ties an automatic confirmation to its recorded visit, recipient, operation and copy', () => {
  expect(() => visit({})).not.toThrow();
  expect(() => visit({ suppression: 'opt_out', recipient: null, message_body: null })).not.toThrow();
  for (const change of [
    { message_body: 'Other visit' },
    { recipient: JSON.stringify({ ...contact, value: '+12025550200' }) },
    { suppression: 'opt_out' },
    { purpose: 'review' },
    { sequence: '2' },
    { sequence: '01' },
    { job_id: randomUUID() },
    { operation_id: randomUUID() },
    { profile_revision: '1' },
    { profile_revision: '0' },
    { appointment_id: randomUUID() },
    { template: 'Other {appointment}', message_body: 'Other ' + draft.message_body },
    { customer_id: randomUUID() },
    { trigger_kind: 'owner', reason: 'Revisit contact' },
    { business_id: randomUUID() },
  ])
    expect(() => visit(change)).toThrow();
  expect(() => visit({}, { job_id: randomUUID() })).toThrow();
  expect(() => visit({}, { operation_id: randomUUID() })).toThrow();
});
const first = {
  business_id,
  revision: 1,
  previous_revision: null,
  business_version: '9223372036854775807',
  legal_name: 'Synthetic garage',
  timezone: 'UTC',
  preferences: emptyPreferences,
  reason: 'First approved profile',
  effective_at: '2026-12-11T17:19:10.012345+00:00',
  operation_id: randomUUID(),
  created_by,
};
function record(entry: Omit<typeof first, 'previous_revision'> & { previous_revision: number | null }) {
  const { operation_id } = entry;
  const common = {
    operation_id,
    business_id,
    origin: 'manual',
    import_row_id: null,
    created_by,
    actor_id: created_by,
  };
  const id = randomUUID(),
    recovery_epoch = randomUUID();
  const result = { id: operation_id, action: 'update', revision: entry.revision, snapshot: entry };
  const receipt = {
    schemaVersion: 1,
    profile: 'crest.field-record.v1',
    businessId: business_id,
    actorId: created_by,
    operationId: operation_id,
    recoveryEpoch: recovery_epoch,
    auditEventId: id,
    topic: 'preferences',
    recordedAt: recorded_at,
    financialEffect: false,
    result,
  };
  return {
    operation: {
      ...common,
      command_type: 'field.preferences',
      recovery_epoch,
      state: 'committed',
      schema_version: '1',
      result_schema_version: '1',
      result: JSON.stringify(receipt),
      payload_hash: 'a'.repeat(64),
    },
    audit: {
      ...common,
      id,
      entity_kind: 'field_records',
      entity_id: operation_id,
      entity_version: '1',
      action: 'field.preferences',
      delta: JSON.stringify({ schemaVersion: 1, before: null, after: result }),
    },
    row: {
      ...entry,
      revision: String(entry.revision),
      previous_revision: entry.previous_revision === null ? null : String(entry.previous_revision),
      preferences: JSON.stringify(entry.preferences),
      effective_at: recorded_at,
    },
  };
}
type Recorded = ReturnType<typeof record>;
function replayProfile(records: readonly Recorded[], mutate?: (s: Recorded) => void, skip = '') {
  const history = fieldHistory(business_id);
  const rows = structuredClone(records);
  if (mutate) mutate(rows[0]!);
  for (const record of rows)
    if (skip !== 'audit') history.batch('crest_private.audit_events', [record.audit]);
  for (const record of rows)
    if (skip !== 'operation') history.batch('crest_private.operations', [record.operation]);
  for (const record of rows)
    if (skip !== 'preference') history.batch('crest.owner_preferences', [record.row]);
  history.finish();
}
it('checks field revisions across batch boundaries even when rows are ordered lexically', () => {
  const records = Array.from({ length: 12 }, (_, i) =>
    record({
      ...first,
      revision: i + 1,
      previous_revision: i ? i : null,
      operation_id: randomUUID(),
      reason: 'Reason ' + (i + 1),
    }),
  );
  const sorted = records.sort((a, b) => a.row.revision.localeCompare(b.row.revision));
  expect(() => replayProfile(sorted)).not.toThrow();
  expect(() => replayProfile(sorted.filter((r) => r.row.revision !== '6'))).toThrow();
  expect(() => replayProfile([...sorted, sorted[0]!])).toThrow();
});
it('refuses a missing side, changed actor, altered microsecond, unsafe bigint rounding or rewritten snapshot', () => {
  const rows = [record(first)];
  for (const stage of ['audit', 'operation', 'preference'])
    expect(() => replayProfile(rows, undefined, stage)).toThrow();
  for (const [stage, patch] of [
    ['operation', { state: 'pending' }],
    ['operation', { actor_id: randomUUID() }],
    ['audit', { delta: '{}' }],
    ['audit', { id: randomUUID() }],
    ['audit', { created_by: randomUUID() }],
    ['row', { business_version: '9223372036854775806' }],
    ['row', { effective_at: '2026-12-11T17:19:10.012344Z' }],
    ['row', { preferences: JSON.stringify({ ...emptyPreferences, displayName: 'Changed' }) }],
    ['row', { reason: 'Altered reason' }],
  ] as const)
    expect(() => replayProfile(rows, (r) => Object.assign(r[stage], patch))).toThrow();
});
