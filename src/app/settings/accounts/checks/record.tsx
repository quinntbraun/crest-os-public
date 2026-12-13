import type { CheckItem } from '../../../../bookkeeping/physical-money-register';
import { instrumentLabels } from '../../../../bookkeeping/physical-money-register';
import { dollars } from '../opening-worksheet-fields';
import r from './register.module.css';

const group = new Intl.NumberFormat('en-US');
const shortDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
export function money(cents: string) {
  const n = BigInt(cents),
    positive = n < 0n ? -n : n;
  return (n < 0n ? '−' : '') + '$' + group.format(positive / 100n) + dollars(positive.toString()).slice(-3);
}
export const day = (date: string) => shortDate.format(new Date(date + 'T12:00:00Z'));

export function CheckLine({ row }: { row: CheckItem }) {
  return (
    <span className={r.line}>
      <span>
        <strong>{row.payer}</strong>
        <small>
          Check {row.number} · {row.bank ?? 'Opening balance'}
        </small>
      </span>
      <span>
        <strong>{money(row.cents)}</strong>
        <small>Received {day(row.receivedOn)}</small>
      </span>
    </span>
  );
}
export function CheckRecord({ row }: { row: CheckItem }) {
  return (
    <article className={r.item}>
      <CheckLine row={row} />
      <div className={r.stage}>
        <strong data-state={row.status}>{instrumentLabels[row.status]}</strong>
        <span>{day(row.lastOn)}</span>
        {row.failedCents !== '0' && (
          <span>
            {money(row.failedCents)} {row.status === 'dishonored' ? 'returned' : 'reversed'}
          </span>
        )}
      </div>
      <details>
        <summary>Evidence and records</summary>
        <dl className={r.reference}>
          <dt>Issued</dt>
          <dd>{day(row.datedOn)}</dd>
          <dt>Evidence</dt>
          <dd>{row.reference}</dd>
          <dt>{row.source === 'opening' ? 'Opening item' : 'Payment'}</dt>
          <dd>{row.id}</dd>
          {row.transferId && (
            <>
              <dt>Transfer</dt>
              <dd>{row.transferId}</dd>
              <dt>Movement</dt>
              <dd>{row.legId}</dd>
            </>
          )}
          {row.reconciliationId && (
            <>
              <dt>Reconciliation</dt>
              <dd>{row.reconciliationId}</dd>
            </>
          )}
        </dl>
        <div className={r.links}>
          {row.customerId && (
            <a href={'/customers?customer=' + row.customerId + '&view=payments&include=archived'}>
              Invoices and payments
            </a>
          )}
          {row.transferId && (
            <a href={'/settings/accounts/checks?transfer=' + row.transferId}>Checks on this transfer</a>
          )}
          {row.status === 'deposited' && <a href="/settings/accounts?view=setup#statement-reconciliation">Review bank statements</a>}
        </div>
      </details>
    </article>
  );
}
