'use client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Proof } from '../client/authentication';
import type { OwnerScope } from '../client/owner-records';
import type { RecoveryStatus } from '../operations/recovery-status-contract';
import { businessSettings } from '../client/business-settings';
import { onSessionRead } from '../client/session-read';
import { protectionSummary } from '../client/recovery-view';

export function BackupNotice({ status }: { status: RecoveryStatus | null }) {
  const summary = status && protectionSummary(status);
  if (summary && !summary.needsReview) return null;
  return (
    <aside className="backup-notice" aria-label="Recovery warning">
      <div>
        <strong>{summary?.title ?? 'Backup status unavailable'}</strong>
        {status && (
          <p>
            {status.lastComplete && (
              <>
                Last complete backup{' '}
                <time dateTime={status.lastComplete.snapshotAt}>
                  {new Date(status.lastComplete.snapshotAt).toLocaleString('en-US', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </time>
                . {summary?.age} of changes at risk at last check.{' '}
              </>
            )}
            {summary?.issue || 'Check the next attempt with your backup operator.'}
          </p>
        )}
      </div>
      <a href="/settings/backup-status">Check backups</a>
    </aside>
  );
}

const OwnerContext = createContext<OwnerScope | null>(null);
export function useOwnerScope() {
  return useContext(OwnerContext);
}
export function WorkspaceProtection({
  children,
  records = false,
  warn = true,
}: {
  children?: ReactNode;
  records?: boolean;
  warn?: boolean;
}) {
  const latest = useRef<Proof | undefined>(undefined);
  const [scope, setScope] = useState<OwnerScope | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [status, setStatus] = useState<RecoveryStatus | null>();
  useEffect(() => {
    if (!records && !warn) return;
    let current: AbortController | undefined;
    let last = Number.NEGATIVE_INFINITY;
    const clear = () => {
      latest.current = undefined;
      current?.abort();
      current = undefined;
      last = Number.NEGATIVE_INFINITY;
      setStatus(undefined);
    };
    const forget = () => {
      clear();
      setScope(null);
      setUnavailable(false);
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') clear();
    };
    const off = onSessionRead((proof) => {
      if (!proof) {
        forget();
        return;
      }
      latest.current = proof;
      if (current || document.visibilityState === 'hidden' || performance.now() - last < 300000) return;
      current = new AbortController();
      const { signal } = current;
      void businessSettings
        .settings(proof, signal)
        .then(
          (snapshot) => {
            if (signal.aborted) return;
            if (records) {
              setUnavailable(!snapshot.ownerRecords);
              setScope(
                snapshot.ownerRecords
                  ? {
                      binding: snapshot.binding,
                      businessId: snapshot.context.businessId,
                      epoch: snapshot.context.recoveryEpoch,
                      photos: !!snapshot.servicePhotos,
                    finance: !!snapshot.financeAccountsAvailable,
                      currentProof: () => latest.current,
                    }
                  : null,
              );
            }
            if (warn) return businessSettings.recovery(snapshot, proof, signal);
          },
          () => {
            if (!signal.aborted && records) {
              setScope(null);
              setUnavailable(true);
            }
            return null;
          },
        )
        .catch(() => null)
        .then((value) => {
          if (!signal.aborted) {
            current = undefined;
            last = performance.now();
            setStatus(value);
          }
        });
    });
    window.addEventListener('pagehide', forget);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      off();
      current?.abort();
      window.removeEventListener('pagehide', forget);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [warn, records]);
  return (
    <OwnerContext value={records ? scope : null}>
      {warn && status !== undefined && <BackupNotice status={status} />}
      {records && unavailable && (
        <aside role="status" className="backup-notice">
          <strong>Owner tools unavailable</strong>
          <span>Refresh this page to check access again.</span>
        </aside>
      )}
      {children}
    </OwnerContext>
  );
}
