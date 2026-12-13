'use client';
import { useState, useRef } from 'react';
import { useOwnerScope } from './workspace-protection';
import { useOwnerWork } from './owner-action';
import { ownerJson, type OwnerScope } from '../client/owner-records';
import { liveBoard, type LiveBoard } from '../operations/live-field';

const action = {
  return_required: 'Return required',
  awaiting_return: 'Return pending',
  awaiting_collection: 'Collection pending',
  travelling: 'Trip in progress',
  in_progress: 'Work in progress',
  paused: 'Work paused',
  held: 'In custody',
};
type Props = { initial: LiveBoard | null; binding: string; featured?: string | undefined };
function Board({ initial, scope, featured }: { scope: OwnerScope } & Omit<Props, 'binding'>) {
  const [page, setPage] = useState(initial);
  const title = useRef<HTMLHeadingElement>(null);
  const work = useOwnerWork(scope);
  const [later, setLater] = useState(false);
  function load(next: boolean) {
    const last = next ? page?.items.at(-1) : null;
    const after = last ? { priority: last.priority, started: last.started, id: last.id } : null;
    void work.run('Checking active work and custody…', async (session) => {
      const data = await ownerJson(session, 'live', { after });
      const list = liveBoard(data, scope.businessId, after);
      session.signal.throwIfAborted();
      setPage(list);
      setLater(next);
      title.current?.focus();
    });
  }
  if (!page && !work.inFlight && !work.message)
    return (
      <div className="notice">
        <p role="status">Active work and vehicles in custody could not be verified.</p>
        <div className="handoff-row">
          <button type="button" className="secondary" onClick={() => load(false)}>
            Check active work
          </button>
          <a className="today-queue-link" href="/schedule">
            Open schedule
          </a>
        </div>
      </div>
    );
  const entries = page?.items.filter(
    (item) => later || item.jobId !== featured || (item.priority !== 2 && item.priority !== 3),
  );
  if (page && !entries?.length && !page.more && !later) return null;
  const clock =
    page &&
    new Intl.DateTimeFormat('en-US', {
      timeZone: page.timeZone,
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  return (
    <section className="home-panel live-field" aria-label="Active work and custody">
      <div className="section-heading">
        <h2 ref={title} tabIndex={-1}>
          In progress
        </h2>
        <a href="/schedule" className="today-queue-link">
          Schedule
        </a>
      </div>
      {entries && entries.length > 0 && clock ? (
        <ul className="live-tasks">
          {entries.map((row) => (
            <li key={row.priority + row.id}>
              <a
                href={row.jobId ? '/schedule?job=' + row.jobId + '&from=today' : '/schedule/travel'}
                data-urgent={row.priority <= 1}
              >
                <span>
                  <strong>{row.customer ?? 'Business travel'}</strong>
                  {row.vehicle && <span>{row.vehicle}</span>}
                </span>
                <span>
                  <b>{action[row.status]}</b>
                  <time dateTime={row.started}>
                    {row.vehicle ? 'Received ' : row.priority === 3 ? 'Work began ' : 'Departed '}
                    {clock.format(new Date(row.started))}
                  </time>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        later && <p>End of the current list.</p>
      )}
      <p role="status">
        {work.error
          ? 'Could not refresh active work. Open Schedule to check before a handoff.'
          : work.message}
      </p>
      {page && (page.more || later) && (
        <div className="lead-follow-up-pagination">
          {later && (
            <button className="secondary" type="button" disabled={work.inFlight} onClick={() => load(false)}>
              First records
            </button>
          )}
          {page.more && (
            <button className="secondary" type="button" disabled={work.inFlight} onClick={() => load(true)}>
              More active records
            </button>
          )}
        </div>
      )}
      {work.error && (
        <button className="secondary" type="button" disabled={work.inFlight} onClick={() => load(false)}>
          Check active work
        </button>
      )}
    </section>
  );
}
export function LiveFieldBoard({ initial, binding, featured }: Props) {
  const scope = useOwnerScope();
  if (!scope || scope.binding !== binding || (initial && scope.businessId !== initial.businessId))
    return null;
  return <Board scope={scope} initial={initial} key={binding} featured={featured} />;
}
