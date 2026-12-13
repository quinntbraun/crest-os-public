import { useState } from 'react';
import type { BookChoice } from '../../../../bookkeeping/reviewed-book-read';
import { dollars } from '../opening-worksheet-fields';
import { Cash, Choice, Field, Select, type PickScope } from './controls';
import { money, toCents } from './entry';
import s from './books.module.css';

function Receipt({ draft }: { draft: BookChoice }) {
  const options = draft.receipts ?? [];
  const [receipt, setReceipt] = useState(options.length ? '' : 'missing');
  return (
    <>
      <div className={s.grid}>
        {options.length > 0 && (
          <Select
            name="receiptChoice"
            label="Validated receipt"
            items={{
              ...Object.fromEntries(
                options.map((id, i) => [id, 'Receipt ' + (i + 1) + ' · ' + id.slice(0, 8)]),
              ),
              missing: 'No usable receipt',
            }}
            onChange={setReceipt}
          />
        )}
        {receipt === 'missing' ? (
          <Field name="missing" label="Why is the receipt missing?" limit={1000} />
        ) : (
          <input type="hidden" name="receipt" value={receipt} />
        )}
        {!draft.vendor && <Field name="unknown" label="Why is the vendor unknown?" limit={1000} />}
      </div>
      {receipt && receipt !== 'missing' && <small>Receipt {receipt}</small>}
    </>
  );
}

type Part = { key: number; cost: string; tax: string };
const newPart = (key: number): Part => ({ key, cost: '', tax: '0.00' });
function balance(parts: Part[], total: string, tax: string) {
  try {
    const cost = parts.reduce((n, p) => n - BigInt(toCents(p.cost || '0')), BigInt(total));
    const remainingTax = parts.reduce(
      (n, p) => n - BigInt(toCents(p.tax || '0')),
      BigInt(toCents(tax || '0')),
    );
    const format = (n: bigint) => money(String(n < 0n ? -n : n)) + (n < 0n ? ' over' : ' left');
    return cost === 0n && remainingTax === 0n
      ? 'Amounts and tax match the receipt.'
      : format(cost) + ' to allocate · ' + format(remainingTax) + ' in tax';
  } catch {
    return 'Enter amounts with up to two decimal places.';
  }
}
function Allocation({ scope, draft }: { scope: PickScope; draft: BookChoice }) {
  const [parts, setParts] = useState([newPart(1)]);
  const [personal, setPersonal] = useState({ ...newPart(0), cost: '0.00' });
  const [tax, setTax] = useState('0.00');
  const gross = draft.capacityCents;
  if (!draft.mappingId || !gross)
    return (
      <p role="alert">
        Check the purchase amount and approve the original category mapping for this date in Accounting.
      </p>
    );
  const update = (key: number, value: Partial<Part>) =>
    setParts((current) => current.map((p) => (p.key === key ? { ...p, ...value } : p)));
  return (
    <>
      <input type="hidden" name="revision" value={draft.revision} />
      <p>
        {draft.vendor ?? 'Unidentified vendor'} · Revision {draft.revision}
      </p>
      <Receipt draft={draft} />
      <div className={s.grid}>
        <Cash name="amount" label="Paid on receipt" initial={dollars(gross)} readOnly />
        <Cash name="tax" label="Total nonrecoverable tax" initial={tax} onChange={setTax} />
      </div>
      <p>Each share includes its tax. Use one line per category. The personal share posts to owner draw.</p>
      <div className={s.grid}>
        <Cash
          name="personal"
          label="Personal share"
          initial={personal.cost}
          onChange={(cost) => setPersonal({ ...personal, cost })}
        />
        <Cash
          name="personalTax"
          label="Tax on personal share"
          initial={personal.tax}
          onChange={(value) => setPersonal({ ...personal, tax: value })}
        />
      </div>
      {parts.map(({ key, cost, tax: portionTax }, i) => (
        <fieldset className={s.document} key={key}>
          <legend>Business share {i + 1}</legend>
          {i === 0 ? (
            <>
              <input type="hidden" name="partCategory" value={draft.mappingId ?? ''} />
              <p>Original category · {draft.category?.replaceAll('_', ' ')}</p>
            </>
          ) : (
            <Choice
              {...scope}
              name="partCategory"
              label="Category"
              section="categories"
              filter={(x) => x.id !== draft.mappingId}
            />
          )}
          <div className={s.grid}>
            <Cash
              name={'part' + i}
              label="Business share"
              initial={cost}
              onChange={(v) => update(key, { cost: v })}
            />
            <Cash
              name={'partTax' + i}
              label="Tax on this share"
              initial={portionTax}
              onChange={(v) => update(key, { tax: v })}
            />
          </div>
          {i > 0 && (
            <button
              type="button"
              className="secondary"
              onClick={() => setParts(parts.filter((p) => p.key !== key))}
            >
              Remove share {i + 1}
            </button>
          )}
        </fieldset>
      ))}
      <div className={s.row}>
        {parts.length < 40 && (
          <button
            type="button"
            className="secondary"
            onClick={() => setParts([...parts, newPart(parts.at(-1)!.key + 1)])}
          >
            Add another category
          </button>
        )}
        <output>{balance([personal, ...parts], gross, tax)}</output>
      </div>
    </>
  );
}

export function SplitPurchase({ scope, initialId }: { scope: PickScope; initialId: string | undefined }) {
  const [draft, setDraft] = useState<BookChoice | null>(null);
  return (
    <>
      <Choice
        {...scope}
        section="drafts"
        name="targetId"
        label="Unposted purchase on this date"
        {...(initialId ? { initialId } : {})}
        choose={setDraft}
      />
      {draft && <Allocation key={draft.id} scope={scope} draft={draft} />}
    </>
  );
}
