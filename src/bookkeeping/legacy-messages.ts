const reasons = {
  LEGACY_INPUT_REQUIRED:
    'Check the original amounts, dates and evidence. Keep the net price separate from tax and the original discount.',
  LEGACY_CUTOVER_REQUIRED:
    'Use the approved opening date and the original customer. Earlier receipts must predate that opening.',
  LEGACY_DATE_REQUIRED: 'Use a date from opening through today in an open accounting month.',
  LEGACY_CHARGE_OVERLAP: 'At least one part overlaps another record or disagrees with the original charge.',
  LEGACY_OPENING_OVERLAP:
    'This charge may already be in opening balances. Reconcile the original documents before continuing.',
  LEGACY_RECEIPT_OVERLAP:
    'This receipt already has an opening balance, earlier payment or money record. Open the existing record.',
  LEGACY_DUPLICATE_REQUIRED:
    'That case reference is already in use. Look it up in payment history before entering anything else.',
  LEGACY_PART_REQUIRED: 'Check each earlier payment part, including date, amount and past use.',
  LEGACY_TOTAL_REQUIRED:
    'Check that parts do not overlap, match the full receipt and include a settled amount.',
  LEGACY_TAX_MAPPING_REQUIRED:
    'Check the original tax jurisdiction and the approved sales tax payable account.',
  LEGACY_COMPONENT_REQUIRED:
    'Select an eligible settled part. An enforceable charge needs the original due date.',
  LEGACY_FEE_REQUIRED: 'Check that this provider fee has its own unused reference and matching evidence.',
  LEGACY_FEE_AMOUNT: 'Enter a provider fee above zero and below the gross amount, or clear the fee option.',
  LEGACY_FEE_CHANNEL_REQUIRED: 'A retained fee needs a provider deposit with verified evidence.',
  LEGACY_DEPENDENCY_REQUIRED:
    'Review the linked record, its original date and any later use before making this change.',
  LEGACY_RANGE_REQUIRED:
    'The amount exceeds the next available portion. Refresh the original payment to check its remaining balance.',
  LEGACY_AR_CAPACITY_REQUIRED:
    'Review payments already applied to this charge. Only unpaid money can reduce the balance.',
  LEGACY_REVIEW_CHANGED: 'The original records or period changed. Check the details and review again.',
  LEGACY_SOURCE_REQUIRED: 'Open the earlier payment again and check the date of the change.',
  LEGACY_REFERENCE_ALREADY_REVIEWED:
    'This reference has an earlier outcome. Check interrupted saves and payment history.',
} as const;
export const isLegacyRefusal = (value: unknown): value is keyof typeof reasons =>
  typeof value === 'string' && Object.hasOwn(reasons, value);
export function legacyMessage(reason: keyof typeof reasons) {
  return reasons[reason];
}
