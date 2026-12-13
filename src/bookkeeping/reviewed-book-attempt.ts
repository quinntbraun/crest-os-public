import { customerUuid as uuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import {
  bookDay,
  bookHash,
  bookKind,
  bookPositive,
  bookRecord,
  bookTemplate,
  requireBook as check,
  type BookInput,
} from './reviewed-book-input.ts';

export type BookAttempt = Readonly<{
  businessId: string;
  operationId: string;
  id: string;
  recoveryEpoch: string;
}>;
export function parseBookAttempt(x: unknown): BookAttempt {
  check(
    exact(x, ['businessId', 'operationId', 'id', 'recoveryEpoch']) &&
      uuid(x.businessId) &&
      uuid(x.operationId) &&
      uuid(x.id) &&
      x.operationId !== x.id &&
      uuid(x.recoveryEpoch),
  );
  return { businessId: x.businessId, operationId: x.operationId, id: x.id, recoveryEpoch: x.recoveryEpoch };
}
export type BookResult = Readonly<{
  state: 'posted' | 'retired' | 'absent' | 'restored' | 'conflict';
  operationId: string;
  eventId: string | null;
}>;
export function parseBookResult(response: unknown, attempt: BookAttempt): BookResult {
  check(
    exact(response, ['state', 'operationId', 'eventId']) &&
      response.operationId === attempt.operationId &&
      (response.state === 'posted'
        ? uuid(response.eventId)
        : response.eventId === null &&
          (response.state === 'retired' ||
            response.state === 'absent' ||
            response.state === 'restored' ||
            response.state === 'conflict')),
  );
  return response as BookResult;
}
export function bookReceipt(
  value: unknown,
  attempt: BookAttempt,
  actor: string,
  currentEpoch: string,
  mode: 'post' | 'retire' | 'lookup',
  expected?: BookInput,
): BookResult {
  const result = (state: BookResult['state'], eventId: string | null = null) => ({
    state,
    eventId,
    operationId: attempt.operationId,
  });
  if (exact(value, ['state', 'reason']) && value.state === 'conflict' && value.reason === 'operation')
    return result('conflict');
  if (
    mode === 'lookup' &&
    exact(value, ['state']) &&
    value.state === (attempt.recoveryEpoch === currentEpoch ? 'absent' : 'restored')
  )
    return result(attempt.recoveryEpoch === currentEpoch ? 'absent' : 'restored');
  check(exact(value, ['state', 'receipt']) && value.state === 'committed' && bookRecord(value.receipt));
  const r = value.receipt;
  const fields = ['schemaVersion', 'state', 'businessId', 'actorId', 'operationId', 'id', 'recoveryEpoch'];
  check(
    r.schemaVersion === 1 &&
      r.businessId === attempt.businessId &&
      r.actorId === actor &&
      r.operationId === attempt.operationId &&
      r.id === attempt.id &&
      r.recoveryEpoch === attempt.recoveryEpoch,
  );
  if (r.state === 'retired') {
    check(mode !== 'post' && exact(r, [...fields, 'reviewEpoch']) && uuid(r.reviewEpoch));
    return result('retired');
  }
  check(
    exact(r, [
      ...fields,
      'eventId',
      'kind',
      'template',
      'costLineId',
      'reversesId',
      'cents',
      'effectiveOn',
      'sourceSha256',
    ]) &&
      r.state === 'posted' &&
      uuid(r.eventId) &&
      bookKind(r.kind) &&
      typeof r.template === 'string' &&
      bookTemplate[r.kind].split(' ').includes(r.template) &&
      (r.costLineId === null || uuid(r.costLineId)) &&
      (r.reversesId === null || uuid(r.reversesId)) &&
      bookPositive(r.cents) &&
      bookDay(r.effectiveOn) &&
      bookHash(r.sourceSha256),
  );
  if (mode === 'post')
    check(
      expected &&
        r.kind === expected.kind &&
        r.costLineId === expected.costLineId &&
        r.reversesId === expected.reversesId &&
        r.cents === expected.cents &&
        r.effectiveOn === expected.effectiveOn &&
        r.recoveryEpoch === currentEpoch,
    );
  return result('posted', r.eventId);
}
