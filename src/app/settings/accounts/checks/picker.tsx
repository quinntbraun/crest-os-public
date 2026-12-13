'use client';
import { useEffect, useState } from 'react';
import { checkRegisterClient } from '../../../../client/check-register';
import type { FinanceAccountContext } from '../../../../client/finance-context';
import type { CheckItem, PhysicalRegister } from '../../../../bookkeeping/physical-money-register';
import { CheckLine, money } from './record';
import r from './register.module.css';

type Props = {
  context: FinanceAccountContext;
  on: string;
  transferId: string | null;
  accountId: string;
  chosen: readonly CheckItem[];
  change: (selection: readonly CheckItem[]) => void;
};

export function selectedTotal(chosen: readonly CheckItem[]) {
  return chosen.reduce((sum, row) => sum + BigInt(row.cents), 0n).toString();
}
export function CheckPicker({ context, on, transferId, accountId, chosen, change }: Props) {
  const [query, setQuery] = useState({ search: '', offset: 0 }),
    [search, setSearch] = useState('');
  const [result, setResult] = useState<PhysicalRegister | 'failed' | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void checkRegisterClient
      .checkRegister(
        context,
        { ...query, asOf: on, transferId, customerId: null, view: transferId ? 'in_transit' : 'held' },
        controller.signal,
      )
      .then((page) => {
        if (!controller.signal.aborted) setResult(page);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult('failed');
      });
    return () => controller.abort();
  }, [context, on, transferId, query]);
  const page = result && result !== 'failed' ? result : null;
  const rows = page?.rows.filter((row) => row.accountId === accountId) ?? [];
  const selected = new Set(chosen.map((row) => row.id));
  const remove = (id: string) => change(chosen.filter((row) => row.id !== id));
  function find(search: string, offset = 0) {
    setResult(null);
    setQuery({ search: search.trim(), offset });
  }
  return (
    <div className={r.choice} role="group" aria-label="Select checks" aria-busy={!result}>
      <strong>{transferId ? 'Checks on this transfer' : 'Checks in hand'}</strong>
      <p>Select whole checks up to 100 at a time. Confirm each amount against the deposit or return.</p>
      <label>
        Find checks
        <input
          type="search"
          autoComplete="off"
          placeholder="Payer, bank, number or reference"
          value={search}
          maxLength={180}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              find(search);
            }
          }}
        />
      </label>
      <div className={r.links}>
        <button type="button" disabled={!result} onClick={() => find(search)}>
          Find checks
        </button>
        {!!query.search && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              find('');
            }}
          >
            Show all
          </button>
        )}
      </div>
      {!result && <p role="status">Checking the register…</p>}
      {result === 'failed' && (
        <p role="alert">Couldn’t verify checks. Refresh the register before posting.</p>
      )}
      {page && (
        <div className={r.results}>
          {rows.length === 0 && (
            <p role="status">No eligible checks on this page for the selected account and date.</p>
          )}
          {rows.map((row) => (
            <label key={row.id} className={r.option}>
              <input
                type="checkbox"
                checked={selected.has(row.id)}
                disabled={!selected.has(row.id) && selected.size >= 100}
                onChange={(e) => (e.target.checked ? change([...chosen, row]) : remove(row.id))}
              />
              <CheckLine row={row} />
            </label>
          ))}
          {(query.offset > 0 || page.hasMore) && (
            <div className={r.links}>
              <button
                type="button"
                disabled={!query.offset}
                onClick={() => find(query.search, Math.max(0, query.offset - 50))}
              >
                Previous checks
              </button>
              <button
                type="button"
                disabled={!page.hasMore}
                onClick={() => find(query.search, query.offset + 50)}
              >
                More checks
              </button>
            </div>
          )}
        </div>
      )}
      <strong aria-live="polite">
        {chosen.length} selected · {money(selectedTotal(chosen))}
      </strong>
      {chosen.length > 0 && (
        <details>
          <summary>Review selected checks</summary>
          {chosen.map((row) => (
            <div key={row.id} className={r.links}>
              <span>
                {row.payer} · {row.number} · {money(row.cents)}
              </span>
              <button
                type="button"
                aria-label={'Remove check ' + row.number + ' from ' + row.payer}
                onClick={() => remove(row.id)}
              >
                Remove
              </button>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
