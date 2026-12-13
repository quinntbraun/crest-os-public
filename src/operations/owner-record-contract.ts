import { check, exact, instant, integer, oneOf, uuid } from './field-values.ts';
import { preferenceChange, type PreferenceChange } from './owner-preferences-contract.ts';
import { travelChoice, type TravelChoice } from './quote-travel-contract.ts';
import { actions, outreachChange, type OutreachChange } from './outreach-contract.ts';
import { photoChange } from './service-photo-contract.ts';
import type { PhotoChange } from './service-photo-contract.ts';
export const ownerRecordPrefix = '/api/business/owner-records/';
export const changeKeys = ['topic', 'operationId', 'epoch', 'body'] as const;
export type Change =
  | Readonly<{ topic: 'travel'; body: TravelChoice }>
  | Readonly<{ topic: 'outreach'; body: OutreachChange }>
  | Readonly<{ topic: 'preferences'; body: PreferenceChange }>
  | Readonly<{ topic: 'photo'; body: PhotoChange }>
  | Readonly<{ topic: 'retire'; body: Record<string, never> }>;
export type Operation = Readonly<{ operationId: string; epoch: string }>;
export type Command = Operation & Change;
export type Confirmation = Operation &
  Readonly<{
    state: 'committed';
    topic: Change['topic'];
    auditEventId: string;
    recordedAt: string;
    id: string | null;
    revision: number | null;
    action: string;
  }>;
export type Decision = Confirmation | Readonly<{ state: 'conflict'; reason: string }>;
export function fieldCommand(v: unknown): Command {
  check(exact(v, changeKeys) && uuid(v.operationId) && uuid(v.epoch));
  const key = { operationId: v.operationId, epoch: v.epoch };
  if (v.topic === 'travel') return { ...key, topic: v.topic, body: travelChoice(v.body) };
  if (v.topic === 'preferences') return { ...key, topic: v.topic, body: preferenceChange(v.body) };
  if (v.topic === 'outreach') return { ...key, topic: v.topic, body: outreachChange(v.body) };
  if (v.topic === 'photo') return { ...key, topic: v.topic, body: photoChange(v.body) };
  check(v.topic === 'retire' && exact(v.body, []));
  return { ...key, topic: v.topic, body: {} };
}
// Only a compact, independently matched acknowledgement goes to the browser.
// The full protected receipt can contain a dispatch key or a private snapshot.
export function decision(v: unknown, command: Command): Decision {
  if (
    exact(v, ['state', 'reason']) &&
    v.state === 'conflict' &&
    oneOf(v.reason, ['operation', 'revision', 'subject', 'expired'])
  )
    return { state: v.state, reason: v.reason };
  check(
    exact(v, [
      'state',
      'topic',
      'operationId',
      'epoch',
      'auditEventId',
      'recordedAt',
      'id',
      'revision',
      'action',
    ]) &&
      v.state === 'committed' &&
      v.operationId === command.operationId &&
      v.epoch === command.epoch &&
      uuid(v.auditEventId) &&
      instant(v.recordedAt) &&
      (command.topic === 'retire' || command.topic === v.topic),
  );
  if (v.topic === 'retire') check(v.id === null && v.revision === null && v.action === 'retire');
  else if (v.topic === 'preferences') {
    check(v.id === command.operationId && integer(v.revision) && v.action === 'update');
    if (command.topic === 'preferences') check(v.revision === command.body.revision + 1);
  } else if (v.topic === 'travel') {
    check(uuid(v.id) && integer(v.revision) && v.action === 'decide');
    if (command.topic === 'travel')
      check(v.id === command.body.revisionId && v.revision === command.body.revision + 1);
  } else if (v.topic === 'outreach') {
    check(uuid(v.id) && integer(v.revision) && oneOf(v.action, actions));
    if (command.topic === 'outreach')
      check(
        v.id === command.body.sourceId &&
          v.action === command.body.action &&
          v.revision === command.body.revision + 1,
      );
  } else if (v.topic === 'photo') {
    check(
      uuid(v.id) &&
        integer(v.revision) &&
        oneOf(v.action, ['reserve', 'archive', 'restore', 'edit']) &&
        (v.revision === 1) === (v.action === 'reserve'),
    );
    if (command.topic === 'photo')
      check(
        v.id === command.body.photoId &&
          v.revision === command.body.revision + 1 &&
          v.action === command.body.action,
      );
  } else throw Error('OWNER_RECORD_INVALID');
  return v as Confirmation;
}

export function fieldReceipt(v: unknown, businessId: string, actorId: string, operation: Operation) {
  check(
    exact(v, [
      'schemaVersion',
      'profile',
      'businessId',
      'actorId',
      'operationId',
      'auditEventId',
      'recoveryEpoch',
      'topic',
      'recordedAt',
      'result',
      'financialEffect',
    ]) &&
      v.schemaVersion === 1 &&
      v.profile === 'crest.field-record.v1' &&
      v.businessId === businessId &&
      v.actorId === actorId &&
      v.operationId === operation.operationId &&
      v.recoveryEpoch === operation.epoch &&
      v.financialEffect === false &&
      uuid(v.auditEventId) &&
      instant(v.recordedAt),
  );
  return { topic: v.topic, recordedAt: v.recordedAt, auditEventId: v.auditEventId, result: v.result };
}
