'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ownerSession,
  ownerIssue,
  ownerJournal,
  saveOwnerRecord,
  type OwnerScope,
  type OwnerSession,
} from '../client/owner-records';
import type { Operation } from '../operations/owner-record-contract';

type OperationWork = (session: OwnerSession, progress: (label: string) => void) => Promise<string | void>;
export type OwnerWork = ReturnType<typeof useOwnerWork>;

function reference(businessId: string): Operation | null | 'blocked' {
  try {
    return ownerJournal(businessId).read();
  } catch {
    return 'blocked';
  }
}

export function useOwnerWork(scope: OwnerScope) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [inFlight, setInFlight] = useState(false);
  const [pending, setPending] = useState<Operation | null | 'blocked'>(null);
  const { businessId } = scope;
  const current = useRef<AbortController | null>(null);
  useEffect(() => {
    const refresh = () => setPending(reference(businessId));
    const cancel = () => current.current?.abort();
    const id = window.setTimeout(refresh, 0);
    window.addEventListener('pagehide', cancel);
    window.addEventListener('storage', refresh);
    return () => {
      clearTimeout(id);
      cancel();
      window.removeEventListener('pagehide', cancel);
      window.removeEventListener('storage', refresh);
    };
  }, [businessId]);
  async function run(label: string, work: OperationWork) {
    if (current.current) return;
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    setError(false);
    setInFlight(true);
    setMessage(label);
    try {
      // Reuse the foreground CSRF proof while it is valid. Each endpoint
      // still verifies the cookie, binding, provider and live tenant authority.
      const proof = scope.currentProof?.();
      const session = await ownerSession(
        scope,
        signal,
        proof && proof.expiresAt > Date.now() + 45000 ? proof : undefined,
      );
      const result = await work(session, (value) => {
        if (!signal.aborted) setMessage(value);
      });
      if (!signal.aborted) setMessage(result ?? '');
    } catch (cause) {
      if (!signal.aborted) {
        setError(true);
        setMessage(
          cause instanceof Error && cause.message === 'PHOTO_ORIGINAL_MISMATCH'
            ? 'This file differs from the reserved original. Choose the same file or start a new upload.'
            : ownerIssue(cause),
        );
      }
    } finally {
      if (current.current === controller) {
        current.current = null;
        if (!signal.aborted) {
          setInFlight(false);
          setPending(reference(businessId));
        }
      }
    }
  }
  return {
    scope,
    pending,
    run,
    inFlight,
    message,
    error,
    blocked: inFlight || pending !== null || !scope.epoch,
  };
}

export function OwnerFeedback({
  work,
  reload,
}: {
  work: OwnerWork;
  reload?: (session: OwnerSession) => Promise<void>;
}) {
  const { pending, scope, inFlight } = work;
  const resolve = () =>
    void work.run('Checking the original change…', async (session) => {
      const receipt = await saveOwnerRecord(session, { topic: 'retire', body: {} });
      await reload?.(session);
      if (receipt.topic === 'retire') return 'No change was saved. The previous request is closed.';
      return 'The previous change was saved. Review the latest record.';
    });
  return (
    <>
      <div
        role="status"
        aria-live="polite"
        className="owner-feedback"
        data-error={work.error}
        data-busy={inFlight}
      >
        {work.message}
      </div>
      {pending === 'blocked' ? (
        <p className="notice">
          Check this browser’s site storage before saving. Crest needs to retain a reference if your
          connection drops.
        </p>
      ) : (
        pending && (
          <div className="owner-interrupted">
            <strong>Check an interrupted change</strong>
            <p>Keep this reference until you know what was saved.</p>
            <code>{pending.operationId}</code>
            {scope.epoch === pending.epoch ? (
              <>
                <p>
                  Resolve checks the original result and closes the request if it never arrived. A recent
                  sign-in is required.
                </p>
                <button type="button" className="secondary" disabled={inFlight} onClick={resolve}>
                  Resolve previous change
                </button>
              </>
            ) : (
              <p>The recovery point has changed. Review this reference with your backup operator.</p>
            )}
          </div>
        )
      )}
      {!scope.epoch && <p className="notice">Changes and photo files are paused for recovery review.</p>}
    </>
  );
}
