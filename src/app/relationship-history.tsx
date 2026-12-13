'use client';
import { useState, useRef, type ReactNode } from 'react';
import { ownerJson, type OwnerScope } from '../client/owner-records';
import { quoteMoney } from '../commercial/quote-pricing';
import {
  relationships,
  sources,
  type Subject,
  type Relationship,
  type RelationshipCursor,
  type RelationshipSource,
} from '../operations/relationship-contract';
import { useOwnerScope } from './workspace-protection';
import { useOwnerWork } from './owner-action';

const sections = { quotes: 'Accepted quotes', inquiries: 'Inquiries', maintenance: 'Reminders' };
const absent = {
  quotes: 'No accepted quotes linked to this record.',
  inquiries: 'No inquiries linked to this record.',
  maintenance: 'No maintenance reminders linked to this record.',
};
const channel = { text: 'By text', phone: 'By phone', email: 'By email', in_person: 'In person' };
const task = { created: 'Open', snoozed: 'Snoozed', completed: 'Completed', dismissed: 'Dismissed' };
type Props = { kind: Subject; target: string };
type Page = ReturnType<typeof relationships>;
function openedCustomer(id: string) {
  return <a href={'/customers?customer=' + id}>Open customer</a>;
}
function rowTitle(row: Relationship) {
  switch (row.section) {
    case 'inquiries':
      return row.label;
    case 'quotes':
      return row.title;
    case 'maintenance':
      return 'Maintenance · ' + task[row.state];
  }
}
function Entry({
  row,
  kind,
  format,
  scope,
}: {
  row: Relationship;
  kind: Subject;
  format: Intl.DateTimeFormat;
  scope: OwnerScope;
}) {
  const [terms, setTerms] = useState<ReactNode>();
  const heading = useRef<HTMLDivElement>(null);
  const work = useOwnerWork(scope);
  const when = (iso: string) => <time dateTime={iso}>{format.format(new Date(iso))}</time>;
  const vehicle = kind === 'vehicle';
  function inspect() {
    if (terms) {
      setTerms(null);
      return;
    }
    if (row.section !== 'quotes') return;
    void work.run('Checking the accepted terms…', async (session) => {
      const { acceptedTerms } = await import('./quotes/accepted-terms');
      const document = await acceptedTerms(session, row);
      session.signal.throwIfAborted();
      setTerms(document);
      heading.current?.focus();
    });
  }
  return (
    <li className="relation-entry">
      <div ref={heading} tabIndex={-1}>
        <strong>{rowTitle(row)}</strong>
      </div>
      {row.section === 'inquiries' && (
        <>
          <p className="relation-status">
            {row.state.replaceAll('_', ' ')} · {when(row.at)}
          </p>
          {row.followUpAt && <p>Follow up {when(row.followUpAt)}</p>}
          {row.retained && <p>Earlier vehicle link</p>}
          <div className="handoff-row">
            <a href={'/leads?lead=' + row.id}>Open inquiry</a>
            {vehicle && row.customerId && openedCustomer(row.customerId)}
          </div>
        </>
      )}
      {row.section === 'maintenance' && (
        <>
          <p>
            {row.state === 'completed' || row.state === 'dismissed' ? 'Updated ' : 'Due '}
            {when(row.state === 'completed' || row.state === 'dismissed' ? row.updatedAt : row.dueAt)}
          </p>
          <div className="handoff-row">
            {openedCustomer(row.customerId)}
            {row.jobId && <a href={'/schedule?job=' + row.jobId}>Original visit</a>}
            {row.rebooked && <a href={'/schedule?job=' + row.rebooked}>Linked booking</a>}
            {!vehicle && row.vehicleId && <a href={'/vehicles?vehicle=' + row.vehicleId}>Open vehicle</a>}
          </div>
        </>
      )}
      {row.section === 'quotes' && (
        <>
          <p>
            {row.recipient} · {row.kind === 'initial' ? 'Quote' : 'Amendment'} {row.sequence}
          </p>
          <p className="relation-amount">
            {quoteMoney(row.totalCents)} <span>Full scope</span>
          </p>
          <p>
            {channel[row.channel]} · {when(row.at)}
          </p>
          <div className="handoff-row">
            <button
              type="button"
              disabled={work.inFlight}
              onClick={inspect}
              className="secondary"
              aria-expanded={!!terms}
            >
              {terms ? 'Hide terms' : 'View terms'}
            </button>
            <a href={'/quotes/amendments?family=' + row.familyId}>Current agreement</a>
            {row.leadId && <a href={'/leads?lead=' + row.leadId}>Original inquiry</a>}
            {vehicle && openedCustomer(row.customerId)}
          </div>
          <p role="status">{work.message}</p>
          {terms && <div className="relationship-document">{terms}</div>}
        </>
      )}
    </li>
  );
}
function Browser({ kind, target, scope }: { scope: OwnerScope } & Props) {
  const work = useOwnerWork(scope);
  const [page, setPage] = useState<Page>();
  const [past, setPast] = useState<(RelationshipCursor | null)[]>([]);
  const [selection, setSelection] = useState<RelationshipSource>('quotes');
  const [open, setOpen] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
  const format =
    page &&
    new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: page.timezone });
  function read(section: RelationshipSource, stack: (RelationshipCursor | null)[]) {
    if (work.inFlight) return;
    setSelection(section);
    setPage(undefined);
    void work.run('Loading ' + sections[section].toLowerCase() + '…', async (session) => {
      const query = { kind, target, section, before: stack.at(-1) ?? null };
      const next = relationships(await ownerJson(session, 'relationships', query), scope.businessId, query);
      session.signal.throwIfAborted();
      setPage(next);
      setPast(stack);
    });
  }
  const last = page?.items.at(-1);
  return (
    <details
      className="handoff relationships"
      open={open}
      onToggle={(event) => {
        setOpen(event.currentTarget.open);
        if (event.currentTarget.open && !page && !work.inFlight) read(selection, [null]);
      }}
    >
      <summary>Quotes, inquiries and reminders</summary>
      {open && (
        <div className="handoff-content">
          <div
            className="relation-sources"
            role="group"
            aria-label="Related records"
            ref={heading}
            tabIndex={-1}
          >
            {sources.map((s) => (
              <button
                key={s}
                className="secondary"
                type="button"
                disabled={work.inFlight}
                aria-pressed={selection === s}
                onClick={() => read(s, [null])}
              >
                {sections[s]}
              </button>
            ))}
          </div>
          <p role="status">{work.message}</p>
          {work.error && !work.inFlight && (
            <button type="button" className="secondary" onClick={() => read(selection, [null])}>
              Try again
            </button>
          )}
          {page && format && (
            <>
              {page.items.length === 0 ? (
                <p>{absent[selection]}</p>
              ) : (
                <>
                  <p>
                    {page.timezone} ·{' '}
                    {selection === 'quotes'
                      ? 'Accepted amounts include the entire offer. Revisions are not additive.'
                      : 'Newest records first.'}
                  </p>
                  <ol className="relationship-list">
                    {page.items.map((row) => (
                      <Entry key={row.id} row={row} kind={kind} format={format} scope={scope} />
                    ))}
                  </ol>
                </>
              )}
              <div className="handoff-row">
                {past.length > 1 && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      heading.current?.focus();
                      read(selection, past.slice(0, -1));
                    }}
                  >
                    Newer records
                  </button>
                )}
                {page.more && last && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      heading.current?.focus();
                      read(selection, [...past, { id: last.id, at: last.at }]);
                    }}
                  >
                    Older records
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </details>
  );
}
export function RelationshipHistory(props: Props) {
  const scope = useOwnerScope();
  return scope ? <Browser {...props} key={scope.binding + props.kind + props.target} scope={scope} /> : null;
}
