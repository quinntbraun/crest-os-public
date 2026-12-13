import { useState } from 'react';
import { bookKinds } from '../../../../bookkeeping/reviewed-book-input';
import type {
  BookChoice,
  BookHistoryRow,
  BookPage,
  BookRegisterRow,
} from '../../../../bookkeeping/reviewed-book-read';
import { money, entryGroups, type Entry } from './entry';
import { Details, Lines } from './review';
import s from './books.module.css';

export type Section = 'history' | 'register' | 'shortages' | 'overages';
export type Directory = BookPage<Section>;
type Search = (section: Section, filter?: string, offset?: number) => void;
type Start = (entry: Entry) => void;
export const sections: Record<Section, string> = {
  history: 'History',
  register: 'Register',
  overages: 'Excess cash',
  shortages: 'Shortages',
};

export function Menu({ start }: { start: Start }) {
  const [term, setTerm] = useState('');
  const query = term.trim().toLowerCase();
  const visible = entryGroups
    .map((group) => ({
      ...group,
      choices: group.choices.filter((kind) =>
        [group.title, bookKinds[kind], kind.replaceAll('_', ' ')].join(' ').toLowerCase().includes(query),
      ),
    }))
    .filter((group) => group.choices.length);
  return (
    <section className={s.sheet} aria-label="New entry">
      <div className={s.between}>
        <h2>Record a transaction</h2>
        <input
          aria-label="Find an entry type"
          type="search"
          maxLength={80}
          value={term}
          onChange={(e) => setTerm(e.currentTarget.value)}
          placeholder="Find an entry type"
        />
      </div>
      {!visible.length && (
        <p role="status">No matching entries. Try a different term or clear your search.</p>
      )}
      {visible.map(({ title, choices }) => (
        <details className={s.group} key={title + Boolean(query)} open={!!query}>
          <summary>{title}</summary>
          <div className={s.grid}>
            {choices.map((kind) => (
              <button type="button" className="secondary" key={kind} onClick={() => start({ kind })}>
                {bookKinds[kind]}
                <span aria-hidden>›</span>
              </button>
            ))}
          </div>
        </details>
      ))}
      <small>
        To reverse a prior equity entry, depreciation or prepaid benefit, open its original in History.
      </small>
    </section>
  );
}

function History({ row, start }: { row: BookHistoryRow; start: Start }) {
  const prior = row.kind === 'prior_charge' || row.kind === 'prior_relief';
  const recognize = row.kind === 'depreciation' || row.kind === 'release';
  return (
    <details className={s.event}>
      <summary>
        <span>
          <strong>{row.label}</strong>
          <small>
            {row.effectiveOn} · {bookKinds[row.kind]}
            {row.reversedBy ? ' · Reversed' : ''}
          </small>
        </span>
        <b>{money(row.cents)}</b>
      </summary>
      <div className={s.stack}>
        <p>{row.reason}</p>
        <Lines lines={row.lines} />
        {(prior || recognize) && !row.reversedBy && (
          <button
            type="button"
            className="secondary"
            onClick={() => start({ kind: prior ? 'prior_reversal' : 'recognition_reversal', original: row })}
          >
            Reverse this entry
          </button>
        )}
        {Object.keys(row.detail).length > 0 && (
          <details>
            <summary>Recorded details</summary>
            <Details items={row.detail} />
          </details>
        )}
        {row.source && (
          <details>
            <summary>Source at posting</summary>
            <Details items={row.source} />
          </details>
        )}
        <details>
          <summary>Evidence and references</summary>
          <Details
            items={{
              entry: row.id,
              event: row.eventId,
              template: row.template,
              schedule: row.schedule,
              approval: row.approval,
              policyVersion: row.policyVersion,
              sourceFingerprint: row.sourceSha256,
              reversedBy: row.reversedBy,
            }}
          />
        </details>
      </div>
    </details>
  );
}
function Register({ row, start, search }: { row: BookRegisterRow; start: Start; search: Search }) {
  const asset = row.assetType === 'fixed_asset';
  return (
    <details className={s.event}>
      <summary>
        <span>
          <strong>{row.label}</strong>
          <small>
            {asset ? 'Equipment' : 'Prepaid cost'} ·{' '}
            {row.disposedOn ? 'Disposed ' + row.disposedOn : 'Acquired ' + row.acquiredOn}
          </small>
        </span>
        <b>{money(row.carryingCents)}</b>
      </summary>
      <div className={s.stack}>
        <Details
          items={{
            costCents: row.basisCents,
            recognizedCents: row.recognizedCents,
            carryingValueCents: row.carryingCents,
            recoverableTaxCents: row.recoverableTaxCents,
            residualCents: row.residualCents,
            placedInServiceOn: row.placedInServiceOn,
            method: row.method,
            usefulLifeMonths: row.usefulLifeMonths,
            benefitStartsOn: row.benefitStartsOn,
            benefitThroughOn: row.benefitThroughOn,
            lastEntry: row.lastOn,
            source: row.origin,
            reference: row.id,
          }}
        />
        <div className={s.row}>
          {!row.disposedOn && BigInt(row.availableCents) > BigInt(row.residualCents ?? '0') && (
            <button
              type="button"
              onClick={() => start({ kind: asset ? 'depreciation' : 'release', register: row })}
            >
              {asset ? 'Record depreciation' : 'Recognize benefit'}
            </button>
          )}
          {asset && !row.disposedOn && row.basisCents !== '0' && (
            <button
              type="button"
              className="secondary"
              onClick={() => start({ kind: 'disposal', register: row })}
            >
              Dispose of equipment
            </button>
          )}
          {row.refundableCents !== '0' && (
            <button
              type="button"
              className="secondary"
              onClick={() => start({ kind: 'supplier_credit', register: row })}
            >
              Apply supplier credit
            </button>
          )}
          <button type="button" className="secondary" onClick={() => search('history', row.id)}>
            Find book entries
          </button>
        </div>
      </div>
    </details>
  );
}
function Variance({
  row,
  section,
  start,
  search,
}: {
  row: BookChoice;
  section: Section;
  start: Start;
  search: Search;
}) {
  const over = section === 'overages';
  return (
    <div className={s.stack}>
      <div className={s.between}>
        <strong>{row.label}</strong>
        <b>{money(row.capacityCents!)}</b>
      </div>
      <small>
        Counted {row.effectiveOn} · {row.id}
      </small>
      <div className={s.row}>
        <button
          type="button"
          onClick={() => start({ kind: over ? 'verify_gain' : 'verify_loss', initialId: row.id })}
        >
          {over ? 'Verify gain' : 'Verify loss'}
        </button>
        <button
          type="button"
          className="secondary"
          onClick={() => start({ kind: over ? 'return_cash' : 'recover_cash', initialId: row.id })}
        >
          {over ? 'Return cash' : 'Recover cash'}
        </button>
        <button type="button" className="secondary" onClick={() => search('history', row.id)}>
          Review record
        </button>
      </div>
    </div>
  );
}
const empty: Record<Section, string> = {
  history: 'No reviewed entries yet. New entries will appear here after posting.',
  register: 'No equipment or prepaid costs have been recorded.',
  overages: 'No excess cash is under investigation.',
  shortages: 'No shortages are under investigation.',
};
export function Records({ page, start, search }: { page: Directory; start: Start; search: Search }) {
  const { section, filter, offset } = page.request;
  return (
    <section className={s.stack}>
      <div className={s.modes} role="group" aria-label="Reviewed records">
        {(Object.keys(sections) as Section[]).map((key) => (
          <button
            type="button"
            className="secondary"
            aria-pressed={section === key}
            key={key}
            onClick={() => search(key)}
          >
            {sections[key]}
          </button>
        ))}
      </div>
      <div className={s.sheet}>
        <div className={s.between}>
          <h2>{sections[section]}</h2>
          <form
            className={s.search}
            key={section + filter}
            onSubmit={(e) => {
              e.preventDefault();
              search(section, String(new FormData(e.currentTarget).get('filter') || '').trim());
            }}
          >
            <input
              name="filter"
              aria-label={'Search ' + sections[section].toLowerCase()}
              type="search"
              maxLength={160}
              defaultValue={filter}
              placeholder="Name or reference"
            />
            <button type="submit" className="secondary">
              Find
            </button>
            {filter && (
              <button type="button" className="secondary" onClick={() => search(section)}>
                Clear
              </button>
            )}
          </form>
        </div>
        {section === 'register' && page.rows.length > 0 && (
          <small>Carrying amounts include all posted activity through {page.businessOn}.</small>
        )}
        {!page.rows.length ? (
          <p role="status">
            {filter
              ? 'No matches. Check the reference or clear your search.'
              : offset > 0
                ? 'The list has changed. Go back to the previous page.'
                : empty[section]}
          </p>
        ) : (
          <div className={s.records}>
            {page.rows.map((row) =>
              'sourceSha256' in row ? (
                <History key={row.id} row={row} start={start} />
              ) : 'assetType' in row ? (
                <Register row={row} key={row.id} start={start} search={search} />
              ) : (
                <Variance key={row.id} row={row} section={section} start={start} search={search} />
              ),
            )}
          </div>
        )}
        {(offset > 0 || page.total > 25) && (
          <div className={s.between}>
            <button
              className="secondary"
              type="button"
              disabled={!offset}
              onClick={() => search(section, filter, offset - 25)}
            >
              Previous
            </button>
            <small>
              {page.rows.length ? offset + 1 + '–' + (offset + page.rows.length) + ' of ' : ''}
              {page.total}
            </small>
            <button
              className="secondary"
              type="button"
              disabled={offset + 25 >= page.total}
              onClick={() => search(section, filter, offset + 25)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
