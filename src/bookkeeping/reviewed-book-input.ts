import {
  customerDate,
  customerUuid as uuid,
  exactCustomerObject as exact,
} from '../customer/customer-contract.ts';
import { financeAccountReviewReason as readable } from './finance-account-contract.ts';
import { isFinanceCents as cents } from './finance-inclusive-charge.ts';

// The same closed vocabulary powers selection, preview and retained receipts.
export const bookKinds = {
  split_purchase: 'Split a paid purchase',
  owner_purchase: 'Record an owner-paid purchase',
  owner_ap_payment: 'Pay a bill personally',
  reduce_supplier_bill: 'Apply a supplier credit to a bill',
  claim_settlement: 'Receive a refund or sale claim',
  reclassify: 'Correct a cost category',
  owner_deposit: 'Contribute owner funds',
  owner_draw: 'Record an owner draw',
  borrow: 'Record a loan deposit',
  debt_payment: 'Pay principal or interest',
  tax_remittance: 'Record a tax payment',
  other_income: 'Record non-service income',
  asset_purchase: 'Buy equipment',
  capitalize: 'Capitalize a posted cost',
  depreciation: 'Record book depreciation',
  prepayment: 'Record a prepaid cost',
  release: 'Recognize a prepaid benefit',
  recognition_reversal: 'Reverse a benefit or depreciation',
  supplier_credit: 'Record a credit against a schedule',
  disposal: 'Dispose of equipment',
  cash_gain: 'Record a verified cash gain',
  cash_loss: 'Record a verified cash loss',
  excess_count: 'Investigate excess cash',
  short_count: 'Investigate a shortage',
  verify_gain: 'Resolve excess as a gain',
  verify_loss: 'Resolve a shortage as a loss',
  return_cash: 'Return excess cash',
  recover_cash: 'Recover a shortage',
  prior_charge: 'Increase expense against prior equity',
  prior_relief: 'Reduce expense against prior equity',
  prior_reversal: 'Reverse an equity adjustment',
} as const;
export type BookKind = keyof typeof bookKinds;
export const bookTemplate: Record<BookKind, string> = {
  split_purchase: 'P12',
  owner_purchase: 'P13',
  owner_ap_payment: 'P15',
  reduce_supplier_bill: 'P16',
  claim_settlement: 'P16',
  supplier_credit: 'P16',
  owner_deposit: 'P21',
  owner_draw: 'P22',
  asset_purchase: 'P23',
  capitalize: 'P24',
  depreciation: 'P25',
  recognition_reversal: 'P25 P32',
  disposal: 'P26',
  tax_remittance: 'P28',
  borrow: 'P29',
  debt_payment: 'P30',
  prepayment: 'P12',
  release: 'P32',
  prior_charge: 'P36',
  prior_relief: 'P36',
  prior_reversal: 'P36',
  reclassify: 'P36',
  other_income: 'P37',
  cash_gain: 'P38',
  cash_loss: 'P38',
  excess_count: 'P38',
  short_count: 'P38',
  verify_gain: 'P38',
  verify_loss: 'P38',
  return_cash: 'P38',
  recover_cash: 'P38',
};
export const bookKind = (x: unknown): x is BookKind => typeof x === 'string' && Object.hasOwn(bookKinds, x);
export type BookDocument = Readonly<{ reference: string; sha256: string }>;
export type BookInput = Readonly<{
  kind: BookKind;
  effectiveOn: string;
  cents: string;
  costLineId: string | null;
  targetId: string | null;
  reversesId: string | null;
  schedule: BookDocument;
  approval: BookDocument;
  itemReference: string;
  policyVersion: string;
  reason: string;
  detail: Readonly<Record<string, unknown>>;
}>;
export const bookHash = (x: unknown): x is string => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
export const bookDay = (x: unknown): x is string => customerDate(x) && x >= '1900-01-01';
export const shortText = (x: unknown, limit = 200): x is string => readable(x) && [...x].length <= limit;
export const bookDocument = (x: unknown): x is BookDocument =>
  exact(x, ['reference', 'sha256']) && shortText(x.reference) && bookHash(x.sha256);
export function requireBook(value: unknown): asserts value {
  if (!value) throw Error('BOOK_INPUT_REQUIRED');
}
export const bookPositive = (value: unknown): value is string => cents(value) && value !== '0';
export const bookRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export const costKinds: readonly BookKind[] = ['reclassify', 'capitalize', 'reduce_supplier_bill'];
export const noBookTarget: readonly BookKind[] = [
  'prior_reversal',
  'owner_deposit',
  'owner_purchase',
  'asset_purchase',
  'prepayment',
  'capitalize',
  'borrow',
  'other_income',
  'owner_draw',
  'cash_gain',
  'cash_loss',
  'short_count',
  'excess_count',
];
const reversal = (k: BookKind) => k === 'recognition_reversal' || k === 'prior_reversal';
function payment(value: unknown, channel: boolean = true) {
  return (
    exact(value, [
      'idNamespace',
      'externalId',
      'rawReference',
      'confirmed',
      ...(channel ? ['channelId'] : []),
    ]) &&
    (!channel || uuid(value.channelId)) &&
    typeof value.idNamespace === 'string' &&
    /^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(value.idNamespace) &&
    shortText(value.externalId) &&
    readable(value.rawReference) &&
    value.confirmed === true
  );
}
function purchase(d: Record<string, unknown>, gross: string) {
  if (
    !exact(d, [
      'money',
      'revision',
      'parts',
      'personalCents',
      'personalTaxCents',
      'taxCents',
      'taxTreatment',
      'receiptId',
      'missingReceiptReason',
      'unknownVendorReason',
    ]) ||
    !payment(d.money) ||
    !bookPositive(d.revision) ||
    !Array.isArray(d.parts) ||
    d.parts.length < 1 ||
    d.parts.length > 40 ||
    !cents(d.personalCents) ||
    !cents(d.personalTaxCents) ||
    !cents(d.taxCents) ||
    BigInt(d.personalTaxCents) > BigInt(d.personalCents) ||
    d.taxTreatment !== (d.taxCents === '0' ? 'none' : 'verified_nonrecoverable') ||
    !(d.receiptId === null
      ? readable(d.missingReceiptReason)
      : uuid(d.receiptId) && d.missingReceiptReason === null) ||
    !(d.unknownVendorReason === null || readable(d.unknownVendorReason))
  )
    return false;
  let total = BigInt(d.personalCents),
    tax = BigInt(d.personalTaxCents);
  const mappings = new Set<string>();
  for (const part of d.parts as unknown[]) {
    if (
      !exact(part, ['mappingId', 'cents', 'taxCents']) ||
      !uuid(part.mappingId) ||
      mappings.has(part.mappingId) ||
      !bookPositive(part.cents) ||
      !cents(part.taxCents) ||
      BigInt(part.taxCents) > BigInt(part.cents)
    )
      return false;
    mappings.add(part.mappingId);
    total += BigInt(part.cents);
    tax += BigInt(part.taxCents);
  }
  return total === BigInt(gross) && tax === BigInt(d.taxCents);
}
const taxKeys = ['taxCents', 'taxTreatment', 'taxReview'];
function purchaseTax(d: Record<string, unknown>, amount: string) {
  return (
    cents(d.taxCents) &&
    BigInt(d.taxCents) <= BigInt(amount) &&
    (d.taxTreatment === 'included' || d.taxTreatment === 'recoverable') &&
    bookDocument(d.taxReview)
  );
}
const depreciationKeys = ['placedInServiceOn', 'residualCents', 'method', 'usefulLifeMonths'];
function depreciation(d: Record<string, unknown>, pending: boolean) {
  return (
    (bookDay(d.placedInServiceOn) || (pending && d.placedInServiceOn === null)) &&
    (cents(d.residualCents) || (pending && d.residualCents === null)) &&
    (shortText(d.method) || (pending && d.method === null)) &&
    (d.usefulLifeMonths === null || bookPositive(d.usefulLifeMonths))
  );
}
function detail(k: BookKind, d: Record<string, unknown>, amount: string, date: string): boolean {
  const keys = (...fields: string[]) => exact(d, fields);
  const correct = (a: unknown, b: unknown) =>
    cents(a) && cents(b) && BigInt(a) + BigInt(b) === BigInt(amount);
  const money = () => payment(d.money);
  switch (k) {
    case 'prior_charge':
    case 'prior_relief':
    case 'prior_reversal':
    case 'reclassify':
    case 'recognition_reversal':
      return keys();
    case 'split_purchase':
      return purchase(d, amount);
    case 'owner_deposit':
    case 'claim_settlement':
      return keys('money') && money();
    case 'owner_draw':
      return keys('money', 'ownerApproved') && d.ownerApproved === true && money();
    case 'borrow':
      return (
        keys('money', 'lender', 'agreementReference') &&
        money() &&
        shortText(d.lender) &&
        shortText(d.agreementReference)
      );
    case 'debt_payment':
      return (
        keys('money', 'principalCents', 'interestCents') &&
        money() &&
        correct(d.principalCents, d.interestCents)
      );
    case 'tax_remittance':
      return (
        keys('money', 'startsOn', 'throughOn', 'filingReference') &&
        money() &&
        bookDay(d.startsOn) &&
        bookDay(d.throughOn) &&
        d.startsOn <= d.throughOn &&
        d.throughOn <= date &&
        shortText(d.filingReference)
      );
    case 'other_income':
      return (
        keys('money', 'classification') &&
        money() &&
        (d.classification === 'bank_interest' || d.classification === 'documented_non_service')
      );
    case 'cash_gain':
    case 'cash_loss':
      return (
        keys('money', 'countedCents', 'cause', 'verified') &&
        money() &&
        cents(d.countedCents) &&
        shortText(d.cause, 500) &&
        d.verified === true
      );
    case 'short_count':
    case 'excess_count':
      return (
        keys('money', 'countedCents', 'dueOn', 'investigation') &&
        money() &&
        cents(d.countedCents) &&
        shortText(d.investigation, 500) &&
        bookDay(d.dueOn) &&
        d.dueOn >= date
      );
    case 'verify_gain':
    case 'verify_loss':
      return keys('cause', 'claimsExcluded') && shortText(d.cause, 500) && d.claimsExcluded === true;
    case 'recover_cash':
    case 'return_cash':
      return keys('money', 'counterparty') && money() && shortText(d.counterparty);
    case 'reduce_supplier_bill':
      return (
        keys('unconditional', 'creditReference') && d.unconditional === true && shortText(d.creditReference)
      );
    case 'owner_ap_payment':
    case 'owner_purchase':
      if (!payment(d.payment, false) || !(d.funding === 'contribution' || d.funding === 'reimbursement_due'))
        return false;
      if (k === 'owner_ap_payment') return keys('payment', 'funding');
      return (
        keys(
          'payment',
          'funding',
          'grossCents',
          'excludedCents',
          'vendor',
          'mappingId',
          'description',
          ...taxKeys,
        ) &&
        bookPositive(d.grossCents) &&
        cents(d.excludedCents) &&
        BigInt(amount) + BigInt(d.excludedCents) === BigInt(d.grossCents) &&
        shortText(d.vendor) &&
        uuid(d.mappingId) &&
        shortText(d.description, 500) &&
        purchaseTax(d, amount)
      );
    case 'asset_purchase':
    case 'prepayment':
    case 'capitalize': {
      const base = ['subjectId', 'label', 'category', 'vendor', 'ownershipEvidence', 'businessUseEvidence'];
      if (
        !uuid(d.subjectId) ||
        !shortText(d.label) ||
        !shortText(d.category) ||
        !shortText(d.vendor) ||
        !bookDocument(d.ownershipEvidence) ||
        !bookDocument(d.businessUseEvidence)
      )
        return false;
      if (k !== 'capitalize') {
        if (!money() || !purchaseTax(d, amount)) return false;
        base.push('money', ...taxKeys);
      }
      return k === 'prepayment'
        ? keys(...base, 'benefitStartsOn', 'benefitThroughOn') &&
            bookDay(d.benefitStartsOn) &&
            bookDay(d.benefitThroughOn) &&
            d.benefitStartsOn >= date &&
            d.benefitThroughOn >= d.benefitStartsOn
        : keys(...base, ...depreciationKeys) && depreciation(d, true);
    }
    case 'release':
    case 'depreciation':
      if (!bookDay(d.startsOn) || !bookDay(d.throughOn) || d.startsOn > d.throughOn || d.throughOn > date)
        return false;
      return k === 'release'
        ? keys('startsOn', 'throughOn', 'mappingId') && uuid(d.mappingId)
        : keys('startsOn', 'throughOn', ...depreciationKeys) && depreciation(d, false);
    case 'disposal':
      if (
        !keys(
          'grossCents',
          'taxCents',
          'taxMappingId',
          'taxReview',
          'settlement',
          'money',
          'counterparty',
          'claimReference',
        ) ||
        !cents(d.grossCents) ||
        !cents(d.taxCents) ||
        BigInt(d.taxCents) > BigInt(d.grossCents) ||
        !bookDocument(d.taxReview) ||
        !(d.taxCents === '0' ? d.taxMappingId === null : uuid(d.taxMappingId)) ||
        !shortText(d.counterparty)
      )
        return false;
      if (d.grossCents === '0')
        return d.settlement === 'none' && d.money === null && d.claimReference === null;
      return d.settlement === 'received'
        ? money() && d.claimReference === null
        : d.settlement === 'claim' && d.money === null && shortText(d.claimReference);
    case 'supplier_credit':
      return (
        keys(
          'basisReductionCents',
          'accumulatedReductionCents',
          'recoveryCents',
          'recoveryMappingId',
          'taxReductionCents',
          'supplier',
          'claimReference',
          'unconditional',
          'taxReview',
        ) &&
        cents(d.basisReductionCents) &&
        cents(d.accumulatedReductionCents) &&
        cents(d.recoveryCents) &&
        cents(d.taxReductionCents) &&
        (d.recoveryCents === '0' ? d.recoveryMappingId === null : uuid(d.recoveryMappingId)) &&
        shortText(d.supplier) &&
        shortText(d.claimReference) &&
        bookDocument(d.taxReview) &&
        d.unconditional === true &&
        BigInt(amount) + BigInt(d.accumulatedReductionCents) ===
          BigInt(d.basisReductionCents) + BigInt(d.recoveryCents) + BigInt(d.taxReductionCents)
      );
  }
}
export function parseBookInput(x: unknown): BookInput {
  requireBook(
    exact(x, [
      'kind',
      'effectiveOn',
      'cents',
      'costLineId',
      'targetId',
      'reversesId',
      'schedule',
      'approval',
      'policyVersion',
      'itemReference',
      'reason',
      'detail',
    ]) &&
      bookKind(x.kind) &&
      bookDay(x.effectiveOn) &&
      bookPositive(x.cents) &&
      (costKinds.includes(x.kind) ? uuid(x.costLineId) : x.costLineId === null) &&
      (noBookTarget.includes(x.kind) ? x.targetId === null : uuid(x.targetId)) &&
      (reversal(x.kind) ? uuid(x.reversesId) : x.reversesId === null) &&
      bookDocument(x.schedule) &&
      bookDocument(x.approval) &&
      shortText(x.itemReference) &&
      readable(x.reason) &&
      shortText(x.policyVersion, 120) &&
      bookRecord(x.detail) &&
      detail(x.kind, x.detail, x.cents, x.effectiveOn) &&
      new TextEncoder().encode(JSON.stringify(x)).length <= 16384,
  );
  return structuredClone(x) as BookInput;
}
