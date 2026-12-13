// Provider acceptance is not inbox delivery or complete-backup authority.
// The existing durable dispatcher owns notice reservation and restart safety.
// API contract: https://resend.com/docs/api-reference/emails/send-email
// https://resend.com/docs/dashboard/emails/idempotency-keys (24-hour window).
import { createHash } from 'node:crypto';
import type { RecoveryAlertAttempt } from './recovery-alert-policy.ts';
import { recoveryProtectionStatus } from './recovery-protection-policy.ts';
import { parseRecoveryJson } from './recovery-json.ts';

type Notice = Omit<RecoveryAlertAttempt, 'delivery'>;
type Stage = 'configuration' | 'notice' | 'dispatch' | 'acknowledgment';
export class RecoveryAlertMailError extends Error {
  readonly stage: Stage;
  constructor(stage: Stage) {
    super('RECOVERY_ALERT_MAIL_REVIEW_REQUIRED');
    this.name = 'RecoveryAlertMailError';
    this.stage = stage;
  }
}
function require(value: unknown): asserts value {
  if (!value) throw Error('REVIEW_REQUIRED');
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  require(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).sort().join(',') === [...keys].sort().join(','),
  );
}
function mailbox(value: unknown): asserts value is string {
  // Deliberately bounded operator mailboxes; no display names or header syntax.
  require(
    typeof value === 'string' &&
      value.length <= 254 &&
      /^[A-Za-z0-9][A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]{0,63}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(
        value,
      ),
  );
  const local = value.slice(0, value.indexOf('@'));
  require(!local.endsWith('.') && !local.includes('..'));
}
const subjects = {
  unprotected: 'Backup protection needs setup',
  warning: 'Backup protection needs attention',
  critical: 'Backup protection is overdue',
  breach: 'Backup recovery objective breached',
  reminder: 'Backup protection still needs attention',
  recovered: 'Backup protection restored',
} as const;
function readNotice(value: Notice) {
  exact(value, ['id', 'incidentId', 'kind', 'at', 'lastVerifiedCompleteSnapshotAt']);
  require(
    typeof value.id === 'string' &&
      /^[a-f0-9]{64}$/.test(value.id) &&
      typeof value.incidentId === 'string' &&
      /^[a-f0-9]{64}$/.test(value.incidentId) &&
      typeof value.kind === 'string' &&
      Object.hasOwn(subjects, value.kind),
  );
  const status = recoveryProtectionStatus(
    value.at as string,
    value.lastVerifiedCompleteSnapshotAt as string | null,
  );
  require(
    value.kind === 'recovered'
      ? status.level === 'current'
      : value.kind === 'reminder'
        ? status.attentionRequired
        : value.kind === status.level,
  );
  const id = createHash('sha256')
    .update(
      JSON.stringify([
        'crest.backup-alert.v1',
        value.incidentId,
        value.kind,
        value.at,
        value.lastVerifiedCompleteSnapshotAt,
      ]),
    )
    .digest('hex');
  require(value.id === id);
  return Object.freeze({ ...value }) as Notice;
}
export function createResendRecoveryAlertDelivery(
  configuration: Readonly<{ apiKey: string; sender: string; ownerEmail: string }>,
  send: typeof fetch = fetch,
) {
  let apiKey: string, sender: string, ownerEmail: string;
  try {
    exact(configuration, ['apiKey', 'sender', 'ownerEmail']);
    require(
      typeof configuration.apiKey === 'string' &&
        /^re_[A-Za-z0-9_-]{16,256}$/.test(configuration.apiKey) &&
        typeof send === 'function',
    );
    mailbox(configuration.sender);
    mailbox(configuration.ownerEmail);
    apiKey = configuration.apiKey;
    sender = configuration.sender;
    ownerEmail = configuration.ownerEmail;
  } catch {
    throw new RecoveryAlertMailError('configuration');
  }
  const attempted = new Set<string>();
  async function dispatch(notice: { id: string; subject: string; text: string }, external: AbortSignal) {
    let stage: Stage = 'notice',
      reader: ReadableStreamDefaultReader<Uint8Array> | undefined,
      response: Response | undefined;
    try {
      require(!attempted.has(notice.id) && attempted.size < 4096);
      external.throwIfAborted();
      const signal = AbortSignal.any([external, AbortSignal.timeout(10000)]);
      const body = JSON.stringify({
        from: 'Crest OS <' + sender + '>',
        to: [ownerEmail],
        subject: 'Crest OS: ' + notice.subject,
        text: notice.text,
      });
      // A provider timeout may follow acceptance. Never repeat this attempt here;
      // the caller's durable journal remains authoritative beyond 24 hours.
      attempted.add(notice.id);
      stage = 'dispatch';
      response = await send('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        headers: {
          authorization: 'Bearer ' + apiKey,
          'content-type': 'application/json',
          'idempotency-key': 'crest-backup-alert/' + notice.id,
        },
        body,
        signal,
      });
      stage = 'acknowledgment';
      signal.throwIfAborted();
      require(
        response.status === 200 &&
          !response.redirected &&
          response.body &&
          /^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') ?? ''),
      );
      reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8', { fatal: true });
      let source = '',
        bytes = 0;
      for (;;) {
        signal.throwIfAborted();
        const part = await reader.read();
        signal.throwIfAborted();
        if (part.done) break;
        bytes += part.value.byteLength;
        require(bytes <= 1024);
        source += decoder.decode(part.value, { stream: true });
      }
      source += decoder.decode();
      const result = parseRecoveryJson(source, 1024);
      exact(result, ['id']);
      require(
        typeof result.id === 'string' &&
          /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(result.id),
      );
      signal.throwIfAborted();
      return Object.freeze({ id: notice.id, acknowledged: true as const });
    } catch {
      throw new RecoveryAlertMailError(stage);
    } finally {
      if (reader) await reader.cancel().catch(() => {});
      else await response?.body?.cancel().catch(() => {});
    }
  }
  return Object.freeze({
    async deliver(input: Notice, external: AbortSignal) {
      let notice: Notice;
      try {
        notice = readNotice(input);
      } catch {
        throw new RecoveryAlertMailError('notice');
      }
      const text = [
        subjects[notice.kind] + '.',
        'Checked at: ' + notice.at,
        'Last verified complete snapshot: ' + (notice.lastVerifiedCompleteSnapshotAt ?? 'none'),
        'Incident: ' + notice.incidentId,
        'Notice: ' + notice.id,
        'Ordinary business entry remains available.',
        'Review backup protection in Crest OS.',
      ].join('\n');
      return dispatch({ id: notice.id, subject: subjects[notice.kind], text }, external);
    },
    async catalogFailure(at: string,external:AbortSignal){
      if(typeof at!=='string'||!Number.isFinite(Date.parse(at))||new Date(at).toISOString()!==at)throw new RecoveryAlertMailError('notice');
      const id=createHash('sha256').update('crest.unverified-catalog.v1/'+at.slice(0,10)).digest('hex');
      return dispatch({id,subject:'Backup catalog unavailable',text:[
        'The independent backup monitor could not confirm recovery protection.',
        'Checked at '+at,
        'Review the vault, retention deadlines and backup service. Keep source documents until a complete point is confirmed.'
      ].join('\n')},external);
    },
    async failure(pointId: string, at: string, external: AbortSignal) {
      if (
        typeof pointId !== 'string' ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(pointId) ||
        typeof at !== 'string' ||
        !Number.isFinite(Date.parse(at)) ||
        new Date(at).toISOString() !== at
      )
        throw new RecoveryAlertMailError('notice');
      const id = createHash('sha256')
        .update('crest.backup-attempt.v1/' + pointId)
        .digest('hex');
      return dispatch(
        {
          id,
          subject: 'Backup attempt needs review',
          text: [
            'A backup or its confirmation could not be verified.',
            'Run ' + pointId,
            'Checked at ' + at,
            'Check the independent recovery catalog before retrying. Keep your source documents. Ordinary business entry remains available.',
          ].join('\n'),
        },
        external,
      );
    },
    toJSON(): never {
      throw new RecoveryAlertMailError('configuration');
    },
  });
}
