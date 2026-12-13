import { bookKinds, bookRecord, type BookInput } from '../../../../bookkeeping/reviewed-book-input';
import type { BookLine, BookReview } from '../../../../bookkeeping/reviewed-book-read';
import { money } from './entry';
import { Confirm } from './controls';
import s from './books.module.css';

export type Preview = { review: BookReview; input: BookInput };
export function Lines({ lines }: { lines: readonly BookLine[] }) {
  const total = money(lines.reduce((n, l) => n + BigInt(l.debitCents), 0n).toString());
  return (
    <table className={s.ledger}>
      <caption>Journal entry · USD</caption>
      <thead>
        <tr>
          <th scope="col">Account</th>
          <th scope="col">Debit</th>
          <th scope="col">Credit</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line, i) => (
          <tr key={i}>
            <th scope="row">
              <span>{line.code}</span> {line.name}
            </th>
            <td>{line.debitCents === '0' ? '—' : money(line.debitCents)}</td>
            <td>{line.creditCents === '0' ? '—' : money(line.creditCents)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Total</th>
          <td>{total}</td>
          <td>{total}</td>
        </tr>
      </tfoot>
    </table>
  );
}
const titles: Record<string, string> = {
  idNamespace: 'Reference source',
  externalId: 'Transaction or count ID',
  rawReference: 'Original reference',
  taxCents: 'Tax',
  grossCents: 'Gross payment',
  residualCents: 'Residual value',
  usefulLifeMonths: 'Useful life (months)',
  taxTreatment: 'Tax treatment',
  receiptId: 'Validated receipt',
  sha256: 'SHA-256',
  businessUseEvidence: 'Business use',
  startsOn: 'Starts',
  throughOn: 'Through',
  confirmed: 'Confirmed against original',
  funding: 'Owner funding',
  cents: 'Amount',
  firstCent: 'First original cent',
  lastCent: 'Last original cent',
  dueOn: 'Original due date',
  chargedOn: 'Charged on',
  bridgeVerified: 'Opening balances checked',
  originalTaxVerified: 'Original tax checked',
  enforceable: 'Still enforceable',
  reviewSha256: 'Review fingerprint',
  availableCents: 'Still settled',
  openingDate: 'Opening date',
  taxBasis: 'Tax treatment',
  closedOn: 'Prior adjustment date',
  targetId: 'Linked record',
  part: 'Part number',
};
function word(key: string) {
  const readable = key
    .replace(/Cents$/, '')
    .replace(/Id$/, ' ID')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ');
  return titles[key] ?? readable[0]!.toUpperCase() + readable.slice(1);
}
function detailValue(key: string, value: unknown) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string') {
    if ((key.endsWith('Cents') || key === 'cents') && /^[0-9]{1,30}$/.test(value)) return money(value);
    if (['settlement', 'funding', 'taxTreatment', 'classification'].includes(key)) return word(value);
    return value;
  }
  return '—';
}
export function Details({ items }: { items: Readonly<Record<string, unknown>> }) {
  return (
    <dl className={s.list}>
      {Object.entries(items).map(([name, value]) => {
        if (value === null || value === undefined) return null;
        return (
          <div key={name}>
            <dt>{word(name)}</dt>
            <dd>
              {bookRecord(value) ? (
                <Details items={value} />
              ) : Array.isArray(value) ? (
                value.map((part: unknown, i) => (bookRecord(part) ? <Details key={i} items={part} /> : null))
              ) : (
                detailValue(name, value)
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
export function Review({ preview, edit, save }: { preview: Preview; edit: () => void; save: () => void }) {
  const { input, review } = preview;
  return (
    <form
      className={s.sheet}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <p className={s.kicker}>
        {review.template} · {input.effectiveOn} · {review.timeZone}
      </p>
      <h3>{bookKinds[input.kind]}</h3>
      <strong className={s.amount}>{money(input.cents)}</strong>
      <p>
        {input.itemReference} · {input.reason}
      </p>
      <Details
        items={{
          source: review.sourceLabel,
          paymentAccount: review.moneyLabel,
          costCents: review.basisCents,
          carryingValueCents: review.carryingCents,
          remainingCents: review.availableCents,
          ledgerCents: review.ledgerCents,
          difference: review.differenceCents === null ? null : money(review.differenceCents),
        }}
      />
      <Lines lines={review.lines} />
      {Object.keys(input.detail).length > 0 && (
        <details>
          <summary>Source and allocation</summary>
          <Details items={input.detail} />
        </details>
      )}
      <Details
        items={{
          schedule: input.schedule.reference,
          approval: input.approval.reference,
          policyVersion: input.policyVersion,
        }}
      />
      <details>
        <summary>Document fingerprints</summary>
        <Details items={{ schedule: input.schedule.sha256, approval: input.approval.sha256 }} />
      </details>
      <Confirm name="reviewed">
        I checked the dates, documents, accounts and amounts. I approve posting this permanent journal entry.
      </Confirm>
      <div className={s.row}>
        <button type="submit">Post reviewed entry</button>
        <button type="button" className="secondary" onClick={edit}>
          Back to edit
        </button>
      </div>
    </form>
  );
}
