'use client';
import { useEffect, useRef, useCallback, useState } from 'react';
import { authentication, AuthenticationError } from '../../../client/authentication';
import { businessSettings } from '../../../client/business-settings';
import type { RecoveryStatus } from '../../../operations/recovery-status-contract';
import { protectionSummary } from '../../../client/recovery-view';

type View = 'loading' | 'unavailable' | 'signed-out' | 'paused' | RecoveryStatus;
const notices = {
  loading: 'Verifying the backup record…',
  unavailable: 'Could not verify the backup record. Check your connection and try again.',
  'signed-out': 'Sign in to check the backup record.',
  paused: 'The backup record was hidden while you were away.',
};
const dates = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});
const states = { failed: 'Failed', uncertain: 'Awaiting verification', success: 'Verified' };
function When({ time }: { time: string }) {
  return <time dateTime={time}>{dates.format(new Date(time))}</time>;
}

function Details({ status }: { status: RecoveryStatus }) {
  const { lastAttempt, lastComplete } = status;
  const check = protectionSummary(status);
  return (
    <>
      <section className="protection-summary" aria-labelledby="backup-outcome" data-level={check.needsReview && check.level==='current'?'warning':check.level}>
        <p className="eyebrow">
          {status.scope === 'complete' ? 'Full workspace' : 'Scheduling and customer records'}
        </p>
        <h2 id="backup-outcome">{check.title}</h2>
        {lastComplete && (
          <p>
            Data covered through{' '}
            <strong>
              <When time={lastComplete.snapshotAt} />
            </strong>{' '}
            ({check.age} ago at last check).
          </p>
        )}
        {check.issue && <p>{check.issue}</p>}
        {check.needsReview && (
          <p>
            Contact the backup operator. Keep source documents until recovery is confirmed. You can continue
            using the workspace.
          </p>
        )}
      </section>
      <section className="protection-history">
        <h2>Recent activity</h2>
        <dl>
          <div>
            <dt>Last attempt</dt>
            <dd>
              {lastAttempt ? (
                <>
                  {states[lastAttempt.state]} · <When time={lastAttempt.finishedAt} />
                </>
              ) : (
                'None recorded'
              )}
            </dd>
          </div>
          <div>
            <dt>Failed in the past week</dt>
            <dd>{status.failedWeek}</dd>
          </div>
          <div>
            <dt>Awaiting verification</dt>
            <dd>{status.unresolved}</dd>
          </div>
          <div>
            <dt>Last verified restore drill</dt>
            <dd>{lastComplete ? <When time={lastComplete.drillAt} /> : 'None recorded'}</dd>
          </div>
        </dl>
        {lastComplete && (
          <>
            <h2>Retained copies</h2>
            <p className="field-help">
              Counted when the last complete backup was verified. A month-end copy can also count toward daily
              protection.
            </p>
            <dl className="protection-counts">
              <div>
                <dt>Intraday</dt>
                <dd>{lastComplete.intraday}</dd>
              </div>
              <div>
                <dt>Daily</dt>
                <dd>{lastComplete.daily}</dd>
              </div>
              <div>
                <dt>Month-end</dt>
                <dd>{lastComplete.monthly}</dd>
              </div>
            </dl>
            <p>
              The last complete backup covers {BigInt(lastComplete.objects).toLocaleString('en-US')}{' '}
              {lastComplete.objects==='1'?'published file':'published files'}.
            </p>
          </>
        )}
        <details>
          <summary>How protection works</summary>
          <p>
            Backups run every six hours. The warning starts at eight hours, turns critical at twelve and
            reaches the recovery limit at 24. Age starts when the data was captured.
          </p>
          <p>
            Check the independent backup monitor if an attempt is missing or the workspace was restored
            recently. These records show what was verified at the time of each backup.
          </p>
        </details>
      </section>
    </>
  );
}

export function BackupStatus() {
  const [view, setView] = useState<View>('loading');
  const request = useRef<AbortController | null>(null);
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setView('loading');
    try {
      const proof = await authentication.session(signal);
      const snapshot = await businessSettings.settings(proof, signal);
      const result = await businessSettings.recovery(snapshot, proof, signal);
      if (!signal.aborted) setView(result);
    } catch (error) {
      if (!signal.aborted)
        setView(
          error instanceof AuthenticationError && error.kind === 'denied' ? 'signed-out' : 'unavailable',
        );
    }
  }, []);
  useEffect(() => {
    const pause = () => {
      request.current?.abort();
      setView('paused');
    };
    const visible = () => {
      if (document.visibilityState === 'hidden') pause();
      else void load();
    };
    const returned = (event: PageTransitionEvent) => {
      if (event.persisted) visible();
    };
    visible();
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', returned);
    return () => {
      request.current?.abort();
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', returned);
    };
  }, [load]);
  return (
    <>
      <div className="protection-refresh">
        <p className="field-help" role="status">
          {typeof view === 'string' ? (
            notices[view]
          ) : (
            <>
              Checked <When time={view.checkedAt} />
            </>
          )}
        </p>
        <button
          type="button"
          className="secondary"
          aria-disabled={view === 'loading'}
          onClick={() => {
            if (view !== 'loading') void load();
          }}
        >
          Refresh status
        </button>
      </div>
      {view === 'signed-out' && <a href="/sign-in">Sign in</a>}
      {typeof view === 'object' && <Details status={view} />}
    </>
  );
}
