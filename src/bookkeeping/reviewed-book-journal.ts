// This table describes only the new typed sources. An older P12, P16,
// P25 or P32 retains its own stricter source and line checks.
export const reviewedBookTemplates = Object.freeze([
  'P13',
  'P22',
  'P23',
  'P24',
  'P26',
  'P28',
  'P29',
  'P30',
  'P36',
  'P37',
  'P38',
]);
const bookLines: Readonly<Record<string, readonly string[]>> = Object.freeze({
  P12: ['book_split', 'book_draw', 'book_prepaid', 'book_tax_asset', 'book_money'],
  P13: ['book_contribution', 'book_obligation', 'book_split', 'book_tax_asset'],
  P15: ['book_supplier', 'book_contribution', 'book_obligation'],
  P21: ['book_contribution', 'book_money'],
  P16: [
    'book_supplier',
    'book_cost_from',
    'book_claim',
    'book_basis',
    'book_prepaid',
    'book_recovery',
    'book_tax_asset',
    'book_accumulated',
    'book_money',
  ],
  P22: ['book_draw', 'book_money'],
  P23: ['book_basis', 'book_tax_asset', 'book_money'],
  P24: ['book_basis', 'book_cost_from'],
  P25: ['book_depreciation', 'book_accumulated'],
  P26: ['book_claim', 'book_money', 'book_accumulated', 'book_loss', 'book_basis', 'book_gain', 'book_tax'],
  P28: ['book_tax', 'book_money'],
  P29: ['book_principal', 'book_money'],
  P30: ['book_principal', 'book_interest', 'book_money'],
  P32: ['book_release', 'book_prepaid'],
  P36: ['book_prior', 'book_advised', 'book_cost_to', 'book_cost_from'],
  P37: ['book_income', 'book_money'],
  P38: ['book_variance', 'book_income', 'book_shortage', 'book_money'],
});
export const bookSourceTemplates = Object.keys(bookLines);
export const bookSourcePurposes = [...new Set(Object.values(bookLines).flat())];
export function reviewedPurpose(template: string, purpose: string) {
  return Object.hasOwn(bookLines, template) && bookLines[template]!.includes(purpose);
}
