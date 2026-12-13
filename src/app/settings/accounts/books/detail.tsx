import { useState } from 'react';
import { costKinds, type BookKind } from '../../../../bookkeeping/reviewed-book-input';
import type { BookRegisterRow } from '../../../../bookkeeping/reviewed-book-read';
import { dollars } from '../opening-worksheet-fields';
import {
  Cash,
  MoneyMovement,
  Choice,
  Confirm,
  Day,
  Document,
  Field,
  Select,
  type PickScope,
} from './controls';
import { amountLabel, cashOnly, hasMovement, money, type Entry } from './entry';
import { SplitPurchase } from './purchase';
import s from './books.module.css';

const personal = (kind: BookKind) => kind === 'owner_purchase' || kind === 'owner_ap_payment';
function Movement({ scope, kind }: { scope: PickScope; kind: BookKind }) {
  return <MoneyMovement scope={scope} own={personal(kind)} cash={cashOnly.has(kind)} />;
}
function VendorCredit() {
  return (
    <>
      <Field name="claim" label="Supplier credit reference" />
      <Confirm name="claimApproved">The supplier confirmed the credit without conditions.</Confirm>
    </>
  );
}
function Tax() {
  return (
    <>
      <div className={s.grid}>
        <Cash name="tax" label="Business purchase tax included" />
        <Select
          name="treatment"
          label="Approved tax treatment"
          items={{ included: 'Included in cost or no tax', recoverable: 'Recoverable purchase tax' }}
        />
      </div>
      <Document name="tax" title="Purchase tax review" />
    </>
  );
}
function Period({ date }: { date: string }) {
  return (
    <div className={s.grid}>
      <Day name="startsOn" label="Period starts" max={date} />
      <Day name="throughOn" label="Period ends" max={date} />
    </div>
  );
}
function OwnerPayment({ scope, kind }: { scope: PickScope; kind: BookKind }) {
  return (
    <>
      <Select
        name="funding"
        label="How did the owner fund this?"
        items={{ contribution: 'Permanent contribution', reimbursement_due: 'Reimbursement owed to owner' }}
      />
      {kind === 'owner_purchase' && (
        <>
          <div className={s.grid}>
            <Cash name="gross" label="Full personal payment" />
            <Cash name="personal" label="Excluded private share" initial="0.00" />
            <Field name="vendor" label="Supplier" />
            <Choice {...scope} section="categories" name="mappingId" label="Expense category" />
          </div>
          <Field name="purchase" label="Business purpose and purchase" limit={500} />
          <Tax />
        </>
      )}
    </>
  );
}
function MoneyDetail({ scope, kind }: { scope: PickScope; kind: BookKind }) {
  switch (kind) {
    case 'owner_draw':
      return <Confirm name="ownerApproved">The owner approved this withdrawal for personal use.</Confirm>;
    case 'reduce_supplier_bill':
      return <VendorCredit />;
    case 'borrow':
      return (
        <div className={s.grid}>
          <Field name="lender" label="Lender" />
          <Field name="agreement" label="Loan agreement reference" />
        </div>
      );
    case 'debt_payment':
      return (
        <div className={s.grid}>
          <Cash name="principal" label="Principal repaid" />
          <Cash name="interest" label="Interest paid" />
        </div>
      );
    case 'tax_remittance':
      return (
        <>
          <Period date={scope.date} />
          <Field name="filing" label="Filing or payment confirmation" />
        </>
      );
    case 'other_income':
      return (
        <Select
          name="income"
          label="Income source"
          items={{
            bank_interest: 'Bank interest',
            documented_non_service: 'Other documented non-service income',
          }}
        />
      );
    case 'return_cash':
    case 'recover_cash':
      return (
        <Field
          name="counterparty"
          label={kind === 'return_cash' ? 'Cash returned to' : 'Cash recovered from'}
        />
      );
    case 'cash_gain':
    case 'cash_loss':
    case 'verify_gain':
    case 'verify_loss':
      return (
        <>
          {(kind === 'cash_gain' || kind === 'cash_loss') && (
            <Cash name="count" label="Actual cash counted" />
          )}
          <Field name="cause" label="Verified cause" limit={500} />
          <Confirm name="causeVerified">
            I verified the cause and ruled out an existing payment, obligation or claim.
          </Confirm>
        </>
      );
    case 'short_count':
    case 'excess_count':
      return (
        <>
          <Cash name="count" label="Actual cash counted" />
          <Field name="investigation" label="What will you investigate?" limit={500} />
          <Day name="dueOn" min={scope.date} label="Review due" />
        </>
      );
    default:
      return null;
  }
}
function Policy({
  register,
  required = false,
  date,
}: {
  register?: BookRegisterRow | null;
  required?: boolean;
  date: string;
}) {
  return (
    <fieldset className={s.document}>
      <legend>Depreciation policy</legend>
      <p>
        {required
          ? 'Use the approved policy and service date. Check the register before continuing.'
          : 'If these details are pending, leave them blank until the first recognition.'}
      </p>
      <div className={s.grid}>
        <Day
          name="inService"
          label="Placed in service"
          optional={!required}
          initial={register?.placedInServiceOn ?? ''}
          max={date}
        />
        <Cash
          name="residual"
          label="Residual value"
          optional={!required}
          initial={dollars(register?.residualCents ?? null)}
        />
        <Field name="method" label="Method" optional={!required} initial={register?.method ?? ''} />
        <label>
          Useful life in months (optional)
          <input
            name="life"
            inputMode="numeric"
            pattern="[1-9][0-9]{0,17}"
            defaultValue={register?.usefulLifeMonths ?? ''}
          />
        </label>
      </div>
    </fieldset>
  );
}
function Acquisition({ kind, date }: { kind: BookKind; date: string }) {
  const [subject] = useState(() => crypto.randomUUID());
  const prepaid = kind === 'prepayment';
  return (
    <>
      <input type="hidden" name="subjectId" value={subject} />
      <Field name="label" label={prepaid ? 'Prepayment name' : 'Equipment name and identifying details'} />
      <div className={s.grid}>
        <Field name="category" label={prepaid ? 'Benefit category' : 'Asset class'} />
        <Field name="vendor" label="Supplier" />
      </div>
      {kind !== 'capitalize' && <Tax />}
      {prepaid ? (
        <div className={s.grid}>
          <Day name="start" label="Benefit begins" min={date} />
          <Day name="end" label="Benefit ends" min={date} />
        </div>
      ) : (
        <Policy date={date} />
      )}
      <Document name="ownership" title={prepaid ? 'Benefit entitlement' : 'Ownership evidence'} />
      <Document name="use" title="Business use" />
    </>
  );
}
const positive = (value: string) => /^[0-9]+(?:\.[0-9]{1,2})?$/.test(value) && /[1-9]/.test(value);
function Disposal({ scope }: { scope: PickScope }) {
  const [method, setMethod] = useState('');
  const [tax, setTax] = useState('');
  return (
    <>
      <Select
        name="settlement"
        label="How were the proceeds settled?"
        items={{
          received: 'Received in full',
          claim: 'Unconditional claim for the full amount',
          none: 'No proceeds',
        }}
        onChange={setMethod}
      />
      <Field name="counterparty" label="Buyer, recipient or disposal record" />
      {method === 'claim' && <Field name="claim" label="Claim reference" />}
      {method === 'none' ? (
        <>
          <input type="hidden" name="gross" value="0" />
          <input type="hidden" name="tax" value="0" />
        </>
      ) : (
        <>
          <div className={s.grid}>
            <Cash name="gross" label="Gross proceeds including tax" />
            <Cash name="tax" label="Output tax" onChange={setTax} />
          </div>
          {positive(tax) && (
            <Choice {...scope} section="taxes" name="taxMappingId" label="Output tax jurisdiction" />
          )}
        </>
      )}
      <Document name="tax" title="Disposal tax review" />
      {method === 'received' && <Movement scope={scope} kind="disposal" />}
    </>
  );
}
function SupplierCredit({ scope }: { scope: PickScope }) {
  const [recovery, setRecovery] = useState('');
  return (
    <>
      <Field name="vendor" label="Supplier" />
      <p>
        Cost, tax and expense recovery together must equal the supplier credit plus any reduction of
        accumulated depreciation.
      </p>
      <div className={s.grid}>
        <Cash name="basis" label="Cost reduction" />
        <Cash name="accumulated" label="Accumulated depreciation reduction" initial="0.00" />
        <Cash name="recovery" label="Expense recovery" initial="0.00" onChange={setRecovery} />
        <Cash name="tax" label="Recoverable tax reduction" initial="0.00" />
      </div>
      {positive(recovery) && (
        <Choice {...scope} section="recovery" name="recoveryMappingId" label="Recovery category" />
      )}
      <VendorCredit />
      <Document name="tax" title="Supplier credit tax review" />
    </>
  );
}

function RegisterAction({ entry, scope }: { entry: Entry; scope: PickScope }) {
  const [source, select] = useState<BookRegisterRow | null>(entry.register ?? null);
  const { kind } = entry;
  const fixed = kind === 'disposal' || kind === 'depreciation';
  return (
    <>
      <Choice
        {...scope}
        section="register"
        name="targetId"
        label={fixed ? 'Equipment' : kind === 'release' ? 'Prepayment' : 'Equipment or prepaid cost'}
        {...(entry.register ? { initialId: entry.register.id } : {})}
        choose={select}
        filter={(x) =>
          kind === 'supplier_credit' || (!x.disposedOn && x.assetType === (fixed ? 'fixed_asset' : 'prepaid'))
        }
      />
      {source && (
        <div key={source.id} className={s.stack}>
          <p>
            {source.label} · {money(source.basisCents)} cost · {money(source.recognizedCents)} recognized
            {source.disposedOn && ' · Disposed ' + source.disposedOn}
          </p>
          {source.benefitStartsOn && (
            <p>
              Benefit from {source.benefitStartsOn} through {source.benefitThroughOn}
            </p>
          )}
          <Cash
            name="amount"
            label={amountLabel[kind] ?? 'Amount to recognize'}
            {...(kind === 'disposal' ? { initial: dollars(source.basisCents), readOnly: true } : {})}
          />
          {(kind === 'depreciation' || kind === 'release') && <Period date={scope.date} />}
          {kind === 'depreciation' && <Policy register={source} required date={scope.date} />}
          {kind === 'release' && (
            <Choice {...scope} name="mappingId" label="Expense category" section="categories" />
          )}
          {kind === 'disposal' && <Disposal scope={scope} />}
          {kind === 'supplier_credit' && <SupplierCredit scope={scope} />}
        </div>
      )}
    </>
  );
}
function Targets({
  scope,
  kind,
  initialId,
}: {
  scope: PickScope;
  kind: BookKind;
  initialId: string | undefined;
}) {
  const target = { ...scope, name: 'targetId', ...(initialId ? { initialId } : {}) };
  switch (kind) {
    case 'debt_payment':
      return <Choice {...target} section="debts" label="Outstanding loan" />;
    case 'tax_remittance':
      return <Choice {...target} section="taxes" label="Jurisdiction and amount due" />;
    case 'claim_settlement':
      return <Choice {...target} section="claims" label="Outstanding claim" />;
    case 'prior_charge':
    case 'prior_relief':
      return <Choice {...target} section="expenses" label="Expense account" />;
    case 'reclassify':
      return <Choice {...target} section="categories" label="Corrected category" />;
    case 'owner_ap_payment':
    case 'reduce_supplier_bill':
      return <Choice {...target} section="bills" label="Unpaid supplier bill" />;
    case 'verify_gain':
    case 'return_cash':
      return <Choice {...target} section="overages" label="Excess cash investigation" />;
    case 'verify_loss':
    case 'recover_cash':
      return <Choice {...target} section="shortages" label="Shortage investigation" />;
    default:
      return null;
  }
}

export function Detail({ entry, scope }: { entry: Entry; scope: PickScope }) {
  const { kind, original } = entry;
  if (original)
    return (
      <>
        <p>
          {original.label} · {original.effectiveOn}
        </p>
        {kind === 'recognition_reversal' && (
          <input type="hidden" name="targetId" value={String(original.source?.id ?? '')} />
        )}
        <Cash name="amount" label="Amount to reverse" initial={dollars(original.cents)} readOnly />
      </>
    );
  if (['disposal', 'release', 'depreciation', 'supplier_credit'].includes(kind))
    return <RegisterAction entry={entry} scope={scope} />;
  return (
    <>
      {kind === 'split_purchase' ? (
        <SplitPurchase scope={scope} initialId={entry.initialId} />
      ) : (
        <>
          <Targets scope={scope} kind={kind} initialId={entry.initialId} />
          {costKinds.includes(kind) && (
            <Choice
              {...scope}
              name="costLineId"
              section="costs"
              label={
                kind === 'reduce_supplier_bill'
                  ? 'Matching cost on this bill'
                  : 'Original cost and remaining amount'
              }
            />
          )}
          <Cash name="amount" label={amountLabel[kind] ?? 'Amount'} />
        </>
      )}
      {personal(kind) && <OwnerPayment scope={scope} kind={kind} />}
      {['capitalize', 'prepayment', 'asset_purchase'].includes(kind) && (
        <Acquisition kind={kind} date={scope.date} />
      )}
      <MoneyDetail scope={scope} kind={kind} />
      {(hasMovement.has(kind) || personal(kind)) && <Movement scope={scope} kind={kind} />}
    </>
  );
}
