import 'server-only';
import { createHash } from 'node:crypto';
import { fieldSources } from '../bookkeeping/field-source-columns.ts';
import { check, exact, hash, instant, integer, micros, oneOf, uuid } from './field-values.ts';
import { fieldReceipt } from './owner-record-contract.ts';

export type FieldRow = Readonly<Record<string, string | null>>;
type Material = Readonly<Record<string, unknown>>;
const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const columns = new Map(fieldSources.map((t) => [t.source, t.columns]));
const commands = ['preferences', 'travel', 'photo', 'photo_worker', 'outreach', 'retire'] as const;

function object(data: unknown): Material {
  check(data !== null && typeof data === 'object' && !Array.isArray(data));
  return data as Material;
}
export function fieldObject(text: unknown) {
  check(typeof text === 'string');
  try {
    return object(JSON.parse(text));
  } catch {
    throw Error('FIELD_JSON_RECORD_REQUIRED');
  }
}

// The SQL JSON receipt and the public text projection have different scalar
// spellings. Normalize timestamps at microsecond precision and never convert
// a bigint identifier or monetary amount through a JS number.
function fingerprint(source: string, row: Material) {
  const keys = columns.get(source);
  check(keys);
  return digest(
    keys.map((key) => {
      const value = row[key];
      if (value === null) return null;
      if (key.endsWith('_at')) {
        check(instant(value));
        return micros(value).toString();
      }
      if (key === 'preferences') return typeof value === 'string' ? fieldObject(value) : object(value);
      check(typeof value === 'string' || typeof value === 'boolean' || Number.isSafeInteger(value));
      return String(value);
    }),
  );
}

function auditKey(row: FieldRow, command: string, id: string, data: unknown) {
  return digest([row.operation_id, row.actor_id, command, id, data]);
}

// Reconcile committed field operations, immutable audit events, and retained
// versions. Store only compact hashes. A reservation and a worker publication
// each own two different source rows, while access and retirement own none.
export function fieldEvidence(business: string) {
  const operations = new Map<string, string>(),
    audits = new Map<string, string>();
  const versions = new Map<string, Map<string, string>>();
  function expectRow(source: string, key: string, signature: string) {
    const group = versions.get(source) ?? new Map<string, string>();
    check(!group.has(key));
    group.set(key, signature);
    versions.set(source, group);
  }
  function describe(topic: (typeof commands)[number], result: Material, operation: string, actor: string) {
    const { action, revision, id, snapshot, jobId, photoId } = result;
    if (topic === 'retire') {
      check(action === 'retire' && exact(result, ['action']));
      return;
    }
    check(integer(revision));
    function add(source: string, data: unknown) {
      const value = object(data);
      check(value.operation_id === operation && value.created_by === actor && value.business_id === business);
      expectRow(source, operation, fingerprint(source, value));
    }
    if (topic === 'photo' || topic === 'photo_worker') {
      check(uuid(photoId));
      if (action === 'access') {
        const details = object(result.original);
        check(topic === 'photo' && hash(details.sha256) && integer(details.byteSize));
        return;
      }
      const version = object(result.version);
      check(version.photo_id === photoId && version.action === action && version.revision === revision);
      check(
        topic === 'photo'
          ? oneOf(action, ['reserve', 'edit', 'archive', 'restore'])
          : oneOf(action, ['publish', 'fail', 'quarantine']),
      );
      add('crest.service_photo_revisions', version);
      if (action === 'reserve') add('crest.service_photo_attempts', result.reservation);
      else check(result.reservation === null);
      if (action === 'publish') add('crest.service_photo_originals', result.original);
      else check(result.original === null);
      return;
    }
    check(uuid(id));
    const data = object(snapshot);
    if (topic === 'preferences') {
      check(action === 'update' && id === operation && revision === data.revision);
      add('crest.owner_preferences', data);
    } else if (topic === 'travel') {
      check(action === 'decide' && id === data.revision_id && revision === data.revision);
      add('crest.quote_travel_decisions', data);
    } else {
      check(uuid(jobId));
      if (action === 'prepare') {
        check(
          uuid(data.draftId) && data.contactReviewed === true && typeof data.duplicateReviewed === 'boolean',
        );
        expectRow(
          'crest.outreach_drafts',
          operation,
          digest([actor, jobId, data.draftId, revision, data.channel, data.profileRevision]),
        );
      } else if (action === 'observe') {
        check(id === data.request_id && jobId === data.job_id && revision === data.revision);
        add('crest.review_observations', data);
      } else {
        check(
          action === data.action &&
            jobId === data.job_id &&
            revision === data.sequence &&
            data.contactReviewed === (action === 'launch'),
        );
        check(
          data.primary_message_id === null
            ? data.draft_id === id && data.primaryEventId === null
            : data.primary_message_id === id && uuid(data.primaryEventId),
        );
        add('crest.outreach_events', data);
      }
    }
  }
  function operation(row: FieldRow) {
    if (!row.command_type?.startsWith('field.')) return;
    const { operation_id: key, actor_id: actor, recovery_epoch: epoch } = row;
    check(
      row.business_id === business &&
        uuid(key) &&
        uuid(actor) &&
        actor === row.created_by &&
        uuid(epoch) &&
        row.state === 'committed' &&
        row.schema_version === '1' &&
        row.result_schema_version === '1' &&
        hash(row.payload_hash) &&
        row.origin === 'manual' &&
        row.import_row_id === null &&
        !operations.has(key),
    );
    const receipt = fieldReceipt(fieldObject(row.result), business, actor, { operationId: key, epoch });
    check(oneOf(receipt.topic, commands) && row.command_type === 'field.' + receipt.topic);
    describe(receipt.topic, object(receipt.result), key, actor);
    operations.set(key, auditKey(row, row.command_type, receipt.auditEventId, receipt.result));
  }
  function audit(row: FieldRow) {
    if (row.entity_kind !== 'field_records' && !row.action?.startsWith('field.')) return;
    const key = row.operation_id;
    check(
      row.business_id === business &&
        uuid(key) &&
        uuid(row.id) &&
        uuid(row.actor_id) &&
        row.actor_id === row.created_by &&
        typeof row.action === 'string' &&
      row.action.startsWith('field.') &&
        row.entity_kind === 'field_records' &&
        row.entity_id === key &&
        row.entity_version === '1' &&
        row.origin === 'manual' &&
        row.import_row_id === null &&
        !audits.has(key),
    );
    const delta = fieldObject(row.delta);
    check(
      exact(delta, ['schemaVersion', 'before', 'after']) &&
        delta.schemaVersion === 1 &&
        delta.before === null,
    );
    audits.set(key, auditKey(row, row.action, row.id, delta.after));
  }
  function verify(source: string, row: FieldRow) {
    const id = row.operation_id;
    check(uuid(id));
    if (source === 'crest.outreach_drafts' && row.trigger_kind === 'automatic') {
      // Trigger-owned drafts use the appointment or travel operation directly.
      check(!operations.has(id));
      return;
    }
    const group = versions.get(source);
    check(group && group.has(id));
    const actual =
      source === 'crest.outreach_drafts'
        ? digest([
            row.created_by,
            row.job_id,
            row.id,
            Number(row.sequence),
            fieldObject(row.recipient).kind,
            row.profile_revision === null ? null : Number(row.profile_revision),
          ])
        : fingerprint(source, row);
    check(group.get(id) === actual);
    group.delete(id);
  }
  return {
    operation,
    audit,
    verify,
    finish() {
      check(audits.size === operations.size);
      for (const [key, value] of operations) check(audits.get(key) === value);
      for (const group of versions.values()) check(group.size === 0);
      operations.clear();
      audits.clear();
    },
  };
}
