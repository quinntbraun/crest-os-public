import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { bookkeepingClient } from '../../../../client/owner-bookkeeping';
import type {
  BookChoice,
  BookRow,
  BookPage,
  BookRegisterRow,
  BookSection,
} from '../../../../bookkeeping/reviewed-book-read';
import { fingerprint } from '../clearing/drafts';
import { money, type BookSession } from './entry';
import s from './books.module.css';

export function Field({
  label,
  name,
  hint,
  optional = false,
  initial = '',
  limit = 200,
  readOnly = false,
}: {
  label: string;
  name: string;
  hint?: string;
  optional?: boolean;
  initial?: string;
  limit?: number;
  readOnly?: boolean;
}) {
  return (
    <label>
      {label}
      <input name={name} required={!optional} maxLength={limit} defaultValue={initial} readOnly={readOnly} />
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Day({
  name,
  label,
  initial = '',
  optional = false,
  min = '1900-01-01',
  max = '9999-12-31',
}: {
  name: string;
  label: string;
  initial?: string;
  min?: string;
  max?: string;
  optional?: boolean;
}) {
  return (
    <label>
      {label}
      <input type="date" min={min} max={max} required={!optional} name={name} defaultValue={initial} />
    </label>
  );
}
export function Cash({
  name,
  label,
  initial = '',
  optional = false,
  readOnly = false,
  onChange,
}: {
  name: string;
  label: string;
  initial?: string;
  optional?: boolean;
  readOnly?: boolean;
  onChange?: (x: string) => void;
}) {
  return (
    <label>
      {label}
      <span className={s.cash}>
        <span aria-hidden>$</span>
        <input
          inputMode="decimal"
          name={name}
          required={!optional}
          maxLength={20}
          pattern="[0-9]{1,17}([.][0-9]{1,2})?"
          title="Use dollars and up to two decimal places"
          defaultValue={initial}
          readOnly={readOnly}
          onChange={(e) => onChange?.(e.currentTarget.value)}
        />
      </span>
    </label>
  );
}
export function Confirm({
  name,
  children,
  onChange,
}: {
  name: string;
  children: ReactNode;
  onChange?: (yes: boolean) => void;
}) {
  return (
    <label className={s.check}>
      <input required name={name} type="checkbox" onChange={(e) => onChange?.(e.currentTarget.checked)} />
      <span>{children}</span>
    </label>
  );
}
export function Select({
  name,
  label,
  items,
  onChange,
}: {
  name: string;
  label: string;
  items: Record<string, string>;
  onChange?: (value: string) => void;
}) {
  return (
    <label>
      {label}
      <select name={name} required defaultValue="" onChange={(e) => onChange?.(e.currentTarget.value)}>
        <option value="">Select…</option>
        {Object.entries(items).map(([id, value]) => (
          <option key={id} value={id}>
            {value}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Document({ name, title }: { name: string; title: string }) {
  const [same, setSame] = useState(false);
  const [status, setStatus] = useState('');
  const [digest, setDigest] = useState('');
  const current = useRef(0);
  async function inspect(file: File | undefined) {
    const sequence = ++current.current;
    setDigest('');
    setStatus('');
    if (!file) return;
    setStatus('Checking file…');
    try {
      const result = await fingerprint(file);
      if (sequence !== current.current) return;
      setDigest(result);
      setStatus('Fingerprint ready. Keep the original in your records.');
    } catch {
      if (sequence === current.current) setStatus('Choose a file up to 12 MB or enter its SHA-256.');
    }
  }
  return (
    <fieldset className={s.document}>
      <legend>{title}</legend>
      {name !== 'schedule' && (
        <label className={s.check}>
          <input
            type="checkbox"
            name={name + '-same'}
            checked={same}
            onChange={(e) => setSame(e.currentTarget.checked)}
          />
          <span>The supporting schedule also documents this.</span>
        </label>
      )}
      {!same && (
        <div className={s.grid}>
          <Field
            name={name + '-reference'}
            label="Document reference"
            hint="A title or a location in your records"
          />
          <label>
            Calculate fingerprint
            <input type="file" onChange={(e) => void inspect(e.currentTarget.files?.[0])} />
          </label>
          <label className={s.full}>
            SHA-256
            <input
              name={name + '-sha256'}
              value={digest}
              required
              minLength={64}
              maxLength={64}
              spellCheck={false}
              autoCapitalize="none"
              pattern="[A-Fa-f0-9]{64}"
              onChange={(e) => {
                current.current++;
                setStatus('');
                setDigest(e.currentTarget.value);
              }}
            />
          </label>
          {status && (
            <small className={s.full} role="status">
              {status}
            </small>
          )}
        </div>
      )}
    </fieldset>
  );
}

export function MoneyMovement({
  scope,
  own = false,
  cash = false,
}: {
  scope: PickScope;
  own?: boolean;
  cash?: boolean;
}) {
  return (
    <fieldset className={s.document}>
      <legend>{own ? 'Personal payment' : cash ? 'Physical cash record' : 'Money movement'}</legend>
      {!own && (
        <Choice
          {...scope}
          section="channels"
          name="channelId"
          label={cash ? 'Cash account and balance' : 'Business account'}
          filter={(x) => !cash || x.kind === 'cash'}
        />
      )}
      <p>
        Use a consistent source and the original transaction ID. Leave out card numbers, login details and
        bank credentials.
      </p>
      <div className={s.grid}>
        <label>
          Reference source
          <input
            name="namespace"
            required
            maxLength={80}
            pattern="[A-Za-z0-9][A-Za-z0-9_.\x2D]{0,79}"
            autoCapitalize="none"
            spellCheck={false}
          />
          <small>Use letters, numbers, dots, underscores and hyphens. Start with a letter or number.</small>
        </label>
        <Field name="externalId" label="Transaction or count ID" />
      </div>
      <Field
        name="reference"
        label={cash ? 'Cash log reference' : 'Original payment reference'}
        limit={1000}
      />
      <Confirm name="confirmed">
        I checked the date, amount, direction and reference against the original record.
      </Confirm>
    </fieldset>
  );
}

export type ChoiceSection = Exclude<BookSection, 'history' | 'register'>;
export type PickScope = { session: BookSession; date: string };
type Source<S extends ChoiceSection | 'register'> = PickScope & {
  name: string;
  label: string;
  section: S;
  initialId?: string;
  filter?: (row: BookRow<S>) => boolean;
  choose?: (row: BookRow<S> | null) => void;
};
function caption(row: BookChoice | BookRegisterRow) {
  if ('assetType' in row) return [row.label, money(row.carryingCents), row.startedOn].join(' · ');
  return [
    row.label,
    row.capacityCents !== null ? money(row.capacityCents) : null,
    row.effectiveOn && !row.label.includes(row.effectiveOn) ? row.effectiveOn : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
export function Choice<S extends ChoiceSection | 'register'>({
  session,
  date,
  name,
  label,
  section,
  filter,
  initialId,
  choose,
}: Source<S>) {
  const id = useId();
  const [query, setQuery] = useState({ term: initialId ?? '', offset: 0, revision: 0 });
  const [result, setResult] = useState<{ page: BookPage<S>; date: string; query: typeof query } | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState(choose && section !== 'register' ? '' : (initialId ?? ''));
  const [term, setTerm] = useState(initialId ?? '');
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void bookkeepingClient
      .bookPage(
        session.context,
        { section, effectiveOn: date, offset: query.offset, filter: query.term },
        controller.signal,
      )
      .then((page) => {
        if (!controller.signal.aborted) setResult({ page, date, query });
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [session, section, date, query]);
  const page = result?.date === date && result.query === query ? result.page : null;
  const rows = page?.rows.filter((row) => !filter || filter(row)) ?? [];
  const row = rows.find((x) => x.id === selected);
  const change = (offset: number, search: string) => {
    setSelected('');
    choose?.(null);
    setFailed(false);
    setQuery({ term: search.trim(), offset, revision: query.revision + 1 });
  };
  const match = row ? caption(row) : null;
  return (
    <div className={s.choice}>
      <label htmlFor={id}>{label}</label>
      <select
        name={name}
        id={id}
        required
        value={row?.id ?? ''}
        onChange={(e) => {
          const value = e.currentTarget.value;
          setSelected(value);
          choose?.(rows.find((x) => x.id === value) ?? null);
        }}
      >
        <option value="">
          {failed ? 'Unable to load' : !page ? 'Checking…' : rows.length ? 'Select…' : 'No matching records'}
        </option>
        {rows.map((x) => (
          <option key={x.id} value={x.id}>
            {caption(x)}
          </option>
        ))}
      </select>
      {match && <small>{match}</small>}
      {failed ? (
        <button type="button" className="secondary" onClick={() => change(query.offset, query.term)}>
          Retry {label.toLowerCase()}
        </button>
      ) : (
        <>
          {!!page && !rows.length && !query.term && (
            <small>Check the date and approved setup, or search the source list.</small>
          )}
          {(open || query.term || (page && page.total > 25)) && (
            <div className={s.search}>
              <input
                aria-label={'Find ' + label.toLowerCase()}
                type="search"
                maxLength={160}
                value={term}
                onChange={(e) => setTerm(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    change(0, term);
                  }
                }}
              />
              <button type="button" className="secondary" onClick={() => change(0, term)}>
                Find
              </button>
              {query.term && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setTerm('');
                    change(0, '');
                  }}
                >
                  Clear
                </button>
              )}
            </div>
          )}
          {page && page.total > 25 && (
            <div className={s.row}>
              <button
                type="button"
                className="secondary"
                disabled={query.offset === 0}
                onClick={() => {
                  setOpen(true);
                  change(query.offset - 25, query.term);
                }}
              >
                Previous
              </button>
              <span>
                {query.offset + 1}–{query.offset + page.rows.length} of {page.total}
              </span>
              <button
                type="button"
                className="secondary"
                disabled={query.offset + 25 >= page.total}
                onClick={() => {
                  setOpen(true);
                  change(query.offset + 25, query.term);
                }}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
