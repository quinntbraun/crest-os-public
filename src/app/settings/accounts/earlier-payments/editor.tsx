import { useState } from 'react';
import { bookDay } from '../../../../bookkeeping/reviewed-book-input';
import { legacyActions, movementDirection, type LegacyAction } from '../../../../bookkeeping/legacy-input';
import { Cash, Confirm, Document, Field, MoneyMovement } from '../books/controls';
import { money, type BookSession } from '../books/entry';
import type { EditorProps } from '../books/reviewed-workspace';
import { Original } from './original';
import { Review } from './review';
import type { Adjustment, Entry, Preview } from './entry';
import s from '../books/books.module.css';
const help: Record<LegacyAction, string> = {
  service_credit:
    'Credit the paid service and record money owed to the customer. Record the payout separately when money leaves the business.',
  charge_failure:
    'Restore an enforceable service balance using the original due date. Record only the amount actually lost.',
  tip_return: 'Record a tip refund that has already left the business.',
  tip_failure: 'Record a failed tip receipt and reduce the tip and its supported tax.',
  tip_to_funds: 'Move the verified portion of the tip to money owed to this customer.',
  payout: 'Record a completed payout from the selected funds.',
  fund_failure: 'Record a loss of money that was being held for this customer.',
  payout_failed: 'Record money returned to the business and restore the customer’s funds.',
  charge_recovery: 'Apply recovered money only to the outstanding charge.',
  fund_recovery:
    'Record recovered money that belongs to the customer. Check amounts already paid on the charge.',
  tip_recovery: 'Restore the original tip and its supported tax from an actual recovery.',
  credit_reversal: 'Reverse only the unused part of the service credit.',
  tip_restoration: 'Restore the unused amount to its original tip and supported tax.',
};
function Fee() {
  const [fee, setFee] = useState(false);
  return (
    <>
      <label className={s.check}>
        <input type="checkbox" name="fee" checked={fee} onChange={(e) => setFee(e.currentTarget.checked)} />
        <span>The provider kept a documented fee from this deposit.</span>
      </label>
      {fee && (
        <fieldset className={s.document}>
          <legend>Withheld provider fee</legend>
          <div className={s.grid}>
            <Cash name="feeAmount" label="Fee withheld" />
            <label>
              Fee reference source
              <input
                name="feeSource"
                required
                maxLength={80}
                pattern="[A-Za-z0-9][A-Za-z0-9_.\x2D]{0,79}"
                autoCapitalize="none"
                spellCheck={false}
              />
            </label>
            <Field name="feeId" label="Fee transaction ID" />
          </div>
          <Document name="feeRecord" title="Provider fee evidence" />
        </fieldset>
      )}
    </>
  );
}
function Change({ entry, date, session }: { entry: Adjustment; date: string; session: BookSession }) {
  const direction = movementDirection(entry.kind);
  return (
    <>
      <p>
        Linked to {entry.reference} · {entry.source.invoice}, {entry.source.line} · {entry.source.description}
      </p>
      <p>{help[entry.kind]}</p>
      {entry.kind === 'charge_failure' && (
        <Confirm name="debt">
          The charge is still enforceable with its original due date of {entry.source.dueOn}.
        </Confirm>
      )}
      <Confirm name="taxVerified">
        I verified the original tax treatment and support for any adjustment.
      </Confirm>
      {direction && (
        <>
          <p>
            {direction === 'in'
              ? 'Money received. Enter the gross amount before any fee.'
              : 'Money paid out or withdrawn. This records an actual movement and does not send money.'}
          </p>
          {bookDay(date) && date >= entry.earliest && date <= session.today ? (
            <MoneyMovement key={date} scope={{ date, session }} />
          ) : (
            <small>Choose an eligible date to see the available accounts.</small>
          )}
          {direction === 'in' && <Fee />}
        </>
      )}
    </>
  );
}
function previousDay(date: string) {
  const day = new Date(date + 'T00:00:00Z');
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}
export function Editor({
  entry,
  session,
  preview,
  prepare,
  edit,
  save,
  cancel,
}: EditorProps<Entry, Preview>) {
  const original = entry.kind === 'register';
  const [date, setDate] = useState(original ? '' : session.today);
  const [discard, setDiscard] = useState(false);
  const through = original ? previousDay(entry.cutoverOn) : session.today;
  return (
    <div className={s.stack}>
      <div className={s.between}>
        <h2>{preview ? 'Review before saving' : legacyActions[entry.kind]}</h2>
        {!discard && (
          <button type="button" className="secondary" onClick={() => setDiscard(true)}>
            Cancel
          </button>
        )}
      </div>
      <p>
        {entry.customer} · Opening {entry.cutoverOn}
      </p>
      {discard && (
        <div className={s.row}>
          <strong>Discard this unsaved entry?</strong>
          <button type="button" className="secondary" onClick={() => setDiscard(false)}>
            Keep working
          </button>
          <button type="button" onClick={cancel}>
            Discard entry
          </button>
        </div>
      )}
      <div hidden={discard || !!preview}>
        <form
          className={s.sheet}
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            prepare(new FormData(e.currentTarget));
          }}
        >
          {original ? (
            <p>
              Keep proof of an earlier payment without changing the ledger. To change a settled amount, open
              the saved receipt from History.
            </p>
          ) : (
            <p>
              Available in the next portion · <strong>{money(entry.limitCents)}</strong>. The review checks
              the selected date and any later activity.
            </p>
          )}
          <div className={s.grid}>
            <label>
              {original ? 'Receipt date' : 'Adjustment date'}
              <input
                name="date"
                type="date"
                required
                min={original ? '1900-01-01' : entry.earliest}
                max={through}
                value={date}
                onChange={(e) => setDate(e.currentTarget.value)}
              />
            </label>
            <Cash name="amount" label={original ? 'Full receipt amount' : 'Gross adjustment amount'} />
            <Field
              name="caseReference"
              label="Case reference"
              hint="Use a unique reference for this entry."
            />
            <Field name="reason" label="Reason for this record" limit={1000} />
          </div>
          {original ? <Original through={through} /> : <Change entry={entry} session={session} date={date} />}
          <p>
            Use the original schedule and approval from your records. A file stays on this device. Only its
            fingerprint and your reference are saved.
          </p>
          <Document name="schedule" title="Supporting schedule" />
          <Document name="approval" title="Owner approval" />
          <Confirm name="verified">I verified the customer, amounts, evidence and approval.</Confirm>
          <button type="submit">{original ? 'Review earlier payment' : 'Review adjustment'}</button>
        </form>
      </div>
      {preview && !discard && <Review data={preview} edit={edit} save={save} />}
    </div>
  );
}
