'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Preferences } from '../operations/owner-preferences-contract';
import type { OwnerScope } from '../client/owner-records';
import { ownerSession } from '../client/owner-records';
import { readPreferences } from '../client/owner-preferences';
import { useOwnerScope } from './workspace-protection';

const Templates = createContext<Preferences | null>(null);
export function useOwnerTemplates() {
  return useContext(Templates);
}
export function OwnerTemplates({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const scope = useOwnerScope();
  const [result, setResult] = useState<{ scope: OwnerScope; preferences: Preferences | null }>();
  useEffect(() => {
    if (!enabled || !scope || document.visibilityState === 'hidden') return;
    const controller = new AbortController();
    const { signal } = controller;
    const hide = () => {
      controller.abort();
      setResult(undefined);
    };
    const changed = () => {
      if (document.visibilityState === 'hidden') hide();
    };
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', changed);
    void ownerSession(scope, signal, scope.currentProof?.())
      .then((session) => readPreferences(session))
      .then(
        (profile) => {
          if (!signal.aborted) setResult({ scope, preferences: profile.version?.preferences ?? null });
        },
        () => {
          if (!signal.aborted) setResult(undefined);
        },
      );
    return () => {
      controller.abort();
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', changed);
    };
  }, [enabled, scope]);
  return (
    <Templates value={enabled && result && result.scope === scope ? result.preferences : null}>
      {children}
    </Templates>
  );
}
