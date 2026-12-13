'use client';
import { useState, useEffect, useRef } from 'react';
import { customerPhoneLinks } from '../client/customer-phone-links';
import { directionsLink, readOutreach } from '../client/outreach';
import {
  ownerSession,
  ownerIssue,
  saveOwnerRecord,
  type OwnerScope,
  type OwnerSession,
} from '../client/owner-records';
import type { BookingLocation } from '../operations/confirmed-booking-contract';
import type {
  DraftPage,
  OutreachDraft,
  OutreachContext,
  OutreachQuery,
  OutreachPage,
  OutreachChange,
} from '../operations/outreach-contract';
import {
  Launch,
  OutcomeForm,
  PrepareForm,
  RatingForm,
  messageStatus,
  purposeLabels,
  suppressions,
  type Handoff,
} from './outreach-actions';
import { useOwnerScope } from './workspace-protection';
import { useOwnerWork, OwnerFeedback } from './owner-action';

const clock = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
function When({ stamp }: { stamp: string }) {
  return <time dateTime={stamp}>{clock.format(new Date(stamp))}</time>;
}
type Scope = Pick<OutreachQuery, 'target' | 'scope'>;
type Records = Exclude<OutreachPage, DraftPage>;
type PageProps = { scope: OwnerScope; query: Scope };
async function drafts(session: OwnerSession, query: Scope, after: string | null) {
  const result = await readOutreach(session, { ...query, after });
  if (result.scope !== 'customer' && result.scope !== 'job') throw Error('OWNER_RECORD_INVALID');
  return result;
}
function Trail({ query, scope }: PageProps) {
  const [page, setPage] = useState<Records>();
  const [history, setHistory] = useState<(string | null)[]>([]);
  const work = useOwnerWork(scope);
  function load(keys: (string | null)[]) {
    void work.run('Checking history…', async (session) => {
      const result = await readOutreach(session, { ...query, after: keys.at(-1) ?? null });
      if (result.scope === 'events' || result.scope === 'launches' || result.scope === 'observations') {
        setPage(result);
        setHistory(keys);
      }
    });
  }
  if (!page)
    return (
      <div>
        <button type="button" className="secondary" disabled={work.inFlight} onClick={() => load([null])}>
          {query.scope === 'observations'
            ? 'Review history'
            : query.scope === 'launches'
              ? 'Open requests'
              : 'Message history'}
        </button>
        <p role="status">{work.message}</p>
      </div>
    );
  return (
    <div className="handoff-trail">
      <ol>
        {page.items.map((item) => (
          <li key={item.id}>
            <strong>
              {'action' in item
                ? messageStatus(item.action)
                : item.received
                  ? 'Review recorded' + (item.rating ? ' · ' + item.rating + '/5' : '')
                  : 'Corrected'}
            </strong>
            {' · '}
            <When stamp={item.recordedAt} />
            {item.reason && <p>{item.reason}</p>}
          </li>
        ))}
      </ol>
      <div className="handoff-row">
        {history.length > 1 && (
          <button
            type="button"
            className="secondary"
            disabled={work.inFlight}
            onClick={() => load(history.slice(0, -1))}
          >
            Newer entries
          </button>
        )}
        {page.more && (
          <button
            type="button"
            className="secondary"
            disabled={work.inFlight}
            onClick={() => load([...history, page.items.at(-1)!.id])}
          >
            Older entries
          </button>
        )}
        <button
          type="button"
          className="secondary"
          disabled={work.inFlight}
          onClick={() => setPage(undefined)}
        >
          Hide history
        </button>
      </div>
      <p role="status">{work.message}</p>
    </div>
  );
}
function Draft({
  row,
  scope,
  controls,
}: {
  row: OutreachDraft;
  scope: OwnerScope;
  controls: Handoff | null;
}) {
  const { body, recipient } = row;
  const detail = (
    <>
      <p>
        {row.trigger === 'automatic' ? 'Visit record' : 'Owner request'} · <When stamp={row.recordedAt} /> ·{' '}
        {row.profileRevision ? 'Profile version ' + row.profileRevision : 'Standard template'}
      </p>
      {row.reason && <p>{row.reason}</p>}
      {row.suppression && <p>{suppressions[row.suppression]}</p>}
      {body && recipient && (
        <>
          <p>
            {recipient.kind === 'phone' ? 'Text' : 'Email'} · {recipient.value}
          </p>
          <p className="handoff-quote">{body}</p>
          {controls && row.eligible && (
            <Launch
              {...controls}
              text={body}
              recipient={recipient}
              sourceId={row.id}
              revision={row.revision}
            />
          )}
          {controls && !row.eligible && row.action !== 'owner_confirmed_sent' && (
            <p>
              The saved draft is for reference. Check the latest appointment, contact and message history.
            </p>
          )}
          {controls && row.action !== 'owner_confirmed_sent' && <OutcomeForm {...controls} draft={row} />}
        </>
      )}
      {controls && row.active && row.purpose !== 'review' && <PrepareForm {...controls} draft={row} />}
      {!!row.revision && <Trail query={{ scope: 'events', target: row.id }} scope={scope} />}
      {!controls && <a href={'/schedule?job=' + row.jobId}>Open visit</a>}
    </>
  );
  const label = (
    <>
      <strong>{purposeLabels[row.purpose]}</strong>
      <span>{messageStatus(row.action)}</span>
    </>
  );
  if (!row.active || !controls || row.action === 'owner_confirmed_sent')
    return (
      <details className="handoff-archive">
        <summary>
          {label} · <When stamp={row.recordedAt} />
        </summary>
        {detail}
      </details>
    );
  return (
    <section className="handoff-current">
      <div className="handoff-row">{label}</div>
      {detail}
    </section>
  );
}
function Review({
  controls,
  scope,
  atCompletion,
}: {
  controls: Handoff;
  scope: OwnerScope;
  atCompletion: boolean;
}) {
  const { context } = controls,
    { review } = context;
  if (!review) return null;
  const { original, observation } = review;
  return (
    <section className="handoff-current">
      <div className="handoff-row">
        <strong>Review follow-up</strong>
        <span>
          {original
            ? messageStatus(original.kind)
            : review.state === 'pending'
              ? 'Original pending'
              : 'Original skipped'}
        </span>
      </div>
      {review.reason && <p>{review.reason}</p>}
      {original && (
        <>
          {original.eligible && (
            <>
              <p className="handoff-quote">{original.body}</p>
              <Launch
                {...controls}
                recipient={original.recipient}
                text={original.body}
                sourceId={original.messageId}
                revision={original.opens}
                primaryEventId={original.eventId}
              />
            </>
          )}
          {!!original.opens && (
            <Trail scope={scope} query={{ scope: 'launches', target: original.messageId }} />
          )}
          {original.kind !== 'owner_confirmed_sent' &&
            (atCompletion ? (
              <p>Use “Record message outcome” above to change the original request.</p>
            ) : (
              <a href={'/schedule/work/complete?job=' + context.jobId}>Record the original message outcome</a>
            ))}
        </>
      )}
      {review.enabled ? <PrepareForm {...controls} /> : <p>The review template is disabled.</p>}
      {observation && (
        <>
          <p>
            {observation.received
              ? 'Review verified' + (observation.rating ? ' · ' + observation.rating + '/5' : '')
              : 'Review entry corrected'}{' '}
            · <When stamp={observation.recordedAt} />
          </p>
          <Trail scope={scope} query={{ scope: 'observations', target: context.jobId }} />
        </>
      )}
      <RatingForm {...controls} />
    </section>
  );
}
function Contact({ context }: { context: OutreachContext }) {
  const phone = customerPhoneLinks(context.phone);
  return (
    <header>
      <strong>{context.customerName}</strong>
      {context.preference && <p>Contact preference · {context.preference}</p>}
      {context.blocked ? (
        <p className="handoff-warning">
          Outreach is off for this customer. You can review earlier messages and record what already happened.
        </p>
      ) : (
        <div className="handoff-row">
          {phone && <a href={phone.call}>Call customer</a>}
          <a href={'/customers?customer=' + context.customerId}>Review contact</a>
        </div>
      )}
    </header>
  );
}

function Messages({
  legacyConfirmation,
  scope,
  query,
  atCompletion,
}: {
  scope: OwnerScope;
  query: Scope;
  legacyConfirmation?: string | undefined;
  atCompletion: boolean;
}) {
  const [page, setPage] = useState<DraftPage>();
  const [keys, setKeys] = useState<(string | null)[]>([null]);
  const [loading, setLoading] = useState(true);
  const [issue, setIssue] = useState('');
  const work = useOwnerWork(scope);
  const top = useRef<HTMLDivElement>(null);
  const { target, scope: kind } = query;
  useEffect(() => {
    const controller = new AbortController(),
      { signal } = controller;
    void ownerSession(scope, signal, scope.currentProof?.())
      .then((session) => drafts(session, { target, scope: kind }, null))
      .then(
        (value) => {
          if (!signal.aborted) setPage(value);
        },
        (cause) => {
          if (!signal.aborted) setIssue(ownerIssue(cause));
        },
      )
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [scope, target, kind]);
  async function load(session: OwnerSession, stack: (string | null)[] = [null]) {
    const value = await drafts(session, query, stack.at(-1) ?? null);
    session.signal.throwIfAborted();
    setPage(value);
    setKeys(stack);
    setIssue('');
  }
  function navigate(stack: (string | null)[]) {
    void work.run('Checking messages…', async (session) => {
      await load(session, stack);
      top.current?.focus();
    });
  }
  function commit(body: OutreachChange, open?: string) {
    void work.run(open ? 'Checking the recipient…' : 'Saving message history…', async (session) => {
      await saveOwnerRecord(session, { topic: 'outreach', body });
      session.signal.throwIfAborted();
      if (open) {
        // Only an explicit, freshly authorized click reaches a single native
        // destination. No body, customer name, notes or credentials go in the URL.
        window.location.assign(open);
      }
      const message = open
        ? 'Open requested. Confirm the outcome after checking your app.'
        : body.action === 'prepare'
          ? 'Draft prepared. Review it before opening your messaging app.'
          : body.action === 'observe'
            ? 'Review evidence saved.'
            : 'Message outcome saved.';
      try {
        await load(session);
      } catch {
        setPage(undefined);
        return message + ' Refresh to check history.';
      }
      top.current?.focus();
      return message;
    });
  }
  const context = page?.context;
  return (
    <div className="handoff-content">
      <div className="handoff-heading" tabIndex={-1} ref={top}>
        {context && <Contact context={context} />}
        <button
          type="button"
          className="secondary"
          disabled={loading || work.inFlight}
          onClick={() => navigate([null])}
        >
          Refresh messages
        </button>
      </div>
      {(loading || issue) && <p role="status">{issue || 'Checking saved messages…'}</p>}
      <OwnerFeedback work={work} reload={load} />
      {page && (
        <>
          {context && keys.length === 1 && (
            <Review
              key={JSON.stringify([
                context.review?.observation?.revision,
                context.review?.original?.opens,
                context.latest,
              ])}
              controls={{ context, commit, disabled: work.blocked }}
              scope={scope}
              atCompletion={atCompletion}
            />
          )}
          {context?.latest === 0 && legacyConfirmation ? (
            <details className="handoff-archive">
              <summary>Earlier appointment draft</summary>
              <p>
                Saved before message tracking. Check the appointment and current contact preferences before
                sharing.
              </p>
              <p className="handoff-quote">{legacyConfirmation}</p>
            </details>
          ) : (
            !page.items.length && !page.context?.review && <p>No saved visit drafts yet.</p>
          )}
          {page.items.map((row) => (
            <Draft
              key={row.id + ':' + row.revision + ':' + (page.context?.customerVersion ?? '')}
              row={row}
              scope={scope}
              controls={context ? { context, commit, disabled: work.blocked } : null}
            />
          ))}
          <div className="handoff-row">
            {keys.length > 1 && (
              <button
                type="button"
                className="secondary"
                disabled={work.inFlight}
                onClick={() => navigate(keys.slice(0, -1))}
              >
                Newer messages
              </button>
            )}
            {page.more && (
              <button
                type="button"
                className="secondary"
                disabled={work.inFlight}
                onClick={() => navigate([...keys, page.items.at(-1)!.id])}
              >
                Older messages
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function Outreach({
  legacyConfirmation,
  kind = 'job',
  target,
  expanded = false,
  atCompletion = false,
}: {
  legacyConfirmation?: string | undefined;
  kind?: 'customer' | 'job';
  target: string;
  expanded?: boolean;
  atCompletion?: boolean;
}) {
  const scope = useOwnerScope();
  const [open, setOpen] = useState(expanded);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const hide = () => setHidden(true);
    const change = () => setHidden(document.visibilityState === 'hidden');
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', change);
    window.addEventListener('pageshow', change);
    return () => {
      document.removeEventListener('visibilitychange', change);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', change);
    };
  }, []);
  if (!scope) return null;
  return (
    <details className="handoff" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        {kind === 'customer'
          ? 'Visit message history'
          : atCompletion
            ? 'Review follow-up and messages'
            : 'Messages and contact'}
      </summary>
      {open && !hidden && (
        <Messages
          key={scope.binding + target}
          scope={scope}
          legacyConfirmation={legacyConfirmation}
          query={{ scope: kind, target }}
          atCompletion={atCompletion}
        />
      )}
    </details>
  );
}

export function Directions({ location }: { location: BookingLocation }) {
  const url = directionsLink(location);
  if (!url) return null;
  return (
    <a
      className="visit-route"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
    >
      Directions in Google Maps <span aria-hidden="true">↗</span>
    </a>
  );
}
