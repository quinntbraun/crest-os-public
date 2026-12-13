'use client';

import { useEffect, useState } from 'react';
import { useOwnerScope } from './workspace-protection';
import { DeferredPanel } from './deferred-panel';
import type { Subject } from '../operations/relationship-contract';

const load = async () => (await import('./customers/billing-history')).BillingHistory;
export function StatementHistory({ kind, target }: { kind: Subject; target: string }) {
  const scope = useOwnerScope();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    function clear() {
      setOpen(false);
    }
    function hide() {
      if (document.visibilityState === 'hidden') clear();
    }
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', clear);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', clear);
    };
  }, [open]);
  if (!scope?.finance) return null;
  return (
    <details
      className="handoff statement-history"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>Invoices and payment history</summary>
      {open && (
        <DeferredPanel
          key={scope.binding + target}
          label="Billing history"
          active
          load={load}
          panelProps={{ scope, kind, target }}
        />
      )}
    </details>
  );
}
