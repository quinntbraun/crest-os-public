'use client';

import { useMemo, useRef, useState } from 'react';
import { financeAccounts, type FinanceAccountContext } from '../../client/finance-accounts';
import { authentication } from '../../client/authentication';
import { expenseDollars } from '../../bookkeeping/expenses/expense-contract';
import { selectOwnerCustodySources } from '../../bookkeeping/owner-fee-custody-selection';
import { parseOwnerPersonalFundingFields } from '../../bookkeeping/owner-personal-funding-contract';
import { quoteDollarsInput } from '../../commercial/quote-pricing';
import { fingerprint } from '../settings/accounts/clearing/drafts';

type Funds = Awaited<ReturnType<typeof financeAccounts.ownerMoneyDirectory>>['rows'];
type Setup = Awaited<ReturnType<typeof financeAccounts.ownerMoneyActionOptions>>;
export type OwnerPaymentOptions = { setup: Setup; funds: Funds };
export type OwnerPaymentApproval = {
  selectedSlices: ReturnType<typeof selectOwnerCustodySources>;
  personalFunding?: ReturnType<typeof parseOwnerPersonalFundingFields>;
};

export async function loadOwnerPaymentOptions(
  context: FinanceAccountContext,
  date: string,
  signal: AbortSignal,
): Promise<OwnerPaymentOptions> {
  const proof = await authentication.session(signal);
  const setup = await financeAccounts.ownerMoneyActionOptions(context, date, signal, proof);
  if (setup.actualOn !== date || setup.period?.state !== 'open') throw Error('OWNER_EXPENSE_PERIOD_REQUIRED');
  const funds: Funds[number][] = [];
  const seen = new Set<string>();
  if (setup.channels.length) {
    let afterId: string | null = null;
    do {
      const page = await financeAccounts.ownerMoneyDirectory(
        context,
        { actualOn: date, kind: 'custody', afterId },
        signal,
        proof,
      );
      signal.throwIfAborted();
      for (const row of page.rows) {
        if (seen.has(row.id)) throw Error('OWNER_EXPENSE_RELOAD_REQUIRED');
        seen.add(row.id);
        if (row.availableCents !== '0') funds.push(row);
      }
      if (page.nextCursor && !page.rows.length) throw Error('OWNER_EXPENSE_RELOAD_REQUIRED');
      afterId = page.nextCursor;
    } while (afterId !== null);
  }
  return { setup, funds };
}

const money = (cents: string) => '$' + expenseDollars(cents);
type Channel = Setup['channels'][number];

function split(gross: string, held: string, channel: Channel, funds: Funds) {
  if (!held.trim()) return null;
  try {
    const custody = quoteDollarsInput(held);
    const remaining = BigInt(gross) - BigInt(custody);
    if (remaining < 0n) return null;
    return {
      custody,
      personal: remaining.toString(),
      selectedSlices: selectOwnerCustodySources(funds, channel, custody),
    };
  } catch {
    return null;
  }
}

export function OwnerPayment({
  options: { setup, funds },
  channel,
  gross,
  approval,
  approve,
}: {
  options: OwnerPaymentOptions;
  channel: Channel;
  gross: string;
  approval: OwnerPaymentApproval | null;
  approve: (value: OwnerPaymentApproval | null) => void;
}) {
  const [held, setHeld] = useState('');
  const [kind, setKind] = useState('');
  const [reason, setReason] = useState('');
  const [fileMessage, setFileMessage] = useState('');
  const [evidence, setEvidence] = useState<{ sha256: string; reference: string } | null>(null);
  const serial = useRef(0);
  const available = useMemo(
    () =>
      funds
        .filter((item) => item.channelId === channel.id && item.ownerId === channel.ownerId)
        .reduce((sum, item) => sum + BigInt(item.availableCents), 0n)
        .toString(),
    [funds, channel],
  );
  const plan = useMemo(() => split(gross, held, channel, funds), [gross, held, channel, funds]);
  const mappingId =
    kind === 'reimbursement_due'
      ? setup.payableMappingId
      : kind === 'contribution'
        ? setup.contributionMappingId
        : null;
  const personal = plan && plan.personal !== '0';
  function changeAmount(value: string) {
    approve(null);
    setHeld(value);
    setKind('');
    setReason('');
    setEvidence(null);
    setFileMessage('');
    serial.current++;
  }
  async function identify(file?: File) {
    const version = ++serial.current;
    approve(null);
    setEvidence(null);
    setFileMessage('');
    if (!file) return;
    setFileMessage('Checking the document…');
    try {
      const sha256 = await fingerprint(file);
      if (serial.current !== version || document.visibilityState === 'hidden') return;
      setEvidence({ reference: file.name, sha256 });
      setFileMessage('Fingerprint recorded locally. Keep the original file.');
    } catch {
      if (serial.current === version) setFileMessage('Choose a readable document up to 12 MB.');
    }
  }
  function accept(checked: boolean) {
    if (!checked || !plan) {
      approve(null);
      return;
    }
    try {
      const { selectedSlices } = plan;
      approve(
        personal
          ? {
              selectedSlices,
              personalFunding: parseOwnerPersonalFundingFields({
                kind,
                mappingId,
                cents: plan.personal,
                confirmed: true,
                evidence,
                reason: reason.trim(),
              }),
            }
          : { selectedSlices },
      );
    } catch {
      approve(null);
      setFileMessage('Review the funding decision, reason and evidence.');
    }
  }
  return (
    <fieldset className="expense-posting-evidence">
      <legend>Money you hold</legend>
      <p>
        {money(available)} in business funds is available for this date. Enter zero if you paid entirely with
        your own money.
      </p>
      <label>
        Business funds used (USD)
        <input inputMode="decimal" required value={held} onChange={(e) => changeAmount(e.target.value)} />
      </label>
      {held && !plan && (
        <p role="alert">Enter an amount within both the expense total and the available business funds.</p>
      )}
      {plan && (
        <>
          <dl className="expense-posting-facts">
            <div>
              <dt>Business funds</dt>
              <dd>{money(plan.custody)}</dd>
            </div>
            <div>
              <dt>Personal funds</dt>
              <dd>{money(plan.personal)}</dd>
            </div>
          </dl>
          {!!plan.selectedSlices.length && (
            <details>
              <summary>Review business funds used ({plan.selectedSlices.length})</summary>
              <ul>
                {plan.selectedSlices.map((slice) => (
                  <li key={slice.lotId + ':' + slice.offsetCents}>
                    {money(slice.cents)} from lot {slice.lotId} starting at cent {slice.offsetCents}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {personal && (
            <>
              <label>
                How should Crest record your {money(plan.personal)}?
                <select
                  required
                  value={kind}
                  onChange={(e) => {
                    approve(null);
                    setKind(e.target.value);
                  }}
                >
                  <option value="">Choose how to record it</option>
                  <option value="contribution" disabled={!setup.contributionMappingId}>
                    My contribution to Crest
                  </option>
                  <option value="reimbursement_due" disabled={!setup.payableMappingId}>
                    Crest owes me reimbursement
                  </option>
                </select>
              </label>
              {(!setup.contributionMappingId || !setup.payableMappingId) && (
                <p>
                  Review unavailable accounts in <a href="/settings/accounts">Accounting</a>.
                </p>
              )}
              <label>
                Why did you choose this treatment?
                <input
                  required
                  maxLength={1000}
                  value={reason}
                  onChange={(e) => {
                    approve(null);
                    setReason(e.target.value);
                  }}
                />
              </label>
              <label>
                Personal payment evidence
                <input key={held} type="file" required onChange={(e) => void identify(e.target.files?.[0])} />
              </label>
              <p role="status">
                {fileMessage ||
                  'Choose a receipt or statement up to 12 MB. Only its name and digital fingerprint will be saved.'}
              </p>
            </>
          )}
          <label className="expense-funding-confirm">
            <input
              type="checkbox"
              required
              checked={!!approval}
              disabled={!!personal && (!evidence || !mappingId || !reason.trim())}
              onChange={(e) => accept(e.target.checked)}
            />
            I verified the business funds used{personal ? ' and how Crest should record my share' : ''}.
          </label>
        </>
      )}
    </fieldset>
  );
}
