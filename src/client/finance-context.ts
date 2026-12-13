import { requireFinanceAccount as check } from '../bookkeeping/finance-account-contract';
import { customerUuid, exactCustomerObject as exact } from '../customer/customer-contract';
import type { Proof } from './authentication';
import { postFinance, bindingPattern } from './finance-transport';
export type FinanceAccountContext = Readonly<{
  statementCsv?: true;
  earlierPayments?: true;
  physicalMoney?: true;
  reviewedBooks?: true;
  clearing?: boolean;
  ownerActivity?: boolean;
  customerStatement?: boolean;
  reportPdfDownloads?: boolean;
  unclassifiedReports176?: boolean;
  unclassifiedResolutionSources176?: boolean;
  unclassifiedOutflows174?: boolean;
  unclassifiedResolutionReferences176?: boolean;
  periodClosing168?: boolean;
  periodReopening167?: boolean;
  heldTaxClassifications167?: boolean;
  heldOwnerPersonalBoundaries167?: boolean;
  heldOwnerMatching167?: boolean;
  heldInitialCustodyReviews167?: boolean;
  heldOwnerBalances167?: boolean;
  heldCustodyCloseReviews167?: boolean;
  heldOrderedCustodyCloseReviews167?: boolean;
  heldOwnerOwnership167?: boolean;
  heldDocumentReviews167?: boolean;
  heldDocumentDuplicates167?: boolean;
  heldSupplierExpenseCancellation167?: boolean;
  heldSupplierCancellation167?: boolean;
  heldCancelledCosts167?: boolean;
  heldDuplicateReviews167?: boolean;
  custodyReviewHistory?: boolean;
  custodyIntervalReviews?: boolean;
  ownerExternalAliases?: boolean;
  custodyReceipts?: boolean;
  custodyReceiptFees?: boolean;
  feeOriginalCurrentRead?: boolean;
  ownerFundedFees?: boolean;
  ownerExternalMatching?: boolean;
  ownerExternalEvidence?: boolean;
  ownerActualReturns?: boolean;
  ownerMoney?: boolean;
  ownerRepayments?: boolean;
  ownerCapitalReturns?: boolean;
  ownerFundingEdits?: boolean;
  ownerReturnReversals?: boolean;
  businessId: string;
  recoveryEpoch: string | null;
  writeState: 'ready' | 'paused';
  binding: string;
  fixedMappings: boolean;
  mappingHistoryEvidence?: boolean;
  historyEvidence?: boolean;
  taxProfiles: boolean;
  categoryMappings: boolean;
  moneyChannels: boolean;
  openingWorksheet?: boolean;
  openingArPreview?: boolean;
  openingFunds?: boolean;
  openingPostedReports?: boolean;
  ownerMoneyReports?: boolean;
  feeReports?: boolean;
  feeAttribution?: boolean;
  moneyAccountFees?: boolean;
  embeddedTransferFees?: boolean;
  embeddedReceiptFees?: boolean;
  embeddedRefundFees?: boolean;
  openingJournalCommands?: boolean;
  periodCloseControls?: boolean;
  closeWorkReviews?: boolean;
  businessTransfers?: boolean;
  transferTransitControl?: boolean;
  openingTransferSettlements?: boolean;
  openingBalanceDetails?: boolean;
  openingPayables?: boolean;
  openingDocumentUploads?: boolean;
  statementStaging?: boolean;
  statementMatchReview?: boolean;
  statementMatchDrafts?: boolean;
  supplierBillDrafts?: boolean;
  supplierPayableReview?: boolean;
  supplierPayablePosting?: boolean;
  supplierOriginalUploads?: boolean;
  supplierPayableReports?: boolean;
  recordedIncomeStatement?: boolean;
  invoicePreparation: boolean;
  invoiceDrafts: boolean;
  invoiceIssueTaxReview: boolean;
  invoiceIssue?: boolean;
  invoiceOutstanding?: boolean;
  directReceipts?: boolean;
  excessReceipts?: boolean;
  excessReturns?: boolean;
  tipReturns?: boolean;
  collectionFailures?: boolean;
  collectionFailureRecredits?: boolean;
  collectionFailureGroupedRecredits?: boolean;
  collectionFailureTipReinstatements?: boolean;
  refundTransfers?: boolean;
  directReceiptTips?: boolean;
  refundTransferFees?: boolean;
  sameDayExpenses?: boolean;
  trialBalance?: boolean;
  paymentCorrections?: boolean;
  fundApplications?: boolean;
  heldTips?: boolean;
  invoiceCredits?: boolean;
  paidInvoiceCredits?: boolean;
  serviceRefunds?: boolean;
  receivableAging?: boolean;
  customerFundsReport?: boolean;
}>;

// Capability headers apply only to a verified context response. A missing
// header leaves a feature off even if the database has the corresponding table.
function capabilities(headers: Headers) {
  const enabled = (name: string) => headers.get('x-crest-' + name) === '1';
  return {
    ...(enabled('earlier-payments') ? { earlierPayments: true as const } : {}),
    ...(enabled('physical-money') ? { physicalMoney: true as const } : {}),
    ...(enabled('reviewed-books') ? { reviewedBooks: true as const } : {}),
    clearing: enabled('clearing'),
    customerStatement: enabled('customer-statement'),
    ownerActivity: enabled('owner-activity'),
    unclassifiedResolutionSources176: enabled('unclassified-resolution-sources-176'),
    unclassifiedReports176: enabled('unclassified-reports-176'),
    unclassifiedResolutionReferences176: enabled('unclassified-resolution-references-176'),
    unclassifiedOutflows174: enabled('unclassified-outflows-174'),
    periodClosing168: enabled('period-closing-168') && enabled('owner-workspace-167'),
    periodReopening167: enabled('period-reopening-167') && enabled('owner-workspace-167'),
    binding: headers.get('x-crest-edit-binding'),
    fixedMappings: enabled('finance-fixed-mappings'),
    mappingHistoryEvidence: enabled('finance-mapping-history-evidence'),
    historyEvidence: enabled('finance-history-evidence'),
    taxProfiles: enabled('finance-tax-profiles'),
    categoryMappings: enabled('finance-category-mappings'),
    moneyChannels: enabled('finance-money-channels'),
    statementMatchReview: enabled('statement-match-review'),
    statementMatchDrafts: enabled('statement-match-drafts'),
    supplierBillDrafts: enabled('supplier-bill-drafts'),
    supplierOriginalUploads: enabled('supplier-original-uploads'),
    openingDocumentUploads: enabled('opening-document-uploads'),
    supplierPayablePosting: enabled('supplier-payable-posting'),
    supplierPayableReports: enabled('supplier-payable-reports'),
    supplierPayableReview: enabled('supplier-payable-review'),
    ...(enabled('report-pdf-downloads') ? { reportPdfDownloads: true } : {}),
    statementCsv: enabled('statement-csv'),
    statementStaging: enabled('statement-staging'),
    openingWorksheet: enabled('opening-worksheet'),
    periodCloseControls: enabled('period-close-controls'),
    heldDuplicateReviews167: enabled('held-duplicate-reviews-167'),
    heldCancelledCosts167: enabled('held-cancelled-costs-167'),
    heldDocumentReviews167: enabled('held-document-reviews-167'),
    heldDocumentDuplicates167: enabled('held-document-duplicates-167'),
    heldInitialCustodyReviews167: enabled('held-initial-custody-reviews-167'),
    heldOwnerBalances167: enabled('held-owner-balances-167'),
    heldCustodyCloseReviews167: enabled('held-custody-reviews-167'),
    heldOrderedCustodyCloseReviews167: enabled('held-ordered-custody-reviews-167'),
    heldOwnerOwnership167: enabled('held-owner-ownership-167'),
    heldOwnerMatching167: enabled('held-owner-matching-167'),
    heldOwnerPersonalBoundaries167: enabled('held-owner-personal-boundaries-167'),
    heldTaxClassifications167: enabled('held-tax-classifications-167'),
    heldSupplierExpenseCancellation167: enabled('held-supplier-expense-cancellation-167'),
    heldSupplierCancellation167: enabled('held-supplier-cancellation-167'),
    closeWorkReviews: enabled('close-work-reviews'),
    openingTransferSettlements: enabled('opening-transfer-settlements'),
    ownerReturnReversals: enabled('owner-return-reversals'),
    ownerFundingEdits: enabled('owner-funding-edits'),
    ownerCapitalReturns: enabled('owner-capital-returns'),
    ownerRepayments: enabled('owner-repayments'),
    ownerExternalMatching: enabled('owner-external-matching'),
    ownerExternalEvidence: enabled('owner-external-evidence'),
    ownerActualReturns: enabled('owner-actual-returns'),
    ownerMoney: enabled('owner-money'),
    businessTransfers: enabled('business-transfers'),
    transferTransitControl: enabled('transfer-transit-control'),
    openingJournalCommands: enabled('opening-journal-commands'),
    recordedIncomeStatement: enabled('recorded-income-statement'),
    openingArPreview: enabled('opening-ar-preview'),
    openingBalanceDetails: enabled('opening-balance-details'),

    openingFunds: enabled('opening-funds'),
    openingPostedReports: enabled('opening-posted-reports'),
    ownerMoneyReports: enabled('owner-money-reports'),
    feeReports: enabled('fee-reports'),
    feeAttribution: enabled('fee-attribution'),
    moneyAccountFees: enabled('money-account-fees'),
    ownerFundedFees: enabled('owner-funded-fees'),
    feeOriginalCurrentRead: enabled('fee-original-current-read'),
    embeddedTransferFees: enabled('embedded-transfer-fees'),
    embeddedReceiptFees: enabled('embedded-receipt-fees'),
    custodyReviewHistory: enabled('custody-review-history'),
    custodyIntervalReviews: enabled('custody-interval-reviews'),
    ownerExternalAliases: enabled('owner-external-aliases'),
    custodyReceipts: enabled('custody-receipts') && enabled('owner-money'),
    custodyReceiptFees: enabled('custody-receipt-fees') && enabled('owner-money'),
    embeddedRefundFees: enabled('embedded-refund-fees'),
    openingPayables: enabled('opening-payables'),
    invoicePreparation: enabled('invoice-preparation'),
    invoiceDrafts: enabled('invoice-drafts'),
    invoiceIssueTaxReview: enabled('invoice-issue-tax-review'),
    invoiceIssue: enabled('invoice-issue'),
    invoiceOutstanding: enabled('invoice-outstanding'),
    directReceipts: enabled('direct-receipts'),
    excessReceipts: enabled('excess-receipts'),
    excessReturns: enabled('excess-returns'),
    tipReturns: enabled('tip-returns'),
    collectionFailures: enabled('collection-failures'),
    collectionFailureRecredits: enabled('collection-failure-recredits'),
    collectionFailureGroupedRecredits: enabled('collection-failure-grouped-recredits'),
    collectionFailureTipReinstatements: enabled('collection-failure-tip-reinstatements'),
    refundTransfers: enabled('refund-transfers'),
    directReceiptTips: enabled('direct-receipt-tips'),
    refundTransferFees: enabled('refund-transfer-fees'),
    paymentCorrections: enabled('payment-corrections'),
    fundApplications: enabled('fund-applications'),
    heldTips: enabled('held-tips'),
    invoiceCredits: enabled('invoice-credits'),
    paidInvoiceCredits: enabled('paid-invoice-credits'),
    serviceRefunds: enabled('service-refunds'),
    receivableAging: enabled('receivable-aging'),
    customerFundsReport: enabled('customer-funds-report'),
    sameDayExpenses: enabled('same-day-expenses'),
    trialBalance: enabled('trial-balance'),
  };
}

export async function financeContext(signal: AbortSignal, proof?: Proof): Promise<FinanceAccountContext> {
  const { status, value, headers } = await postFinance('context', {}, signal, undefined, proof);
  const {
    binding,
    statementCsv,
    earlierPayments,
    physicalMoney,
    reviewedBooks,
    clearing,
    ownerActivity,
    customerStatement,
    reportPdfDownloads,
    unclassifiedReports176,
    unclassifiedResolutionSources176,
    unclassifiedOutflows174,
    unclassifiedResolutionReferences176,
    periodClosing168,
    periodReopening167,
    heldTaxClassifications167,
    heldOwnerPersonalBoundaries167,
    heldOwnerMatching167,
    heldInitialCustodyReviews167,
    heldOwnerBalances167,
    heldCustodyCloseReviews167,
    heldOrderedCustodyCloseReviews167,
    heldOwnerOwnership167,
    heldSupplierExpenseCancellation167,
    heldDocumentReviews167,
    heldDocumentDuplicates167,
    heldSupplierCancellation167,
    heldCancelledCosts167,
    heldDuplicateReviews167,
    custodyReviewHistory,
    custodyIntervalReviews,
    ownerExternalAliases,
    custodyReceipts,
    custodyReceiptFees,
    feeOriginalCurrentRead,
    ownerFundedFees,
    ownerExternalMatching,
    ownerExternalEvidence,
    ownerActualReturns,
    ownerMoney,
    ownerRepayments,
    ownerCapitalReturns,
    ownerFundingEdits,
    ownerReturnReversals,
    fixedMappings,
    mappingHistoryEvidence,
    historyEvidence,
    taxProfiles,
    categoryMappings,
    moneyChannels,
    openingWorksheet,
    openingArPreview,
    openingFunds,
    openingPostedReports,
    ownerMoneyReports,
    feeReports,
    feeAttribution,
    moneyAccountFees,
    embeddedTransferFees,
    embeddedReceiptFees,
    embeddedRefundFees,
    openingJournalCommands,
    periodCloseControls,
    closeWorkReviews,
    businessTransfers,
    openingTransferSettlements,
    openingBalanceDetails,
    openingPayables,
    openingDocumentUploads,
    statementStaging,
    statementMatchReview,
    statementMatchDrafts,
    supplierBillDrafts,
    supplierPayableReview,
    supplierPayablePosting,
    supplierOriginalUploads,
    supplierPayableReports,
    recordedIncomeStatement,
    invoicePreparation,
    invoiceDrafts,
    invoiceIssueTaxReview,
    invoiceIssue,
    invoiceOutstanding,
    directReceipts,
    excessReceipts,
    excessReturns,
    tipReturns,
    collectionFailures,
    refundTransfers,
    directReceiptTips,
    refundTransferFees,
    collectionFailureRecredits,
    collectionFailureGroupedRecredits,
    collectionFailureTipReinstatements,
    sameDayExpenses,
    trialBalance,
    paymentCorrections,
    fundApplications,
    heldTips,
    invoiceCredits,
    paidInvoiceCredits,
    serviceRefunds,
    receivableAging,
    customerFundsReport,
  } = capabilities(headers);
  check(
    status === 200 &&
      binding &&
      bindingPattern.test(binding) &&
      exact(value, ['businessId', 'recoveryEpoch', 'writeState']) &&
      customerUuid(value.businessId) &&
      ((value.writeState === 'ready' && customerUuid(value.recoveryEpoch)) ||
        (value.writeState === 'paused' && value.recoveryEpoch === null)),
  );
  const feeMode =
    feeReports &&
    openingPostedReports &&
    recordedIncomeStatement &&
    businessTransfers &&
    openingTransferSettlements &&
    moneyChannels &&
    invoiceIssue;
  return Object.freeze({
    ...value,
    binding,
    ...(reviewedBooks && unclassifiedOutflows174 && unclassifiedReports176 && ownerActivity && moneyChannels
      ? {
          reviewedBooks: true as const,
          ...(physicalMoney
            ? { physicalMoney: true as const, ...(earlierPayments ? { earlierPayments: true as const } : {}) }
            : {}),
        }
      : {}),
    ...(customerStatement && ownerActivity && unclassifiedReports176 ? { customerStatement: true } : {}),
    ...(clearing && unclassifiedOutflows174 && unclassifiedReports176 && ownerActivity && moneyChannels
      ? { clearing: true }
      : {}),
    ...(ownerActivity && unclassifiedReports176 ? { ownerActivity: true } : {}),
    ...(reportPdfDownloads ? { reportPdfDownloads: true } : {}),
    ...(unclassifiedReports176 &&
    unclassifiedOutflows174 &&
    unclassifiedResolutionReferences176 &&
    ownerActualReturns &&
    ownerMoneyReports &&
    feeReports &&
    openingPostedReports
      ? { unclassifiedReports176: true }
      : {}),
    ...(unclassifiedOutflows174 ? { unclassifiedOutflows174: true } : {}),
    ...(unclassifiedOutflows174 && unclassifiedResolutionReferences176
      ? { unclassifiedResolutionReferences176: true }
      : {}),
    ...(unclassifiedResolutionSources176 && unclassifiedOutflows174 && unclassifiedResolutionReferences176
      ? { unclassifiedResolutionSources176: true }
      : {}),
    ...(periodClosing168 &&
    heldDuplicateReviews167 &&
    ownerActualReturns &&
    heldOwnerPersonalBoundaries167 &&
    heldOwnerMatching167 &&
    heldOwnerBalances167 &&
    heldCustodyCloseReviews167 &&
    heldOrderedCustodyCloseReviews167 &&
    heldOwnerOwnership167 &&
    heldCancelledCosts167 &&
    heldDocumentDuplicates167 &&
    heldDocumentReviews167 &&
    feeMode &&
    closeWorkReviews &&
    periodCloseControls &&
    openingJournalCommands
      ? { periodClosing168: true }
      : {}),
    ...(periodReopening167 &&
    heldDuplicateReviews167 &&
    feeMode &&
    closeWorkReviews &&
    periodCloseControls &&
    openingJournalCommands
      ? { periodReopening167: true }
      : {}),
    ...(heldTaxClassifications167 && ownerActualReturns && feeMode && closeWorkReviews && periodCloseControls
      ? { heldTaxClassifications167: true }
      : {}),
    ...(heldDuplicateReviews167 && feeMode && closeWorkReviews && periodCloseControls
      ? {
          heldDuplicateReviews167: true,
          ...(heldInitialCustodyReviews167 && custodyIntervalReviews
            ? { heldInitialCustodyReviews167: true }
            : {}),
          ...(heldOwnerBalances167 && ownerActualReturns ? { heldOwnerBalances167: true } : {}),
          ...(heldOwnerOwnership167 && ownerExternalEvidence
            ? {
                heldOwnerOwnership167: true,
                ...(heldOwnerMatching167
                  ? {
                      heldOwnerMatching167: true,
                      ...(heldOwnerPersonalBoundaries167 ? { heldOwnerPersonalBoundaries167: true } : {}),
                    }
                  : {}),
                ...(heldCustodyCloseReviews167 && custodyIntervalReviews
                  ? {
                      heldCustodyCloseReviews167: true,
                      ...(heldOrderedCustodyCloseReviews167
                        ? { heldOrderedCustodyCloseReviews167: true }
                        : {}),
                    }
                  : {}),
              }
            : {}),
          ...(heldCancelledCosts167
            ? {
                heldCancelledCosts167: true,
                ...(heldDocumentDuplicates167
                  ? {
                      heldDocumentDuplicates167: true,
                      ...(heldDocumentReviews167 ? { heldDocumentReviews167: true } : {}),
                    }
                  : {}),
                ...(heldSupplierCancellation167
                  ? {
                      heldSupplierCancellation167: true,
                      ...(heldSupplierExpenseCancellation167 && heldDocumentDuplicates167
                        ? { heldSupplierExpenseCancellation167: true }
                        : {}),
                    }
                  : {}),
              }
            : {}),
        }
      : {}),
    ...(custodyIntervalReviews &&
    ownerExternalAliases &&
    ownerExternalMatching &&
    ownerExternalEvidence &&
    ownerMoney &&
    feeMode
      ? { custodyIntervalReviews: true, ...(custodyReviewHistory ? { custodyReviewHistory: true } : {}) }
      : {}),
    ...(ownerExternalAliases &&
    ownerExternalMatching &&
    ownerExternalEvidence &&
    ownerActualReturns &&
    ownerMoney &&
    moneyChannels &&
    ownerMoneyReports &&
    feeMode
      ? { ownerExternalAliases: true }
      : {}),
    ...(custodyReceipts && ownerMoney && directReceipts && directReceiptTips
      ? { custodyReceipts: true }
      : {}),
    ...(custodyReceiptFees && ownerMoney && feeMode && directReceiptTips && directReceipts
      ? { custodyReceiptFees: true }
      : {}),
    ...(feeOriginalCurrentRead && moneyAccountFees && feeMode ? { feeOriginalCurrentRead: true } : {}),
    ...(ownerFundedFees && ownerMoney && moneyAccountFees && feeMode ? { ownerFundedFees: true } : {}),
    ...(ownerExternalMatching &&
    ownerExternalEvidence &&
    ownerActualReturns &&
    ownerMoney &&
    moneyChannels &&
    ownerMoneyReports &&
    feeMode
      ? { ownerExternalMatching: true }
      : {}),
    ...(ownerExternalEvidence &&
    ownerActualReturns &&
    ownerMoney &&
    moneyChannels &&
    ownerMoneyReports &&
    feeMode
      ? { ownerExternalEvidence: true }
      : {}),
    ...(ownerMoney
      ? {
          ownerMoney: true,
          ...(ownerActualReturns && ownerMoneyReports && feeMode ? { ownerActualReturns: true } : {}),
          ...(ownerReturnReversals ? { ownerReturnReversals: true } : {}),
          ...(ownerFundingEdits ? { ownerFundingEdits: true } : {}),
          ...(ownerCapitalReturns ? { ownerCapitalReturns: true } : {}),
          ...(ownerRepayments ? { ownerRepayments: true } : {}),
        }
      : {}),
    ...(ownerMoneyReports && ownerMoney && feeMode ? { ownerMoneyReports: true } : {}),
    ...(feeMode ? { feeReports: true } : {}),
    ...(feeMode &&
    closeWorkReviews &&
    periodCloseControls &&
    openingJournalCommands &&
    statementStaging &&
    statementMatchReview &&
    statementMatchDrafts
      ? { closeWorkReviews: true }
      : {}),
    ...(feeMode && feeAttribution ? { feeAttribution: true } : {}),
    ...(feeMode && moneyAccountFees ? { moneyAccountFees: true } : {}),
    ...(feeMode && embeddedTransferFees ? { embeddedTransferFees: true } : {}),
    ...(feeMode && embeddedReceiptFees && directReceiptTips && directReceipts
      ? { embeddedReceiptFees: true }
      : {}),
    ...(feeMode && embeddedRefundFees && embeddedTransferFees && refundTransferFees && refundTransfers
      ? { embeddedRefundFees: true }
      : {}),
    ...(openingTransferSettlements && moneyChannels && invoiceIssue
      ? { openingTransferSettlements: true }
      : {}),
    ...(businessTransfers && moneyChannels && invoiceIssue ? { businessTransfers: true } : {}),
    ...(periodCloseControls && openingJournalCommands && openingPostedReports
      ? { periodCloseControls: true }
      : {}),
    fixedMappings,
    taxProfiles,
    categoryMappings,
    moneyChannels,
    invoicePreparation,
    invoiceDrafts,
    invoiceIssueTaxReview,
    ...(fixedMappings && mappingHistoryEvidence ? { mappingHistoryEvidence: true } : {}),
    ...(historyEvidence ? { historyEvidence: true } : {}),
    ...(moneyChannels && statementStaging
      ? { statementStaging, ...(statementCsv ? { statementCsv: true as const } : {}) }
      : {}),
    ...(moneyChannels && openingWorksheet ? { openingWorksheet } : {}),
    ...(openingWorksheet && openingDocumentUploads ? { openingDocumentUploads: true } : {}),
    ...(trialBalance && recordedIncomeStatement ? { recordedIncomeStatement } : {}),
    ...(supplierPayableReview && supplierOriginalUploads ? { supplierOriginalUploads } : {}),
    ...(supplierPayableReview && supplierPayablePosting ? { supplierPayablePosting } : {}),
    ...(trialBalance && supplierPayableReports ? { supplierPayableReports } : {}),
    ...(openingPostedReports && trialBalance && supplierPayablePosting && openingFunds
      ? { openingPostedReports: true }
      : {}),
    ...(openingJournalCommands &&
    openingPostedReports &&
    openingBalanceDetails &&
    openingPayables &&
    openingArPreview &&
    invoiceIssue
      ? { openingJournalCommands: true }
      : {}),
    ...(statementStaging && statementMatchReview ? { statementMatchReview, statementMatchDrafts } : {}),
    ...(moneyChannels && supplierBillDrafts ? { supplierBillDrafts } : {}),
    ...(moneyChannels && supplierBillDrafts && supplierPayableReview ? { supplierPayableReview } : {}),
    ...(openingWorksheet && openingArPreview ? { openingArPreview } : {}),
    ...(moneyChannels && openingWorksheet && openingBalanceDetails ? { openingBalanceDetails } : {}),
    ...(moneyChannels && openingWorksheet && openingFunds ? { openingFunds } : {}),
    ...(moneyChannels && openingWorksheet && openingPayables ? { openingPayables } : {}),
    ...(invoiceIssue ? { invoiceIssue } : {}),
    ...(invoiceIssue && invoiceOutstanding ? { invoiceOutstanding } : {}),
    ...(directReceipts ? { directReceipts } : {}),
    ...(directReceipts && excessReceipts ? { excessReceipts } : {}),
    ...(directReceipts && excessReceipts && excessReturns ? { excessReturns } : {}),
    ...(excessReturns && tipReturns ? { tipReturns } : {}),
    ...(tipReturns && trialBalance && collectionFailures ? { collectionFailures } : {}),
    ...(collectionFailures && serviceRefunds && refundTransfers ? { refundTransfers } : {}),
    ...(refundTransfers && excessReceipts && directReceiptTips ? { directReceiptTips } : {}),
    ...(refundTransfers && directReceiptTips && refundTransferFees ? { refundTransferFees } : {}),
    ...(refundTransferFees && collectionFailures && fundApplications && collectionFailureRecredits
      ? { collectionFailureRecredits }
      : {}),
    ...(collectionFailureRecredits && collectionFailureGroupedRecredits
      ? { collectionFailureGroupedRecredits }
      : {}),
    ...(collectionFailureGroupedRecredits && collectionFailureTipReinstatements
      ? { collectionFailureTipReinstatements }
      : {}),
    ...(sameDayExpenses ? { sameDayExpenses } : {}),
    ...(trialBalance ? { trialBalance } : {}),
    ...(paymentCorrections ? { paymentCorrections } : {}),
    ...(fundApplications ? { fundApplications } : {}),
    ...(heldTips ? { heldTips } : {}),
    ...(invoiceCredits ? { invoiceCredits } : {}),
    ...(paidInvoiceCredits ? { paidInvoiceCredits } : {}),
    ...(serviceRefunds ? { serviceRefunds } : {}),
    ...(receivableAging ? { receivableAging } : {}),
    ...(customerFundsReport ? { customerFundsReport } : {}),
  }) as FinanceAccountContext;
}
