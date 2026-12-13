import { authentication, type Proof } from './authentication';
import { check, exact, uuid } from '../operations/field-values.ts';
import {
  decision,
  fieldCommand,
  ownerRecordPrefix,
  type Operation,
  type Change,
} from '../operations/owner-record-contract.ts';

export type OwnerScope = Readonly<{
  businessId: string;
  epoch: string | null;
  binding: string;
  photos: boolean;
  finance?: boolean;
  currentProof?: () => Proof | undefined;
}>;
export type OwnerSession = Readonly<{ scope: OwnerScope; signal: AbortSignal; proof: Proof }>;
export class OwnerRecordError extends Error {
  readonly kind:
    | 'busy'
    | 'pending'
    | 'paused'
    | 'stale'
    | 'unknown'
    | 'storage'
    | 'denied'
    | 'recovery'
    | 'invalid'
    | 'offline';
  constructor(kind: OwnerRecordError['kind']) {
    super('OWNER_RECORD_UNCONFIRMED');
    this.kind = kind;
  }
}
export function ownerIssue(error: unknown) {
  if (error instanceof OwnerRecordError)
    switch (error.kind) {
      case 'busy':
        return 'Too many requests. Wait a minute, then refresh.';
      case 'pending':
        return 'Resolve the previous change before saving another.';
      case 'paused':
        return 'Changes are paused for recovery review.';
      case 'recovery':
        return 'The recovery point changed. Review the original operation before making another change.';
      case 'storage':
        return 'This browser could not protect your operation reference. Check site storage before saving.';
      case 'stale':
        return 'The record changed. Refresh and check the latest version.';
      case 'denied':
        return 'Access could not be verified. Refresh and sign in again.';
      case 'invalid':
        return 'Check the required fields and remove any extra spaces or line breaks.';
      case 'offline':
        return 'You’re offline. Reconnect to continue.';
    }
  return 'The result is unconfirmed. Refresh and check the saved record before trying again.';
}

export async function ownerSession(
  scope: OwnerScope,
  signal: AbortSignal,
  proof?: Proof,
): Promise<OwnerSession> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new OwnerRecordError('offline');
  check(uuid(scope.businessId) && /^[A-Za-z0-9_-]{43}$/.test(scope.binding));
  const session = proof ?? (await authentication.session(signal));
  signal.throwIfAborted();
  return { scope, signal, proof: session };
}
export function activeEpoch(session: OwnerSession) {
  if (!session.scope.epoch) throw new OwnerRecordError('paused');
  return session.scope.epoch;
}

type Route =
  | 'live'
  | 'relationships'
  | 'travel'
  | 'outreach'
  | 'preferences'
  | 'devices'
  | 'reduce'
  | 'attention'
  | 'photos'
  | 'save'
  | 'upload'
  | 'verify'
  | 'file';
type Payload = object | File;
export async function ownerResponse(
  { proof, scope, signal }: OwnerSession,
  route: Route,
  body: Payload,
  headers?: Record<string, string>,
) {
  const timeout = route === 'verify' ? 110000 : route === 'file' || route === 'upload' ? 135000 : 45000;
  const bounded = AbortSignal.any([signal, AbortSignal.timeout(timeout)]);
  const reply = await fetch(ownerRecordPrefix + route, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal: bounded,
    headers: {
      ...(headers ?? { 'content-type': 'application/json' }),
      'x-crest-csrf': proof.csrfToken,
      'x-crest-edit-binding': scope.binding,
    },
    body: route === 'upload' ? (body as File) : JSON.stringify(body),
  });
  if (
    reply.status !== 200 ||
    !reply.headers.get('cache-control')?.includes('private') ||
    !reply.headers.get('cache-control')?.includes('no-store')
  ) {
    void reply.body?.cancel().catch(() => undefined);
    throw new OwnerRecordError(
      reply.status === 429 ? 'busy' : reply.status === 400 || reply.status === 403 ? 'denied' : 'unknown',
    );
  }
  return reply;
}
export async function ownerJson(
  session: OwnerSession,
  route: Exclude<Route, 'file'>,
  body: Payload,
  headers?: Record<string, string>,
): Promise<unknown> {
  const response = await ownerResponse(session, route, body, headers);
  const reader = response.body?.getReader();
  check(reader);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0,
    raw = '';
  try {
    check(response.headers.get('content-type') === 'application/json; charset=utf-8');
    for (;;) {
      const part = await reader.read();
      session.signal.throwIfAborted();
      if (part.done) break;
      total += part.value.byteLength;
      check(total <= 1048576);
      raw += decoder.decode(part.value, { stream: true });
    }
    raw += decoder.decode();
    const result: unknown = JSON.parse(raw);
    // Both sides use JSON.stringify. Duplicate or rewritten keys are ambiguous.
    check(raw === JSON.stringify(result));
    return result;
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

// No customer data, filenames, text, session tokens or financial details enter
// web storage. An operation is never automatically resubmitted after a reload.
type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export function ownerJournal(businessId: string, storage: StoragePort = localStorage) {
  check(uuid(businessId));
  const key = 'crest.owner-record.pending.v1.' + businessId;
  const read = (): Operation | null => {
    try {
      const raw = storage.getItem(key);
      if (raw === null) return null;
      check(raw.length < 256);
      const v: unknown = JSON.parse(raw);
      check(exact(v, ['operationId', 'epoch']) && uuid(v.operationId) && uuid(v.epoch));
      const reference = { operationId: v.operationId, epoch: v.epoch };
      check(raw === JSON.stringify(reference));
      return reference;
    } catch {
      throw new OwnerRecordError('storage');
    }
  };
  function same(value: Operation) {
    if (JSON.stringify(value) !== JSON.stringify(read())) throw new OwnerRecordError('storage');
  }
  return {
    key,
    read,
    remember(value: Operation) {
      if (read()) throw new OwnerRecordError('pending');
      check(exact(value, ['operationId', 'epoch']) && uuid(value.operationId) && uuid(value.epoch));
      try {
        storage.setItem(key, JSON.stringify(value));
        same(value);
      } catch {
        throw new OwnerRecordError('storage');
      }
    },
    clear(value: Operation) {
      same(value);
      try {
        storage.removeItem(key);
        if (read()) throw Error();
      } catch {
        throw new OwnerRecordError('storage');
      }
    },
  };
}

export async function saveOwnerRecord(session: OwnerSession, change: Change, storage?: StoragePort) {
  const epoch = activeEpoch(session);
  const journal = ownerJournal(session.scope.businessId, storage);
  const submit = async () => {
    session.signal.throwIfAborted();
    const retire = change.topic === 'retire';
    const operation = retire ? journal.read() : { operationId: crypto.randomUUID(), epoch };
    if (!operation || operation.epoch !== epoch) throw new OwnerRecordError('recovery');
    let command;
    try {
      command = fieldCommand({ ...operation, ...change });
    } catch {
      throw new OwnerRecordError('invalid');
    }
    if (!retire) journal.remember(operation);
    const reply = decision(await ownerJson(session, 'save', command), command);
    session.signal.throwIfAborted();
    if (reply.state === 'conflict' && (retire || reply.reason === 'operation'))
      throw new OwnerRecordError('pending');
    journal.clear(operation);
    if (reply.state === 'conflict') throw new OwnerRecordError('stale');
    return reply;
  };
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request(journal.key, { mode: 'exclusive', ifAvailable: true }, (lock) => {
      if (!lock) throw new OwnerRecordError('pending');
      return submit();
    });
  }
  return submit();
}
