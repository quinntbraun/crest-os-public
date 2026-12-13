import { parseBookInput, type BookKind } from '../../../../bookkeeping/reviewed-book-input';
import type { BookHistoryRow, BookRegisterRow } from '../../../../bookkeeping/reviewed-book-read';
import type { FinanceAccountContext } from '../../../../client/finance-accounts';
import { dollars, value, readEvidence } from '../opening-worksheet-fields';

export type BookSession = { context: FinanceAccountContext; today: string };
export type Entry = {
  kind: BookKind;
  register?: BookRegisterRow;
  original?: BookHistoryRow;
  initialId?: string;
  initialOn?: string;
};
export const entryGroups: { title: string; choices: BookKind[] }[] = [
  {
    title: 'Purchases and bills',
    choices: [
      'split_purchase',
      'owner_purchase',
      'owner_ap_payment',
      'reduce_supplier_bill',
      'claim_settlement',
      'reclassify',
    ],
  },
  {
    title: 'Money and taxes',
    choices: ['owner_deposit', 'owner_draw', 'borrow', 'debt_payment', 'tax_remittance', 'other_income'],
  },
  {
    title: 'Equipment and prepayments',
    choices: [
      'asset_purchase',
      'capitalize',
      'prepayment',
      'depreciation',
      'release',
      'disposal',
      'supplier_credit',
    ],
  },
  {
    title: 'Physical cash',
    choices: [
      'cash_gain',
      'cash_loss',
      'excess_count',
      'short_count',
      'verify_gain',
      'verify_loss',
      'return_cash',
      'recover_cash',
    ],
  },
  { title: 'Prior equity', choices: ['prior_charge', 'prior_relief'] },
];
export const hasMovement = new Set<BookKind>([
  'split_purchase',
  'claim_settlement',
  'owner_deposit',
  'owner_draw',
  'asset_purchase',
  'prepayment',
  'cash_gain',
  'cash_loss',
  'short_count',
  'excess_count',
  'return_cash',
  'recover_cash',
  'tax_remittance',
  'other_income',
  'borrow',
  'debt_payment',
]);
export const cashOnly = new Set<BookKind>([
  'cash_gain',
  'cash_loss',
  'short_count',
  'excess_count',
  'return_cash',
  'recover_cash',
]);
export const amountLabel: Partial<Record<BookKind, string>> = {
  owner_purchase: 'Business share including tax',
  split_purchase: 'Full receipt amount',
  debt_payment: 'Amount paid including interest',
  disposal: 'Book cost to remove',
  supplier_credit: 'Net supplier credit',
  asset_purchase: 'Full purchase price',
  prepayment: 'Paid in advance',
  cash_gain: 'Overage',
  cash_loss: 'Shortage',
  short_count: 'Shortage',
  excess_count: 'Overage',
};
export const guides: Partial<Record<BookKind, string>> = {
  prior_charge:
    'Use a signed adviser schedule for a historical noncash correction. This adds expense and credits prior equity (3300).',
  prior_relief:
    'Use a signed adviser schedule for a historical noncash correction. This reduces expense and debits prior equity (3300).',
  prior_reversal:
    'Reverse the original expense and prior equity lines on the approved date. The earlier entry stays in History.',
  recognition_reversal:
    'Reverse the full original amount and release its covered dates for a corrected entry.',
  reclassify: 'Select a remaining business cost and the category it belongs in. The payment stays unchanged.',
  split_purchase:
    'Choose a saved purchase with the same payment and expense date. Use personal draw for the nonbusiness share.',
  owner_purchase: 'Record the business portion paid personally. Keep the private share outside the ledger.',
  owner_ap_payment: 'Settle an existing supplier bill from personal funds. This reduces the bill once.',
  reduce_supplier_bill:
    'Use an unconditional supplier credit against a matching open bill. Use Deposits and settlements for a cash refund.',
  claim_settlement:
    'Record cash received against an established supplier or equipment sale claim. Choose Deposits and settlements for money already in suspense.',
  asset_purchase:
    'Use the approved business basis for equipment paid on the acquisition date. Keep loans and recoverable tax separate.',
  capitalize: 'Move remaining cost from a posted expense to equipment. No second payment will be recorded.',
  prepayment:
    'Record money paid before receiving the benefit. Use the register to recognize each approved interval.',
  release: 'Use one reviewed period of benefit. The remaining prepayment stays on the balance sheet.',
  depreciation: 'Use the adviser’s calculation for this period. No future entries are scheduled.',
  supplier_credit:
    'Enter the approved changes for this asset or prepaid cost. Only an unconditional claim creates a receivable.',
  disposal:
    'Remove the full remaining cost and accumulated depreciation. Crest calculates the gain or loss after output tax.',
  debt_payment: 'Separate interest from principal. Record fees separately.',
  tax_remittance:
    'Use a verified payment, jurisdiction and covered period. This records a payment without filing a return.',
  other_income:
    'Only for verified non-service income. Use an invoice or receipt for customer payments and tips.',
};
const formatter = new Intl.NumberFormat('en-US');
export function money(cents: string) {
  const [units, fraction] = dollars(cents).replace('-', '').split('.');
  return (cents.startsWith('-') ? '−' : '') + '$' + formatter.format(BigInt(units!)) + '.' + fraction;
}
export function toCents(text: string) {
  const match = /^([0-9]{1,17})(?:\.([0-9]{1,2}))?$/.exec(text);
  if (!match) throw Error('BOOK_AMOUNT');
  return (BigInt(match[1]!) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'))).toString();
}
export function formInput({ kind, original }: Entry, data: FormData) {
  const field = (key: string) => value(data, key);
  const amount = (key: string) => toCents(field(key));
  const yes = (key: string) => field(key) === 'on';
  const evidence = (key: string) =>
    yes(key + '-same') ? readEvidence(data, 'schedule') : readEvidence(data, key);
  const transfer = () => ({
    idNamespace: field('namespace'),
    externalId: field('externalId'),
    rawReference: field('reference'),
    confirmed: yes('confirmed'),
  });
  const movement = () => ({ money: { ...transfer(), channelId: field('channelId') } });
  const interval = () => ({ startsOn: field('startsOn'), throughOn: field('throughOn') });
  const tax = () => ({
    taxCents: amount('tax'),
    taxTreatment: field('treatment'),
    taxReview: evidence('tax'),
  });
  const policy = () => ({
    placedInServiceOn: field('inService') || null,
    residualCents: field('residual') ? amount('residual') : null,
    method: field('method') || null,
    usefulLifeMonths: field('life') || null,
  });
  const equipment = () => ({
    subjectId: field('subjectId'),
    label: field('label'),
    category: field('category'),
    vendor: field('vendor'),
    ownershipEvidence: evidence('ownership'),
    businessUseEvidence: evidence('use'),
  });
  const detail = (): Record<string, unknown> => {
    switch (kind) {
      case 'split_purchase': {
        const parts = data
          .getAll('partCategory')
          .map((id, i) => ({
            mappingId: String(id),
            cents: amount('part' + i),
            taxCents: amount('partTax' + i),
          }));
        const taxCents = amount('tax');
        return {
          ...movement(),
          revision: field('revision'),
          parts,
          personalCents: amount('personal'),
          personalTaxCents: amount('personalTax'),
          taxCents,
          taxTreatment: taxCents === '0' ? 'none' : 'verified_nonrecoverable',
          receiptId: field('receipt') || null,
          missingReceiptReason: field('missing') || null,
          unknownVendorReason: field('unknown') || null,
        };
      }
      case 'owner_ap_payment':
      case 'owner_purchase': {
        const base = { payment: transfer(), funding: field('funding') };
        return kind === 'owner_ap_payment'
          ? base
          : {
              ...base,
              ...tax(),
              grossCents: amount('gross'),
              excludedCents: amount('personal'),
              vendor: field('vendor'),
              description: field('purchase'),
              mappingId: field('mappingId'),
            };
      }
      case 'reduce_supplier_bill':
        return { creditReference: field('claim'), unconditional: yes('claimApproved') };
      case 'claim_settlement':
      case 'owner_deposit':
        return movement();
      case 'owner_draw':
        return { ...movement(), ownerApproved: yes('ownerApproved') };
      case 'borrow':
        return { ...movement(), lender: field('lender'), agreementReference: field('agreement') };
      case 'debt_payment':
        return { ...movement(), principalCents: amount('principal'), interestCents: amount('interest') };
      case 'tax_remittance':
        return { ...movement(), ...interval(), filingReference: field('filing') };
      case 'other_income':
        return { ...movement(), classification: field('income') };
      case 'cash_gain':
      case 'cash_loss':
        return {
          ...movement(),
          countedCents: amount('count'),
          cause: field('cause'),
          verified: yes('causeVerified'),
        };
      case 'short_count':
      case 'excess_count':
        return {
          ...movement(),
          countedCents: amount('count'),
          investigation: field('investigation'),
          dueOn: field('dueOn'),
        };
      case 'verify_gain':
      case 'verify_loss':
        return { cause: field('cause'), claimsExcluded: yes('causeVerified') };
      case 'return_cash':
      case 'recover_cash':
        return { ...movement(), counterparty: field('counterparty') };
      case 'asset_purchase':
        return { ...movement(), ...equipment(), ...policy(), ...tax() };
      case 'capitalize':
        return { ...equipment(), ...policy() };
      case 'prepayment':
        return {
          ...movement(),
          ...equipment(),
          ...tax(),
          benefitStartsOn: field('start'),
          benefitThroughOn: field('end'),
        };
      case 'depreciation':
        return { ...interval(), ...policy() };
      case 'release':
        return { ...interval(), mappingId: field('mappingId') };
      case 'disposal':
        return {
          grossCents: amount('gross'),
          taxCents: amount('tax'),
          taxMappingId: field('taxMappingId') || null,
          taxReview: evidence('tax'),
          settlement: field('settlement'),
          money: field('settlement') === 'received' ? movement().money : null,
          counterparty: field('counterparty'),
          claimReference: field('claim') || null,
        };
      case 'supplier_credit':
        return {
          basisReductionCents: amount('basis'),
          accumulatedReductionCents: amount('accumulated'),
          recoveryCents: amount('recovery'),
          recoveryMappingId: field('recoveryMappingId') || null,
          taxReductionCents: amount('tax'),
          supplier: field('vendor'),
          claimReference: field('claim'),
          unconditional: yes('claimApproved'),
          taxReview: evidence('tax'),
        };
      case 'prior_charge':
      case 'prior_relief':
      case 'reclassify':
      case 'prior_reversal':
      case 'recognition_reversal':
        return {};
    }
  };
  return parseBookInput({
    kind,
    cents: amount('amount'),
    effectiveOn: field('effectiveOn'),
    targetId: field('targetId') || null,
    costLineId: field('costLineId') || null,
    reversesId: original?.id ?? null,
    detail: detail(),
    schedule: evidence('schedule'),
    approval: evidence('approval'),
    policyVersion: field('policyVersion'),
    itemReference: field('itemReference'),
    reason: field('reason'),
  });
}
