'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { authentication } from '../client/authentication';
import type { OwnerScope } from '../client/owner-records';
import { useOwnerScope } from './workspace-protection';

// Owner-only standalone screens use the workspace's existing settings proof.
// Tear down record state and open dialogs before returning from another app.
export function VerifiedOwner({ children }: { children: (scope: OwnerScope) => ReactNode }) {
  const scope = useOwnerScope();
  const [mode, setMode] = useState<'checking' | 'paused' | 'verified' | 'failed'>('checking');
  useEffect(() => {
    let active: AbortController | undefined;
    const hide = () => {
      active?.abort();
      active = undefined;
      setMode('paused');
    };
    const check = () => {
      if (document.visibilityState === 'hidden') return hide();
      if (active) return;
      active = new AbortController();
      const { signal } = active;
      setMode('checking');
      void authentication.session(signal).then(
        () => {
          if (!signal.aborted) setMode('verified');
        },
        () => {
          if (!signal.aborted) setMode('failed');
        },
      );
    };
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    window.addEventListener('pagehide', hide);
    return () => {
      active?.abort();
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('pagehide', hide);
    };
  }, []);
  if (mode === 'verified' && scope) return children(scope);
  return (
    <div role="status" className="owner-check">
      {mode === 'checking'
        ? 'Checking access…'
        : mode === 'paused'
          ? 'Private records hidden.'
          : mode === 'failed'
            ? 'Sign in to review this page.'
            : 'Checking owner tools…'}
      {mode !== 'paused' && mode !== 'checking' && (
        <p>
          <a href="/sign-in">Check sign-in</a> ·{' '}
          <button className="secondary" type="button" onClick={() => window.location.reload()}>
            Refresh page
          </button>
        </p>
      )}
    </div>
  );
}
