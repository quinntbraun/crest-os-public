import { bookRecord, requireBook as check, type BookInput } from './reviewed-book-input.ts';
import type { BookLine } from './reviewed-book-read.ts';

// Derive the signed posting legs from the reviewed business facts, independently
// of the SQL builder. Amounts are integer cents. Zero-value legs must be absent.
export function verifyBookAmounts(
  input: BookInput,
  lines: readonly BookLine[],
  source: Record<string, unknown> | null,
  template: string,
) {
  const amount = BigInt(input.cents),
    d = input.detail;
  const cents = (key: string) => BigInt(String(d[key]));
  const expected: { purpose: string; amount: bigint; mapping?: unknown }[] = [];
  function leg(purpose: string, amount: bigint, mapping?: unknown) {
    if (amount !== 0n) expected.push({ purpose: 'book_' + purpose, amount, mapping });
  }
  const payment = (value: bigint) => leg('money', value, null);
  const owner = () => leg(d.funding === 'contribution' ? 'contribution' : 'obligation', -amount);
  const includedTax = d.taxTreatment === 'recoverable' ? cents('taxCents') : 0n;
  switch (input.kind) {
    case 'split_purchase':
      check(Array.isArray(d.parts));
      for (const share of d.parts) {
        check(bookRecord(share));
        leg('split', BigInt(String(share.cents)), share.mappingId);
      }
      leg('draw', cents('personalCents'));
      payment(-amount);
      break;
    case 'owner_purchase':
      leg('split', amount - includedTax, d.mappingId);
      owner();
      leg('tax_asset', includedTax);
      break;
    case 'owner_ap_payment':
      leg('supplier', amount);
      owner();
      break;
    case 'reduce_supplier_bill':
      leg('supplier', amount);
      leg('cost_from', -amount);
      break;
    case 'claim_settlement':
      payment(amount);
      leg('claim', -amount);
      break;
    case 'owner_deposit':
      payment(amount);
      leg('contribution', -amount);
      break;
    case 'owner_draw':
      payment(-amount);
      leg('draw', amount);
      break;
    case 'borrow':
      payment(amount);
      leg('principal', -amount);
      break;
    case 'debt_payment':
      payment(-amount);
      leg('principal', cents('principalCents'));
      leg('interest', cents('interestCents'), null);
      break;
    case 'tax_remittance':
      payment(-amount);
      leg('tax', amount, null);
      break;
    case 'other_income':
    case 'cash_gain':
      payment(amount);
      leg('income', -amount);
      break;
    case 'cash_loss':
      payment(-amount);
      leg('shortage', amount, null);
      break;
    case 'short_count':
    case 'return_cash':
      payment(-amount);
      leg('variance', amount);
      break;
    case 'excess_count':
    case 'recover_cash':
      payment(amount);
      leg('variance', -amount);
      break;
    case 'verify_gain':
      leg('income', -amount);
      leg('variance', amount);
      break;
    case 'verify_loss':
      leg('shortage', amount, null);
      leg('variance', -amount);
      break;
    case 'asset_purchase':
    case 'prepayment':
      leg(input.kind === 'prepayment' ? 'prepaid' : 'basis', amount - includedTax);
      leg('tax_asset', includedTax);
      payment(-amount);
      break;
    case 'capitalize':
      leg('basis', amount);
      leg('cost_from', -amount);
      break;
    case 'depreciation':
    case 'release':
    case 'recognition_reversal': {
      const value = input.kind === 'recognition_reversal' ? -amount : amount;
      if (template === 'P32') {
        leg('release', value, d.mappingId);
        leg('prepaid', -value);
      } else {
        leg('depreciation', value);
        leg('accumulated', -value);
      }
      break;
    }
    case 'supplier_credit':
      leg('claim', amount);
      leg('accumulated', cents('accumulatedReductionCents'));
      leg(source?.assetType === 'prepaid' ? 'prepaid' : 'basis', -cents('basisReductionCents'));
      leg('recovery', -cents('recoveryCents'), d.recoveryMappingId);
      leg('tax_asset', -cents('taxReductionCents'));
      break;
    case 'disposal': {
      check(source && source.basisCents === input.cents && typeof source.recognizedCents === 'string');
      const gross = cents('grossCents'),
        tax = cents('taxCents'),
        accumulated = BigInt(source.recognizedCents);
      const result = gross - tax - (amount - accumulated);
      if (d.settlement === 'received') payment(gross);
      else leg('claim', gross);
      leg('accumulated', accumulated);
      if (result < 0n) leg('loss', -result);
      leg('basis', -amount);
      if (result > 0n) leg('gain', -result);
      leg('tax', -tax, null);
      break;
    }
    case 'prior_charge':
    case 'prior_relief':
    case 'prior_reversal': {
      check(lines[1]?.code === '3300' && lines[0]?.accountId !== lines[1].accountId);
      if (input.kind !== 'prior_reversal') check(lines[0]?.accountId === input.targetId);
      const value =
        input.kind === 'prior_charge' || (input.kind === 'prior_reversal' && lines[0]?.creditCents === '0')
          ? amount
          : -amount;
      leg('advised', value, null);
      leg('prior', -value, null);
      break;
    }
    case 'reclassify':
      leg('cost_to', amount, input.targetId);
      leg('cost_from', -amount);
      break;
  }
  check(lines.length === expected.length);
  for (const [i, line] of lines.entries()) {
    const x = expected[i]!;
    check(
      line.purpose === x.purpose &&
        BigInt(line.debitCents) - BigInt(line.creditCents) === x.amount &&
        (x.mapping === undefined || line.mappingId === x.mapping),
    );
  }
}
