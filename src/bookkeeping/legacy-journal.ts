// Older sources use the same posting templates with different dimensions.
const purposes: Readonly<Record<string, readonly string[]>> = {
  P07: ['legacy_returns', 'legacy_discount', 'legacy_tax', 'legacy_funds'],
  P08: ['legacy_money', 'legacy_funds', 'legacy_fee'],
  P10: ['legacy_tips', 'legacy_tax', 'legacy_funds', 'legacy_money', 'legacy_fee'],
  P11: ['legacy_ar', 'legacy_funds', 'legacy_money', 'legacy_tips', 'legacy_tax', 'legacy_fee'],
};
export const legacyTemplates = Object.keys(purposes);
export const legacyPurposes = [...new Set(Object.values(purposes).flat())];
export const legacyPurpose = (template: string, purpose: string) =>
  Object.hasOwn(purposes, template) && purposes[template]!.includes(purpose);
export const legacyCodes: Readonly<Record<string, string>> = Object.freeze({
  legacy_returns: '4910',
  legacy_discount: '4900',
  legacy_tax: '2100',
  legacy_funds: '2000',
  legacy_tips: '4100',
  legacy_ar: '1100',
  legacy_fee: '5300',
});
