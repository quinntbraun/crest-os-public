import { checkIdentity } from '../../../bookkeeping/physical-money-input';

export function checkFromForm(data: FormData, paymentId: string, receivedOn: string) {
  const field = (name: string) => String(data.get('check-' + name) ?? '').trim();
  return checkIdentity(paymentId, receivedOn, {
    payer: field('payer'),
    bank: field('bank'),
    number: field('number'),
    datedOn: field('dated'),
    reference: field('reference'),
  });
}

export function CheckReceipt({ on, busy }: { on: string; busy: boolean }) {
  return (
    <fieldset className="direct-receipt-options" disabled={busy}>
      <legend>Check in hand</legend>
      <p className="field-help">
        This can settle an invoice provisionally. Record the deposit separately and match the bank statement.
        Never enter account or routing numbers.
      </p>
      <label>
        Name on check
        <input name="check-payer" autoComplete="off" required maxLength={180} />
      </label>
      <label>
        Issuing bank
        <input name="check-bank" required autoComplete="off" maxLength={180} />
      </label>
      <label>
        Check number
        <input name="check-number" autoComplete="off" required maxLength={40} />
      </label>
      <label>
        Date written
        <input name="check-dated" type="date" min="1900-01-01" max={on} required />
      </label>
      <label>
        Evidence location
        <input
          name="check-reference"
          autoComplete="off"
          required
          maxLength={180}
          placeholder="Envelope or secure filing reference"
        />
      </label>
      <label>
        <input type="checkbox" required /> I have the check and verified its date, payee and amount.
      </label>
    </fieldset>
  );
}
