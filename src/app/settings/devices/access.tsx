'use client';
import { useState, useEffect, useRef } from 'react';
import {
  devicePage,
  deviceReceipt,
  type Device,
  type DevicePage,
} from '../../../operations/owner-device-contract';
import {
  ownerJson,
  ownerSession,
  ownerIssue,
  activeEpoch,
  OwnerRecordError,
  type OwnerSession,
  type OwnerScope,
} from '../../../client/owner-records';
import { useOwnerWork } from '../../owner-action';
import { VerifiedOwner } from '../../verified-owner';

const time = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'medium' });
function When({ value }: { value: string }) {
  return <time dateTime={value}>{time.format(new Date(value))}</time>;
}

async function list(session: OwnerSession, after: string | null = null) {
  const value = await ownerJson(session, 'devices', { after });
  return devicePage(value, session.scope.businessId, after);
}

function BrowserIcon({ current }: { current: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      <rect x="2.5" y="4" width="19" height="16" rx="3" />
      <path d="M3 8h18M6 6h.3M9 6h.3" />
      {current && <path d="m9 14 2 2 4-4" />}
    </svg>
  );
}
type Selection = Device | 'all';
function ReductionDialog({
  target,
  count,
  close,
  confirm,
}: {
  target: Selection;
  count: number;
  close: () => void;
  confirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="device-prompt"
      ref={ref}
      onCancel={close}
      aria-labelledby="confirm-reduction"
      aria-describedby="reduction-detail"
    >
      <h2 id="confirm-reduction">{target === 'all' ? 'Sign out everywhere?' : 'Sign out this session?'}</h2>
      <div id="reduction-detail">
        {target === 'all' ? (
          <p>
            All {count === 1 ? 'access' : count + ' active sessions'} will end, including this one. Have your
            password and authenticator ready before you continue.
          </p>
        ) : (
          <p>
            This {target.trusted ? 'trusted' : 'temporary'} session signed in on{' '}
            <When value={target.signedIn} />. Its last activity was <When value={target.lastActive} />.
          </p>
        )}
        <p>
          Crest will block the next request. Work already in progress may finish. Provider sign-out is checked
          separately.
        </p>
      </div>
      <footer>
        <button type="button" className="secondary" onClick={close}>
          Cancel
        </button>
        <button type="button" className="device-end" onClick={confirm}>
          {target === 'all' ? 'Sign out everywhere' : 'Sign out session'}
        </button>
      </footer>
    </dialog>
  );
}

function Sessions({ scope }: { scope: OwnerScope }) {
  const [data, setData] = useState<DevicePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [issue, setIssue] = useState('');
  const [target, setTarget] = useState<Selection | null>(null);
  const [expired, setExpired] = useState(false);
  const work = useOwnerWork(scope);
  const status = useRef<HTMLDivElement>(null);
  const busy = loading || work.inFlight;
  useEffect(() => {
    const controller = new AbortController(),
      { signal } = controller;
    void ownerSession(scope, signal, scope.currentProof?.())
      .then((session) => list(session))
      .then(
        (page) => {
          if (!signal.aborted) setData(page);
        },
        (cause) => {
          if (!signal.aborted) setIssue(ownerIssue(cause));
        },
      )
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [scope]);
  useEffect(() => {
    if (!data) return;
    const delay = Math.max(0, Math.min(900000, Date.parse(data.recentUntil) - Date.parse(data.observedAt)));
    const id = window.setTimeout(() => {
      setExpired(true);
      setTarget(null);
    }, delay);
    return () => clearTimeout(id);
  }, [data]);
  const canChange =
    !!scope.epoch &&
    !expired &&
    !busy &&
    !!data &&
    Date.parse(data.observedAt) < Date.parse(data.recentUntil);
  function refresh(more = false) {
    void work.run('Checking signed-in devices…', async (session) => {
      setIssue('');
      const after = more && data?.more ? data.items.at(-1)!.reference : null;
      const page = await list(session, after);
      if (after && data) {
        const items = [...data.items, ...page.items];
        if (
          data.groupKey !== page.groupKey ||
          data.currentCount !== page.currentCount ||
          new Set(items.map((d) => d.reference)).size !== items.length ||
          items.length > page.currentCount ||
          page.more !== items.length < page.currentCount
        )
          throw new OwnerRecordError('stale');
        setData({ ...page, items });
      } else setData(page);
      setExpired(false);
    });
  }
  function reduce() {
    if (!target || !data || !canChange) return;
    const selection = target === 'all' ? 'all' : 'device';
    const reference = target === 'all' ? data.groupKey : target.reference;
    setTarget(null);
    status.current?.focus();
    void work.run('Ending access…', async (session) => {
      setData(null);
      const request = {
        operationId: crypto.randomUUID(),
        selection,
        reference,
        epoch: activeEpoch(session),
      } as const;
      const result = deviceReceipt(await ownerJson(session, 'reduce', request), scope.businessId, request);
      if (selection === 'all') {
        window.location.replace('/sign-in');
        return 'All Crest sessions ended.';
      }
      const message =
        result.stopped === 1
          ? 'Crest access ended. Provider sign-out is pending verification.'
          : 'Crest access ended. Ask your security operator to check the older provider session.';
      try {
        setData(await list(session));
      } catch {
        return message + ' Refresh to see the latest list.';
      }
      return message;
    });
  }
  return (
    <>
      <header className="device-header">
        <div>
          <h2>
            {data
              ? data.currentCount === 1
                ? '1 active session'
                : data.currentCount + ' active sessions'
              : 'Active sessions'}
          </h2>
          <p>Each sign-in appears separately. Times use this device’s time zone.</p>
        </div>
        <button className="secondary" type="button" disabled={busy} onClick={() => refresh()}>
          Refresh devices
        </button>
      </header>
      <div
        ref={status}
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className="owner-feedback"
        data-error={!!issue || work.error}
        data-busy={busy}
      >
        {issue || (loading ? 'Checking devices…' : work.message)}
      </div>
      {data && (
        <>
          {!scope.epoch ? (
            <p className="notice">Device changes are paused during recovery review.</p>
          ) : (
            !busy &&
            !canChange && (
              <p className="notice">
                To manage access, <a href="/sign-in">sign out and sign back in</a> with your authenticator.
                You can make changes for 15 minutes after signing in.
              </p>
            )
          )}
          <ul className="device-list" aria-label="Active sign-ins">
            {data.items.map((item) => (
              <li key={item.reference} data-current={item.current}>
                <div className="device-identity">
                  <span>
                    <BrowserIcon current={item.current} />
                  </span>
                  <div>
                    <h3>
                      {item.current ? 'This device' : item.trusted ? 'Trusted sign-in' : 'Temporary sign-in'}
                    </h3>
                    <p>
                      {item.current ? (item.trusted ? 'Trusted' : 'Temporary') + ' · ' : ''}Signed in{' '}
                      <When value={item.signedIn} />
                    </p>
                  </div>
                </div>
                <dl>
                  <div>
                    <dt>Last active</dt>
                    <dd>
                      <When value={item.lastActive} />
                    </dd>
                  </div>
                  <div>
                    <dt>Access until</dt>
                    <dd>
                      <When value={item.expires} />
                    </dd>
                  </div>
                </dl>
                {item.current ? (
                  <a href="/sign-in">Manage this sign-in</a>
                ) : (
                  <button
                    type="button"
                    className="secondary"
                    aria-haspopup="dialog"
                    disabled={!canChange}
                    onClick={() => setTarget(item)}
                  >
                    End session
                  </button>
                )}
              </li>
            ))}
          </ul>
          {data.more && (
            <button type="button" className="secondary" disabled={busy} onClick={() => refresh(true)}>
              Show more devices
            </button>
          )}
          <section className="device-loss">
            <div>
              <h2>Lost a device?</h2>
              <p>
                If you’re unsure which session to end, sign out everywhere. You’ll need your authenticator to
                sign back in.
              </p>
            </div>
            <button
              type="button"
              aria-haspopup="dialog"
              disabled={!canChange}
              onClick={() => setTarget('all')}
            >
              Sign out everywhere
            </button>
          </section>
          {target !== null && (
            <ReductionDialog
              target={target}
              count={data.currentCount}
              close={() => setTarget(null)}
              confirm={reduce}
            />
          )}
        </>
      )}
    </>
  );
}
export function DeviceAccess() {
  return <VerifiedOwner>{(scope) => <Sessions scope={scope} key={scope.binding} />}</VerifiedOwner>;
}
