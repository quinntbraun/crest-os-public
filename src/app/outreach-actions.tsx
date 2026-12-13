'use client';
import { useState, type FormEvent } from 'react';
import type {
  OutreachChange,
  OutreachContext,
  OutreachDraft,
  Recipient,
  Outcome,
} from '../operations/outreach-contract';
import { validWebAddress } from '../operations/owner-preferences-contract';
import { nativeAddress } from '../client/outreach';
import { BookingInstantInput } from './schedule/booking-fields';

export type Handoff = {
  context: OutreachContext;
  disabled: boolean;
  commit: (change: OutreachChange, open?: string) => void;
};
const historyLabel = {
  prepared: 'Prepared',
  suppressed: 'Skipped',
  launch: 'Open requested',
  opened: 'Opened',
  owner_confirmed_sent: 'Sent · Owner confirmed',
  failed: 'Failed',
  skipped: 'Skipped',
};
export function messageStatus(state: keyof typeof historyLabel) {
  return historyLabel[state];
}
export const purposeLabels = {
  appointment: 'Appointment confirmation',
  arrival: 'Arrival estimate',
  pickup: 'Pickup estimate',
  return: 'Return estimate',
  review: 'Review request',
};
export const suppressions = {
  no_contact: 'No visit contact was selected.',
  opt_out: 'The customer opted out.',
  archived: 'The customer is archived.',
  too_long: 'The message was too long. Review the appointment details.',
};

function note(event: FormEvent<HTMLFormElement>) {
  return String(new FormData(event.currentTarget).get('reason') ?? '').trim();
}

export function OutcomeForm({ context, draft, disabled, commit }: Handoff & { draft: OutreachDraft }) {
  const [action, setAction] = useState<Outcome | ''>('');
  const needed = action === 'failed' || action === 'skipped';
  return (
    <details>
      <summary>Record what happened</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!action || disabled) return;
          const reason = note(event);
          if (needed && !reason) return;
          commit({
            jobId: context.jobId,
            customerVersion: context.customerVersion,
            sourceId: draft.id,
            revision: draft.revision,
            action,
            reason: reason || null,
            primaryEventId: null,
            contactReviewed: false,
          });
        }}
      >
        <label>
          Message outcome
          <select required value={action} onChange={(e) => setAction(e.target.value as Outcome | '')}>
            <option value="">Choose an outcome</option>
            <option value="opened">I opened the messaging app</option>
            <option value="owner_confirmed_sent">I sent this message</option>
            <option value="failed">Sending failed</option>
            <option value="skipped">Skipped</option>
          </select>
        </label>
        <label>
          {needed ? 'Reason' : 'Note (optional)'}
          <input name="reason" maxLength={1000} required={needed} />
        </label>
        {action === 'owner_confirmed_sent' && (
          <p>You’re recording a message you already sent. The customer’s receipt is unknown.</p>
        )}
        <button type="submit" disabled={disabled || !action}>
          Save outcome
        </button>
      </form>
    </details>
  );
}
export function Launch({
  context,
  commit,
  disabled,
  recipient,
  text,
  sourceId,
  revision,
  primaryEventId = null,
}: Handoff & {
  recipient: Recipient;
  text: string;
  sourceId: string;
  revision: number;
  primaryEventId?: string | null;
}) {
  const [message, setMessage] = useState('');
  const [checked, setChecked] = useState(false);
  const link = nativeAddress(recipient);
  const channel = recipient.kind === 'phone' ? 'Messages' : 'Mail';
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setMessage('Copied. Paste the draft into ' + channel + ' and check it before sending.');
    } catch {
      setMessage('Select the message text and copy it manually.');
    }
  }
  function open() {
    if (!checked || !link || disabled) return;
    commit(
      {
        jobId: context.jobId,
        customerVersion: context.customerVersion,
        sourceId,
        revision,
        action: 'launch',
        reason: null,
        primaryEventId,
        contactReviewed: true,
      },
      link,
    );
  }
  return (
    <div className="handoff-launch">
      <label className="handoff-check">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => setChecked(e.target.checked)}
        />
        <span>
          I checked {recipient.value}
          {context.preference ? ' and the customer’s preference.' : '.'}
        </span>
      </label>
      <div className="handoff-row">
        <button
          type="button"
          className="secondary"
          disabled={disabled || !checked}
          onClick={() => void copy()}
        >
          Copy draft
        </button>
        {link && (
          <button type="button" disabled={disabled || !checked} onClick={open}>
            Open {channel}
          </button>
        )}
      </div>
      <p className="handoff-help">
        {link
          ? 'Copy first, then paste in ' + channel + '. Opening the app never marks a message sent.'
          : 'Use the copy option. This contact cannot open a native app safely.'}
      </p>
      <p role="status">{message}</p>
    </div>
  );
}
export function PrepareForm({ context, commit, disabled, draft }: Handoff & { draft?: OutreachDraft }) {
  const review = draft ? null : context.review;
  const [selected, setSelected] = useState<'' | 'email' | 'phone'>('');
  const [eta, setEta] = useState('');
  const [error, setError] = useState('');
  const purpose = draft?.purpose ?? 'review';
  const travel = purpose !== 'appointment' && purpose !== 'review';
  const duplicate = draft ? !!draft.body : !!review?.duplicate;
  if (context.blocked || (!draft && !review?.enabled)) return null;
  if (!context.phone && !context.email)
    return (
      <p>
        <a href={'/customers?customer=' + context.customerId}>Add a usable phone or email</a> to prepare a new
        draft.
      </p>
    );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const reason = note(event);
    const sourceId = draft?.id ?? review?.requestId;
    if (!reason) return setError('Explain why this draft is needed.');
    if (!sourceId || !selected || disabled) return;
    const reviewUrl = review ? String(data.get('reviewUrl') ?? '').trim() : null;
    if (!validWebAddress(reviewUrl))
      return setError('Use a complete HTTPS review link without a login, port or spaces.');
    if (eta && Date.parse(eta) <= Date.now())
      return setError('Enter a future arrival time or leave it blank for an update without an estimate.');
    commit({
      jobId: context.jobId,
      customerVersion: context.customerVersion,
      action: 'prepare',
      sourceId,
      revision: context.latest,
      profileRevision: context.profileRevision,
      duplicate,
      contactReviewed: true,
      channel: selected,
      reviewUrl,
      etaAt: eta || null,
      purpose,
      reason,
    });
  }
  const title = review
    ? duplicate
      ? 'Prepare another review message'
      : 'Resume review request'
    : travel
      ? 'Update arrival message'
      : 'Prepare a new confirmation';
  return (
    <details>
      <summary>{title}</summary>
      <form onSubmit={submit} onChange={() => setError('')}>
        <p>
          The new draft uses the current customer record and saved template. Earlier messages stay in the
          history.
        </p>
        {duplicate && (
          <label className="handoff-check handoff-warning">
            <input type="checkbox" required />
            <span>
              {review
                ? 'A request already exists for this visit or a linked visit. I intend to prepare another message.'
                : 'A draft already exists. I checked for an earlier send.'}
            </span>
          </label>
        )}
        {review && (
          <label>
            Review link
            <input
              name="reviewUrl"
              required
              type="url"
              defaultValue={review.url ?? ''}
              maxLength={2048}
              placeholder="https://"
            />
          </label>
        )}
        {travel && (
          <>
            <BookingInstantInput
              label="New arrival estimate (optional)"
              change={setEta}
              required={false}
              value={eta}
              zone={context.timezone}
            />
            <p>
              Times use {context.timezone}. Leave this blank to omit the estimate. This changes the message
              only.
            </p>
          </>
        )}
        <label>
          Send to
          <select required value={selected} onChange={(e) => setSelected(e.target.value as typeof selected)}>
            <option value="">Choose a contact</option>
            {context.phone && <option value="phone">Text · {context.phone}</option>}
            {context.email && <option value="email">Email · {context.email}</option>}
          </select>
        </label>
        <label>
          Reason for a new draft
          <input name="reason" required maxLength={1000} />
        </label>
        <label className="handoff-check">
          <input type="checkbox" required />
          <span>I checked the recipient and contact preference.</span>
        </label>
        <p role="alert">{error}</p>
        <button type="submit" disabled={disabled || !selected}>
          Prepare draft
        </button>
      </form>
    </details>
  );
}

export function RatingForm({ context, disabled, commit }: Handoff) {
  const review = context.review;
  const [undo, setUndo] = useState(false);
  if (!review) return null;
  const prior = review.observation;
  return (
    <details>
      <summary>{prior ? 'Update review evidence' : 'Record a customer review'}</summary>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get('rating');
          const reason = note(event);
          if (!reason || disabled) return;
          commit({
            jobId: context.jobId,
            sourceId: review.requestId,
            customerVersion: context.customerVersion,
            action: 'observe',
            revision: prior?.revision ?? 0,
            received: !undo,
            rating: !undo && value ? Number(value) : null,
            reason,
          });
        }}
      >
        <p>Only record a review you can verify. This entry does not send a request.</p>
        {prior?.received && (
          <label className="handoff-check">
            <input type="checkbox" checked={undo} onChange={(e) => setUndo(e.target.checked)} />
            Correct an entry made in error
          </label>
        )}
        {!undo && (
          <label>
            Rating (optional)
            <select name="rating" defaultValue={prior?.rating ?? ''}>
              <option value="">Unknown</option>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'star' : 'stars'}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {undo ? 'Reason for correction' : 'Where you verified the review'}
          <input name="reason" maxLength={1000} required />
        </label>
        <button type="submit" disabled={disabled}>
          {undo ? 'Save correction' : 'Record review'}
        </button>
      </form>
    </details>
  );
}
