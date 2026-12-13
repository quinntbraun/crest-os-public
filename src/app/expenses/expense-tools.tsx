'use client';
import { useId, useState } from 'react';
import type { ComponentProps } from 'react';
import { DeferredPanel } from '../deferred-panel';
import type { SameDayExpense } from './same-day-expense';
import type { SupplierWorkspace } from './supplier-workspace';

// Browsing a register should not load every posting editor or install a pair
// of window listeners per row. An open editor stays mounted across tab changes.
const posting = () => import('./same-day-expense').then((m) => m.SameDayExpense);
const suppliers = () => import('./supplier-workspace').then((m) => m.SupplierWorkspace);

export function ExpensePosting(props: ComponentProps<typeof SameDayExpense>) {
  const [requested, setRequested] = useState(false);
  const heading = useId();
  if (requested) return <DeferredPanel label="Accounting review" active load={posting} panelProps={props} />;
  return (
    <section className="expense-posting" aria-labelledby={heading}>
      <div className="expense-posting-heading">
        <h4 id={heading}>Accounting entry</h4>
      </div>
      <button type="button" className="secondary" onClick={() => setRequested(true)}>
        Load accounting review
      </button>
    </section>
  );
}

export function SupplierPanel({
  active,
  ...props
}: ComponentProps<typeof SupplierWorkspace> & { active: boolean }) {
  return (
    <DeferredPanel label="Supplier bills and payables" active={active} load={suppliers} panelProps={props} />
  );
}
