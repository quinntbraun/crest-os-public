import type { LegacyEntry, LegacyPage, PaymentRow } from '../../../../bookkeeping/legacy-read';
import { legacyActions, partWidth } from '../../../../bookkeeping/legacy-input';
import { money } from '../books/entry';
import { options, type Entry } from './entry';
import { Summary } from './review';
import s from '../books/books.module.css';
import t from './history.module.css';
type Directory = 'history' | 'customers';
type Moves = {
  list: (section: Directory, filter?: string, offset?: number) => void;
  open: (id: string) => void;
  start: (entry: Entry) => void;
};
function References({ row }: { row: PaymentRow }) {
  return (
    <>
      <span>
        <strong>{row.label}</strong>
        <small>
          {legacyActions[row.kind]} · {row.source}
        </small>
      </span>
      <span>
        <b>{money(row.cents)}</b>
        <small>
          {row.effectiveOn} · {row.reference}
        </small>
      </span>
    </>
  );
}
export function DirectoryView({ page, list, open, start }: { page: LegacyPage } & Moves) {
  const { filter, offset } = page.request,
    { rows, total, cutoverId, cutoverOn } = page;
  const section = page.request.section === 'customers' ? 'customers' : 'history';
  const history = section === 'history';
  const related = history && rows.length > 0 && rows.every((row) => 'rootId' in row && row.rootId === filter);
  const first = rows[0];
  const root = rows.find((row) => 'rootId' in row && row.kind === 'register');
  if (!cutoverId || !cutoverOn)
    return (
      <div className={s.sheet}>
        <h2>Opening balances required</h2>
        <p>Verify and post the opening balances before linking earlier payments.</p>
        <a href="/settings/accounts?view=setup">Open accounting setup</a>
      </div>
    );
  return (
    <div className={s.stack}>
      <section className={s.sheet}>
        <div className={s.between}>
          <h2>{related ? 'Related entries' : history ? 'Payment history' : 'Select a customer'}</h2>
          <button
            type="button"
            className={history && !related ? '' : 'secondary'}
            onClick={() => list(history && !related ? 'customers' : 'history')}
          >
            {history && !related ? 'Record an earlier payment' : 'Back to history'}
          </button>
        </div>
        {related ? (
          <p>
            {first?.label}
            {root && 'rootId' in root ? ' · Receipt ' + root.source : ''}
          </p>
        ) : history ? (
          <p>
            Link receipts paid before {cutoverOn}. Open a record to credit a service, record a refund or
            resolve a failed payment. For an unidentified transaction, use{' '}
            <a href="/settings/accounts?view=unclassified">unclassified money</a>.
          </p>
        ) : (
          <p>Match the original receipt to an existing customer. Check the customer ID if names match.</p>
        )}
        {!related && (
          <form
            key={section + filter + offset}
            className={s.stack}
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              list(section, String(new FormData(e.currentTarget).get('filter') ?? '').trim());
            }}
          >
            <label>
              {history ? 'Customer, case, invoice or receipt' : 'Customer name or ID'}
              <input type="search" name="filter" defaultValue={filter} maxLength={200} />
            </label>
            <div className={s.row}>
              <button type="submit" className="secondary">
                Search {history ? 'history' : 'customers'}
              </button>
              {!!filter && (
                <button type="button" className="secondary" onClick={() => list(section)}>
                  Clear search
                </button>
              )}
            </div>
          </form>
        )}
      </section>
      <section className={s.sheet}>
        <strong>
          {rows.length
            ? String(offset + 1) + '–' + (offset + rows.length) + ' of ' + total
            : filter
              ? 'No matching records'
              : history
                ? 'No earlier payments recorded'
                : 'No customers found'}
        </strong>
        <div className={t.rows}>
          {rows.map((row) =>
            'rootId' in row ? (
              <button type="button" key={row.id} className="secondary" onClick={() => open(row.id)}>
                <References row={row} />
              </button>
            ) : 'archived' in row ? (
              <button
                type="button"
                key={row.id}
                className="secondary"
                onClick={() =>
                  start({ kind: 'register', cutoverOn, cutoverId, customer: row.label, customerId: row.id })
                }
              >
                <span>
                  <strong>
                    {row.label}
                    {row.archived ? ' · Archived' : ''}
                  </strong>
                  <small>{row.id}</small>
                </span>
                <span>Select customer</span>
              </button>
            ) : null,
          )}
        </div>
        <div className={s.row}>
          {offset > 0 && (
            <button className="secondary" type="button" onClick={() => list(section, filter, offset - 25)}>
              Previous
            </button>
          )}
          {offset + rows.length < total && (
            <button className="secondary" type="button" onClick={() => list(section, filter, offset + 25)}>
              Next
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
export function RecordView({
  entry,
  open,
  start,
  list,
  back,
}: { entry: LegacyEntry; back: () => void } & Moves) {
  const { receipt, original, customer } = entry;
  const root = original ?? receipt;
  if (root.input.kind !== 'register') return null;
  const parts = root.input.detail.parts;
  return (
    <div className={s.stack}>
      <div className={s.between}>
        <h2>{customer}</h2>
        <button type="button" className="secondary" onClick={back}>
          Back to history
        </button>
      </div>
      <section className={s.sheet}>
        <Summary data={receipt} />
        <small>
          Recorded {receipt.recordedAt} ·{' '}
          {receipt.eventId ? 'Journal event ' + receipt.eventId : 'Evidence ' + receipt.id}
        </small>
        <div className={s.row}>
          {original && (
            <button type="button" className="secondary" onClick={() => open(original.id)}>
              Original receipt
            </button>
          )}
          {receipt.input.kind !== 'register' && receipt.input.detail.targetId && (
            <button type="button" className="secondary" onClick={() => open(receipt.review.targetId!)}>
              Previous entry
            </button>
          )}
          <button type="button" className="secondary" onClick={() => list('history', root.id)}>
            All related entries
          </button>
        </div>
      </section>
      <h2>{original ? 'Linked adjustments' : 'Receipt parts'}</h2>
      {entry.capacity.map((row) => {
        const part = parts[Number(row.part) - 1]!;
        const actions = options(entry, row);
        return (
          <section className={s.sheet} key={row.part}>
            <div className={s.between}>
              <h3>
                {part.description} · Part {row.part}
              </h3>
              <strong>{money(partWidth(part).toString())} originally paid</strong>
            </div>
            <p>
              {part.invoice} · {part.line} · {part.kind} · {part.chargedOn}
            </p>
            {part.status !== 'settled' ? (
              <p>
                Already {part.status} · {part.closedOn} · {part.history}
              </p>
            ) : (
              <>
                {row.collectableCents !== null && (
                  <p>
                    Still collectible {money(row.collectableCents)} · Already paid{' '}
                    {money(row.alreadyPaidCents!)}
                  </p>
                )}
                {actions.length ? (
                  <>
                    <p>
                      {money(row.remainingCents)} available as of {entry.request.effectiveOn}
                      {row.remainingCents !== row.nextCents ? ' · Next portion ' + money(row.nextCents) : ''}
                    </p>
                    <div className={s.row}>
                      {actions.map((next) => (
                        <button
                          type="button"
                          className="secondary"
                          key={next.kind}
                          onClick={() => start(next)}
                        >
                          {legacyActions[next.kind]}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p>No further adjustments available on this record.</p>
                )}
                {!original && part.kind === 'service' && !part.dueOn && (
                  <small>The original due date is unknown. This charge cannot be reopened as a debt.</small>
                )}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
