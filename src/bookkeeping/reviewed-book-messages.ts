// These codes can be returned only after a confirmed rollback. Everything
// else retains the opaque reference until the original outcome is checked.
export const bookRefusals = {
  BOOK_INPUT_REQUIRED: 'Check the selected records, amounts and evidence. The amounts must add up exactly.',
  BOOK_REVIEW_CHANGED: 'The source changed. Review the current balance and approve the new plan.',
  BOOK_OPENING_REQUIRED: 'Check the opening review for the selected account.',
  BOOK_DATE_REQUIRED: 'Use the actual date, through today in the business time zone.',
  BOOK_SCHEDULE_ALREADY_POSTED: 'That item on this schedule has already posted. Open History to review it.',
  BOOK_REFERENCE_ALREADY_REVIEWED:
    'This entry reference was already used. Check History and the earlier save.',
  BOOK_EVIDENCE_ALREADY_POSTED: 'That payment reference is already recorded. Check the original movement.',
  BOOK_BILL_REMAINING_REQUIRED: 'The bill does not have enough unpaid cost on that date.',
  BOOK_EXPENSE_REVISION_REQUIRED: 'This purchase changed or was already posted. Select its current revision.',
  BOOK_EXPENSE_RECEIPT_REQUIRED: 'Choose a validated receipt for this revision or explain why it is missing.',
  BOOK_EXPENSE_MAPPING_REQUIRED: 'Select an approved active expense category for that date.',
  BOOK_PURCHASE_SPLIT_REQUIRED:
    'Use the draft category first. Add the personal and business portions to match the receipt.',
  BOOK_DIFFERENT_CATEGORY_REQUIRED: 'Choose a different approved expense category for the correction.',
  BOOK_UNASSIGNED_COST_REQUIRED:
    'Only the remaining business cost can move. Check later refunds and corrections.',
  BOOK_OBLIGATION_CAPACITY_REQUIRED:
    'Check the selected balance and any later settlements before posting this amount.',
  BOOK_SCHEDULE_REQUIRED: 'Review the source schedule and its evidence.',
  BOOK_ACTIVE_ACCOUNT_REQUIRED: 'An active account is missing. Check the chart and its approved mappings.',
  BOOK_PRIOR_PAIR_REQUIRED: 'This entry needs account 3300 for prior equity and an ordinary expense account.',
  BOOK_MAPPING_REQUIRED: 'Approve the required account mappings for this date in Accounting.',
  BOOK_MONEY_CHANNEL_REQUIRED:
    'Choose a verified business account with approved opening evidence for this date.',
  BOOK_PHYSICAL_CASH_REQUIRED: 'Select the verified physical cash account.',
  BOOK_COUNT_VARIANCE_REQUIRED:
    'The difference must match the cash ledger and your physical count. Refresh the balance.',
  BOOK_COUNT_CAPACITY_REQUIRED:
    'Check the remaining shortage or overage and the direction of the adjustment.',
  BOOK_COUNT_TASK_REQUIRED: 'The investigation due date cannot be earlier than the count.',
  BOOK_REGISTER_DISTINCT_SUBJECT_REQUIRED: 'This equipment or prepayment is already in the register.',
  BOOK_ACQUISITION_BASIS_REQUIRED: 'Review the original cost, purchase tax, service date and residual value.',
  BOOK_BENEFIT_CAPACITY_REQUIRED: 'Check the remaining basis, covered dates and any overlapping recognition.',
  BOOK_PREPAID_BENEFIT_REQUIRED: 'Use dates within the approved benefit period.',
  BOOK_DEPRECIATION_REVIEW_REQUIRED: 'Match the approved method, service date, residual value and life.',
  BOOK_DISPOSED: 'This asset has already been disposed of.',
  BOOK_FULL_DISPOSAL_REQUIRED:
    'Use the remaining cost of the whole asset after the latest recorded activity.',
  BOOK_DISPOSAL_TAX_REQUIRED: 'Select the reviewed tax jurisdiction for this sale.',
  BOOK_ORIGINAL_REQUIRED: 'Select an unreversed entry and use its original amount.',
  BOOK_ORIGINAL_SUPPLIER_COST_REQUIRED: 'Choose the remaining cost from that same supplier bill.',
  BOOK_SUPPLIER_COMPONENTS_REQUIRED:
    'Check the net credit, carrying amount and every component in the approved plan.',
  BOOK_DEBT_SPLIT_REQUIRED: 'Principal plus interest must equal the actual payment.',
  BOOK_CLAIM_REQUIRED: 'Use an existing documented claim against 1120.',
  BOOK_TAX_PERIOD_REQUIRED: 'Match a verified jurisdiction and a period ending by the payment date.',
  BOOK_OWNER_EXCLUSION_REQUIRED:
    'The business amount and excluded personal share must equal the full purchase.',
  BOOK_PURCHASE_TAX_REQUIRED: 'Purchase tax must be included in the amount paid.',
  ACCOUNTING_OPEN_PERIOD_REQUIRED:
    'Select an open period covering the actual date or review the period lock in Accounting.',
} as const;
export const isBookRefusal = (x: unknown): x is keyof typeof bookRefusals =>
  typeof x === 'string' && Object.hasOwn(bookRefusals, x);
