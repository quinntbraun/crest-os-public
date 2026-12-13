'use client';
import { useState, useEffect, useRef } from 'react';
import { authentication } from '../client/authentication';
import { scheduling } from '../client/scheduling';
import { businessSettings, type Settings } from '../client/business-settings';
import type { HomeSchedule } from '../client/home-schedule';

type Page = NonNullable<HomeSchedule['maintenance']>;
type Props = {
  initial: Page | null;
  timezone: string;
  identity: { context: Settings; binding: string };
  featured: string | undefined;
};
export function DueMaintenance({ initial, timezone, identity, featured }: Props) {
  const [page, setPage] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [later, setLater] = useState(false);
  const current = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => () => current.current?.abort(), []);
  const items = page?.entries.filter((item) => item.record.taskId !== featured) ?? [];
  const dates = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  async function read(more: boolean) {
    if (current.current || !initial || initial.scopeKind !== 'due' || (more && !page?.next)) return;
    const after = more ? page?.next : null;
    const controller = new AbortController();
    current.current = controller;
    setBusy(true);
    const { signal } = controller;
    const record = identity.context;
    const verify = async () => {
      const proof = await authentication.session(signal);
      const { context, binding } = await businessSettings.settings(proof, signal);
      if (
        identity.binding !== binding ||
        context.businessId !== record.businessId ||
        context.businessVersion !== record.businessVersion ||
        context.recoveryEpoch !== record.recoveryEpoch ||
        context.writeState !== record.writeState
      )
        throw Error('REMINDER_CONTEXT_CHANGED');
      return proof;
    };
    try {
      const proof = await verify();
      const next = await scheduling.maintenanceList(
        record.businessId,
        {
          scopeKind: 'due',
          scopeId: null,
          throughAt: initial.throughAt,
          afterDueAt: after?.effectiveDueAt ?? null,
          afterTaskId: after?.taskId ?? null,
        },
        proof,
        signal,
      );
      await verify();
      signal.throwIfAborted();
      setPage(next);
      setLater(more);
    } catch {
      if (!signal.aborted) setPage(null);
    } finally {
      if (!signal.aborted) {
        setBusy(false);
        heading.current?.focus();
      }
      current.current = null;
    }
  }
  return (
    <section
      className="home-panel"
      data-queue-state={
        page === null ? 'unknown' : items.length === 0 && !page.next && !later ? 'empty' : 'items'
      }
      aria-label="Due maintenance reminders"
      aria-busy={busy}
    >
      <h2 tabIndex={-1} ref={heading}>
        Maintenance due
      </h2>
      <p className="field-help">Due today or overdue in {timezone}.</p>
      {page === null ? (
        <p role="status">Saved reminders could not be verified. Refresh to try again.</p>
      ) : items.length === 0 ? (
        <p>
          {later
            ? 'No later reminders.'
            : featured
              ? 'The due reminder is shown in the next task.'
              : 'No maintenance reminders due.'}
        </p>
      ) : (
        <ul className="follow-up-list">
          {items.map(({ record, customerName, vehicleLabel, effectiveDueAt }) => (
            <li key={record.taskId}>
              <a href={'/customers?customer=' + record.customerId + '&include=archived'}>{customerName}</a>
              {vehicleLabel && <span>{vehicleLabel}</span>}
              <time dateTime={effectiveDueAt}>{dates.format(new Date(effectiveDueAt))}</time>
              <span>{record.state === 'snoozed' ? 'Snoozed until this time' : 'Open'}</span>
              {record.sourceJobId && <a href={'/schedule?job=' + record.sourceJobId}>Open saved job</a>}
            </li>
          ))}
        </ul>
      )}
      {initial && (later || page?.next || !page) && (
        <div className="lead-follow-up-pagination">
          {(later || !page) && (
            <button type="button" className="secondary" disabled={busy} onClick={() => void read(false)}>
              First reminders
            </button>
          )}
          {page?.next && (
            <button type="button" className="secondary" disabled={busy} onClick={() => void read(true)}>
              More reminders
            </button>
          )}
        </div>
      )}
    </section>
  );
}
