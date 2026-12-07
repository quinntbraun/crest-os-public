import {parseUnclassifiedTrialBalanceV16,parseUnclassifiedRecordedIncomeV7} from '../bookkeeping/unclassified-report-contract';
import {parseUnclassifiedJournalV21} from '../bookkeeping/fee-journal-report-contract';
import {createUnclassifiedOutflowApi} from './unclassified-outflow-api';
import {parseReportDownloadMetadata,parseReportDownloadAccess} from '../bookkeeping/report-download-contract';
import {parseTransferTransitControlBrowser} from './transfer-transit-control';
import {parsePeriodClosingBody,parsePeriodClosingReference,parsePeriodClosingResultWire} from '../bookkeeping/period-closing-contract';
import {createPendingPeriodClosingStore,pendingPeriodClosing} from './pending-period-closing';
import {parsePeriodClosingBrowserReview} from './period-closing-source';
import {parsePeriodReopeningBody,parsePeriodReopeningReference} from '../bookkeeping/period-reopening-contract';
import {createPendingPeriodReopeningStore,pendingPeriodReopening} from './pending-period-reopening';
import {financePendingInventory} from './finance-pending-inventory';
import {parsePeriodReopeningBrowserResult} from './period-reopening-source';
import {parseCustodyInitialInventory,parseCustodyInitialResult} from './owner-custody-initial-source';
import {parseOwnerCustodyInitialIntervalRequest} from '../bookkeeping/owner-custody-initial-interval-contract';
import {parseCustodyInitialReviewBody,parseCustodyInitialReviewStatus,custodyInitialReviewBodyMatches} from '../bookkeeping/owner-custody-initial-review-contract';
import {parseCustodyInitialReviewHistoryRequest,parseCustodyInitialReviewHistory} from '../bookkeeping/owner-custody-initial-history-contract';
import {parseDocumentDuplicateReviewReference,parseDocumentDuplicateReviewSave,parseDocumentDuplicateReviewOutcome,documentDuplicateReviewReceiptMatchesSave} from '../bookkeeping/period-close-document-review-contract';
import {parseSupplierCancellationReference,parseSupplierCancellationInput,parseSupplierCancellationOutcome,parseSupplierCancellationStates,supplierCancellationInputMatches} from '../bookkeeping/expenses/supplier-draft-cancellation-contract';
import {parseDuplicateReviewReference,parseDuplicateReviewSave,parseDuplicateReviewOutcome,duplicateReviewReceiptMatchesSave} from '../bookkeeping/period-close-duplicate-review-contract';
import {parseCustodyReviewHistoryRequest,parseCustodyReviewHistory} from '../bookkeeping/owner-custody-review-history-contract';
import {createPendingCustodyIntervalReviewStore} from './pending-custody-interval-review';
import {custodyIntervalReviewBodyMatches,parseCustodyIntervalReviewBody,parseCustodyIntervalReviewReference,parseCustodyIntervalReviewResult,parseCustodyIntervalReviewStatus} from '../bookkeeping/owner-custody-interval-review-contract';
import {prepareOwnerCustodyIntervalAliasGraph} from '../bookkeeping/owner-custody-interval-aliases';
import {parseOwnerExternalAliasWorkspace} from '../bookkeeping/owner-external-alias-workspace';
import {parseOwnerExternalAliasBody,parseOwnerExternalAliasReference,parseOwnerExternalAliasResult,ownerExternalAliasRefusals} from '../bookkeeping/owner-external-alias-contract';
import {reviewOwnerCustodyIntervalAliases} from '../bookkeeping/owner-custody-interval-aliases';
import {parseOwnerCustodyIntervalRequest} from '../bookkeeping/owner-custody-interval-boundaries';
import {createPendingOwnerExternalAliasStore} from './owner-external-alias-pending';
import {parseCustodyReceiptOptions,parseCustodyReceiptOptionsRequest} from '../bookkeeping/owner-custody-receipt-options';
import {parseOwnerCustodyReceiptResult,parseOwnerCustodyReceiptFeeSaveOutcome} from '../bookkeeping/owner-custody-receipt-contract';
import {parseFeeOriginalCurrent} from '../bookkeeping/fee-original-current-contract';
import {parseOwnerCustodyFeeSave,parseOwnerCustodyFeeOutcome} from '../bookkeeping/owner-custody-fee-contract';
import {parseOwnerMixedFeeSave,parseOwnerMixedFeeOutcome} from '../bookkeeping/owner-mixed-fee-contract';
import {parseOwnerExternalMatchSave,parseOwnerExternalMatchRelease,parseOwnerExternalMatchReference,parseOwnerExternalMatchResult} from '../bookkeeping/owner-external-match-contract';
import {parseOwnerExternalMatchWorkspaceRequest,parseOwnerExternalMatchWorkspace,parseOwnerExternalMatchHistoryRequest,parseOwnerExternalMatchHistory} from '../bookkeeping/owner-external-match-workspace-contract';
import {createPendingOwnerExternalMatchStore} from './pending-owner-external-match';
import {parseOwnerExternalEvidenceSave,parseOwnerExternalEvidenceReference,parseOwnerExternalEvidenceResult} from '../bookkeeping/owner-external-evidence-contract';
import {parseOwnerExternalEvidenceDirectoryRequest,parseOwnerExternalEvidenceDirectory,parseOwnerExternalEvidenceHistoryRequest,parseOwnerExternalEvidenceHistory} from '../bookkeeping/owner-external-evidence-workspace-contract';
import {createPendingOwnerExternalEvidenceStore} from './pending-owner-external-evidence';
import {closeWorkReviewRefusals} from '../bookkeeping/period-close-work-review-contract';
import {parseOwnerActualReturnInput,parseOwnerActualReturnReference,parseOwnerActualReturnResult} from '../bookkeeping/owner-actual-return-contract';
import {parseOwnerActualReturnTrialBalanceV15,parseOwnerActualReturnRecordedIncomeV6,parseOwnerMoneyTrialBalanceV14,parseOwnerMoneyRecordedIncomeV5} from '../bookkeeping/owner-money-report-contract';
import {parseOwnerActualReturnJournalV20,parseOwnerMoneyJournalV19} from '../bookkeeping/fee-journal-report-contract';
import {parseOwnerReturnReview} from '../bookkeeping/owner-return-review-contract';
import {parseOwnerCapitalReturnReversalInput,parseOwnerCapitalReturnReversalReference,parseOwnerCapitalReturnReversalResult} from '../bookkeeping/owner-capital-return-reversal-contract';
import {parseOwnerFundingEdit,parseOwnerFundingEditReference,parseOwnerFundingEditResult,ownerFundingEditMatchesInput} from '../bookkeeping/owner-funding-edit-contract';
import {parseOwnerCapitalReturnInput,parseOwnerCapitalReturnReference,parseOwnerCapitalReturnResult} from '../bookkeeping/owner-capital-return-contract';
import {parseOwnerRepaymentInput,parseOwnerRepaymentReference,parseOwnerRepaymentResult} from '../bookkeeping/owner-repayment-contract';
import {parseOwnerMoneyHistoryScope,parseOwnerActualReturnHistory,parseOwnerMoneyHistory,parseOwnerMoneyActionOptions} from '../bookkeeping/owner-money-activity-contract';
import {parseOwnerMoneyScope,parseOwnerActualReturnDirectory,parseOwnerMoneyDirectory} from '../bookkeeping/owner-money-workspace-contract';
import {parseCloseWorkReviewScope,parseCloseWorkReviewSave,closeWorkReviewReceiptMatchesSave,parseCloseWorkReviewOperation,parseCloseWorkReviewOutcome,parseCloseWorkReviewHistory} from '../bookkeeping/period-close-work-review-contract';
import {parseRefundTransferFeeSave,parseRefundTransferFeeOutcome} from '../bookkeeping/refund-transfer-fee-contract';
import {parseFeeReviewCursor,parseFeeReviewDirectory,parseFeeReferenceHistory} from '../bookkeeping/fee-review-contract';
import {parseFeeAttributionSave,parseFeeAttributionOperation,parseFeeAttributionOutcome} from '../bookkeeping/fee-attribution-contract';
import {parseDirectReceiptFeeSave,parseDirectReceiptFeeSaveOutcome,parseDirectReceiptResultForFeeMode} from '../bookkeeping/direct-receipt-fee-contract';
import {parseTransferOptionsForMode,parseBusinessTransferFeeSave,parseOpeningTransferFeeSave,parseBusinessTransferFeeOutcome,parseOpeningTransferFeeOutcome} from '../bookkeeping/transfer-fee-contract';
import {parseMoneyAccountFeeOptions,parseMoneyAccountFeeDirectory} from '../bookkeeping/money-account-fee-workspace-contract';
import {parseMoneyAccountFeeSave,parseMoneyAccountFeeOperation,parseMoneyAccountFeeOutcome} from '../bookkeeping/money-account-fee-command-contract';
import {parseFeeTrialBalanceV13,parseFeeRecordedIncomeV4} from '../bookkeeping/fee-report-contract';
import {parseFeeJournalV18} from '../bookkeeping/fee-journal-report-contract';
import {parseOpeningTransferSaveRequest,parseOpeningTransferOperation,parseOpeningTransferOutcome,parseOpeningTransferLots,parseOpeningTransferHistory,openingTransferInputRefusals} from '../bookkeeping/opening-transfer-command-contract';
import {parseBusinessTransferSaveRequest,parseBusinessTransferOperation,parseBusinessTransferOutcome,parseBusinessTransferHistory,businessTransferInputRefusals} from '../bookkeeping/business-transfer-command-contract';
import {parseBusinessTransferDirectory} from '../bookkeeping/business-transfer-workspace-contract';
import {parsePeriodCloseOwnerWorkspace} from '../bookkeeping/period-close-owner-workspace-contract';
import {parsePeriodCloseCountSaveRequest,parsePeriodCloseCountOperation,parsePeriodCloseCountOutcome,periodCloseCountInputRefusals} from '../bookkeeping/period-close-count-command-contract';
import {parsePeriodClosePhysicalCountHistoryView} from '../bookkeeping/period-close-saved-count-contract';
import type {parsePeriodCloseBalanceControls} from '../bookkeeping/period-close-balance-contract';
import {parseOpeningJournalApproval,parseOpeningJournalPosting,parseOpeningJournalOperation,parseOpeningJournalRetirement,parseOpeningJournalRecovery,parseOpeningJournalStatus} from '../bookkeeping/opening-journal-command-contract';
import {parseOpeningJournalWorkspace,parseOpeningJournalPrepare,parseOpeningJournalPreview,openingJournalReviewRefusals,OpeningJournalReviewRefused} from '../bookkeeping/opening-journal-workspace-contract';
import type {OpeningJournalPrepare} from '../bookkeeping/opening-journal-workspace-contract';
import {parseOpeningBalanceDetailsContext,parseOpeningBalanceDetailsStored,parseOpeningBalanceDetailsView,prepareOpeningBalanceDetailsSave,parseOpeningBalanceDetailsOperation,parseOpeningBalanceDetailsHistory} from '../bookkeeping/opening-balance-details-schedule-contract';
import type {OpeningBalanceDetailsInput} from '../bookkeeping/opening-balance-details-contract';
import {parseFinanceAccountHistoryEvidence,parseFinanceTaxHistoryEvidence,parseMoneyChannelHistoryEvidence} from '../bookkeeping/finance-history-recording';
import type {FinanceHistoryPage} from '../bookkeeping/finance-history-recording';
import {authentication} from './authentication';
import {parseReconciliationReview,parseReconciliationApproval,parseReconciliationReference,parseReconciliationPlan,parseReconciliationOutcome,parseReconciliationCurrent,reconciliationRefusals} from '../bookkeeping/statement-reconciliation-contract';
import type {ReconciliationReview,ReconciliationApproval,ReconciliationReference} from '../bookkeeping/statement-reconciliation-contract';
import {parseReconciliationStatements,parseReconciliationWorkspace} from '../bookkeeping/reconciliation-workspace-contract';
import {parseReconciliationPendingOperation,parseReconciliationRecovery,parseReconciliationRetirement} from '../bookkeeping/reconciliation-recovery-contract';
import type {ReconciliationPendingOperation} from '../bookkeeping/reconciliation-recovery-contract';
import {parseOpeningSourceCursor,parseOpeningSourceHistory,parseOpeningPayablesHistorical,parseOpeningAllocationsHistorical} from '../bookkeeping/opening-source-history-contract';
import type {OpeningSourceCursor,OpeningSourceKind} from '../bookkeeping/opening-source-history-contract';
import {parseOpeningAllocationsStored,parseOpeningAllocationsOperation,parseOpeningAllocationsSave} from '../bookkeeping/opening-allocations-schedule-contract';
import type {OpeningPayablesAllocationInput} from '../bookkeeping/opening-payables-allocation';
import type {OpeningPayablesReceipt} from '../bookkeeping/opening-payables-schedule-contract';
import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract';
import {
 parseFinanceAccountHistory,parseFinanceAccountPage,parseFinanceAccountReceipt,
 parseFinanceAccountReference,parseFinanceAccountResolution,financeAccountReviewReason,requireFinanceAccount as check,
} from '../bookkeeping/finance-account-contract';
import type {FinanceAccountDraft,FinanceAccountReference,FinanceAccountHistory} from '../bookkeeping/finance-account-contract';
import {expenseCategoryMappingPurpose,parseExpenseCategoryMappingAccounts,parseFinanceMappingAt,parseFinanceMappingEditor,parseFinanceMappingHistory,parseFinanceMappingHistoryEvidence,parseFinanceMappingOperation,parseFinanceMappingReference} from '../bookkeeping/finance-mapping-contract';
import type {ExpenseCategoryMappingPurpose,FinanceMappingApproval,FinanceMappingPurpose,FinanceMappingReference,FixedFinanceMappingPurpose,FinanceMappingHistoryData} from '../bookkeeping/finance-mapping-contract';

import {
 matchesFinanceTaxApproval,parseFinanceTaxHistory,parseFinanceTaxOperation,parseFinanceTaxPreview,parseFinanceTaxReference,
} from '../bookkeeping/finance-tax-contract';
import type {FinanceTaxApproval,FinanceTaxReference,FinanceTaxScope} from '../bookkeeping/finance-tax-contract';

import {
 moneyChannelReceiptMatches,parseMoneyChannelAccounts,parseMoneyChannelHistory,parseMoneyChannelOperation,
 parseMoneyChannelPage,parseMoneyChannelReference,
} from '../bookkeeping/finance-money-channel-contract';
import type {MoneyChannelDraft,MoneyChannelKind,MoneyChannelReference,MoneyChannelScope} from '../bookkeeping/finance-money-channel-contract';

import {parseInvoicePreparation} from '../bookkeeping/invoice-preparation-contract';
import {parseInvoiceDraftInput,parseInvoiceDraftOperation,parseInvoiceDraftPage,parseInvoiceDraftRead,parseInvoiceDraftReference} from '../bookkeeping/invoice-draft-contract';
import type {InvoiceDraftInput,InvoiceDraftReference} from '../bookkeeping/invoice-draft-contract';

import {parseInvoiceIssueReadiness,parseInvoiceIssueTaxRequest} from '../bookkeeping/invoice-issue-tax-review-contract';
import type {InvoiceIssueJurisdictions} from '../bookkeeping/invoice-issue-tax-review-contract';
import {parseInvoiceIssueReference,parseInvoiceIssueRequest,parseInvoiceIssueResult,parseIssuedInvoice,
 parseReviewedInvoiceIssue} from '../bookkeeping/issued-invoice-contract';
import {invoiceTaxJurisdiction,parseInvoiceTaxMappingApproval,parseInvoiceTaxMappingEditor,parseInvoiceTaxMappingReference,parseInvoiceTaxMappingResult}
 from '../bookkeeping/invoice-tax-payable-contract';
import {parseInvoiceExemptionApproval,parseInvoiceExemptionEditor,parseInvoiceExemptionResult,parseInvoiceExemptionTarget}
 from '../bookkeeping/invoice-exemption-contract';
import {parseInvoiceSetupRead,parseInvoiceSetupResult,parseInvoiceSetupWrite} from '../bookkeeping/invoice-setup-contract';
import {parseInvoiceOutstanding} from '../bookkeeping/invoice-outstanding-contract';
import {startFinanceActivity} from './finance-activity';
import {directReceiptMatchesInput,parseDirectReceiptInput,parseDirectReceiptOptions,parseDirectReceiptTipOptions,parseDirectReceiptReference,
 parseDirectReceiptResult} from '../bookkeeping/direct-receipt-contract';
import {parseServiceRefundCredits,parseServiceRefundInput,parseServiceRefundOptions,parseServiceRefundReference,parseServiceRefundResult,
 serviceRefundMatchesInput,serviceRefundRefusal} from '../bookkeeping/service-refund-contract';
import {parseSameDayExpenseInput,parseSameDayExpenseOptions,parseSameDayExpenseReference,parseSameDayExpenseResult,
 sameDayExpenseMatchesInput} from '../bookkeeping/expenses/same-day-expense-contract';
import {parseFictionalJournal,parseFictionalTrialBalance} from '../bookkeeping/trial-balance-contract';
import {parseFictionalJournalV2,parseFictionalTrialBalanceV2} from '../bookkeeping/posted-report-v2-contract';
import {parseFictionalJournalV3,parseFictionalTrialBalanceV3} from '../bookkeeping/posted-report-v3-contract';
import {allocationUnapplicationMatchesInput,parseAllocationUnapplicationInput,parseAllocationUnapplicationOptions,
 parseAllocationUnapplicationReference,parseAllocationUnapplicationResult,parseInvoicePaymentAllocations}
 from '../bookkeeping/allocation-unapplication-contract';
import {fundApplicationMatchesInput,parseFundApplicationInput,parseFundApplicationOptions,parseReceivableFundApplicationOptions,
 parseFundApplicationReference,parseFundApplicationResult} from '../bookkeeping/fund-application-contract';
import {heldTipMatchesInput,parseHeldTipInput,parseHeldTipOptions,parseHeldTipReference,parseHeldTipResult} from '../bookkeeping/held-tip-contract';
import {invoiceCreditMatchesInput,invoiceCreditRefusal,parseInvoiceCreditInput,parseInvoiceCreditOptions,
 parseInvoiceCreditReference,parseInvoiceCreditResult} from '../bookkeeping/invoice-credit-contract';
import {pairedInvoiceCreditRefusal,parsePairedInvoiceCreditInput,parsePairedInvoiceCreditOptions,
 parsePairedInvoiceCreditReference,parsePairedInvoiceCreditResolution,parsePairedInvoiceCreditResult} from '../bookkeeping/paired-invoice-credit-contract';
import {parseFictionalJournalV4,parseFictionalTrialBalanceV4} from '../bookkeeping/posted-report-v4-contract';
import {parseFictionalJournalV5,parseFictionalTrialBalanceV5} from '../bookkeeping/posted-report-v5-contract';
import {parseFictionalJournalV6,parseFictionalTrialBalanceV6} from '../bookkeeping/posted-report-v6-contract';
import {parseFictionalJournalV7,parseFictionalTrialBalanceV7} from '../bookkeeping/posted-report-v7-contract';
import {parseRefundTransferInput,parseRefundTransferFeeOption,parseRefundTransferOptions,parseRefundTransferReference,parseRefundTransferResult,refundTransferMatchesInput,refundTransferRefusal} from '../bookkeeping/refund-transfer-adjustment-contract';
import type {RefundTransferKind} from '../bookkeeping/refund-transfer-adjustment-contract';
import {parseFictionalJournalV10,parseFictionalTrialBalanceV10} from '../bookkeeping/posted-report-v10-contract';
import {parseFictionalJournalV11} from '../bookkeeping/posted-report-v11-contract';
import {parseFictionalJournalV12} from '../bookkeeping/posted-report-v12-contract';
import {parseFictionalJournalV13} from '../bookkeeping/posted-report-v13-contract';
import {parseFictionalJournalV14} from '../bookkeeping/posted-report-v14-contract';
import {parseFictionalJournalV16,parseFictionalTrialBalanceV11} from '../bookkeeping/supplier-payable-report-contract';
import {parseFictionalJournalV15} from '../bookkeeping/posted-report-v15-contract';
import {parseFictionalJournalV9,parseFictionalTrialBalanceV9} from '../bookkeeping/posted-report-v9-contract';
import {parseFictionalJournalV8,parseFictionalTrialBalanceV8} from '../bookkeeping/posted-report-v8-contract';
import {parseTipReturnInput,parseTipReturnOptions,parseTipReturnReference,parseTipReturnResult,tipReturnMatchesInput,tipReturnRefusal}
 from '../bookkeeping/tip-return-contract';
import {collectionFailureMatchesInput,collectionFailureRefusal,parseCollectionFailureInput,parseCollectionFailureOptions,parseCollectionFailurePayments,
 parseCollectionFailureReference,parseCollectionFailureResult} from '../bookkeeping/collection-failure-contract';
import {excessReturnMatchesInput,openingExcessReturnMatchesInput,excessReturnRefusal,parseExcessReturnInput,parseOpeningExcessReturnInput,parseExcessReturnOptions,parseOpeningExcessReturnOptions,
 parseExcessReturnReference,parseExcessReturnResult} from '../bookkeeping/excess-return-contract';
import {parseCustomerFundsReport} from '../bookkeeping/customer-funds-report-contract';
import {parseReceivableAging} from '../bookkeeping/receivable-aging-contract';
import type {Proof} from './authentication';

import {collectionFailureRecreditMatchesInput, collectionFailureRecreditRefusal, parseCollectionFailureRecreditInput,
 parseCollectionFailureRecreditList, parseCollectionFailureRecreditOptions, parseCollectionFailureRecreditReference,
 parseCollectionFailureRecreditResult} from '../bookkeeping/collection-failure-recredit-contract';

import {groupedRecreditMatchesInput, parseGroupedRecreditInput, parseGroupedRecreditOptions, parseGroupedRecreditReference,
 parseGroupedRecreditResult} from '../bookkeeping/collection-failure-grouped-recredit-contract';
import {parseStatementDraft,parseStatementReference,parseStatementResult,statementStagingRefusals} from '../bookkeeping/statement-staging-contract';
import type {StatementDraft,StatementReference} from '../bookkeeping/statement-staging-contract';
import {parseStatementMatchSnapshot} from '../bookkeeping/statement-match-review';
import {parseStatementMatchDraftInput,parseStatementMatchDraftRead,parseStatementMatchDraftSave,statementMatchDraftRefusals} from '../bookkeeping/statement-match-draft-contract';
import type {StatementMatchDraftInput} from '../bookkeeping/statement-match-draft-contract';
import {parseSupplierBillDraftPage,parseSupplierBillDraftPayload,parseSupplierBillDraftReference,parseSupplierBillDraftResult,
 parseSupplierBillDraftReview,supplierBillDraftRefusals} from '../bookkeeping/expenses/supplier-bill-draft-contract';
import type {SupplierBillDraftPayload,SupplierBillDraftReference} from '../bookkeeping/expenses/supplier-bill-draft-contract';
import {parseSupplierAccrualRequest,parseSupplierSettlementRequest,parseSupplierSettlementOptions,parseSupplierOperationReference,parseSupplierOperationResult,supplierPostingRefusals} from '../bookkeeping/expenses/supplier-payable-posting-contract';
import {parseSupplierPayableReview,parseSupplierPayableReviewRequest,supplierPayableReviewRefusals} from '../bookkeeping/expenses/supplier-payable-review-contract';
import type {SupplierPayableReviewRequest} from '../bookkeeping/expenses/supplier-payable-review-contract';
import {parseSupplierPayableRegister} from '../bookkeeping/expenses/supplier-payable-register-contract';
import {parseFictionalTrialBalanceV12} from '../bookkeeping/opening-posted-report-contract';
import {parseFictionalJournalV17} from '../bookkeeping/opening-journal-report-contract';
import {parseOpeningLedgerSource} from '../bookkeeping/opening-ledger-source-contract';
import {expenseDate} from '../bookkeeping/expenses/expense-contract';
import {parseOpeningDraft,parseOpeningProjection,parseOpeningReference,parseOpeningResult} from '../bookkeeping/opening-worksheet-contract';
import type {OpeningDraft,OpeningReference} from '../bookkeeping/opening-worksheet-contract';
import {parseRecordedIncomeStatement,parseRecordedIncomeStatementV2,parseRecordedIncomeStatementV3} from '../bookkeeping/recorded-income-statement';
import {parseOpeningArInput,verifyOpeningArPreview} from '../bookkeeping/opening-receivables-preview';
import type {OpeningArInput} from '../bookkeeping/opening-receivables-preview';
import {parseOpeningArOperation,parseOpeningArSave,parseOpeningArStored} from '../bookkeeping/opening-receivables-schedule-contract';
import {parseOpeningFundsOperation,parseOpeningFundsSave,parseOpeningFundsStored} from '../bookkeeping/opening-funds-schedule-contract';
import {parseOpeningPayablesOperation,parseOpeningPayablesSave,parseOpeningPayablesStored} from '../bookkeeping/opening-payables-schedule-contract';
import type {OpeningPayablesInput} from '../bookkeeping/opening-payables-contract';
import type {OpeningFundsInput} from '../bookkeeping/opening-funds-contract';

export type OwnerFeeFundingMode='custody'|'mixed';
export type FinanceAccountContext=Readonly<{reportPdfDownloads?:boolean;unclassifiedReports176?:boolean;unclassifiedResolutionSources176?:boolean;unclassifiedOutflows174?:boolean;unclassifiedResolutionReferences176?:boolean;periodClosing168?:boolean;periodReopening167?:boolean;heldTaxClassifications167?:boolean;heldOwnerPersonalBoundaries167?:boolean;heldOwnerMatching167?:boolean;heldInitialCustodyReviews167?:boolean;heldOwnerBalances167?:boolean;heldCustodyCloseReviews167?:boolean;heldOrderedCustodyCloseReviews167?:boolean;heldOwnerOwnership167?:boolean;heldDocumentReviews167?:boolean;heldDocumentDuplicates167?:boolean;heldSupplierExpenseCancellation167?:boolean;heldSupplierCancellation167?:boolean;heldCancelledCosts167?:boolean;heldDuplicateReviews167?:boolean;custodyReviewHistory?:boolean;custodyIntervalReviews?:boolean;ownerExternalAliases?:boolean;custodyReceipts?:boolean;custodyReceiptFees?:boolean;feeOriginalCurrentRead?:boolean;ownerFundedFees?:boolean;ownerExternalMatching?:boolean;ownerExternalEvidence?:boolean;ownerActualReturns?:boolean;ownerMoney?:boolean;ownerRepayments?:boolean;ownerCapitalReturns?:boolean;ownerFundingEdits?:boolean;ownerReturnReversals?:boolean;businessId:string;recoveryEpoch:string|null;writeState:'ready'|'paused';binding:string;fixedMappings:boolean;mappingHistoryEvidence?:boolean;historyEvidence?:boolean;taxProfiles:boolean;categoryMappings:boolean;moneyChannels:boolean;openingWorksheet?:boolean;openingArPreview?:boolean;openingFunds?:boolean;openingPostedReports?:boolean;ownerMoneyReports?:boolean;feeReports?:boolean;feeAttribution?:boolean;moneyAccountFees?:boolean;embeddedTransferFees?:boolean;embeddedReceiptFees?:boolean;embeddedRefundFees?:boolean;openingJournalCommands?:boolean;periodCloseControls?:boolean;closeWorkReviews?:boolean;businessTransfers?:boolean;transferTransitControl?:boolean;openingTransferSettlements?:boolean;openingBalanceDetails?:boolean;openingPayables?:boolean;openingDocumentUploads?:boolean;statementStaging?:boolean;statementMatchReview?:boolean;statementMatchDrafts?:boolean;supplierBillDrafts?:boolean;supplierPayableReview?:boolean;supplierPayablePosting?:boolean;supplierOriginalUploads?:boolean;supplierPayableReports?:boolean;recordedIncomeStatement?:boolean;invoicePreparation:boolean;invoiceDrafts:boolean;invoiceIssueTaxReview:boolean;invoiceIssue?:boolean;invoiceOutstanding?:boolean;directReceipts?:boolean;excessReceipts?:boolean;excessReturns?:boolean;tipReturns?:boolean;collectionFailures?:boolean;collectionFailureRecredits?:boolean;collectionFailureGroupedRecredits?:boolean;collectionFailureTipReinstatements?:boolean;refundTransfers?:boolean;directReceiptTips?:boolean;refundTransferFees?:boolean;sameDayExpenses?:boolean;trialBalance?:boolean;paymentCorrections?:boolean;fundApplications?:boolean;heldTips?:boolean;invoiceCredits?:boolean;paidInvoiceCredits?:boolean;serviceRefunds?:boolean;receivableAging?:boolean;customerFundsReport?:boolean}>;
const bindingPattern=/^[A-Za-z0-9_-]{43}$/;
const knownFailure=['RECOVERY_REVIEW_REQUIRED','FINANCE_ACCOUNT_SIGN_IN_REQUIRED','FINANCE_ACCOUNT_SETUP_REQUIRED'] as const;
const invoiceDraftPendingKey='crest.invoice-draft.pending-reference.v1';
const invoiceIssuePendingKey='crest.invoice-issue.pending-reference.v1';
const directReceiptPendingKey='crest.direct-receipt.pending-reference.v1';
const paymentCorrectionPendingKey='crest.payment-correction.pending-reference.v1';
const fundApplicationPendingKey='crest.fund-application.pending-reference.v1';
const heldTipPendingKey='crest.held-tip.pending-reference.v1';
const invoiceCreditPendingKey='crest.invoice-credit.pending-reference.v1';
const paidInvoiceCreditPendingKey='crest.paid-invoice-credit.pending-reference.v1';
const sameDayExpensePendingKey='crest.expense-post.pending-reference.v1';
const invoiceDraftFailure=[...knownFailure,'INVOICE_DRAFT_JOB_REQUIRED','INVOICE_DRAFT_COMPLETED_SCOPE_REQUIRED'] as const;
const pendingKey='crest.finance-account.pending-reference.v1';
export class OpeningReportChanged extends Error {constructor(){super('OPENING_REPORT_SNAPSHOT_CHANGED');}}
export class ReconciliationReviewRefused extends Error {readonly reason:typeof reconciliationRefusals[number];constructor(reason:typeof reconciliationRefusals[number]){super(reason);this.reason=reason;}}
type Pending=Readonly<{businessId:string;binding:string;reference:FinanceAccountReference}>;
const mappingPendingKey='crest.finance-mapping.pending-reference.v1';
type MappingPending=Readonly<{businessId:string;binding:string;reference:FinanceMappingReference}>;
const mappingFailure=[...knownFailure,'FINANCE_MAPPING_VERSION_CONFLICT','FINANCE_MAPPING_EFFECTIVE_ORDER_REQUIRED',
 'FINANCE_MAPPING_ACCOUNT_REQUIRED','FINANCE_MAPPING_CLOSURE_REQUIRED'] as const;

const taxPendingKey='crest.finance-tax.pending-reference.v1';
type TaxPending=Readonly<{businessId:string;binding:string;reference:FinanceTaxReference}>;
const taxFailure=[...knownFailure,'FINANCE_TAX_VERSION_CONFLICT','FINANCE_TAX_EFFECTIVE_ORDER_REQUIRED'] as const;

const channelPendingKey='crest.finance-money-channel.pending-reference.v1';
type ChannelPending=Readonly<{businessId:string;binding:string;reference:MoneyChannelReference}>;
const channelFailure=[...knownFailure,'FINANCE_CHANNEL_VERSION_CONFLICT','FINANCE_CHANNEL_EFFECTIVE_ORDER_REQUIRED',
 'FINANCE_CHANNEL_ACCOUNT_REQUIRED','FINANCE_CHANNEL_ACCOUNT_PINNED','FINANCE_CHANNEL_IDENTITY_RETAINED'] as const;

async function post(route:string,body:object,signal:AbortSignal,binding?:string,existingProof?:Proof){
 if(typeof window!=='undefined'&&route!=='unclassified-outflow-save'&&/(?:^|-)(save|release|issue|post|approve|confirm|record|submit|prepare)$/.test(route))check(window.sessionStorage.getItem('crest.unclassified-outflow.pending-reference.v1')===null);
 if(typeof window!=='undefined'&&route!=='period-closing-save'&&/(?:^|-)(save|release|issue|post|approve|confirm|record|submit|prepare)$/.test(route))check(createPendingPeriodClosingStore(window.sessionStorage).read()===null);
 if(typeof window!=='undefined'&&route!=='period-reopening-save'&&/(?:^|-)(save|release|issue|post|approve|confirm|record|submit|prepare)$/.test(route))check(createPendingPeriodReopeningStore(window.sessionStorage).read()===null);
 if(typeof window!=='undefined'&&(route==='custody-interval-review-save'||route==='custody-initial-review-save'))check(['owner-external-alias','owner-external-evidence','owner-external-match','owner-actual-return','owner-repayment','owner-capital-return','owner-funding-edit','owner-return-reversal'].every(name=>window.sessionStorage.getItem('crest.'+name+'.pending-reference.v1')===null));
 if(typeof window!=='undefined'&&((route.startsWith('owner-money-')&&route.endsWith('-save'))||['owner-external-evidence-save','owner-external-match-save','owner-external-match-release','owner-external-alias-save'].includes(route)))check(createPendingCustodyIntervalReviewStore(window.sessionStorage).read()===null);
 if(typeof window!=='undefined'&&(route==='owner-external-evidence-save'||route==='owner-external-match-save'||route==='owner-external-match-release'))check(createPendingOwnerExternalAliasStore(window.sessionStorage).read()===null);
 if(typeof window!=='undefined'&&route==='owner-external-alias-save')check(createPendingOwnerExternalEvidenceStore(window.sessionStorage).read()===null&&createPendingOwnerExternalMatchStore(window.sessionStorage).read()===null);
 // An unresolved evidence write interlocks other owner-money mutations, including
 // editors that were already open before this evidence request was submitted.
 if(typeof window!=='undefined'&&route.startsWith('owner-money-')&&route.endsWith('-save'))check(createPendingOwnerExternalEvidenceStore(window.sessionStorage).read()===null);
 if(typeof window!=='undefined'&&((route.startsWith('owner-money-')&&route.endsWith('-save'))||route==='owner-external-evidence-save'))check(createPendingOwnerExternalMatchStore(window.sessionStorage).read()===null);
 if(typeof window!=='undefined'&&(route==='owner-external-match-save'||route==='owner-external-match-release'))check(createPendingOwnerExternalEvidenceStore(window.sessionStorage).read()===null);
 const finish=route==='context'||route==='invoice-outstanding'?()=>{}:startFinanceActivity();
 try{
 const bounded=AbortSignal.any([signal,AbortSignal.timeout(40000)]),proof=existingProof??await authentication.session(bounded);
 check(!bounded.aborted&&bindingPattern.test(proof.csrfToken)&&proof.expiresAt>Date.now());
 const response=await fetch('/api/business/finance-accounts/'+route,{
  method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
  headers:{'content-type':'application/json','x-crest-csrf':proof.csrfToken,...(binding?{'x-crest-edit-binding':binding}:{})},
  body:JSON.stringify(body),signal:bounded,
 });
 check(response.headers.get('cache-control')?.includes('no-store')
  &&/^application\/json(?:;\s*charset=utf-8)?$/i.test(response.headers.get('content-type')??''));
 const reader=response.body?.getReader();check(reader);
 const decoder=new TextDecoder('utf-8',{fatal:true});let text='',bytes=0;
 try{
  for(;;){
   const part=await reader.read();
   if(part.done)break;
   bytes+=part.value.byteLength;check(bytes<=(route.startsWith('unclassified-')?8388608:route.startsWith('period-closing-')||route.startsWith('period-reopening-')?8388608:route.startsWith('custody-initial-review-')?8388608:route.startsWith('custody-interval-review-')||route==='owner-external-alias-workspace'||route==='owner-custody-interval-aliases'?6291456:route.startsWith('owner-external-match-')?4194304:route.startsWith('owner-external-evidence-')?2097152:route.startsWith('close-work-review-')?2097152:route.startsWith('fee-attribution-')?4194304:(route.startsWith('money-account-fee-')||route.startsWith('owner-money-'))?1048576:route.startsWith('period-close-')?16777216:route==='statement-reconciliation-workspace'?6291456:route.startsWith('opening-journal-')?3145728:route==='statement-reconciliation-review'?3145728:route.startsWith('opening-balance-details-')?4325376:route.startsWith('opening-worksheet-allocations-')?4325376:route.startsWith('opening-worksheet-payables-')?2162688:route==='trial-balance'||route==='recorded-income-statement'||route==='statement-match-review'||route.startsWith('opening-worksheet-funds-')?2097152:route==='invoice-preparation'||route==='invoice-draft-read'||route==='invoice-issue-tax-review'
    ||route==='invoice-issue-prepare'||route==='invoice-issue-read'||route==='receipt-options'||route==='custody-receipt-options'||route==='custody-receipt-plain-options'||route==='expense-post-options'
    ||route==='opening-report-journal'||route==='excess-return-opening-options'||route==='fund-application-options'||route==='fund-application-receivable-options'||route==='held-tip-options'||route==='collection-failure-options'||route==='payment-recredit-options'||route==='grouped-payment-recredit-options'||route==='refund-transfer-options'?1048576:196608)&&!bounded.aborted);
   text+=decoder.decode(part.value,{stream:true});
  }
  text+=decoder.decode();
 }finally{void reader.cancel().catch(()=>undefined);reader.releaseLock();}
 return {unclassifiedResolutionSources176:response.headers.get('x-crest-unclassified-resolution-sources-176')==='1',unclassifiedReports176:response.headers.get('x-crest-unclassified-reports-176')==='1',unclassifiedResolutionReferences176:response.headers.get('x-crest-unclassified-resolution-references-176')==='1',unclassifiedOutflows174:response.headers.get('x-crest-unclassified-outflows-174')==='1',periodClosing168:response.headers.get('x-crest-period-closing-168')==='1'&&response.headers.get('x-crest-owner-workspace-167')==='1',periodReopening167:response.headers.get('x-crest-period-reopening-167')==='1'&&response.headers.get('x-crest-owner-workspace-167')==='1',status:response.status,value:JSON.parse(text) as unknown,binding:response.headers.get('x-crest-edit-binding'),
  fixedMappings:response.headers.get('x-crest-finance-fixed-mappings')==='1',
  mappingHistoryEvidence:response.headers.get('x-crest-finance-mapping-history-evidence')==='1',
  historyEvidence:response.headers.get('x-crest-finance-history-evidence')==='1',
  taxProfiles:response.headers.get('x-crest-finance-tax-profiles')==='1',
  categoryMappings:response.headers.get('x-crest-finance-category-mappings')==='1',
  moneyChannels:response.headers.get('x-crest-finance-money-channels')==='1',
  statementMatchReview:response.headers.get('x-crest-statement-match-review')==='1',
  statementMatchDrafts:response.headers.get('x-crest-statement-match-drafts')==='1',
  supplierBillDrafts:response.headers.get('x-crest-supplier-bill-drafts')==='1',
  supplierOriginalUploads:response.headers.get('x-crest-supplier-original-uploads')==='1',
  openingDocumentUploads:response.headers.get('x-crest-opening-document-uploads')==='1',
  supplierPayablePosting:response.headers.get('x-crest-supplier-payable-posting')==='1',
  supplierPayableReports:response.headers.get('x-crest-supplier-payable-reports')==='1',
  supplierPayableReview:response.headers.get('x-crest-supplier-payable-review')==='1',
  ...(response.headers.get('x-crest-report-pdf-downloads')==='1'?{reportPdfDownloads:true}:{}),
  statementStaging:response.headers.get('x-crest-statement-staging')==='1',
  openingWorksheet:response.headers.get('x-crest-opening-worksheet')==='1',
  periodCloseControls:response.headers.get('x-crest-period-close-controls')==='1',
  heldDuplicateReviews167:response.headers.get('x-crest-held-duplicate-reviews-167')==='1',
  heldCancelledCosts167:response.headers.get('x-crest-held-cancelled-costs-167')==='1',
  heldDocumentReviews167:response.headers.get('x-crest-held-document-reviews-167')==='1',
  heldDocumentDuplicates167:response.headers.get('x-crest-held-document-duplicates-167')==='1',
  heldInitialCustodyReviews167:response.headers.get('x-crest-held-initial-custody-reviews-167')==='1',
  heldOwnerBalances167:response.headers.get('x-crest-held-owner-balances-167')==='1',
  heldCustodyCloseReviews167:response.headers.get('x-crest-held-custody-reviews-167')==='1',
  heldOrderedCustodyCloseReviews167:response.headers.get('x-crest-held-ordered-custody-reviews-167')==='1',
  heldOwnerOwnership167:response.headers.get('x-crest-held-owner-ownership-167')==='1',
  heldOwnerMatching167:response.headers.get('x-crest-held-owner-matching-167')==='1',
  heldOwnerPersonalBoundaries167:response.headers.get('x-crest-held-owner-personal-boundaries-167')==='1',
  heldTaxClassifications167:response.headers.get('x-crest-held-tax-classifications-167')==='1',
  heldSupplierExpenseCancellation167:response.headers.get('x-crest-held-supplier-expense-cancellation-167')==='1',
  heldSupplierCancellation167:response.headers.get('x-crest-held-supplier-cancellation-167')==='1',
  closeWorkReviews:response.headers.get('x-crest-close-work-reviews')==='1',
  openingTransferSettlements:response.headers.get('x-crest-opening-transfer-settlements')==='1',
  ownerReturnReversals:response.headers.get('x-crest-owner-return-reversals')==='1',
  ownerFundingEdits:response.headers.get('x-crest-owner-funding-edits')==='1',
  ownerCapitalReturns:response.headers.get('x-crest-owner-capital-returns')==='1',
  ownerRepayments:response.headers.get('x-crest-owner-repayments')==='1',
  ownerExternalMatching:response.headers.get('x-crest-owner-external-matching')==='1',
  ownerExternalEvidence:response.headers.get('x-crest-owner-external-evidence')==='1',
  ownerActualReturns:response.headers.get('x-crest-owner-actual-returns')==='1',
  ownerMoney:response.headers.get('x-crest-owner-money')==='1',
  businessTransfers:response.headers.get('x-crest-business-transfers')==='1',
  transferTransitControl:response.headers.get('x-crest-transfer-transit-control')==='1',
  openingJournalCommands:response.headers.get('x-crest-opening-journal-commands')==='1',
  recordedIncomeStatement:response.headers.get('x-crest-recorded-income-statement')==='1',
  openingArPreview:response.headers.get('x-crest-opening-ar-preview')==='1',
  openingBalanceDetails:response.headers.get('x-crest-opening-balance-details')==='1',
  openingReviewer:response.headers.get('x-crest-opening-reviewer'),
  openingSourceWorksheetRevision:response.headers.get('x-crest-opening-worksheet-revision'),
  openingFunds:response.headers.get('x-crest-opening-funds')==='1',
  openingPostedReports:response.headers.get('x-crest-opening-posted-reports')==='1',
  ownerMoneyReports:response.headers.get('x-crest-owner-money-reports')==='1',
  feeReports:response.headers.get('x-crest-fee-reports')==='1',
  feeAttribution:response.headers.get('x-crest-fee-attribution')==='1',
  moneyAccountFees:response.headers.get('x-crest-money-account-fees')==='1',
  ownerFundedFees:response.headers.get('x-crest-owner-funded-fees')==='1',
  feeOriginalCurrentRead:response.headers.get('x-crest-fee-original-current-read')==='1',
  embeddedTransferFees:response.headers.get('x-crest-embedded-transfer-fees')==='1',
  embeddedReceiptFees:response.headers.get('x-crest-embedded-receipt-fees')==='1',
  custodyReviewHistory:response.headers.get('x-crest-custody-review-history')==='1',
  custodyIntervalReviews:response.headers.get('x-crest-custody-interval-reviews')==='1',
  ownerExternalAliases:response.headers.get('x-crest-owner-external-aliases')==='1',
  custodyReceipts:response.headers.get('x-crest-custody-receipts')==='1'&&response.headers.get('x-crest-owner-money')==='1',
  custodyReceiptFees:response.headers.get('x-crest-custody-receipt-fees')==='1'&&response.headers.get('x-crest-owner-money')==='1',
  embeddedRefundFees:response.headers.get('x-crest-embedded-refund-fees')==='1',
  openingPayables:response.headers.get('x-crest-opening-payables')==='1',
  invoicePreparation:response.headers.get('x-crest-invoice-preparation')==='1',
  invoiceDrafts:response.headers.get('x-crest-invoice-drafts')==='1',
  invoiceIssueTaxReview:response.headers.get('x-crest-invoice-issue-tax-review')==='1',
  invoiceIssue:response.headers.get('x-crest-invoice-issue')==='1',
  invoiceOutstanding:response.headers.get('x-crest-invoice-outstanding')==='1',
  directReceipts:response.headers.get('x-crest-direct-receipts')==='1',
  excessReceipts:response.headers.get('x-crest-excess-receipts')==='1',
  excessReturns:response.headers.get('x-crest-excess-returns')==='1',
  tipReturns:response.headers.get('x-crest-tip-returns')==='1',
  collectionFailures:response.headers.get('x-crest-collection-failures')==='1',
  collectionFailureRecredits:response.headers.get('x-crest-collection-failure-recredits')==='1',
  collectionFailureGroupedRecredits:response.headers.get('x-crest-collection-failure-grouped-recredits')==='1',
  collectionFailureTipReinstatements:response.headers.get('x-crest-collection-failure-tip-reinstatements')==='1',
  refundTransfers:response.headers.get('x-crest-refund-transfers')==='1',
  directReceiptTips:response.headers.get('x-crest-direct-receipt-tips')==='1',
  refundTransferFees:response.headers.get('x-crest-refund-transfer-fees')==='1',
  paymentCorrections:response.headers.get('x-crest-payment-corrections')==='1',
  fundApplications:response.headers.get('x-crest-fund-applications')==='1',
  heldTips:response.headers.get('x-crest-held-tips')==='1',
  invoiceCredits:response.headers.get('x-crest-invoice-credits')==='1',
  paidInvoiceCredits:response.headers.get('x-crest-paid-invoice-credits')==='1',
  serviceRefunds:response.headers.get('x-crest-service-refunds')==='1',
  receivableAging:response.headers.get('x-crest-receivable-aging')==='1',
  customerFundsReport:response.headers.get('x-crest-customer-funds-report')==='1',
  sameDayExpenses:response.headers.get('x-crest-same-day-expenses')==='1',
  trialBalance:response.headers.get('x-crest-trial-balance')==='1'};
 }finally{finish();}
}

async function submitSupplierPosting(context:FinanceAccountContext,route:'supplier-payable-accrual'|'supplier-payable-settlement',
 input:ReturnType<typeof parseSupplierAccrualRequest>|ReturnType<typeof parseSupplierSettlementRequest>,signal:AbortSignal){
 check(context.supplierPayablePosting&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
 const {status,value}=await post(route,input,signal,context.binding);
 if(status===409&&exact(value,['error'])){
  const reason=supplierPostingRefusals.find(code=>code===value.error);
  if(reason)return {state:'refused' as const,reason};
 }
 check(status===200||status===409);
 const result=parseSupplierOperationResult(value,context.businessId,input.reference);
 check(result.state!=='absent');
 return result;
}

export const financeAccounts={
 async authorizeReportPdfDownload(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  const metadata=parseReportDownloadMetadata(input);check(metadata.businessId===context.businessId);
  const {status,value}=await post('report-download-access',{metadata},signal,context.binding);check(status===200);
  return parseReportDownloadAccess(value,metadata);
 },
 ...createUnclassifiedOutflowApi(post),
 async reviewPeriodClosing(context:FinanceAccountContext,scope:Readonly<{requestedOn:string;periodId:string;expectedGeneration:string}>,confirmation:unknown,signal:AbortSignal){
  check(context.periodClosing168&&customerDate(scope.requestedOn)&&customerUuid(scope.periodId)&&customerVersion(scope.expectedGeneration,true));
  const {status,value}=await post('period-closing-review',{...scope,confirmation},signal,context.binding);check(status===200||status===409);
  return parsePeriodClosingBrowserReview(value,context.businessId,scope.requestedOn,scope.periodId,scope.expectedGeneration,confirmation);
 },
 async savePeriodClosing(context:FinanceAccountContext,requestedOn:string,value:unknown,signal:AbortSignal){
  check(context.periodClosing168&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&customerDate(requestedOn));const save=parsePeriodClosingBody(value);check(save.reference.recoveryEpoch===context.recoveryEpoch);
  if(typeof window!=='undefined'){createPendingPeriodClosingStore(window.sessionStorage).require(pendingPeriodClosing({schemaVersion:1,businessId:context.businessId,binding:context.binding,reference:save.reference}));const inventory=financePendingInventory(window.sessionStorage);check(inventory.state==='checked'&&inventory.items.every(item=>item.id==='period-closing'));}
  const {status,value:response}=await post('period-closing-save',{requestedOn,reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);const result=parsePeriodClosingResultWire(response,context.businessId,save.reference,save);check(result.state==='committed'||result.state==='conflict'||result.state==='blocked'||result.state==='retired'||result.state==='review_required');return result;
 },
 async lookupPeriodClosing(context:FinanceAccountContext,value:unknown,signal:AbortSignal){check(context.periodClosing168);const reference=parsePeriodClosingReference(value),{status,value:response}=await post('period-closing-lookup',{reference},signal,context.binding);check(status===200);return parsePeriodClosingResultWire(response,context.businessId,reference);},
 async retirePeriodClosing(context:FinanceAccountContext,value:unknown,reason:string,signal:AbortSignal){check(context.periodClosing168&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const reference=parsePeriodClosingReference(value),{status,value:response}=await post('period-closing-retire',{reviewEpoch:context.recoveryEpoch,reference,reason},signal,context.binding);check(status===200);const result=parsePeriodClosingResultWire(response,context.businessId,reference);check(result.state==='committed'||result.state==='retired'||result.state==='review_required');return result;},
 async savePeriodReopening(context:FinanceAccountContext,value:unknown,signal:AbortSignal){
  check(context.periodReopening167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parsePeriodReopeningBody(value);check(save.reference.recoveryEpoch===context.recoveryEpoch);
  if(typeof window!=='undefined'){createPendingPeriodReopeningStore(window.sessionStorage).require(pendingPeriodReopening({schemaVersion:1,businessId:context.businessId,binding:context.binding,reference:save.reference}));const inventory=financePendingInventory(window.sessionStorage);check(inventory.state==='checked'&&inventory.items.every(item=>item.id==='period-reopening'));}
  const {status,value:response}=await post('period-reopening-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);const result=await parsePeriodReopeningBrowserResult(response,context.businessId,save.reference);check(result.state==='committed'||result.state==='conflict');if(result.state==='committed')check(result.receipt.periodId===save.periodId&&result.receipt.lockedGeneration===save.expectedGeneration&&result.receipt.reason===save.reason);return result;
 },
 async lookupPeriodReopening(context:FinanceAccountContext,value:unknown,signal:AbortSignal){check(context.periodReopening167);const reference=parsePeriodReopeningReference(value),{status,value:response}=await post('period-reopening-lookup',{reference},signal,context.binding);check(status===200);return parsePeriodReopeningBrowserResult(response,context.businessId,reference);},
 async retirePeriodReopening(context:FinanceAccountContext,value:unknown,reason:string,signal:AbortSignal){check(context.periodReopening167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const reference=parsePeriodReopeningReference(value),{status,value:response}=await post('period-reopening-retire',{reviewEpoch:context.recoveryEpoch,reference,reason},signal,context.binding);check(status===200||status===409);const result=await parsePeriodReopeningBrowserResult(response,context.businessId,reference);check(result.state!=='absent');return result;},
 async ownerExternalMatchWorkspace(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.ownerExternalMatching);const sent=parseOwnerExternalMatchWorkspaceRequest(input),{status,value}=await post('owner-external-match-workspace',sent,signal,context.binding);check(status===200);return parseOwnerExternalMatchWorkspace(value,context.businessId,sent);
 },
 async ownerExternalMatchHistory(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.ownerExternalMatching);const sent=parseOwnerExternalMatchHistoryRequest(input),{status,value}=await post('owner-external-match-history',sent,signal,context.binding);check(status===200);return parseOwnerExternalMatchHistory(value,context.businessId,sent);
 },
 async saveOwnerExternalMatch(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.ownerExternalMatching&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=structuredClone(parseOwnerExternalMatchSave(input));check(save.reference.recoveryEpoch===context.recoveryEpoch);
  const {status,value}=await post('owner-external-match-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);const result=parseOwnerExternalMatchResult(value,context.businessId,{kind:'match',operationId:save.reference.operationId,recoveryEpoch:save.reference.recoveryEpoch,actionId:save.reference.matchId});check(result.state==='committed'||result.state==='conflict');if(result.state==='committed')check(result.receipt.actionKind==='match'&&JSON.stringify(result.receipt.body)===JSON.stringify(save));return result;
 },
 async releaseOwnerExternalMatch(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.ownerExternalMatching&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const release=structuredClone(parseOwnerExternalMatchRelease(input));check(release.reference.recoveryEpoch===context.recoveryEpoch);
  const {status,value}=await post('owner-external-match-release',{reviewEpoch:context.recoveryEpoch,release},signal,context.binding);check(status===200||status===409);const result=parseOwnerExternalMatchResult(value,context.businessId,{kind:'release',operationId:release.reference.operationId,recoveryEpoch:release.reference.recoveryEpoch,actionId:release.reference.releaseId});check(result.state==='committed'||result.state==='conflict');if(result.state==='committed')check(result.receipt.actionKind==='release'&&JSON.stringify(result.receipt.body)===JSON.stringify(release));return result;
 },
 async recoverOwnerExternalMatch(context:FinanceAccountContext,input:unknown,reason:string|null,signal:AbortSignal){
  check(context.ownerExternalMatching&&(reason===null||context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason)));const reference=parseOwnerExternalMatchReference(input),reviewEpoch=context.recoveryEpoch??reference.recoveryEpoch;
  const {status,value}=await post(reason===null?'owner-external-match-lookup':'owner-external-match-retire',{reviewEpoch,reference,...reason===null?{}:{reason}},signal,context.binding);check(status===200||status===409);const result=parseOwnerExternalMatchResult(value,context.businessId,reference);check(result.state!=='conflict'&&(reason===null||result.state!=='absent'));return result;
 },

 async ownerExternalEvidenceDirectory(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.ownerExternalEvidence);const sent=parseOwnerExternalEvidenceDirectoryRequest(input),{status,value}=await post('owner-external-evidence-directory',sent,signal,context.binding);check(status===200);return parseOwnerExternalEvidenceDirectory(value,context.businessId,sent);
 },
 async ownerExternalEvidenceHistory(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.ownerExternalEvidence);const sent=parseOwnerExternalEvidenceHistoryRequest(input),{status,value}=await post('owner-external-evidence-history',sent,signal,context.binding);check(status===200);return parseOwnerExternalEvidenceHistory(value,context.businessId,sent);
 },
 async saveOwnerExternalEvidence(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.ownerExternalEvidence&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=structuredClone(parseOwnerExternalEvidenceSave(input));check(save.reference.recoveryEpoch===context.recoveryEpoch);
  const {status,value}=await post('owner-external-evidence-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);const result=parseOwnerExternalEvidenceResult(value,context.businessId,save.reference);check(result.state==='committed'||result.state==='conflict');
  if(result.state==='committed')check(result.receipt.channelId===save.channelId&&result.receipt.previousRevisionId===save.previousRevisionId&&JSON.stringify(result.receipt.identity)===JSON.stringify(save.identity)&&JSON.stringify(result.receipt.content)===JSON.stringify(save.content));return result;
 },
 async recoverOwnerExternalEvidence(context:FinanceAccountContext,input:unknown,reason:string|null,signal:AbortSignal){
  check(context.ownerExternalEvidence&&(reason===null||context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason)));const reference=parseOwnerExternalEvidenceReference(input),reviewEpoch=context.recoveryEpoch??reference.recoveryEpoch;
  const {status,value}=await post(reason===null?'owner-external-evidence-lookup':'owner-external-evidence-retire',{reviewEpoch,reference,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);const result=parseOwnerExternalEvidenceResult(value,context.businessId,reference);check(reason===null||result.state!=='absent');return result;
 },
 async saveOwnerFundingEdit(context:FinanceAccountContext,value:unknown,signal:AbortSignal){
  check(context.ownerFundingEdits&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const input=structuredClone(parseOwnerFundingEdit(value));check(input.save.reference.recoveryEpoch===context.recoveryEpoch);
  const {status,value:result}=await post('owner-money-funding-edit-save',{reviewEpoch:context.recoveryEpoch,save:input},signal,context.binding);check(status===200||status===409);
  const parsed=parseOwnerFundingEditResult(result,context.businessId,parseOwnerFundingEditReference({direction:input.direction,reference:input.save.reference}));check(ownerFundingEditMatchesInput(parsed,input));return parsed;
 },
 async recoverOwnerFundingEdit(context:FinanceAccountContext,value:unknown,reason:string|null,signal:AbortSignal){
  check(context.ownerFundingEdits&&(reason===null||context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason)));const reference=structuredClone(parseOwnerFundingEditReference(value));
  const {status,value:result}=await post(reason===null?'owner-money-funding-edit-lookup':'owner-money-funding-edit-retire',{reviewEpoch:reason===null?reference.reference.recoveryEpoch:context.recoveryEpoch,reference,...(reason===null?{}:{reason})},signal,context.binding);
  check(status===200||status===409);const parsed=parseOwnerFundingEditResult(result,context.businessId,reference);check(reason===null||parsed.state!=='absent');return parsed;
 },
 async saveOwnerActualReturn(context:FinanceAccountContext,value:unknown,signal:AbortSignal){check(context.ownerActualReturns&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const input=structuredClone(parseOwnerActualReturnInput(value));check(input.reference.recoveryEpoch===context.recoveryEpoch);const {status,value:result}=await post('owner-money-actual-return-save',{reviewEpoch:context.recoveryEpoch,save:input},signal,context.binding);check(status===200||status===409);const parsed=parseOwnerActualReturnResult(result,context.businessId,input.reference);check(parsed.state==='committed'||parsed.state==='conflict');if(parsed.state==='committed'){const r=parsed.receipt;check(r.actualOn===input.actualOn&&r.originalSettlementId===input.originalSettlementId&&r.cents===input.receivedCents&&r.expectedFinanceSequence===input.expectedFinanceSequence&&r.reason===input.reason&&JSON.stringify(r.evidence)===JSON.stringify(input.evidence)&&JSON.stringify(r.custodySlices)===JSON.stringify(input.custodySlices)&&JSON.stringify(r.contributionSlices)===JSON.stringify(input.contributionSlices));}return parsed;},
 async recoverOwnerActualReturn(context:FinanceAccountContext,value:unknown,reason:string|null,signal:AbortSignal){check(context.ownerActualReturns&&(reason===null||context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason)));const reference=structuredClone(parseOwnerActualReturnReference(value));const {status,value:result}=await post(reason===null?'owner-money-actual-return-lookup':'owner-money-actual-return-retire',{reviewEpoch:reason===null?reference.recoveryEpoch:context.recoveryEpoch,reference,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);const parsed=parseOwnerActualReturnResult(result,context.businessId,reference);check(reason===null||parsed.state!=='absent');return parsed;},
 async ownerReturnReview(context:FinanceAccountContext,settlementId:string,actualOn:string,signal:AbortSignal){check(context.ownerReturnReversals&&customerUuid(settlementId)&&customerDate(actualOn));const {status,value}=await post('owner-money-return-reversal-review',{settlementId,actualOn},signal,context.binding);check(status===200);return parseOwnerReturnReview(value,context.businessId,settlementId,actualOn);},
 async saveOwnerCapitalReturnReversal(context:FinanceAccountContext,value:unknown,signal:AbortSignal){check(context.ownerReturnReversals&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const input=structuredClone(parseOwnerCapitalReturnReversalInput(value));check(input.reference.recoveryEpoch===context.recoveryEpoch);const {status,value:result}=await post('owner-money-return-reversal-save',{reviewEpoch:context.recoveryEpoch,save:input},signal,context.binding);check(status===200||status===409);const parsed=parseOwnerCapitalReturnReversalResult(result,context.businessId,input.reference);check(parsed.state==='committed'||parsed.state==='conflict');if(parsed.state==='committed'){const r=parsed.receipt;check(r.actualOn===input.actualOn&&r.originalSettlementId===input.originalSettlementId&&r.reason===input.reason&&JSON.stringify(r.evidence)===JSON.stringify(input.evidence)&&JSON.stringify(r.custodySlices)===JSON.stringify(input.custodySlices)&&JSON.stringify(r.contributionSlices)===JSON.stringify(input.contributionSlices));}return parsed;},
 async recoverOwnerCapitalReturnReversal(context:FinanceAccountContext,value:unknown,reason:string|null,signal:AbortSignal){check(context.ownerReturnReversals&&(reason===null||context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason)));const reference=structuredClone(parseOwnerCapitalReturnReversalReference(value));const {status,value:result}=await post(reason===null?'owner-money-return-reversal-lookup':'owner-money-return-reversal-retire',{reviewEpoch:reason===null?reference.recoveryEpoch:context.recoveryEpoch,reference,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);const parsed=parseOwnerCapitalReturnReversalResult(result,context.businessId,reference);check(reason===null||parsed.state!=='absent');return parsed;},
 async saveOwnerCapitalReturn(context:FinanceAccountContext,value:unknown,signal:AbortSignal){check(context.ownerCapitalReturns&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const input=structuredClone(parseOwnerCapitalReturnInput(value));check(input.reference.recoveryEpoch===context.recoveryEpoch);const {status,value:result}=await post('owner-money-capital-return-save',{reviewEpoch:context.recoveryEpoch,save:input},signal,context.binding);check(status===200||status===409);const parsed=parseOwnerCapitalReturnResult(result,context.businessId,input.reference);check(parsed.state==='committed'||parsed.state==='conflict');if(parsed.state==='committed'){const r=parsed.receipt;check(r.actualOn===input.actualOn&&r.flow===input.flow&&r.reason===input.reason&&JSON.stringify(r.evidence)===JSON.stringify(input.evidence)&&JSON.stringify(r.custody.selectedSlices)===JSON.stringify(input.custodySlices)&&JSON.stringify(r.contributions)===JSON.stringify(input.contributionSlices));}return parsed;},
 async recoverOwnerCapitalReturn(context:FinanceAccountContext,value:unknown,reason:string|null,signal:AbortSignal){check(context.ownerCapitalReturns&&(reason===null||context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason)));const reference=structuredClone(parseOwnerCapitalReturnReference(value));const {status,value:result}=await post(reason===null?'owner-money-capital-return-lookup':'owner-money-capital-return-retire',{reviewEpoch:reason===null?reference.recoveryEpoch:context.recoveryEpoch,reference,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);const parsed=parseOwnerCapitalReturnResult(result,context.businessId,reference);check(reason===null||parsed.state!=='absent');return parsed;},
 async saveOwnerRepayment(context:FinanceAccountContext,value:unknown,signal:AbortSignal){check(context.ownerRepayments&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const input=structuredClone(parseOwnerRepaymentInput(value));check(input.reference.recoveryEpoch===context.recoveryEpoch);const {status,value:result}=await post('owner-money-repayment-save',{reviewEpoch:context.recoveryEpoch,save:input},signal,context.binding);check(status===200||status===409);const parsed=parseOwnerRepaymentResult(result,context.businessId,input.reference);check(parsed.state==='committed'||parsed.state==='conflict');if(parsed.state==='committed'){const r=parsed.receipt;check(r.actualOn===input.actualOn&&r.flow===input.flow&&r.reason===input.reason&&JSON.stringify(r.evidence)===JSON.stringify(input.evidence)&&JSON.stringify(r.custody.selectedSlices)===JSON.stringify(input.custodySlices)&&JSON.stringify(r.obligations)===JSON.stringify(input.obligationSlices));}return parsed;},
 async recoverOwnerRepayment(context:FinanceAccountContext,value:unknown,reason:string|null,signal:AbortSignal){check(context.ownerRepayments&&(reason===null||context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason)));const reference=structuredClone(parseOwnerRepaymentReference(value));const {status,value:result}=await post(reason===null?'owner-money-repayment-lookup':'owner-money-repayment-retire',{reviewEpoch:reason===null?reference.recoveryEpoch:context.recoveryEpoch,reference,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);const parsed=parseOwnerRepaymentResult(result,context.businessId,reference);check(reason===null||parsed.state!=='absent');return parsed;},
 async ownerMoneyHistory(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.ownerMoney);const scope=parseOwnerMoneyHistoryScope(input);const {status,value}=await post('owner-money-history',scope,signal,context.binding);check(status===200);return (context.ownerActualReturns?parseOwnerActualReturnHistory:parseOwnerMoneyHistory)(value,context.businessId,scope);},
 async ownerMoneyActionOptions(context:FinanceAccountContext,actualOn:string|null,signal:AbortSignal){check(context.ownerMoney&&(actualOn===null||customerDate(actualOn)));const {status,value}=await post('owner-money-options',{actualOn},signal,context.binding);check(status===200);return parseOwnerMoneyActionOptions(value,context.businessId,actualOn);},
 async ownerMoneyDirectory(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.ownerMoney);const scope=parseOwnerMoneyScope(input);const {status,value}=await post('owner-money-directory',scope,signal,context.binding);check(status===200);return (context.ownerActualReturns?parseOwnerActualReturnDirectory:parseOwnerMoneyDirectory)(value,context.businessId,scope);},
 async openingTransferOptions(context:FinanceAccountContext,actualOn:string,signal:AbortSignal){check(context.openingTransferSettlements&&customerDate(actualOn));const {status,value}=await post('opening-transfer-options',{actualOn},signal,context.binding);check(status===200);return parseTransferOptionsForMode(value,context.businessId,actualOn,context.embeddedTransferFees);},
 async openingTransferLots(context:FinanceAccountContext,statusFilter:'all'|'in_transit'|'settled',afterSequence:string|null,signal:AbortSignal){check(context.openingTransferSettlements&&(afterSequence===null||customerVersion(afterSequence)));const {status,value}=await post('opening-transfer-lots',{status:statusFilter,afterSequence},signal,context.binding);check(status===200);return parseOpeningTransferLots(value,context.businessId,statusFilter,afterSequence);},
 async openingTransferHistory(context:FinanceAccountContext,componentId:string,afterSequence:string|null,signal:AbortSignal){check(context.openingTransferSettlements&&customerUuid(componentId)&&(afterSequence===null||customerVersion(afterSequence)));const {status,value}=await post('opening-transfer-history',{componentId,afterSequence},signal,context.binding);check(status===200);return parseOpeningTransferHistory(value,context.businessId,componentId,afterSequence);},
 async saveOpeningTransfer(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.openingTransferSettlements&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseOpeningTransferSaveRequest(input);check(save.operation.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('opening-transfer-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);if(status===409&&exact(value,['error'])&&openingTransferInputRefusals.some(code=>code===value.error))return Object.freeze({state:'refused' as const});check(status===200||status===409);return parseOpeningTransferOutcome(value,context.businessId,save.operation,context.recoveryEpoch,'save');},
 async recoverOpeningTransfer(context:FinanceAccountContext,input:unknown,reason:string|null,signal:AbortSignal){check(context.openingTransferSettlements&&customerUuid(context.recoveryEpoch));const operation=parseOpeningTransferOperation(input);check(reason===null||financeAccountReviewReason(reason));const {status,value}=await post(reason===null?'opening-transfer-lookup':'opening-transfer-retire',{reviewEpoch:context.recoveryEpoch,operation,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);return parseOpeningTransferOutcome(value,context.businessId,operation,context.recoveryEpoch,reason===null?'lookup':'retire');},
 async closeWorkReviewHistory(context:FinanceAccountContext,input:unknown,beforeSequence:string|null,latestSequence:string|null,signal:AbortSignal){check(context.closeWorkReviews);const scope=parseCloseWorkReviewScope(input);check((beforeSequence===null||customerVersion(beforeSequence))&&(latestSequence===null||customerVersion(latestSequence,true)));const{status,value}=await post('close-work-review-history',{...scope,beforeSequence,latestSequence},signal,context.binding);check(status===200);return parseCloseWorkReviewHistory(value,context.businessId,scope,beforeSequence,latestSequence);},
 async supplierCancellationStates(context:FinanceAccountContext,billIds:readonly string[],signal:AbortSignal){check(context.heldSupplierCancellation167&&billIds.length>=1&&billIds.length<=8&&billIds.every(customerUuid)&&new Set(billIds).size===billIds.length);const ids=[...billIds],{status,value}=await post('supplier-cancellation-states',{billIds:ids},signal,context.binding);check(status===200);return parseSupplierCancellationStates(value,context.businessId,ids);},
 async saveSupplierCancellation(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldSupplierCancellation167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseSupplierCancellationInput(input);check(!('retainedExpenseId'in save)||context.heldSupplierExpenseCancellation167);check(save.reference.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('supplier-cancellation-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);const result=parseSupplierCancellationOutcome(value,context.businessId,save.reference);check(result.state!=='committed'||supplierCancellationInputMatches(result.receipt,save));return result;},
 async recoverSupplierCancellation(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldSupplierCancellation167);const reference=parseSupplierCancellationReference(input),{status,value}=await post('supplier-cancellation-lookup',{reference},signal,context.binding);check(status===200);return parseSupplierCancellationOutcome(value,context.businessId,reference);},
 async retireSupplierCancellation(context:FinanceAccountContext,input:unknown,reason:string,signal:AbortSignal){check(context.heldSupplierCancellation167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const reference=parseSupplierCancellationReference(input),{status,value}=await post('supplier-cancellation-retire',{reviewEpoch:context.recoveryEpoch,reference,reason},signal,context.binding);check(status===200||status===409);return parseSupplierCancellationOutcome(value,context.businessId,reference);},
 async saveDocumentDuplicateReview(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldDocumentReviews167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseDocumentDuplicateReviewSave(input);check(save.reference.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('period-close-document-review-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);if(status===409&&exact(value,['error'])&&value.error==='PERIOD_CLOSE_GENERATION_CONFLICT')return Object.freeze({state:'refused' as const});check(status===200||status===409);const result=parseDocumentDuplicateReviewOutcome(value,context.businessId,save.reference);check(result.state!=='committed'||documentDuplicateReviewReceiptMatchesSave(result.receipt,save));return result;},
 async recoverDocumentDuplicateReview(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldDocumentReviews167);const reference=parseDocumentDuplicateReviewReference(input),{status,value}=await post('period-close-document-review-lookup',{reference},signal,context.binding);check(status===200);return parseDocumentDuplicateReviewOutcome(value,context.businessId,reference);},
 async retireDocumentDuplicateReview(context:FinanceAccountContext,input:unknown,reason:string,signal:AbortSignal){check(context.heldDocumentReviews167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const reference=parseDocumentDuplicateReviewReference(input),{status,value}=await post('period-close-document-review-retire',{reviewEpoch:context.recoveryEpoch,reference,reason},signal,context.binding);check(status===200||status===409);return parseDocumentDuplicateReviewOutcome(value,context.businessId,reference);},
 async saveDuplicateReview(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldDuplicateReviews167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseDuplicateReviewSave(input);check(save.reference.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('period-close-duplicate-review-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);if(status===409&&exact(value,['error'])&&value.error==='PERIOD_CLOSE_GENERATION_CONFLICT')return Object.freeze({state:'refused' as const});check(status===200||status===409);const result=parseDuplicateReviewOutcome(value,context.businessId,save.reference);check(result.state!=='committed'||duplicateReviewReceiptMatchesSave(result.receipt,save));return result;},
 async recoverDuplicateReview(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldDuplicateReviews167);const reference=parseDuplicateReviewReference(input),{status,value}=await post('period-close-duplicate-review-lookup',{reference},signal,context.binding);check(status===200);return parseDuplicateReviewOutcome(value,context.businessId,reference);},
 async retireDuplicateReview(context:FinanceAccountContext,input:unknown,reason:string,signal:AbortSignal){check(context.heldDuplicateReviews167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const reference=parseDuplicateReviewReference(input),{status,value}=await post('period-close-duplicate-review-retire',{reviewEpoch:context.recoveryEpoch,reference,reason},signal,context.binding);check(status===200||status===409);return parseDuplicateReviewOutcome(value,context.businessId,reference);},
 async saveCloseWorkReview(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.closeWorkReviews&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseCloseWorkReviewSave(input);check(save.operation.recoveryEpoch===context.recoveryEpoch);const{status,value}=await post('close-work-review-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);if(status===409&&exact(value,['error'])&&closeWorkReviewRefusals.some(reason=>reason===value.error))return Object.freeze({state:'refused' as const});check(status===200||status===409);const result=parseCloseWorkReviewOutcome(value,context.businessId,save.operation,context.recoveryEpoch,'save');check(result.state!=='committed'||closeWorkReviewReceiptMatchesSave(result.receipt,save));return result;},
 async recoverCloseWorkReview(context:FinanceAccountContext,input:unknown,reason:string|null,signal:AbortSignal){check(context.closeWorkReviews&&customerUuid(context.recoveryEpoch)&&(reason===null||financeAccountReviewReason(reason)));const operation=parseCloseWorkReviewOperation(input);const{status,value}=await post(reason===null?'close-work-review-lookup':'close-work-review-retire',{reviewEpoch:context.recoveryEpoch,operation,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);return parseCloseWorkReviewOutcome(value,context.businessId,operation,context.recoveryEpoch,reason===null?'lookup':'retire');},
 async feeReviewDirectory(context:FinanceAccountContext,filter:'needs_reference'|'all',cursor:unknown,signal:AbortSignal){check(context.feeAttribution&&(filter==='needs_reference'||filter==='all'));const after=parseFeeReviewCursor(cursor);const {status,value}=await post('fee-attribution-directory',{filter,cursor:after},signal,context.binding);check(status===200);return parseFeeReviewDirectory(value,context.businessId,filter,after);},
 async feeReferenceHistory(context:FinanceAccountContext,journalLineId:string,beforeRemaining:string|null,signal:AbortSignal){check(context.feeAttribution&&customerUuid(journalLineId)&&(beforeRemaining===null||customerVersion(beforeRemaining)));const {status,value}=await post('fee-attribution-history',{journalLineId,beforeRemaining},signal,context.binding);check(status===200);return parseFeeReferenceHistory(value,context.businessId,journalLineId,beforeRemaining);},
 async saveFeeAttribution(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.feeAttribution&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseFeeAttributionSave(input,context.businessId);check(save.operation.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('fee-attribution-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);return parseFeeAttributionOutcome(value,context.businessId,save.operation,context.recoveryEpoch,'save');},
 async recoverFeeAttribution(context:FinanceAccountContext,input:unknown,reason:string|null,signal:AbortSignal){check(context.feeAttribution&&customerUuid(context.recoveryEpoch));const operation=parseFeeAttributionOperation(input);check(reason===null||financeAccountReviewReason(reason));const {status,value}=await post(reason===null?'fee-attribution-lookup':'fee-attribution-retire',{reviewEpoch:context.recoveryEpoch,operation,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);return parseFeeAttributionOutcome(value,context.businessId,operation,context.recoveryEpoch,reason===null?'lookup':'retire');},
 async moneyAccountFeeOptions(context:FinanceAccountContext,actualOn:string,signal:AbortSignal){check(context.moneyAccountFees&&customerDate(actualOn));const {status,value}=await post('money-account-fee-options',{actualOn},signal,context.binding);check(status===200);return parseMoneyAccountFeeOptions(value,context.businessId,actualOn);},
 async moneyAccountFeeDirectory(context:FinanceAccountContext,beforeSequence:string|null,signal:AbortSignal){check(context.moneyAccountFees&&(beforeSequence===null||customerVersion(beforeSequence)));const {status,value}=await post('money-account-fee-directory',{beforeSequence},signal,context.binding);check(status===200);return parseMoneyAccountFeeDirectory(value,context.businessId,beforeSequence);},
 async saveOwnerFundedFee(context:FinanceAccountContext,fundingMode:OwnerFeeFundingMode,input:unknown,signal:AbortSignal){check(context.ownerFundedFees&&context.writeState==='ready'&&context.recoveryEpoch);check(fundingMode==='custody'||fundingMode==='mixed');const save=(fundingMode==='custody'?parseOwnerCustodyFeeSave:parseOwnerMixedFeeSave)(input,context.businessId);check(save.operation.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('owner-fee-save',{fundingMode,reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);return (fundingMode==='custody'?parseOwnerCustodyFeeOutcome:parseOwnerMixedFeeOutcome)(value,context.businessId,save.operation,context.recoveryEpoch,'save');},
 async recoverOwnerFundedFee(context:FinanceAccountContext,fundingMode:OwnerFeeFundingMode,input:unknown,reason:string|null,signal:AbortSignal){check(context.ownerFundedFees&&(fundingMode==='custody'||fundingMode==='mixed'));const operation=parseMoneyAccountFeeOperation(input);if(reason===null&&context.feeOriginalCurrentRead){const {status,value}=await post('fee-original-current',{fundingMode:fundingMode,operation},signal,context.binding);check(status===200||status===409);return parseFeeOriginalCurrent(value,context.businessId,fundingMode,operation).outcome;}const reviewEpoch=context.recoveryEpoch??operation.recoveryEpoch;check(reason===null||context.writeState==='ready'&&financeAccountReviewReason(reason));const {status,value}=await post(reason===null?'owner-fee-lookup':'owner-fee-retire',{fundingMode,reviewEpoch,operation,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);return (fundingMode==='custody'?parseOwnerCustodyFeeOutcome:parseOwnerMixedFeeOutcome)(value,context.businessId,operation,reviewEpoch,reason===null?'lookup':'retire');},
 async saveMoneyAccountFee(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.moneyAccountFees&&context.writeState==='ready'&&context.recoveryEpoch);const save=parseMoneyAccountFeeSave(input,context.businessId);check(save.operation.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('money-account-fee-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);return parseMoneyAccountFeeOutcome(value,context.businessId,save.operation,context.recoveryEpoch,'save');},
 async recoverMoneyAccountFee(context:FinanceAccountContext,input:unknown,reason:string|null,signal:AbortSignal){check(context.moneyAccountFees);const operation=parseMoneyAccountFeeOperation(input);if(reason===null&&context.feeOriginalCurrentRead){const {status,value}=await post('fee-original-current',{fundingMode:'dedicated',operation},signal,context.binding);check(status===200||status===409);return parseFeeOriginalCurrent(value,context.businessId,'dedicated',operation).outcome;}const reviewEpoch=context.recoveryEpoch??operation.recoveryEpoch;check(reason===null||context.writeState==='ready'&&financeAccountReviewReason(reason));const {status,value}=await post(reason===null?'money-account-fee-lookup':'money-account-fee-retire',{reviewEpoch,operation,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);return parseMoneyAccountFeeOutcome(value,context.businessId,operation,reviewEpoch,reason===null?'lookup':'retire');},
 async saveBusinessTransferWithFee(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.embeddedTransferFees&&context.businessTransfers&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseBusinessTransferFeeSave(input,context.businessId);check(save.transfer.operation.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('business-transfer-fee-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);return parseBusinessTransferFeeOutcome(value,context.businessId,save);},
 async saveOpeningTransferWithFee(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.embeddedTransferFees&&context.openingTransferSettlements&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseOpeningTransferFeeSave(input,context.businessId);check(save.settlement.operation.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('opening-transfer-fee-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);return parseOpeningTransferFeeOutcome(value,context.businessId,save);},
 async businessTransferOptions(context:FinanceAccountContext,actualOn:string,signal:AbortSignal){check(context.businessTransfers&&customerDate(actualOn));const {status,value}=await post('business-transfer-options',{actualOn},signal,context.binding);check(status===200);return parseTransferOptionsForMode(value,context.businessId,actualOn,context.embeddedTransferFees);},
 async businessTransferDirectory(context:FinanceAccountContext,statusFilter:'all'|'in_transit'|'settled',afterSequence:string|null,signal:AbortSignal){check(context.businessTransfers&&(afterSequence===null||customerVersion(afterSequence)));const {status,value}=await post('business-transfer-directory',{status:statusFilter,afterSequence},signal,context.binding);check(status===200);return parseBusinessTransferDirectory(value,context.businessId,statusFilter,afterSequence);},
 async businessTransferTransitControl(context:FinanceAccountContext,throughOn:string,signal:AbortSignal){check(context.businessTransfers&&context.transferTransitControl&&customerDate(throughOn));const {status,value}=await post('business-transfer-transit-control',{throughOn},signal,context.binding);check(status===200);return parseTransferTransitControlBrowser(value,context.businessId,throughOn);},
 async businessTransferHistory(context:FinanceAccountContext,transferId:string,signal:AbortSignal){check(context.businessTransfers&&customerUuid(transferId));const {status,value}=await post('business-transfer-history',{transferId},signal,context.binding);check(status===200);return parseBusinessTransferHistory(value,context.businessId,transferId);},
 async saveBusinessTransfer(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.businessTransfers&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseBusinessTransferSaveRequest(input);check(save.operation.recoveryEpoch===context.recoveryEpoch);
  const {status,value}=await post('business-transfer-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);
  if(status===409&&exact(value,['error'])&&businessTransferInputRefusals.some(code=>code===value.error))return Object.freeze({state:'refused' as const});
  check(status===200||status===409);return parseBusinessTransferOutcome(value,context.businessId,save.operation,context.recoveryEpoch,'save');
 },
 async recoverBusinessTransfer(context:FinanceAccountContext,input:unknown,reason:string|null,signal:AbortSignal){
  check(context.businessTransfers&&customerUuid(context.recoveryEpoch));const operation=parseBusinessTransferOperation(input);check(reason===null||financeAccountReviewReason(reason));
  const {status,value}=await post(reason===null?'business-transfer-lookup':'business-transfer-retire',{reviewEpoch:context.recoveryEpoch,operation,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);return parseBusinessTransferOutcome(value,context.businessId,operation,context.recoveryEpoch,reason===null?'lookup':'retire');
 },

 async periodCloseWorkspace(context:FinanceAccountContext,requestedOn:string,signal:AbortSignal){check(context.periodCloseControls&&customerDate(requestedOn));const {status,value}=await post('period-close-workspace',{requestedOn},signal,context.binding);check(status===200);return parsePeriodCloseOwnerWorkspace(value,context.businessId,requestedOn,context.feeReports,context.ownerActualReturns?'actualReturn':context.ownerMoneyReports,!!context.heldDuplicateReviews167,!!context.heldDuplicateReviews167,(context.heldTaxClassifications167||context.heldDuplicateReviews167)?{taxClassifications:!!context.heldTaxClassifications167,...(context.heldDuplicateReviews167?{ownerPersonalBoundaries:!!context.heldOwnerPersonalBoundaries167,ownerMatching:!!context.heldOwnerMatching167,ownerBalances:!!context.heldOwnerBalances167,custodyReviews:!!context.heldCustodyCloseReviews167,orderedCustodyReviews:!!context.heldOrderedCustodyCloseReviews167,ownership:!!context.heldOwnerOwnership167,suspense:true,costDuplicates:true,duplicateReviews:true,cancelledCosts:!!context.heldCancelledCosts167,documentDuplicates:!!context.heldDocumentDuplicates167,documentReviews:!!context.heldDocumentReviews167}:{})}:{});},
 async savePeriodCloseCount(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.periodCloseControls&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parsePeriodCloseCountSaveRequest(input);check(save.operation.recoveryEpoch===context.recoveryEpoch);
  const {status,value}=await post('period-close-count-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);
  if(status===409&&exact(value,['error'])&&periodCloseCountInputRefusals.some(code=>code===value.error))return Object.freeze({state:'refused' as const});
  check(status===200||status===409);return parsePeriodCloseCountOutcome(value,context.businessId,save.operation,context.recoveryEpoch,'save');
 },
 async recoverPeriodCloseCount(context:FinanceAccountContext,input:unknown,reason:string|null,signal:AbortSignal){
  check(context.periodCloseControls&&customerUuid(context.recoveryEpoch));const operation=parsePeriodCloseCountOperation(input);check(reason===null||financeAccountReviewReason(reason));
  const {status,value}=await post(reason===null?'period-close-count-lookup':'period-close-count-retire',{reviewEpoch:context.recoveryEpoch,operation,...(reason===null?{}:{reason})},signal,context.binding);check(status===200||status===409);return parsePeriodCloseCountOutcome(value,context.businessId,operation,context.recoveryEpoch,reason===null?'lookup':'retire');
 },
 async periodCloseCountHistory(context:FinanceAccountContext,requestedOn:string,inventory:ReturnType<typeof parsePeriodCloseBalanceControls>,request:Readonly<{accountId:string;beforeRevision:string|null;pageSize:number;latestRevision?:string}>,signal:AbortSignal){
  check(context.periodCloseControls&&inventory.businessId===context.businessId&&customerDate(requestedOn));const {status,value}=await post('period-close-count-history',{requestedOn,periodId:inventory.periodId,periodGeneration:inventory.generation,...request,latestRevision:request.latestRevision??null},signal,context.binding);check(status===200);return parsePeriodClosePhysicalCountHistoryView(value,inventory,request);
 },
 async context(signal:AbortSignal,proof?:Proof):Promise<FinanceAccountContext>{
  const {status,value,binding,reportPdfDownloads,unclassifiedReports176,unclassifiedResolutionSources176,unclassifiedOutflows174,unclassifiedResolutionReferences176,periodClosing168,periodReopening167,heldTaxClassifications167,heldOwnerPersonalBoundaries167,heldOwnerMatching167,heldInitialCustodyReviews167,heldOwnerBalances167,heldCustodyCloseReviews167,heldOrderedCustodyCloseReviews167,heldOwnerOwnership167,heldSupplierExpenseCancellation167,heldDocumentReviews167,heldDocumentDuplicates167,heldSupplierCancellation167,heldCancelledCosts167,heldDuplicateReviews167,custodyReviewHistory,custodyIntervalReviews,ownerExternalAliases,custodyReceipts,custodyReceiptFees,feeOriginalCurrentRead,ownerFundedFees,ownerExternalMatching,ownerExternalEvidence,ownerActualReturns,ownerMoney,ownerRepayments,ownerCapitalReturns,ownerFundingEdits,ownerReturnReversals,fixedMappings,mappingHistoryEvidence,historyEvidence,taxProfiles,categoryMappings,moneyChannels,openingWorksheet,openingArPreview,openingFunds,openingPostedReports,ownerMoneyReports,feeReports,feeAttribution,moneyAccountFees,embeddedTransferFees,embeddedReceiptFees,embeddedRefundFees,openingJournalCommands,periodCloseControls,closeWorkReviews,businessTransfers,openingTransferSettlements,openingBalanceDetails,openingPayables,openingDocumentUploads,statementStaging,statementMatchReview,statementMatchDrafts,supplierBillDrafts,supplierPayableReview,supplierPayablePosting,supplierOriginalUploads,supplierPayableReports,recordedIncomeStatement,invoicePreparation,invoiceDrafts,invoiceIssueTaxReview,invoiceIssue,invoiceOutstanding,directReceipts,excessReceipts,excessReturns,tipReturns,collectionFailures,refundTransfers,directReceiptTips,refundTransferFees,collectionFailureRecredits,collectionFailureGroupedRecredits,collectionFailureTipReinstatements,sameDayExpenses,trialBalance,paymentCorrections,fundApplications,heldTips,invoiceCredits,paidInvoiceCredits,serviceRefunds,receivableAging,customerFundsReport}=await post('context',{},signal,undefined,proof);
  check(status===200&&binding&&bindingPattern.test(binding)&&exact(value,['businessId','recoveryEpoch','writeState'])
   &&customerUuid(value.businessId)&&(value.writeState==='ready'&&customerUuid(value.recoveryEpoch)
    ||value.writeState==='paused'&&value.recoveryEpoch===null));
  const feeMode=feeReports&&openingPostedReports&&recordedIncomeStatement&&businessTransfers&&openingTransferSettlements&&moneyChannels&&invoiceIssue;
  return Object.freeze({...value,binding,...(reportPdfDownloads?{reportPdfDownloads:true}:{}),...(unclassifiedReports176&&unclassifiedOutflows174&&unclassifiedResolutionReferences176&&ownerActualReturns&&ownerMoneyReports&&feeReports&&openingPostedReports?{unclassifiedReports176:true}:{}),...(unclassifiedOutflows174?{unclassifiedOutflows174:true}:{}),...(unclassifiedOutflows174&&unclassifiedResolutionReferences176?{unclassifiedResolutionReferences176:true}:{}),...(unclassifiedResolutionSources176&&unclassifiedOutflows174&&unclassifiedResolutionReferences176?{unclassifiedResolutionSources176:true}:{}),...(periodClosing168&&heldDuplicateReviews167&&ownerActualReturns&&heldOwnerPersonalBoundaries167&&heldOwnerMatching167&&heldOwnerBalances167&&heldCustodyCloseReviews167&&heldOrderedCustodyCloseReviews167&&heldOwnerOwnership167&&heldCancelledCosts167&&heldDocumentDuplicates167&&heldDocumentReviews167&&feeMode&&closeWorkReviews&&periodCloseControls&&openingJournalCommands?{periodClosing168:true}:{}),...(periodReopening167&&heldDuplicateReviews167&&feeMode&&closeWorkReviews&&periodCloseControls&&openingJournalCommands?{periodReopening167:true}:{}),...(heldTaxClassifications167&&ownerActualReturns&&feeMode&&closeWorkReviews&&periodCloseControls?{heldTaxClassifications167:true}:{}),...(heldDuplicateReviews167&&feeMode&&closeWorkReviews&&periodCloseControls?{heldDuplicateReviews167:true,...(heldInitialCustodyReviews167&&custodyIntervalReviews?{heldInitialCustodyReviews167:true}:{}),...(heldOwnerBalances167&&ownerActualReturns?{heldOwnerBalances167:true}:{}),...(heldOwnerOwnership167&&ownerExternalEvidence?{heldOwnerOwnership167:true,...(heldOwnerMatching167?{heldOwnerMatching167:true,...(heldOwnerPersonalBoundaries167?{heldOwnerPersonalBoundaries167:true}:{})}:{}),...(heldCustodyCloseReviews167&&custodyIntervalReviews?{heldCustodyCloseReviews167:true,...(heldOrderedCustodyCloseReviews167?{heldOrderedCustodyCloseReviews167:true}:{})}:{})}:{}),...(heldCancelledCosts167?{heldCancelledCosts167:true,...(heldDocumentDuplicates167?{heldDocumentDuplicates167:true,...(heldDocumentReviews167?{heldDocumentReviews167:true}:{})}:{}),...(heldSupplierCancellation167?{heldSupplierCancellation167:true,...(heldSupplierExpenseCancellation167&&heldDocumentDuplicates167?{heldSupplierExpenseCancellation167:true}:{})}:{})}:{})}:{}),...(custodyIntervalReviews&&ownerExternalAliases&&ownerExternalMatching&&ownerExternalEvidence&&ownerMoney&&feeMode?{custodyIntervalReviews:true,...(custodyReviewHistory?{custodyReviewHistory:true}:{})}:{}),...(ownerExternalAliases&&ownerExternalMatching&&ownerExternalEvidence&&ownerActualReturns&&ownerMoney&&moneyChannels&&ownerMoneyReports&&feeMode?{ownerExternalAliases:true}:{}),...(custodyReceipts&&ownerMoney&&directReceipts&&directReceiptTips?{custodyReceipts:true}:{}),...(custodyReceiptFees&&ownerMoney&&feeMode&&directReceiptTips&&directReceipts?{custodyReceiptFees:true}:{}),...(feeOriginalCurrentRead&&moneyAccountFees&&feeMode?{feeOriginalCurrentRead:true}:{}),...(ownerFundedFees&&ownerMoney&&moneyAccountFees&&feeMode?{ownerFundedFees:true}:{}),...(ownerExternalMatching&&ownerExternalEvidence&&ownerActualReturns&&ownerMoney&&moneyChannels&&ownerMoneyReports&&feeMode?{ownerExternalMatching:true}:{}),...(ownerExternalEvidence&&ownerActualReturns&&ownerMoney&&moneyChannels&&ownerMoneyReports&&feeMode?{ownerExternalEvidence:true}:{}),...(ownerMoney?{ownerMoney:true,...(ownerActualReturns&&ownerMoneyReports&&feeMode?{ownerActualReturns:true}:{}),...(ownerReturnReversals?{ownerReturnReversals:true}:{}),...(ownerFundingEdits?{ownerFundingEdits:true}:{}),...(ownerCapitalReturns?{ownerCapitalReturns:true}:{}),...(ownerRepayments?{ownerRepayments:true}:{})}:{}),...(ownerMoneyReports&&ownerMoney&&feeMode?{ownerMoneyReports:true}:{}),...(feeMode?{feeReports:true}:{}),...(feeMode&&closeWorkReviews&&periodCloseControls&&openingJournalCommands&&statementStaging&&statementMatchReview&&statementMatchDrafts?{closeWorkReviews:true}:{}),...(feeMode&&feeAttribution?{feeAttribution:true}:{}),...(feeMode&&moneyAccountFees?{moneyAccountFees:true}:{}),...(feeMode&&embeddedTransferFees?{embeddedTransferFees:true}:{}),...(feeMode&&embeddedReceiptFees&&directReceiptTips&&directReceipts?{embeddedReceiptFees:true}:{}),...(feeMode&&embeddedRefundFees&&embeddedTransferFees&&refundTransferFees&&refundTransfers?{embeddedRefundFees:true}:{}),...(openingTransferSettlements&&moneyChannels&&invoiceIssue?{openingTransferSettlements:true}:{}),...(businessTransfers&&moneyChannels&&invoiceIssue?{businessTransfers:true}:{}),...(periodCloseControls&&openingJournalCommands&&openingPostedReports?{periodCloseControls:true}:{}),fixedMappings,taxProfiles,categoryMappings,moneyChannels,invoicePreparation,invoiceDrafts,invoiceIssueTaxReview,
   ...(fixedMappings&&mappingHistoryEvidence?{mappingHistoryEvidence:true}:{}),
   ...(historyEvidence?{historyEvidence:true}:{}),
   ...(moneyChannels&&statementStaging?{statementStaging}:{}),
   ...(moneyChannels&&openingWorksheet?{openingWorksheet}:{}),
   ...(openingWorksheet&&openingDocumentUploads?{openingDocumentUploads:true}:{}),
   ...(trialBalance&&recordedIncomeStatement?{recordedIncomeStatement}:{}),
   ...(supplierPayableReview&&supplierOriginalUploads?{supplierOriginalUploads}:{}),
   ...(supplierPayableReview&&supplierPayablePosting?{supplierPayablePosting}:{}),
   ...(trialBalance&&supplierPayableReports?{supplierPayableReports}:{}),
   ...(openingPostedReports&&trialBalance&&supplierPayablePosting&&openingFunds?{openingPostedReports:true}:{}),
   ...(openingJournalCommands&&openingPostedReports&&openingBalanceDetails&&openingPayables&&openingArPreview&&invoiceIssue?{openingJournalCommands:true}:{}),
   ...(statementStaging&&statementMatchReview?{statementMatchReview,statementMatchDrafts}:{}),
   ...(moneyChannels&&supplierBillDrafts?{supplierBillDrafts}:{}),
   ...(moneyChannels&&supplierBillDrafts&&supplierPayableReview?{supplierPayableReview}:{}),
   ...(openingWorksheet&&openingArPreview?{openingArPreview}:{}),
   ...(moneyChannels&&openingWorksheet&&openingBalanceDetails?{openingBalanceDetails}:{}),
   ...(moneyChannels&&openingWorksheet&&openingFunds?{openingFunds}:{}),
   ...(moneyChannels&&openingWorksheet&&openingPayables?{openingPayables}:{}),
   ...(invoiceIssue?{invoiceIssue}:{}),...(invoiceIssue&&invoiceOutstanding?{invoiceOutstanding}:{}),...(directReceipts?{directReceipts}:{}),...(directReceipts&&excessReceipts?{excessReceipts}:{}),
   ...(directReceipts&&excessReceipts&&excessReturns?{excessReturns}:{}),
   ...(excessReturns&&tipReturns?{tipReturns}:{}),
   ...(tipReturns&&trialBalance&&collectionFailures?{collectionFailures}:{}),
   ...(collectionFailures&&serviceRefunds&&refundTransfers?{refundTransfers}:{}),
   ...(refundTransfers&&excessReceipts&&directReceiptTips?{directReceiptTips}:{}),
   ...(refundTransfers&&directReceiptTips&&refundTransferFees?{refundTransferFees}:{}),
   ...(refundTransferFees&&collectionFailures&&fundApplications&&collectionFailureRecredits?{collectionFailureRecredits}:{}),
   ...(collectionFailureRecredits&&collectionFailureGroupedRecredits?{collectionFailureGroupedRecredits}:{}),
   ...(collectionFailureGroupedRecredits&&collectionFailureTipReinstatements?{collectionFailureTipReinstatements}:{}),
   ...(sameDayExpenses?{sameDayExpenses}:{}),
   ...(trialBalance?{trialBalance}:{}),...(paymentCorrections?{paymentCorrections}:{}),...(fundApplications?{fundApplications}:{}),
   ...(heldTips?{heldTips}:{}),...(invoiceCredits?{invoiceCredits}:{}),...(paidInvoiceCredits?{paidInvoiceCredits}:{}),
   ...(serviceRefunds?{serviceRefunds}:{}),...(receivableAging?{receivableAging}:{}),
   ...(customerFundsReport?{customerFundsReport}:{})}) as FinanceAccountContext;
 },
 async readStatementMatchReview(context:FinanceAccountContext,statementId:string,fromOn:string|null,signal:AbortSignal){
  check(context.statementMatchReview&&customerUuid(statementId)&&(fromOn===null||customerDate(fromOn)));
  const {status,value}=await post('statement-match-review',{statementId,fromOn},signal,context.binding);
  check(status===200);
  return parseStatementMatchSnapshot(value,context.businessId,statementId,fromOn);
 },
 async readStatementMatchDraft(context:FinanceAccountContext,statementId:string,revision:string|null,signal:AbortSignal){
  check(context.statementMatchDrafts&&customerUuid(statementId)&&(revision===null||customerVersion(revision)));
  const {status,value}=await post('statement-match-draft-read',{statementId,revision},signal,context.binding);
  check(status===200);
  return parseStatementMatchDraftRead(value,context.businessId,statementId,revision,context.openingPostedReports);
 },
 async saveStatementMatchDraft(context:FinanceAccountContext,input:StatementMatchDraftInput,signal:AbortSignal){
  check(context.statementMatchDrafts&&context.writeState==='ready'&&context.recoveryEpoch===input.recoveryEpoch);
  const draft=parseStatementMatchDraftInput(input,context.openingPostedReports);
  const {status,value}=await post('statement-match-draft-save',{draft},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=statementMatchDraftRefusals.find(refusal=>refusal===value.error);
   if(reason)return {state:'refused',reason} as const;
  }
  check(status===200||status===409);
  return parseStatementMatchDraftSave(value,context.businessId,draft,context.openingPostedReports);
 },
 async reviewReconciliation(context:FinanceAccountContext,input:ReconciliationReview,signal:AbortSignal){
  check(context.openingPostedReports&&context.statementMatchDrafts&&context.statementMatchReview);const review=parseReconciliationReview(input);
  const {status,value}=await post('statement-reconciliation-review',{review},signal,context.binding);
  if(status===409&&exact(value,['error'])){const reason=reconciliationRefusals.find(code=>code===value.error);if(reason)throw new ReconciliationReviewRefused(reason);}
  check(status===200);return parseReconciliationPlan(value,context.businessId,review);
 },
 async reconciliationStatements(context:FinanceAccountContext,afterStatementId:string|null,signal:AbortSignal){
  check(context.openingPostedReports&&context.statementMatchDrafts&&context.statementMatchReview&&(afterStatementId===null||customerUuid(afterStatementId)));
  const {status,value}=await post('statement-reconciliation-list',{afterStatementId},signal,context.binding);check(status===200);return parseReconciliationStatements(value,context.businessId,afterStatementId);
 },
 async reconciliationWorkspace(context:FinanceAccountContext,statementId:string,signal:AbortSignal){
  check(context.openingPostedReports&&context.statementMatchDrafts&&context.statementMatchReview&&customerUuid(statementId));
  const {status,value}=await post('statement-reconciliation-workspace',{statementId},signal,context.binding);check(status===200);return parseReconciliationWorkspace(value,context.businessId,statementId);
 },
 async approveReconciliation(context:FinanceAccountContext,input:ReconciliationApproval,signal:AbortSignal){
  check(context.openingPostedReports&&context.statementMatchDrafts&&context.statementMatchReview&&context.writeState==='ready');const approval=parseReconciliationApproval(input);check(approval.reference.recoveryEpoch===context.recoveryEpoch);
  const {status,value}=await post('statement-reconciliation-approve',{approval},signal,context.binding);
  if(status===409&&exact(value,['error'])){const reason=reconciliationRefusals.find(code=>code===value.error);if(reason)return {state:'refused' as const,reason};}
  check(status===200||status===409);return parseReconciliationOutcome(value,context.businessId,approval.reference,approval);
 },
 async readReconciliation(context:FinanceAccountContext,statementId:string,signal:AbortSignal){
  check(context.openingPostedReports&&context.statementMatchDrafts&&context.statementMatchReview&&customerUuid(statementId));
  const {status,value}=await post('statement-reconciliation-current',{statementId},signal,context.binding);check(status===200);return parseReconciliationCurrent(value,context.businessId,statementId);
 },
 async lookupReconciliation(context:FinanceAccountContext,input:ReconciliationReference,signal:AbortSignal){
  check(context.openingPostedReports&&context.statementMatchDrafts&&context.statementMatchReview);const reference=parseReconciliationReference(input);
  const {status,value}=await post('statement-reconciliation-lookup',{reference},signal,context.binding);check(status===200);return parseReconciliationOutcome(value,context.businessId,reference);
 },
 async recoverReconciliation(context:FinanceAccountContext,input:ReconciliationPendingOperation,signal:AbortSignal){
  check(context.openingPostedReports&&context.statementMatchDrafts&&context.statementMatchReview);const operation=parseReconciliationPendingOperation(input);
  const {status,value}=await post('statement-reconciliation-recover',{operation},signal,context.binding);check(status===200);return parseReconciliationRecovery(value,context.businessId,operation);
 },
 async retireReconciliation(context:FinanceAccountContext,input:{operation:ReconciliationPendingOperation;reason:string},signal:AbortSignal){
  check(context.openingPostedReports&&context.statementMatchDrafts&&context.statementMatchReview);const retirement=parseReconciliationRetirement(input);
  const {status,value}=await post('statement-reconciliation-retire',retirement,signal,context.binding);check(status===200);return parseReconciliationRecovery(value,context.businessId,retirement.operation,true);
 },
 async previewSupplierPayable(context:FinanceAccountContext,input:SupplierPayableReviewRequest,signal:AbortSignal){
  check(context.supplierPayableReview);
  const request=parseSupplierPayableReviewRequest(input);
  const {status,value}=await post('supplier-payable-review',request,signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=supplierPayableReviewRefusals.find(code=>code===value.error);
   if(reason)return {state:'refused',reason} as const;
  }
  check(status===200);
  return parseSupplierPayableReview(value,context.businessId,request);
 },
 async postSupplierAccrual(context:FinanceAccountContext,value:unknown,signal:AbortSignal){
  const input=parseSupplierAccrualRequest(value);
  return submitSupplierPosting(context,'supplier-payable-accrual',input,signal);
 },
 async postSupplierSettlement(context:FinanceAccountContext,value:unknown,signal:AbortSignal){
  const input=parseSupplierSettlementRequest(value);
  return submitSupplierPosting(context,'supplier-payable-settlement',input,signal);
 },
 async lookupSupplierPosting(context:FinanceAccountContext,value:unknown,signal:AbortSignal){
  check(context.supplierPayablePosting);
  const reference=parseSupplierOperationReference(value);
  const {status,value:result}=await post('supplier-payable-lookup',{reference},signal,context.binding);
  check(status===200||status===409);
  return parseSupplierOperationResult(result,context.businessId,reference);
 },
 async supplierSettlementOptions(context:FinanceAccountContext,payableId:string,actualOn:string,signal:AbortSignal){
  check(context.supplierPayablePosting&&customerUuid(payableId)&&expenseDate(actualOn));
  const {status,value}=await post('supplier-payable-settlement-options',{payableId,actualOn},signal,context.binding);
  check(status===200);
  return parseSupplierSettlementOptions(value,context.businessId,payableId,actualOn);
 },
 async supplierPayableRegister(context:FinanceAccountContext,throughOn:string|null,afterPayable:string|null,signal:AbortSignal){
  check(context.supplierPayableReview&&(throughOn===null||expenseDate(throughOn))&&(afterPayable===null||customerUuid(afterPayable)));
  const {status,value}=await post('supplier-payable-register',{throughOn,afterPayable},signal,context.binding);
  check(status===200);
  return parseSupplierPayableRegister(value,context.businessId,throughOn,afterPayable);
 },
 async listSupplierBillDrafts(context:FinanceAccountContext,afterBill:string|null,signal:AbortSignal){
  check(context.supplierBillDrafts&&(afterBill===null||customerUuid(afterBill)));
  const {status,value}=await post('supplier-bill-draft-list',{afterBill},signal,context.binding);
  check(status===200);
  const page=parseSupplierBillDraftPage(value,context.businessId,afterBill);if(!context.heldSupplierCancellation167||page.drafts.length===0)return {...page,cancellations:[] as Extract<ReturnType<typeof parseSupplierCancellationOutcome>,{state:'committed'}>['receipt'][]};
  const ids=page.drafts.map(row=>row.billId),response=await post('supplier-cancellation-states',{billIds:ids},signal,context.binding);check(response.status===200);const states=parseSupplierCancellationStates(response.value,context.businessId,ids);const cancellations:Extract<ReturnType<typeof parseSupplierCancellationOutcome>,{state:'committed'}>['receipt'][]=[];for(const [index,state]of states.entries()){check(state.state!=='absent');const row=state.state==='active'?state.draft:state.receipt.draft;check(JSON.stringify(row)===JSON.stringify(page.drafts[index]));if(state.state==='cancelled')cancellations.push(state.receipt);}return {...page,cancellations};
 },
 async reviewSupplierBillDraft(context:FinanceAccountContext,billId:string,revision:string,signal:AbortSignal){
  check(context.supplierBillDrafts&&customerUuid(billId)&&customerVersion(revision));
  const {status,value}=await post('supplier-bill-draft-review',{billId,revision},signal,context.binding);
  check(status===200||status===409);
  return parseSupplierBillDraftReview(value,billId,revision);
 },
 async lookupSupplierBillDraft(context:FinanceAccountContext,reference:SupplierBillDraftReference,signal:AbortSignal){
  check(context.supplierBillDrafts);
  const request=parseSupplierBillDraftReference(reference);
  const {status,value}=await post('supplier-bill-draft-lookup',{reference:request},signal,context.binding);
  check(status===200||status===409);
  return parseSupplierBillDraftResult(value,context.businessId,request);
 },
 async saveSupplierBillDraft(context:FinanceAccountContext,reference:SupplierBillDraftReference,payload:SupplierBillDraftPayload,signal:AbortSignal){
  check(context.supplierBillDrafts&&context.writeState==='ready'&&context.recoveryEpoch===reference.recoveryEpoch);
  const request=parseSupplierBillDraftReference(reference),body=parseSupplierBillDraftPayload(payload);
  const {status,value}=await post('supplier-bill-draft-save',{reference:request,payload:body},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=supplierBillDraftRefusals.find(refusal=>refusal===value.error);
   if(reason)return {state:'refused',reason} as const;
  }
  check(status===200||status===409);
  return parseSupplierBillDraftResult(value,context.businessId,request,body);
 },
 async stageStatement(context:FinanceAccountContext,reference:StatementReference,draft:StatementDraft,signal:AbortSignal){
  check(context.statementStaging&&context.writeState==='ready'&&context.recoveryEpoch===reference.recoveryEpoch);
  parseStatementReference(reference);parseStatementDraft(draft);
  const {status,value}=await post('statement-staging-save',{reference,draft},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=statementStagingRefusals.find(refusal=>refusal===value.error);
   if(reason)return {state:'refused',reason} as const;
  }
  check(status===200||status===409);
  return parseStatementResult(value,context.businessId,reference);
 },
 async lookupStagedStatement(context:FinanceAccountContext,reference:StatementReference,signal:AbortSignal){
  check(context.statementStaging);parseStatementReference(reference);
  const {status,value}=await post('statement-staging-lookup',{reference},signal,context.binding);
  check(status===200||status===409);
  return parseStatementResult(value,context.businessId,reference);
 },
 async readOpeningWorksheet(context:FinanceAccountContext,requestedOn:string|null,signal:AbortSignal){
  check(context.openingWorksheet&&context.recoveryEpoch&&(requestedOn===null||customerDate(requestedOn)));
  const {status,value}=await post('opening-worksheet-read',{reviewEpoch:context.recoveryEpoch,requestedOn},signal,context.binding);
  check(status===200);
  return parseOpeningProjection(value,context.businessId,requestedOn);
 },
 async reviewOpeningReceivables(context:FinanceAccountContext,preview:OpeningArInput,signal:AbortSignal){
  check(context.openingArPreview&&context.recoveryEpoch);
  parseOpeningArInput(preview);
  const {status,value}=await post('opening-worksheet-ar-preview',{reviewEpoch:context.recoveryEpoch,preview},signal,context.binding);
  if(status===409&&exact(value,['error'])&&value.error==='OPENING_WORKSHEET_REVISION_CONFLICT')return null;
  check(status===200);
  return verifyOpeningArPreview(value,preview);
 },
 async openingJournalWorkspace(context:FinanceAccountContext,signal:AbortSignal){
  check(context.openingPostedReports&&context.openingWorksheet&&context.openingArPreview&&context.openingFunds&&context.openingPayables&&context.openingBalanceDetails&&context.writeState==='ready'&&context.recoveryEpoch);
  const {status,value}=await post('opening-journal-workspace',{reviewEpoch:context.recoveryEpoch},signal,context.binding);
  if(status===409&&exact(value,['error'])){const reason=openingJournalReviewRefusals.find(item=>item===value.error);if(reason)throw new OpeningJournalReviewRefused(reason);}
  check(status===200);return parseOpeningJournalWorkspace(value,context.businessId,context.recoveryEpoch);
 },
 async prepareOpeningJournal(context:FinanceAccountContext,input:OpeningJournalPrepare,signal:AbortSignal){
  check(context.openingPostedReports&&context.writeState==='ready'&&context.recoveryEpoch);const preparation=parseOpeningJournalPrepare(input);
  const {status,value}=await post('opening-journal-prepare',{reviewEpoch:context.recoveryEpoch,preparation},signal,context.binding);
  if(status===409&&exact(value,['error'])){const reason=openingJournalReviewRefusals.find(item=>item===value.error);if(reason)throw new OpeningJournalReviewRefused(reason);}
  check(status===200);return parseOpeningJournalPreview(value,context.businessId,preparation);
 },
 async openingJournalStatus(context:FinanceAccountContext,signal:AbortSignal){
  check(context.openingJournalCommands);const {status,value}=await post('opening-journal-status',{},signal,context.binding);check(status===200);return parseOpeningJournalStatus(value,context.businessId);
 },
 async approveOpeningJournal(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  const approval=parseOpeningJournalApproval(input);check(context.openingJournalCommands&&context.writeState==='ready'&&context.recoveryEpoch===approval.operation.reference.recoveryEpoch);
  const {status,value}=await post('opening-journal-approve',{reviewEpoch:context.recoveryEpoch,approval},signal,context.binding);
  check(status===200||status===409);return parseOpeningJournalRecovery(value,context.businessId,approval.operation,context.recoveryEpoch,true);
 },
 async postOpeningJournal(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  const posting=parseOpeningJournalPosting(input);check(context.openingJournalCommands&&context.writeState==='ready'&&context.recoveryEpoch===posting.operation.reference.recoveryEpoch);
  const {status,value}=await post('opening-journal-post',{reviewEpoch:context.recoveryEpoch,posting},signal,context.binding);
  check(status===200||status===409);return parseOpeningJournalRecovery(value,context.businessId,posting.operation,context.recoveryEpoch,true);
 },
 async recoverOpeningJournal(context:FinanceAccountContext,input:unknown,reason:string|null,signal:AbortSignal){
  check(context.openingJournalCommands&&context.recoveryEpoch);const operation=parseOpeningJournalOperation(input);
  if(reason!==null)parseOpeningJournalRetirement({operation,reason});
  const {status,value}=reason===null?await post('opening-journal-lookup',{reviewEpoch:context.recoveryEpoch,operation},signal,context.binding):await post('opening-journal-retire',{reviewEpoch:context.recoveryEpoch,operation,reason},signal,context.binding);
  check(status===200||status===409);return parseOpeningJournalRecovery(value,context.businessId,operation,context.recoveryEpoch,reason!==null);
 },
 async readOpeningBalanceDetailsContext(context:FinanceAccountContext,worksheetRevision:string,signal:AbortSignal){
  check(context.openingBalanceDetails&&context.recoveryEpoch&&customerVersion(worksheetRevision));
  const {status,value,openingReviewer}=await post('opening-balance-details-context',{reviewEpoch:context.recoveryEpoch,worksheetRevision},signal,context.binding);check(status===200);
  const saved=parseOpeningBalanceDetailsContext(value,context.businessId);check(saved.worksheetRevision===worksheetRevision&&customerUuid(openingReviewer));return Object.freeze({...saved,reviewerId:openingReviewer});
 },
 async readOpeningBalanceDetailsSchedule(context:FinanceAccountContext,worksheetRevision:string,worksheetRevisionId:string,signal:AbortSignal){
  check(context.openingBalanceDetails&&context.recoveryEpoch&&customerVersion(worksheetRevision)&&customerUuid(worksheetRevisionId));
  const {status,value}=await post('opening-balance-details-read',{reviewEpoch:context.recoveryEpoch,worksheetRevision},signal,context.binding);check(status===200);
  const saved=parseOpeningBalanceDetailsStored(value,context.businessId);check(saved.worksheetRevisionId===worksheetRevisionId);return saved;
 },
 async readOpeningBalanceDetailsSource(context:FinanceAccountContext,worksheetRevision:string,signal:AbortSignal){
  check(context.openingBalanceDetails&&context.recoveryEpoch&&customerVersion(worksheetRevision));
  const {status,value,openingSourceWorksheetRevision}=await post('opening-balance-details-read',{reviewEpoch:context.recoveryEpoch,worksheetRevision},signal,context.binding);
  check(status===200&&openingSourceWorksheetRevision===worksheetRevision);
  return Object.freeze({worksheetRevision,...parseOpeningBalanceDetailsStored(value,context.businessId)});
 },
 async readOpeningBalanceDetailsRevision(context:FinanceAccountContext,worksheetRevision:string,worksheetRevisionId:string,revision:string,signal:AbortSignal){
  check(context.openingBalanceDetails&&context.recoveryEpoch&&customerVersion(worksheetRevision)&&customerUuid(worksheetRevisionId)&&customerVersion(revision));
  const {status,value}=await post('opening-balance-details-revision',{reviewEpoch:context.recoveryEpoch,worksheetRevision,revision},signal,context.binding);check(status===200);
  const saved=parseOpeningBalanceDetailsView(value,context.businessId);check(saved.worksheetRevisionId===worksheetRevisionId&&saved.revision===revision);return saved;
 },
 async readOpeningBalanceDetailsHistory(context:FinanceAccountContext,worksheetRevision:string,worksheetRevisionId:string,beforeRevision:string|null,signal:AbortSignal){
  check(context.openingBalanceDetails&&context.recoveryEpoch&&customerVersion(worksheetRevision)&&customerUuid(worksheetRevisionId)&&(beforeRevision===null||customerVersion(beforeRevision)));
  const {status,value}=await post('opening-balance-details-history',{reviewEpoch:context.recoveryEpoch,worksheetRevision,beforeRevision,pageSize:20},signal,context.binding);check(status===200);
  const saved=parseOpeningBalanceDetailsHistory(value,context.businessId,beforeRevision,20);check(saved.worksheetRevisionId===worksheetRevisionId);return saved;
 },
 async saveOpeningBalanceDetails(context:FinanceAccountContext,reference:OpeningReference,setup:ReturnType<typeof parseOpeningBalanceDetailsContext>,input:{worksheetRevision:string;expectedRevision:string;input:OpeningBalanceDetailsInput},signal:AbortSignal){
  check(context.openingBalanceDetails&&context.recoveryEpoch===reference.recoveryEpoch&&setup.businessId===context.businessId);
  const fixed=parseOpeningReference(reference),prepared=prepareOpeningBalanceDetailsSave(input,setup);
  const {status,value}=await post('opening-balance-details-save',{reference:fixed,worksheetRevisionId:setup.worksheetRevisionId,draft:{worksheetRevision:prepared.worksheetRevision,expectedRevision:prepared.expectedRevision,evidence:prepared.evidence}},signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string'){
   if(value.error==='OPENING_WORKSHEET_REVISION_CONFLICT'||value.error==='OPENING_BALANCE_DETAILS_REVISION_CONFLICT')return {state:'revision_conflict'} as const;
   if(value.error.startsWith('OPENING_BALANCE_DETAILS_'))return {state:'invalid'} as const;
  }
  check(status===200||status===409);const parsed=parseOpeningBalanceDetailsOperation(value,context.businessId,fixed.operationId);
  if(parsed.state==='committed')check(parsed.receipt.worksheetRevisionId===setup.worksheetRevisionId&&parsed.receipt.revision===String(BigInt(prepared.expectedRevision)+1n));return parsed;
 },
 async resolveOpeningBalanceDetails(context:FinanceAccountContext,reference:OpeningReference,reason:string|null,signal:AbortSignal){
  check(context.openingBalanceDetails&&context.recoveryEpoch&&(reason===null||financeAccountReviewReason(reason)));const fixed=parseOpeningReference(reference),request={reference:fixed,reviewEpoch:context.recoveryEpoch};
  const {status,value}=reason===null?await post('opening-balance-details-lookup',request,signal,context.binding):await post('opening-balance-details-retire',{...request,reason},signal,context.binding);
  check(status===200||status===409);return parseOpeningBalanceDetailsOperation(value,context.businessId,fixed.operationId);
 },
 async readOpeningFundsSchedule(context:FinanceAccountContext,worksheetRevision:string,worksheetRevisionId:string,signal:AbortSignal){
  check(context.openingFunds&&context.recoveryEpoch&&customerVersion(worksheetRevision)&&customerUuid(worksheetRevisionId));
  const {status,value}=await post('opening-worksheet-funds-read',{reviewEpoch:context.recoveryEpoch,worksheetRevision},signal,context.binding);
  check(status===200);
  const saved=parseOpeningFundsStored(value,context.businessId);check(saved.worksheetRevisionId===worksheetRevisionId);
  return saved;
 },
 async saveOpeningFundsSchedule(context:FinanceAccountContext,reference:OpeningReference,worksheetRevisionId:string,cutoverOn:string,
  input:{worksheetRevision:string;expectedRevision:string;input:OpeningFundsInput},signal:AbortSignal){
  check(context.openingFunds&&context.recoveryEpoch===reference.recoveryEpoch&&customerUuid(worksheetRevisionId));
  parseOpeningReference(reference);const draft=parseOpeningFundsSave(input,cutoverOn);
  const {status,value}=await post('opening-worksheet-funds-save',{reference,worksheetRevisionId,cutoverOn,draft},signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string'){
   if(value.error==='OPENING_WORKSHEET_REVISION_CONFLICT'||value.error==='OPENING_FUNDS_REVISION_CONFLICT')return {state:'revision_conflict'} as const;
   if(value.error.startsWith('OPENING_FUNDS_'))return {state:'invalid'} as const;
  }
  check(status===200||status===409);
  const parsed=parseOpeningFundsOperation(value,context.businessId,reference.operationId);
  if(parsed.state==='committed')check(parsed.receipt.worksheetRevisionId===worksheetRevisionId&&parsed.receipt.evidence.cutoverOn===cutoverOn
   &&parsed.receipt.revision===String(BigInt(draft.expectedRevision)+1n));
  return parsed;
 },
 async resolveOpeningFundsSchedule(context:FinanceAccountContext,reference:OpeningReference,reason:string|null,signal:AbortSignal){
  check(context.openingFunds&&context.recoveryEpoch&&(reason===null||financeAccountReviewReason(reason)));
  parseOpeningReference(reference);const request={reference,reviewEpoch:context.recoveryEpoch};
  const {status,value}=reason===null?await post('opening-worksheet-funds-lookup',request,signal,context.binding)
   :await post('opening-worksheet-funds-retire',{...request,reason},signal,context.binding);
  check(status===200||status===409);
  return parseOpeningFundsOperation(value,context.businessId,reference.operationId);
 },
 async readOpeningSourceHistory(context:FinanceAccountContext,kind:OpeningSourceKind,cursor:OpeningSourceCursor|null,signal:AbortSignal){
  check(context.openingPayables&&context.recoveryEpoch&&(kind==='payables'||kind==='allocations'));parseOpeningSourceCursor(cursor);
  const {status,value}=await post('opening-worksheet-'+kind+'-history',{reviewEpoch:context.recoveryEpoch,cursor},signal,context.binding);check(status===200);return parseOpeningSourceHistory(value,context.businessId,kind);
 },
 async readOpeningPayablesHistorical(context:FinanceAccountContext,revisionId:string,signal:AbortSignal){
  check(context.openingPayables&&context.recoveryEpoch&&customerUuid(revisionId));const {status,value}=await post('opening-worksheet-payables-revision',{reviewEpoch:context.recoveryEpoch,revisionId},signal,context.binding);check(status===200);return parseOpeningPayablesHistorical(value,context.businessId,revisionId);
 },
 async readOpeningAllocationsHistorical(context:FinanceAccountContext,revisionId:string,signal:AbortSignal){
  check(context.openingPayables&&context.recoveryEpoch&&customerUuid(revisionId));const {status,value}=await post('opening-worksheet-allocations-revision',{reviewEpoch:context.recoveryEpoch,revisionId},signal,context.binding);check(status===200);return parseOpeningAllocationsHistorical(value,context.businessId,revisionId);
 },
 async readOpeningPayablesSchedule(context:FinanceAccountContext,worksheetRevision:string,worksheetRevisionId:string,signal:AbortSignal){
  check(context.openingPayables&&context.recoveryEpoch&&customerVersion(worksheetRevision)&&customerUuid(worksheetRevisionId));
  const {status,value}=await post('opening-worksheet-payables-read',{reviewEpoch:context.recoveryEpoch,worksheetRevision},signal,context.binding);
  check(status===200);
  const saved=parseOpeningPayablesStored(value,context.businessId);check(saved.worksheetRevisionId===worksheetRevisionId);
  return saved;
 },
 async saveOpeningPayablesSchedule(context:FinanceAccountContext,reference:OpeningReference,worksheetRevisionId:string,cutoverOn:string,
  input:{worksheetRevision:string;expectedRevision:string;input:OpeningPayablesInput},signal:AbortSignal){
  check(context.openingPayables&&context.recoveryEpoch===reference.recoveryEpoch&&customerUuid(worksheetRevisionId));
  parseOpeningReference(reference);const draft=parseOpeningPayablesSave(input,cutoverOn);
  const {status,value}=await post('opening-worksheet-payables-save',{reference,worksheetRevisionId,cutoverOn,draft},signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string'){
   if(value.error==='OPENING_WORKSHEET_REVISION_CONFLICT'||value.error==='OPENING_PAYABLES_REVISION_CONFLICT')return {state:'revision_conflict'} as const;
   if(value.error.startsWith('OPENING_PAYABLES_'))return {state:'invalid'} as const;
  }
  check(status===200||status===409);
  const parsed=parseOpeningPayablesOperation(value,context.businessId,reference.operationId);
  if(parsed.state==='committed')check(parsed.receipt.worksheetRevisionId===worksheetRevisionId&&parsed.receipt.evidence.cutoverOn===cutoverOn
   &&parsed.receipt.revision===String(BigInt(draft.expectedRevision)+1n));
  return parsed;
 },
 async resolveOpeningPayablesSchedule(context:FinanceAccountContext,reference:OpeningReference,reason:string|null,signal:AbortSignal){
  check(context.openingPayables&&context.recoveryEpoch&&(reason===null||financeAccountReviewReason(reason)));
  parseOpeningReference(reference);const request={reference,reviewEpoch:context.recoveryEpoch};
  const {status,value}=reason===null?await post('opening-worksheet-payables-lookup',request,signal,context.binding)
   :await post('opening-worksheet-payables-retire',{...request,reason},signal,context.binding);
  check(status===200||status===409);
  return parseOpeningPayablesOperation(value,context.businessId,reference.operationId);
 },
 async readOpeningAllocationsSchedule(context:FinanceAccountContext,worksheetRevision:string,worksheetRevisionId:string,signal:AbortSignal){
  check(context.openingPayables&&context.recoveryEpoch&&customerVersion(worksheetRevision)&&customerUuid(worksheetRevisionId));
  const {status,value}=await post('opening-worksheet-allocations-read',{reviewEpoch:context.recoveryEpoch,worksheetRevision},signal,context.binding);
  check(status===200);const saved=parseOpeningAllocationsStored(value,context.businessId);check(saved.worksheetRevisionId===worksheetRevisionId);return saved;
 },
 async saveOpeningAllocationsSchedule(context:FinanceAccountContext,reference:OpeningReference,parent:OpeningPayablesReceipt,
  input:{worksheetRevision:string;payablesRevision:string;expectedRevision:string;input:OpeningPayablesAllocationInput},signal:AbortSignal){
  check(context.openingPayables&&context.recoveryEpoch===reference.recoveryEpoch&&parent.businessId===context.businessId);
  parseOpeningReference(reference);const draft=parseOpeningAllocationsSave(input,parent);
  const {status,value}=await post('opening-worksheet-allocations-save',{reference,worksheetRevisionId:parent.worksheetRevisionId,cutoverOn:parent.evidence.cutoverOn,draft},signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string'){
   if(['OPENING_WORKSHEET_REVISION_CONFLICT','OPENING_PAYABLES_REVISION_CONFLICT','OPENING_ALLOCATIONS_REVISION_CONFLICT'].includes(value.error))return {state:'revision_conflict'} as const;
   if(value.error.startsWith('OPENING_ALLOCATIONS_')||value.error==='OPENING_PAYABLES_ALLOCATION_REVIEW_REQUIRED')return {state:'invalid'} as const;
  }
  check(status===200||status===409);const parsed=parseOpeningAllocationsOperation(value,context.businessId,reference.operationId);
  if(parsed.state==='committed')check(parsed.receipt.worksheetRevisionId===parent.worksheetRevisionId&&parsed.receipt.payablesRevision===parent.revision&&parsed.receipt.revision===String(BigInt(draft.expectedRevision)+1n));return parsed;
 },
 async resolveOpeningAllocationsSchedule(context:FinanceAccountContext,reference:OpeningReference,reason:string|null,signal:AbortSignal){
  check(context.openingPayables&&context.recoveryEpoch&&(reason===null||financeAccountReviewReason(reason)));parseOpeningReference(reference);
  const request={reference,reviewEpoch:context.recoveryEpoch};const {status,value}=reason===null?await post('opening-worksheet-allocations-lookup',request,signal,context.binding):await post('opening-worksheet-allocations-retire',{...request,reason},signal,context.binding);
  check(status===200||status===409);return parseOpeningAllocationsOperation(value,context.businessId,reference.operationId);
 },
 async readOpeningArSchedule(context:FinanceAccountContext,worksheetRevision:string,worksheetRevisionId:string,signal:AbortSignal){
  check(context.openingArPreview&&context.recoveryEpoch&&customerVersion(worksheetRevision)&&customerUuid(worksheetRevisionId));
  const {status,value}=await post('opening-worksheet-ar-read',{reviewEpoch:context.recoveryEpoch,worksheetRevision},signal,context.binding);
  check(status===200);
  const saved=parseOpeningArStored(value,context.businessId);
  check(saved.worksheetRevisionId===worksheetRevisionId);
  return saved.schedule;
 },
 async saveOpeningArSchedule(context:FinanceAccountContext,reference:OpeningReference,worksheetRevisionId:string,
  input:{preview:OpeningArInput;expectedRevision:string;reason:string},signal:AbortSignal){
  check(context.openingArPreview&&context.recoveryEpoch===reference.recoveryEpoch&&customerUuid(worksheetRevisionId));
  parseOpeningReference(reference);
  const draft=parseOpeningArSave(input);
  const {status,value}=await post('opening-worksheet-ar-save',{reference,worksheetRevisionId,draft},signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string'){
   if(value.error==='OPENING_WORKSHEET_REVISION_CONFLICT'||value.error==='OPENING_AR_REVISION_CONFLICT')return {state:'revision_conflict'} as const;
   if(value.error.startsWith('OPENING_AR_')||value.error==='OPENING_RECEIVABLES_CUSTOMER_REQUIRED')return {state:'invalid'} as const;
  }
  check(status===200||status===409);
  return parseOpeningArOperation(value,context.businessId,reference.operationId);
 },
 async resolveOpeningArSchedule(context:FinanceAccountContext,reference:OpeningReference,reason:string|null,signal:AbortSignal){
  check(context.openingArPreview&&context.recoveryEpoch&&(reason===null||financeAccountReviewReason(reason)));
  parseOpeningReference(reference);
  const request={reference,reviewEpoch:context.recoveryEpoch};
  const {status,value}=reason===null?await post('opening-worksheet-ar-lookup',request,signal,context.binding)
   :await post('opening-worksheet-ar-retire',{...request,reason},signal,context.binding);
  check(status===200||status===409);
  return parseOpeningArOperation(value,context.businessId,reference.operationId);
 },
 async saveOpeningWorksheet(context:FinanceAccountContext,reference:OpeningReference,expectedRevision:string,draft:OpeningDraft,signal:AbortSignal){
  check(context.openingWorksheet&&context.recoveryEpoch===reference.recoveryEpoch&&customerVersion(expectedRevision,true));
  parseOpeningReference(reference);parseOpeningDraft(draft);
  const {status,value}=await post('opening-worksheet-save',{reference,expectedRevision,draft},signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string'){
   if(value.error==='OPENING_WORKSHEET_REVISION_CONFLICT')return {state:'revision_conflict'} as const;
   if(value.error.startsWith('OPENING_WORKSHEET_')||value.error==='FINANCE_ACCOUNT_SETUP_REQUIRED')return {state:'invalid'} as const;
  }
  check(status===200||status===409);
  return parseOpeningResult(value,context.businessId,reference.operationId);
 },
 async resolveOpeningWorksheet(context:FinanceAccountContext,reference:OpeningReference,reason:string|null,signal:AbortSignal){
  check(context.openingWorksheet&&context.recoveryEpoch&&(reason===null||financeAccountReviewReason(reason)));
  parseOpeningReference(reference);
  const request={reviewEpoch:context.recoveryEpoch,reference};
  const {status,value}=reason===null?await post('opening-worksheet-lookup',request,signal,context.binding)
   :await post('opening-worksheet-retire',{...request,reason},signal,context.binding);
  check(status===200||status===409);
  return parseOpeningResult(value,context.businessId,reference.operationId);
 },
 async readCustomerFundsReport(context:FinanceAccountContext,throughOn:string|null,signal:AbortSignal){
  check(context.customerFundsReport&&(throughOn===null||customerDate(throughOn)));
  const {status,value}=await post('customer-funds-report',{throughOn},signal,context.binding);
  check(status===200);
  return parseCustomerFundsReport(value,context.businessId,throughOn);
 },
 async readReceivableAging(context:FinanceAccountContext,throughOn:string|null,signal:AbortSignal){
  check(context.receivableAging&&(throughOn===null||customerDate(throughOn)));
  const {status,value}=await post('receivable-aging',{throughOn},signal,context.binding);
  check(status===200);
  return parseReceivableAging(value,context.businessId,throughOn);
 },
 async readRecordedIncomeStatement(context:FinanceAccountContext,fromOn:string,throughOn:string,signal:AbortSignal){
  check(context.recordedIncomeStatement&&customerDate(fromOn)&&customerDate(throughOn)&&fromOn<=throughOn);
  const {status,value}=await post(context.openingPostedReports?'opening-report-income':'recorded-income-statement',{fromOn,throughOn},signal,context.binding);
  check(status===200);
  return context.unclassifiedReports176?parseUnclassifiedRecordedIncomeV7(value,context.businessId,fromOn,throughOn):context.ownerActualReturns?parseOwnerActualReturnRecordedIncomeV6(value,context.businessId,fromOn,throughOn):context.ownerMoneyReports?parseOwnerMoneyRecordedIncomeV5(value,context.businessId,fromOn,throughOn):context.feeReports?parseFeeRecordedIncomeV4(value,context.businessId,fromOn,throughOn):context.openingPostedReports?parseRecordedIncomeStatementV3(value,context.businessId,fromOn,throughOn)
   :context.supplierPayableReports?parseRecordedIncomeStatementV2(value,context.businessId,fromOn,throughOn)
   :parseRecordedIncomeStatement(value,context.businessId,fromOn,throughOn);
 },
 async readOpeningTrialBalance(context:FinanceAccountContext,throughOn:string|null,signal:AbortSignal){
  check(context.openingPostedReports&&context.trialBalance&&context.supplierPayablePosting&&context.openingFunds&&(throughOn===null||customerDate(throughOn)));
  const {status,value}=await post('opening-report-trial-balance',{throughOn},signal,context.binding);
  check(status===200);
  return context.unclassifiedReports176?parseUnclassifiedTrialBalanceV16(value,context.businessId,throughOn):context.ownerActualReturns?parseOwnerActualReturnTrialBalanceV15(value,context.businessId,throughOn):context.ownerMoneyReports?parseOwnerMoneyTrialBalanceV14(value,context.businessId,throughOn):context.feeReports?parseFeeTrialBalanceV13(value,context.businessId,throughOn):parseFictionalTrialBalanceV12(value,context.businessId,throughOn);
 },
 async readOpeningJournal(context:FinanceAccountContext,throughOn:string,accountId:string|null,afterLineId:string|null,sourceSha256:string|null,signal:AbortSignal){
  check(context.openingPostedReports&&context.trialBalance&&context.supplierPayablePosting&&context.openingFunds&&customerDate(throughOn)
   &&(accountId===null||customerUuid(accountId))&&(afterLineId===null||customerUuid(afterLineId))
   &&(afterLineId===null)===(sourceSha256===null)&&(sourceSha256===null||/^[a-f0-9]{64}$/.test(sourceSha256)));
  const {status,value}=await post('opening-report-journal',{throughOn,accountId,afterLineId,sourceSha256},signal,context.binding);
  if(status===409&&exact(value,['error'])&&value.error==='FINANCE_REPORT_SNAPSHOT_CHANGED')throw new OpeningReportChanged();
  check(status===200);
  return context.unclassifiedReports176?parseUnclassifiedJournalV21(value,context.businessId,throughOn,accountId,afterLineId,sourceSha256):context.ownerActualReturns?parseOwnerActualReturnJournalV20(value,context.businessId,throughOn,accountId,afterLineId,sourceSha256):context.ownerMoneyReports?parseOwnerMoneyJournalV19(value,context.businessId,throughOn,accountId,afterLineId,sourceSha256):context.feeReports?parseFeeJournalV18(value,context.businessId,throughOn,accountId,afterLineId,sourceSha256):parseFictionalJournalV17(value,context.businessId,throughOn,accountId,afterLineId,sourceSha256);
 },
 async readOpeningLedgerSource(context:FinanceAccountContext,componentId:string,sourceSha256:string,signal:AbortSignal){
  check(context.openingPostedReports&&customerUuid(componentId)&&/^[a-f0-9]{64}$/.test(sourceSha256));
  const {status,value}=await post('opening-report-source',{componentId,sourceSha256},signal,context.binding);
  check(status===200);
  return parseOpeningLedgerSource(value,context.businessId,componentId,sourceSha256);
 },
 async readTrialBalance(context:FinanceAccountContext,throughOn:string|null,signal:AbortSignal){
  check(context.trialBalance&&(throughOn===null||customerDate(throughOn)));
  const {status,value}=await post('trial-balance',{throughOn},signal,context.binding);
  check(status===200);
  return context.supplierPayableReports?parseFictionalTrialBalanceV11(value,context.businessId,throughOn)
   :context.refundTransfers?parseFictionalTrialBalanceV10(value,context.businessId,throughOn)
   :context.collectionFailures?parseFictionalTrialBalanceV9(value,context.businessId,throughOn)
   :context.tipReturns?parseFictionalTrialBalanceV8(value,context.businessId,throughOn)
   :context.excessReturns?parseFictionalTrialBalanceV7(value,context.businessId,throughOn)
   :context.serviceRefunds?parseFictionalTrialBalanceV6(value,context.businessId,throughOn)
   :context.invoiceCredits?parseFictionalTrialBalanceV5(value,context.businessId,throughOn)
   :context.heldTips?parseFictionalTrialBalanceV4(value,context.businessId,throughOn)
   :context.fundApplications?parseFictionalTrialBalanceV3(value,context.businessId,throughOn)
   :context.paymentCorrections?parseFictionalTrialBalanceV2(value,context.businessId,throughOn)
   :parseFictionalTrialBalance(value,context.businessId,throughOn);
 },
 async readPostedJournal(context:FinanceAccountContext,throughOn:string,accountId:string|null,afterLineId:string|null,signal:AbortSignal){
  check(context.trialBalance&&customerDate(throughOn)&&(accountId===null||customerUuid(accountId))&&(afterLineId===null||customerUuid(afterLineId)));
  const {status,value}=await post('posted-journal',{throughOn,accountId,afterLineId},signal,context.binding);
  check(status===200);
  return context.supplierPayableReports?parseFictionalJournalV16(value,context.businessId,throughOn,accountId,afterLineId)
   :context.collectionFailureTipReinstatements?parseFictionalJournalV15(value,context.businessId,throughOn,accountId,afterLineId)
   :context.collectionFailureGroupedRecredits?parseFictionalJournalV14(value,context.businessId,throughOn,accountId,afterLineId)
   :context.collectionFailureRecredits?parseFictionalJournalV13(value,context.businessId,throughOn,accountId,afterLineId)
   :context.refundTransferFees?parseFictionalJournalV12(value,context.businessId,throughOn,accountId,afterLineId)
   :context.directReceiptTips?parseFictionalJournalV11(value,context.businessId,throughOn,accountId,afterLineId)
   :context.refundTransfers?parseFictionalJournalV10(value,context.businessId,throughOn,accountId,afterLineId)
   :context.collectionFailures?parseFictionalJournalV9(value,context.businessId,throughOn,accountId,afterLineId)
   :context.tipReturns?parseFictionalJournalV8(value,context.businessId,throughOn,accountId,afterLineId)
   :context.excessReturns?parseFictionalJournalV7(value,context.businessId,throughOn,accountId,afterLineId)
   :context.serviceRefunds?parseFictionalJournalV6(value,context.businessId,throughOn,accountId,afterLineId)
   :context.invoiceCredits?parseFictionalJournalV5(value,context.businessId,throughOn,accountId,afterLineId)
   :context.heldTips?parseFictionalJournalV4(value,context.businessId,throughOn,accountId,afterLineId)
   :context.fundApplications?parseFictionalJournalV3(value,context.businessId,throughOn,accountId,afterLineId)
   :context.paymentCorrections?parseFictionalJournalV2(value,context.businessId,throughOn,accountId,afterLineId)
   :parseFictionalJournal(value,context.businessId,throughOn,accountId,afterLineId);
 },
 async sameDayExpenseOptions(context:FinanceAccountContext,expenseId:string,signal:AbortSignal){
  check(context.sameDayExpenses&&customerUuid(expenseId));
  const {status,value}=await post('expense-post-options',{expenseId},signal,context.binding);
  check(status===200);
  return parseSameDayExpenseOptions(value,context.businessId,expenseId);
 },
 async postSameDayExpense(context:FinanceAccountContext,input:ReturnType<typeof parseSameDayExpenseInput>,signal:AbortSignal){
  check(context.sameDayExpenses&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseSameDayExpenseInput(input);
  const {status,value}=await post('expense-post-submit',request,signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused' as const,reason:value.error};
  check(status===200||status===409);
  const result=parseSameDayExpenseResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='retired'||result.state==='committed'&&sameDayExpenseMatchesInput(result,request));
  return result;
 },
 async lookupSameDayExpense(context:FinanceAccountContext,reference:ReturnType<typeof parseSameDayExpenseReference>,signal:AbortSignal){
  check(context.sameDayExpenses);
  const {status,value}=await post('expense-post-lookup',parseSameDayExpenseReference(reference),signal,context.binding);
  check(status===200);
  return parseSameDayExpenseResult(value,context.businessId,reference);
 },
 async retireSameDayExpense(context:FinanceAccountContext,reference:ReturnType<typeof parseSameDayExpenseReference>,reason:string,signal:AbortSignal){
  check(context.sameDayExpenses&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('expense-post-retire',{reference:parseSameDayExpenseReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  return parseSameDayExpenseResult(value,context.businessId,reference);
 },
 async invoiceOutstanding(context:FinanceAccountContext,customerId:string,invoiceId:string,signal:AbortSignal){
  check(context.invoiceOutstanding&&customerUuid(customerId)&&customerUuid(invoiceId));
  const {status,value}=await post('invoice-outstanding',{customerId,invoiceId},signal,context.binding);
  check(status===200);
  return parseInvoiceOutstanding(value,context.businessId,customerId,invoiceId);
 },
 async custodyInitialHistory(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldInitialCustodyReviews167);const sent=parseCustodyInitialReviewHistoryRequest(input),{status,value}=await post('custody-initial-review-history',sent,signal,context.binding);check(status===200);return parseCustodyInitialReviewHistory(value,context.businessId,sent);},
 async custodyInitialInventory(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldInitialCustodyReviews167);const sent=parseOwnerCustodyInitialIntervalRequest(input),{status,value}=await post('custody-initial-review-inventory',sent,signal,context.binding);check(status===200);return parseCustodyInitialInventory(value,context.businessId,sent);},
 async saveCustodyInitialReview(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldInitialCustodyReviews167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseCustodyInitialReviewBody(input);check(save.reference.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('custody-initial-review-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);const result=await parseCustodyInitialResult(value,context.businessId,save.reference);check(result.state==='committed'||result.state==='conflict');if(result.state==='committed')check(custodyInitialReviewBodyMatches(result.receipt.body,save));return result;},
 async lookupCustodyInitialReview(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.heldInitialCustodyReviews167);const reference=parseCustodyIntervalReviewReference(input),{status,value}=await post('custody-initial-review-lookup',reference,signal,context.binding);check(status===200);return parseCustodyInitialResult(value,context.businessId,reference);},
 async retireCustodyInitialReview(context:FinanceAccountContext,input:unknown,reason:string,signal:AbortSignal){check(context.heldInitialCustodyReviews167&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const reference=parseCustodyIntervalReviewReference(input),{status,value}=await post('custody-initial-review-retire',{reviewEpoch:context.recoveryEpoch,reference,reason},signal,context.binding);check(status===200||status===409);const result=await parseCustodyInitialResult(value,context.businessId,reference);check(result.state!=='absent');return result;},
 async custodyInitialReviewStatus(context:FinanceAccountContext,reviewId:string,signal:AbortSignal){check(context.heldInitialCustodyReviews167&&customerUuid(reviewId));const {status,value}=await post('custody-initial-review-status',{reviewId},signal,context.binding);check(status===200);return parseCustodyInitialReviewStatus(value,context.businessId,reviewId);},
 async custodyReviewHistory(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.custodyReviewHistory);const request=parseCustodyReviewHistoryRequest(input),{status,value}=await post('custody-interval-review-history',request,signal,context.binding);check(status===200);return parseCustodyReviewHistory(value,context.businessId,request);},
 async custodyIntervalInventory(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.custodyIntervalReviews);const request=parseOwnerCustodyIntervalRequest(input),{status,value}=await post('custody-interval-review-inventory',request,signal,context.binding);check(status===200);
  const plan=prepareOwnerCustodyIntervalAliasGraph(value,context.businessId,request);return Object.freeze({source:structuredClone(value),plan});
 },
 async saveCustodyIntervalReview(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.custodyIntervalReviews&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseCustodyIntervalReviewBody(input);check(save.reference.recoveryEpoch===context.recoveryEpoch);
  const {status,value}=await post('custody-interval-review-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);check(status===200||status===409);const result=parseCustodyIntervalReviewResult(value,context.businessId,save.reference);check(result.state==='committed'||result.state==='conflict');if(result.state==='committed')check(custodyIntervalReviewBodyMatches(result.receipt.body,save));return result;
 },
 async lookupCustodyIntervalReview(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.custodyIntervalReviews);const reference=parseCustodyIntervalReviewReference(input),{status,value}=await post('custody-interval-review-lookup',reference,signal,context.binding);check(status===200);return parseCustodyIntervalReviewResult(value,context.businessId,reference);
 },
 async retireCustodyIntervalReview(context:FinanceAccountContext,input:unknown,reason:string,signal:AbortSignal){
  check(context.custodyIntervalReviews&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const reference=parseCustodyIntervalReviewReference(input),{status,value}=await post('custody-interval-review-retire',{reviewEpoch:context.recoveryEpoch,reference,reason},signal,context.binding);check(status===200||status===409);return parseCustodyIntervalReviewResult(value,context.businessId,reference);
 },
 async custodyIntervalReviewStatus(context:FinanceAccountContext,reviewId:string,signal:AbortSignal){
  check(context.custodyIntervalReviews&&customerUuid(reviewId));const {status,value}=await post('custody-interval-review-status',{reviewId},signal,context.binding);check(status===200);return parseCustodyIntervalReviewStatus(value,context.businessId,reviewId);
 },
 async ownerExternalAliasWorkspace(context:FinanceAccountContext,envelopeId:string,signal:AbortSignal){check(context.ownerExternalAliases&&customerUuid(envelopeId));const {status,value}=await post('owner-external-alias-workspace',{envelopeId},signal,context.binding);check(status===200);return parseOwnerExternalAliasWorkspace(value,context.businessId,envelopeId);},
 async ownerExternalAliasInventory(context:FinanceAccountContext,selection:unknown,signal:AbortSignal){check(context.ownerExternalAliases);const request=parseOwnerCustodyIntervalRequest(selection),{status,value}=await post('owner-custody-interval-aliases',request,signal,context.binding);check(status===200);return reviewOwnerCustodyIntervalAliases(value,context.businessId,request);},
 async saveOwnerExternalAlias(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.ownerExternalAliases&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseOwnerExternalAliasBody(input);check(save.reference.recoveryEpoch===context.recoveryEpoch);const {status,value}=await post('owner-external-alias-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);if(status===409&&exact(value,['error'])&&typeof value.error==='string'&&ownerExternalAliasRefusals.some(reason=>reason===value.error))return {state:'refused' as const,reason:value.error};check(status===200||status===409);const result=parseOwnerExternalAliasResult(value,context.businessId,{...save.reference,actionKind:save.actionKind});check(result.state==='committed'||result.state==='conflict');if(result.state==='committed')check(JSON.stringify(result.receipt.body)===JSON.stringify(save));return result;},
 async lookupOwnerExternalAlias(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.ownerExternalAliases);const reference=parseOwnerExternalAliasReference(input),{status,value}=await post('owner-external-alias-lookup',reference,signal,context.binding);check(status===200);return parseOwnerExternalAliasResult(value,context.businessId,reference);},
 async retireOwnerExternalAlias(context:FinanceAccountContext,input:unknown,reason:string,signal:AbortSignal){check(context.ownerExternalAliases&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const reference=parseOwnerExternalAliasReference(input),{status,value}=await post('owner-external-alias-retire',{reviewEpoch:context.recoveryEpoch,reference,reason},signal,context.binding);check(status===200||status===409);const result=parseOwnerExternalAliasResult(value,context.businessId,reference);check(result.state!=='absent');return result;},
 async plainCustodyReceiptOptions(context:FinanceAccountContext,customerId:string,actualOn:string|null,signal:AbortSignal){check(context.custodyReceipts);const request=parseCustodyReceiptOptionsRequest({customerId,actualOn}),{status,value}=await post('custody-receipt-plain-options',request,signal,context.binding);check(status===200);return parseDirectReceiptOptions(value,context.businessId,customerId,actualOn,true);},
 async recordCustodyReceipt(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.custodyReceipts&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseDirectReceiptInput(input);check(save.reference.recoveryEpoch===context.recoveryEpoch&&(save.tip===undefined||context.directReceiptTips));const {status,value}=await post('custody-receipt-record',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused' as const,reason:value.error};check(status===200||status===409);const {outcome,baseResult}=parseOwnerCustodyReceiptResult(value,context.businessId,save.reference);if(outcome.state==='committed')check(outcome.receipt.schemaVersion===6&&baseResult!==null&&directReceiptMatchesInput(baseResult,save));return outcome;},
 async custodyReceiptOptions(context:FinanceAccountContext,customerId:string,actualOn:string|null,signal:AbortSignal){check(context.custodyReceiptFees);const request=parseCustodyReceiptOptionsRequest({customerId,actualOn}),{status,value}=await post('custody-receipt-options',request,signal,context.binding);check(status===200);return parseCustodyReceiptOptions(value,context.businessId,request);},
 async recordCustodyReceiptWithFee(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.custodyReceiptFees&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseDirectReceiptFeeSave(input,context.businessId);check(save.receipt.reference.recoveryEpoch===context.recoveryEpoch&&(save.receipt.tip===undefined||context.directReceiptTips));const {status,value}=await post('custody-receipt-fee-record',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused' as const,reason:value.error};check(status===200||status===409);return parseOwnerCustodyReceiptFeeSaveOutcome(value,context.businessId,save);},
 async lookupCustodyReceipt(context:FinanceAccountContext,reference:ReturnType<typeof parseDirectReceiptReference>,signal:AbortSignal){check(context.custodyReceiptFees||context.custodyReceipts);const ref=parseDirectReceiptReference(reference),{status,value}=await post('custody-receipt-lookup',ref,signal,context.binding);check(status===200);return parseOwnerCustodyReceiptResult(value,context.businessId,ref).outcome;},
 async retireCustodyReceipt(context:FinanceAccountContext,reference:ReturnType<typeof parseDirectReceiptReference>,reason:string,signal:AbortSignal){check((context.custodyReceiptFees||context.custodyReceipts)&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));const ref=parseDirectReceiptReference(reference),{status,value}=await post('custody-receipt-retire',{reference:ref,reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);check(status===200||status===409);return parseOwnerCustodyReceiptResult(value,context.businessId,ref).outcome;},
 async directReceiptFeeOptions(context:FinanceAccountContext,actualOn:string,signal:AbortSignal){check(context.embeddedReceiptFees&&customerDate(actualOn));const {status,value}=await post('receipt-fee-options',{actualOn},signal,context.binding);check(status===200);return parseMoneyAccountFeeOptions(value,context.businessId,actualOn);},
 async recordDirectReceiptWithFee(context:FinanceAccountContext,input:unknown,signal:AbortSignal){check(context.embeddedReceiptFees&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch));const save=parseDirectReceiptFeeSave(input,context.businessId);check(save.receipt.reference.recoveryEpoch===context.recoveryEpoch&&(save.receipt.tip===undefined||context.directReceiptTips));const {status,value}=await post('receipt-fee-record',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused' as const,reason:value.error};check(status===200||status===409);return parseDirectReceiptFeeSaveOutcome(value,context.businessId,save);},
 async directReceiptOptions(context:FinanceAccountContext,customerId:string,actualOn:string|null,signal:AbortSignal){
  check(context.directReceipts&&customerUuid(customerId)&&(actualOn===null||customerDate(actualOn)));
  const {status,value}=await post('receipt-options',{customerId,actualOn},signal,context.binding);
  check(status===200);
  return parseDirectReceiptOptions(value,context.businessId,customerId,actualOn,context.excessReceipts);
 },
 async directReceiptTipOptions(context:FinanceAccountContext,customerId:string,actualOn:string,jurisdiction:string|null,signal:AbortSignal){
  check(context.directReceiptTips&&customerUuid(customerId)&&customerDate(actualOn)
   &&(jurisdiction===null||financeAccountReviewReason(jurisdiction)&&[...jurisdiction].length<=200));
  const {status,value}=await post('receipt-tip-options',{customerId,actualOn,jurisdiction},signal,context.binding);
  check(status===200);
  return parseDirectReceiptTipOptions(value,context.businessId,customerId,actualOn,jurisdiction);
 },
 async invoicePaymentAllocations(context:FinanceAccountContext,customerId:string,invoiceId:string,signal:AbortSignal){
  check(context.paymentCorrections&&customerUuid(customerId)&&customerUuid(invoiceId));
  const {status,value}=await post('payment-correction-list',{customerId,invoiceId},signal,context.binding);
  check(status===200);
  return parseInvoicePaymentAllocations(value,context.businessId,customerId,invoiceId);
 },
 async fundApplicationOptions(context:FinanceAccountContext,customerId:string,invoiceId:string,effectiveOn:string|null,signal:AbortSignal){
  check(context.fundApplications&&customerUuid(customerId)&&customerUuid(invoiceId)
   &&(effectiveOn===null||customerDate(effectiveOn)));
  const {status,value}=await post('fund-application-options',{customerId,invoiceId,effectiveOn},signal,context.binding);
  check(status===200);
  return parseFundApplicationOptions(value,context.businessId,customerId,invoiceId,effectiveOn);
 },
 async receivableFundApplicationOptions(context:FinanceAccountContext,customerId:string,receivableId:string,effectiveOn:string|null,signal:AbortSignal){
  check(context.fundApplications&&customerUuid(customerId)&&customerUuid(receivableId)&&(effectiveOn===null||customerDate(effectiveOn)));
  const {status,value}=await post('fund-application-receivable-options',{customerId,receivableId,effectiveOn},signal,context.binding);
  check(status===200);
  return parseReceivableFundApplicationOptions(value,context.businessId,customerId,receivableId,effectiveOn);
 },
 async submitFundApplication(context:FinanceAccountContext,input:ReturnType<typeof parseFundApplicationInput>,signal:AbortSignal){
  check(context.fundApplications&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseFundApplicationInput(input);
  const {status,value}=await post('fund-application-submit',request,signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused' as const,reason:value.error};
  check(status===200||status===409);
  const result=parseFundApplicationResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&fundApplicationMatchesInput(result,request));
  return result;
 },
 async lookupFundApplication(context:FinanceAccountContext,reference:ReturnType<typeof parseFundApplicationReference>,signal:AbortSignal){
  check(context.fundApplications);
  const {status,value}=await post('fund-application-lookup',parseFundApplicationReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseFundApplicationResult(value,context.businessId,reference);
 },
 async retireFundApplication(context:FinanceAccountContext,reference:ReturnType<typeof parseFundApplicationReference>,reason:string,signal:AbortSignal){
  check(context.fundApplications&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('fund-application-retire',{reference:parseFundApplicationReference(reference),
   reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  return parseFundApplicationResult(value,context.businessId,reference);
 },
 async invoiceCreditOptions(context:FinanceAccountContext,customerId:string,invoiceId:string,effectiveOn:string|null,signal:AbortSignal){
  check(context.invoiceCredits&&customerUuid(customerId)&&customerUuid(invoiceId)&&(effectiveOn===null||customerDate(effectiveOn)));
  const {status,value}=await post('invoice-credit-options',{customerId,invoiceId,effectiveOn},signal,context.binding);
  check(status===200);
  return parseInvoiceCreditOptions(value,context.businessId,customerId,invoiceId,effectiveOn);
 },
 async paidInvoiceCreditOptions(context:FinanceAccountContext,customerId:string,invoiceId:string,allocationId:string,effectiveOn:string|null,signal:AbortSignal){
  check(context.paidInvoiceCredits&&customerUuid(customerId)&&customerUuid(invoiceId)&&customerUuid(allocationId)
   &&(effectiveOn===null||customerDate(effectiveOn)));
  const {status,value}=await post('paid-invoice-credit-options',{customerId,invoiceId,allocationId,effectiveOn},signal,context.binding);
  check(status===200);
  return parsePairedInvoiceCreditOptions(value,context.businessId,customerId,invoiceId,allocationId,effectiveOn);
 },
 async serviceRefundCredits(context:FinanceAccountContext,customerId:string,invoiceId:string,signal:AbortSignal){
  check(context.serviceRefunds&&customerUuid(customerId)&&customerUuid(invoiceId));
  const {status,value}=await post('service-refund-credits',{customerId,invoiceId},signal,context.binding);
  check(status===200);
  return parseServiceRefundCredits(value,context.businessId,customerId,invoiceId);
 },
 async serviceRefundOptions(context:FinanceAccountContext,customerId:string,pairedCreditId:string,actualOn:string,signal:AbortSignal){
  check(context.serviceRefunds&&customerUuid(customerId)&&customerUuid(pairedCreditId)&&customerDate(actualOn));
  const {status,value}=await post('service-refund-options',{customerId,pairedCreditId,actualOn},signal,context.binding);
  check(status===200);
  return parseServiceRefundOptions(value,context.businessId,customerId,pairedCreditId,actualOn);
 },
 async recordServiceRefund(context:FinanceAccountContext,input:ReturnType<typeof parseServiceRefundInput>,signal:AbortSignal){
  check(context.serviceRefunds&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseServiceRefundInput(input);
  const {status,value}=await post('service-refund-submit',request,signal,context.binding);
  const reason=status===409&&exact(value,['error'])?serviceRefundRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200||status===409);
  const result=parseServiceRefundResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&serviceRefundMatchesInput(result.receipt,request));
  return result;
 },
 async lookupServiceRefund(context:FinanceAccountContext,reference:ReturnType<typeof parseServiceRefundReference>,signal:AbortSignal){
  check(context.serviceRefunds);
  const {status,value}=await post('service-refund-lookup',parseServiceRefundReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseServiceRefundResult(value,context.businessId,reference);
 },
 async retireServiceRefund(context:FinanceAccountContext,reference:ReturnType<typeof parseServiceRefundReference>,reason:string,signal:AbortSignal){
  check(context.serviceRefunds&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('service-refund-retire',{reference:parseServiceRefundReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  return parseServiceRefundResult(value,context.businessId,reference);
 },
 async excessReturnOptions(context:FinanceAccountContext,customerId:string,actualOn:string,signal:AbortSignal){
  check(context.excessReturns&&customerUuid(customerId)&&customerDate(actualOn));
  const {status,value}=await post('excess-return-options',{customerId,actualOn},signal,context.binding);
  check(status===200);
  return parseExcessReturnOptions(value,context.businessId,customerId,actualOn);
 },
 async openingExcessReturnOptions(context:FinanceAccountContext,customerId:string,actualOn:string,signal:AbortSignal){
  check(context.excessReturns&&context.openingFunds&&customerUuid(customerId)&&customerDate(actualOn));
  const {status,value}=await post('excess-return-opening-options',{customerId,actualOn},signal,context.binding);
  check(status===200);
  return parseOpeningExcessReturnOptions(value,context.businessId,customerId,actualOn);
 },
 async recordOpeningExcessReturn(context:FinanceAccountContext,input:ReturnType<typeof parseOpeningExcessReturnInput>,signal:AbortSignal){
  check(context.excessReturns&&context.openingFunds&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseOpeningExcessReturnInput(input);
  const {status,value}=await post('excess-return-opening-submit',request,signal,context.binding);
  const reason=status===409&&exact(value,['error'])?excessReturnRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200||status===409);
  const result=parseExcessReturnResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&openingExcessReturnMatchesInput(result.receipt,request));
  return result;
 },
 async recordExcessReturn(context:FinanceAccountContext,input:ReturnType<typeof parseExcessReturnInput>,signal:AbortSignal){
  check(context.excessReturns&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseExcessReturnInput(input);
  const {status,value}=await post('excess-return-submit',request,signal,context.binding);
  const reason=status===409&&exact(value,['error'])?excessReturnRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200||status===409);
  const result=parseExcessReturnResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&excessReturnMatchesInput(result.receipt,request));
  return result;
 },
 async lookupExcessReturn(context:FinanceAccountContext,reference:ReturnType<typeof parseExcessReturnReference>,signal:AbortSignal){
  check(context.excessReturns);
  const {status,value}=await post('excess-return-lookup',parseExcessReturnReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseExcessReturnResult(value,context.businessId,reference);
 },
 async retireExcessReturn(context:FinanceAccountContext,reference:ReturnType<typeof parseExcessReturnReference>,reason:string,signal:AbortSignal){
  check(context.excessReturns&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('excess-return-retire',{reference:parseExcessReturnReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  const result=parseExcessReturnResult(value,context.businessId,reference);
  check(result.state!=='absent'&&(result.state!=='retired'||result.receipt.reviewEpoch===context.recoveryEpoch));
  return result;
 },
 async tipReturnOptions(context:FinanceAccountContext,customerId:string,actualOn:string,signal:AbortSignal){
  check(context.tipReturns&&customerUuid(customerId)&&customerDate(actualOn));
  const {status,value}=await post('tip-return-options',{customerId,actualOn},signal,context.binding);
  check(status===200);
  return parseTipReturnOptions(value,context.businessId,customerId,actualOn);
 },
 async recordTipReturn(context:FinanceAccountContext,input:ReturnType<typeof parseTipReturnInput>,signal:AbortSignal){
  check(context.tipReturns&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseTipReturnInput(input);
  const {status,value}=await post('tip-return-submit',request,signal,context.binding);
  const reason=status===409&&exact(value,['error'])?tipReturnRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200||status===409);
  const result=parseTipReturnResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&tipReturnMatchesInput(result.receipt,request));
  return result;
 },
 async lookupTipReturn(context:FinanceAccountContext,reference:ReturnType<typeof parseTipReturnReference>,signal:AbortSignal){
  check(context.tipReturns);
  const {status,value}=await post('tip-return-lookup',parseTipReturnReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseTipReturnResult(value,context.businessId,reference);
 },
 async retireTipReturn(context:FinanceAccountContext,reference:ReturnType<typeof parseTipReturnReference>,reason:string,signal:AbortSignal){
  check(context.tipReturns&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('tip-return-retire',{reference:parseTipReturnReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  const result=parseTipReturnResult(value,context.businessId,reference);
  check(result.state!=='absent'&&(result.state!=='retired'||result.receipt.reviewEpoch===context.recoveryEpoch));
  return result;
 },
 async collectionFailureOptions(context:FinanceAccountContext,customerId:string,originalPaymentId:string,effectiveOn:string,signal:AbortSignal){
  check(context.collectionFailures&&customerUuid(customerId)&&customerUuid(originalPaymentId)&&customerDate(effectiveOn));
  const {status,value}=await post('collection-failure-options',{customerId,originalPaymentId,effectiveOn},signal,context.binding);
  const reason=status===409&&exact(value,['error'])?collectionFailureRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200);
  return {state:'ready' as const,options:parseCollectionFailureOptions(value,context.businessId,customerId,originalPaymentId,effectiveOn)};
 },
 async groupedRecredits(context:FinanceAccountContext,customerId:string,signal:AbortSignal){
  check(context.collectionFailureGroupedRecredits&&customerUuid(customerId));
  const {status,value}=await post('grouped-payment-recredit-list',{customerId},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=collectionFailureRecreditRefusal(value.error);
   if(reason)return {state:'refused' as const,reason};
  }
  check(status===200);
  return parseCollectionFailureRecreditList(value,context.businessId,customerId);
 },
 async groupedRecreditOptions(context:FinanceAccountContext,customerId:string,failureId:string,actualOn:string,signal:AbortSignal){
  check(context.collectionFailureGroupedRecredits&&customerUuid(customerId)&&customerUuid(failureId)&&customerDate(actualOn));
  const {status,value}=await post('grouped-payment-recredit-options',{customerId,failureId,actualOn},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=collectionFailureRecreditRefusal(value.error);
   if(reason)return {state:'refused' as const,reason};
  }
  check(status===200);
  return parseGroupedRecreditOptions(value,context.businessId,customerId,failureId,actualOn,context.collectionFailureTipReinstatements===true);
 },
 async recordGroupedRecredit(context:FinanceAccountContext,input:ReturnType<typeof parseGroupedRecreditInput>,signal:AbortSignal){
  check(context.collectionFailureGroupedRecredits&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const change=parseGroupedRecreditInput(input);
  check(context.collectionFailureTipReinstatements||change.ranges.every(range=>range.disposition!=='tip'));
  const {status,value}=await post('grouped-payment-recredit-submit',change,signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=collectionFailureRecreditRefusal(value.error);
   if(reason)return {state:'refused' as const,reason};
  }
  check(status===200||status===409);
  const result=parseGroupedRecreditResult(value,context.businessId,change.reference);
  check(result.state==='conflict'||result.state==='committed'&&groupedRecreditMatchesInput(result.receipt,change));
  return result;
 },
 async lookupGroupedRecredit(context:FinanceAccountContext,reference:ReturnType<typeof parseGroupedRecreditReference>,signal:AbortSignal){
  check(context.collectionFailureGroupedRecredits);
  const {status,value}=await post('grouped-payment-recredit-lookup',parseGroupedRecreditReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseGroupedRecreditResult(value,context.businessId,reference);
 },
 async retireGroupedRecredit(context:FinanceAccountContext,reference:ReturnType<typeof parseGroupedRecreditReference>,reason:string,signal:AbortSignal){
  check(context.collectionFailureGroupedRecredits&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('grouped-payment-recredit-retire',{reference:parseGroupedRecreditReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  const result=parseGroupedRecreditResult(value,context.businessId,reference);
  check(result.state!=='absent'&&(result.state!=='retired'||result.receipt.reviewEpoch===context.recoveryEpoch));
  return result;
 },
 async collectionFailureRecredits(context:FinanceAccountContext,customerId:string,signal:AbortSignal){
  check(context.collectionFailureRecredits&&customerUuid(customerId));
  const {status,value}=await post('payment-recredit-list',{customerId},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=collectionFailureRecreditRefusal(value.error);
   if(reason)return {state:'refused' as const,reason};
  }
  check(status===200);
  return parseCollectionFailureRecreditList(value,context.businessId,customerId);
 },
 async collectionFailureRecreditOptions(context:FinanceAccountContext,customerId:string,failureId:string,actualOn:string,signal:AbortSignal){
  check(context.collectionFailureRecredits&&customerUuid(customerId)&&customerUuid(failureId)&&customerDate(actualOn));
  const {status,value}=await post('payment-recredit-options',{customerId,failureId,actualOn},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=collectionFailureRecreditRefusal(value.error);
   if(reason)return {state:'refused' as const,reason};
  }
  check(status===200);
  return parseCollectionFailureRecreditOptions(value,context.businessId,customerId,failureId,actualOn);
 },
 async recordCollectionFailureRecredit(context:FinanceAccountContext,input:ReturnType<typeof parseCollectionFailureRecreditInput>,signal:AbortSignal){
  check(context.collectionFailureRecredits&&context.writeState==='ready'&&input.reference.recoveryEpoch===context.recoveryEpoch);
  const change=parseCollectionFailureRecreditInput(input);
  const {status,value}=await post('payment-recredit-submit',change,signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=collectionFailureRecreditRefusal(value.error);
   if(reason)return {state:'refused' as const,reason};
  }
  check(status===200||status===409);
  const result=parseCollectionFailureRecreditResult(value,context.businessId,change.reference);
  check(result.state==='conflict'||result.state==='committed'&&collectionFailureRecreditMatchesInput(result.receipt,change));
  return result;
 },
 async lookupCollectionFailureRecredit(context:FinanceAccountContext,reference:ReturnType<typeof parseCollectionFailureRecreditReference>,signal:AbortSignal){
  check(context.collectionFailureRecredits);
  const {status,value}=await post('payment-recredit-lookup',parseCollectionFailureRecreditReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseCollectionFailureRecreditResult(value,context.businessId,reference);
 },
 async retireCollectionFailureRecredit(context:FinanceAccountContext,reference:ReturnType<typeof parseCollectionFailureRecreditReference>,reason:string,signal:AbortSignal){
  check(context.collectionFailureRecredits&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('payment-recredit-retire',{reference:parseCollectionFailureRecreditReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  const result=parseCollectionFailureRecreditResult(value,context.businessId,reference);
  check(result.state!=='absent'&&(result.state!=='retired'||result.receipt.reviewEpoch===context.recoveryEpoch));
  return result;
 },
 async collectionFailurePayments(context:FinanceAccountContext,customerId:string,signal:AbortSignal){
  check(context.collectionFailures&&customerUuid(customerId));
  const {status,value}=await post('collection-failure-payments',{customerId},signal,context.binding);
  check(status===200);
  return parseCollectionFailurePayments(value,context.businessId,customerId);
 },
 async recordCollectionFailure(context:FinanceAccountContext,input:ReturnType<typeof parseCollectionFailureInput>,signal:AbortSignal){
  check(context.collectionFailures&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseCollectionFailureInput(input);
  const {status,value}=await post('collection-failure-submit',request,signal,context.binding);
  const reason=status===409&&exact(value,['error'])?collectionFailureRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200||status===409);
  const result=parseCollectionFailureResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&collectionFailureMatchesInput(result.receipt,request));
  return result;
 },
 async lookupCollectionFailure(context:FinanceAccountContext,reference:ReturnType<typeof parseCollectionFailureReference>,signal:AbortSignal){
  check(context.collectionFailures);
  const {status,value}=await post('collection-failure-lookup',parseCollectionFailureReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseCollectionFailureResult(value,context.businessId,reference);
 },
 async retireCollectionFailure(context:FinanceAccountContext,reference:ReturnType<typeof parseCollectionFailureReference>,reason:string,signal:AbortSignal){
  check(context.collectionFailures&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('collection-failure-retire',{reference:parseCollectionFailureReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  const result=parseCollectionFailureResult(value,context.businessId,reference);
  check(result.state!=='absent'&&(result.state!=='retired'||result.receipt.reviewEpoch===context.recoveryEpoch));
  return result;
 },
 async refundTransferOptions(context:FinanceAccountContext,customerId:string,kind:RefundTransferKind,actualOn:string,signal:AbortSignal){
  check(context.refundTransfers&&customerUuid(customerId)&&customerDate(actualOn));
  const {status,value}=await post('refund-transfer-options',{customerId,kind,actualOn},signal,context.binding);
  const reason=status===409&&exact(value,['error'])?refundTransferRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200);
  return {state:'ready' as const,options:parseRefundTransferOptions(value,context.businessId,customerId,kind,actualOn)};
 },
 async refundTransferFeeOption(context:FinanceAccountContext,customerId:string,priorEventId:string,actualOn:string,signal:AbortSignal){
  check(context.refundTransferFees&&customerUuid(customerId)&&customerUuid(priorEventId)&&customerDate(actualOn));
  const {status,value}=await post('refund-transfer-fee-option',{customerId,priorEventId,actualOn},signal,context.binding);
  check(status===200);
  return parseRefundTransferFeeOption(value,context.businessId,customerId,priorEventId,actualOn);
 },
 async recordRefundTransferWithFee(context:FinanceAccountContext,input:unknown,signal:AbortSignal){
  check(context.embeddedRefundFees&&context.writeState==='ready');const save=parseRefundTransferFeeSave(input,context.businessId);check(context.recoveryEpoch===save.transfer.reference.recoveryEpoch);const{status,value}=await post('refund-transfer-identity-save',{reviewEpoch:context.recoveryEpoch,save},signal,context.binding);const reason=status===409&&exact(value,['error'])?refundTransferRefusal(value.error):null;if(reason)return{state:'refused' as const,reason};check(status===200||status===409);return parseRefundTransferFeeOutcome(value,context.businessId,save);
 },
 async recordRefundTransfer(context:FinanceAccountContext,input:ReturnType<typeof parseRefundTransferInput>,signal:AbortSignal){
  check(context.refundTransfers&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseRefundTransferInput(input);
  check(!request.embeddedFee||context.refundTransferFees);
  const {status,value}=await post(request.embeddedFee?'refund-transfer-fee-submit':'refund-transfer-submit',request,signal,context.binding);
  const reason=status===409&&exact(value,['error'])?refundTransferRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200||status===409);
  const result=parseRefundTransferResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&refundTransferMatchesInput(result.receipt,request));
  return result;
 },
 async lookupRefundTransfer(context:FinanceAccountContext,reference:ReturnType<typeof parseRefundTransferReference>,signal:AbortSignal){
  check(context.refundTransfers);
  const {status,value}=await post('refund-transfer-lookup',parseRefundTransferReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseRefundTransferResult(value,context.businessId,reference);
 },
 async retireRefundTransfer(context:FinanceAccountContext,reference:ReturnType<typeof parseRefundTransferReference>,reason:string,signal:AbortSignal){
  check(context.refundTransfers&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('refund-transfer-retire',{reference:parseRefundTransferReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  const result=parseRefundTransferResult(value,context.businessId,reference);
  check(result.state!=='absent'&&(result.state!=='retired'||result.receipt.reviewEpoch===context.recoveryEpoch));
  return result;
 },
 async submitPaidInvoiceCredit(context:FinanceAccountContext,input:ReturnType<typeof parsePairedInvoiceCreditInput>,signal:AbortSignal){
  check(context.paidInvoiceCredits&&context.writeState==='ready'&&context.recoveryEpoch===input.credit.reference.recoveryEpoch);
  const request=parsePairedInvoiceCreditInput(input);
  const {status,value}=await post('paid-invoice-credit-submit',request,signal,context.binding);
  const reason=status===409&&exact(value,['error'])?pairedInvoiceCreditRefusal(value.error)??invoiceCreditRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200||status===409);
  const result=parsePairedInvoiceCreditResult(value,context.businessId,request);
  check(result.state==='conflict'||result.state==='committed');
  return result;
 },
 async lookupPaidInvoiceCredit(context:FinanceAccountContext,reference:ReturnType<typeof parsePairedInvoiceCreditReference>,signal:AbortSignal){
  check(context.paidInvoiceCredits);
  const {status,value}=await post('paid-invoice-credit-lookup',parsePairedInvoiceCreditReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parsePairedInvoiceCreditResolution(value,context.businessId,reference);
 },
 async retirePaidInvoiceCredit(context:FinanceAccountContext,reference:ReturnType<typeof parsePairedInvoiceCreditReference>,reason:string,signal:AbortSignal){
  check(context.paidInvoiceCredits&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('paid-invoice-credit-retire',{reference:parsePairedInvoiceCreditReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  return parsePairedInvoiceCreditResolution(value,context.businessId,reference);
 },
 async submitInvoiceCredit(context:FinanceAccountContext,input:ReturnType<typeof parseInvoiceCreditInput>,signal:AbortSignal){
  check(context.invoiceCredits&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseInvoiceCreditInput(input);
  const {status,value}=await post('invoice-credit-submit',request,signal,context.binding);
  const reason=status===409&&exact(value,['error'])?invoiceCreditRefusal(value.error):null;
  if(reason)return {state:'refused' as const,reason};
  check(status===200||status===409);
  const result=parseInvoiceCreditResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&invoiceCreditMatchesInput(result,request));
  return result;
 },
 async lookupInvoiceCredit(context:FinanceAccountContext,reference:ReturnType<typeof parseInvoiceCreditReference>,signal:AbortSignal){
  check(context.invoiceCredits);
  const {status,value}=await post('invoice-credit-lookup',parseInvoiceCreditReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseInvoiceCreditResult(value,context.businessId,reference);
 },
 async retireInvoiceCredit(context:FinanceAccountContext,reference:ReturnType<typeof parseInvoiceCreditReference>,reason:string,signal:AbortSignal){
  check(context.invoiceCredits&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('invoice-credit-retire',{reference:parseInvoiceCreditReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  return parseInvoiceCreditResult(value,context.businessId,reference);
 },
 async heldTipOptions(context:FinanceAccountContext,customerId:string,jurisdiction:string|null,effectiveOn:string|null,signal:AbortSignal){
  check(context.heldTips&&customerUuid(customerId)&&(jurisdiction===null||financeAccountReviewReason(jurisdiction)&&[...jurisdiction].length<=200)
   &&(effectiveOn===null||customerDate(effectiveOn)));
  const {status,value}=await post('held-tip-options',{customerId,jurisdiction,effectiveOn},signal,context.binding);
  check(status===200);
  return parseHeldTipOptions(value,context.businessId,customerId,jurisdiction,effectiveOn);
 },
 async submitHeldTip(context:FinanceAccountContext,input:ReturnType<typeof parseHeldTipInput>,signal:AbortSignal){
  check(context.heldTips&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseHeldTipInput(input);
  const {status,value}=await post('held-tip-submit',request,signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused' as const,reason:value.error};
  check(status===200||status===409);
  const result=parseHeldTipResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&heldTipMatchesInput(result,request));
  return result;
 },
 async lookupHeldTip(context:FinanceAccountContext,reference:ReturnType<typeof parseHeldTipReference>,signal:AbortSignal){
  check(context.heldTips);
  const {status,value}=await post('held-tip-lookup',parseHeldTipReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseHeldTipResult(value,context.businessId,reference);
 },
 async retireHeldTip(context:FinanceAccountContext,reference:ReturnType<typeof parseHeldTipReference>,reason:string,signal:AbortSignal){
  check(context.heldTips&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('held-tip-retire',{reference:parseHeldTipReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  return parseHeldTipResult(value,context.businessId,reference);
 },
 async paymentCorrectionOptions(context:FinanceAccountContext,customerId:string,allocationId:string,effectiveOn:string|null,signal:AbortSignal){
  check(context.paymentCorrections&&customerUuid(customerId)&&customerUuid(allocationId)
   &&(effectiveOn===null||customerDate(effectiveOn)));
  const {status,value}=await post('payment-correction-options',{customerId,allocationId,effectiveOn},signal,context.binding);
  check(status===200);
  return parseAllocationUnapplicationOptions(value,context.businessId,customerId,allocationId,effectiveOn);
 },
 async submitPaymentCorrection(context:FinanceAccountContext,input:ReturnType<typeof parseAllocationUnapplicationInput>,signal:AbortSignal){
  check(context.paymentCorrections&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseAllocationUnapplicationInput(input);
  const {status,value}=await post('payment-correction-submit',request,signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused' as const,reason:value.error};
  check(status===200||status===409);
  const result=parseAllocationUnapplicationResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&allocationUnapplicationMatchesInput(result,request));
  return result;
 },
 async lookupPaymentCorrection(context:FinanceAccountContext,reference:ReturnType<typeof parseAllocationUnapplicationReference>,signal:AbortSignal){
  check(context.paymentCorrections);
  const {status,value}=await post('payment-correction-lookup',parseAllocationUnapplicationReference(reference),signal,context.binding);
  check(status===200||status===409);
  return parseAllocationUnapplicationResult(value,context.businessId,reference);
 },
 async retirePaymentCorrection(context:FinanceAccountContext,reference:ReturnType<typeof parseAllocationUnapplicationReference>,reason:string,signal:AbortSignal){
  check(context.paymentCorrections&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('payment-correction-retire',{reference:parseAllocationUnapplicationReference(reference),
   reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  return parseAllocationUnapplicationResult(value,context.businessId,reference);
 },
 async recordDirectReceipt(context:FinanceAccountContext,input:ReturnType<typeof parseDirectReceiptInput>,signal:AbortSignal){
  check(context.directReceipts&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseDirectReceiptInput(input);
  check((request.fundsMappingId===undefined||context.excessReceipts)&&(request.tip===undefined||context.directReceiptTips));
  const {status,value}=await post(request.tip?'receipt-tip-record':'receipt-record',request,signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused' as const,reason:value.error};
  check(status===200||status===409);
  const result=parseDirectReceiptResult(value,context.businessId,request.reference);
  check(result.state==='conflict'||result.state==='committed'&&directReceiptMatchesInput(result,request));
  return result;
 },
 async lookupDirectReceipt(context:FinanceAccountContext,reference:ReturnType<typeof parseDirectReceiptReference>,signal:AbortSignal){
  check(context.directReceipts);
  const {status,value}=await post('receipt-lookup',parseDirectReceiptReference(reference),signal,context.binding);
  check(status===200);
  return parseDirectReceiptResultForFeeMode(value,context.businessId,reference,context.embeddedReceiptFees);
 },
 async retireDirectReceipt(context:FinanceAccountContext,reference:ReturnType<typeof parseDirectReceiptReference>,reason:string,signal:AbortSignal){
  check(context.directReceipts&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const {status,value}=await post('receipt-retire',{reference:parseDirectReceiptReference(reference),reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  return parseDirectReceiptResultForFeeMode(value,context.businessId,reference,context.embeddedReceiptFees);
 },
 async invoicePreparation(context:FinanceAccountContext,jobId:string,signal:AbortSignal){
  check(context.invoicePreparation&&customerUuid(jobId));
  const {status,value}=await post('invoice-preparation',{jobId},signal,context.binding);
  check(status===200);return parseInvoicePreparation(value,context.businessId,jobId);
 },
 async reviewInvoiceIssueTax(context:FinanceAccountContext,draftId:string,revision:string,jurisdictions:InvoiceIssueJurisdictions,signal:AbortSignal){
  check(context.invoiceIssueTaxReview);
  const input=parseInvoiceIssueTaxRequest({draftId,revision,jurisdictions});
  const {status,value}=await post('invoice-issue-tax-review',input,signal,context.binding);
  check(status===200);
  return parseInvoiceIssueReadiness(value,context.businessId,input);
 },
 async prepareInvoiceIssue(context:FinanceAccountContext,draftId:string,revision:string,jurisdictions:InvoiceIssueJurisdictions,signal:AbortSignal){
  check(context.invoiceIssue);
  const input=parseInvoiceIssueTaxRequest({draftId,revision,jurisdictions});
  const {status,value}=await post('invoice-issue-prepare',input,signal,context.binding);
  check(status===200);
  return parseReviewedInvoiceIssue(value,context.businessId,input);
 },
 async submitInvoiceIssue(context:FinanceAccountContext,input:ReturnType<typeof parseInvoiceIssueRequest>,signal:AbortSignal){
  check(context.invoiceIssue&&context.writeState==='ready'&&context.recoveryEpoch===input.reference.recoveryEpoch);
  const request=parseInvoiceIssueRequest(input);
  const {status,value}=await post('invoice-issue-submit',request,signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused',reason:value.error} as const;
  check(status===200||status===409);
  return parseInvoiceIssueResult(value,context.businessId,request.reference);
 },
 async lookupInvoiceIssue(context:FinanceAccountContext,reference:ReturnType<typeof parseInvoiceIssueReference>,signal:AbortSignal){
  check(context.invoiceIssue);
  const input=parseInvoiceIssueReference(reference);
  const {status,value}=await post('invoice-issue-lookup',input,signal,context.binding);
  check(status===200);
  return parseInvoiceIssueResult(value,context.businessId,input);
 },
 async retireInvoiceIssue(context:FinanceAccountContext,reference:ReturnType<typeof parseInvoiceIssueReference>,reason:string,signal:AbortSignal){
  check(context.invoiceIssue&&context.writeState==='ready'&&customerUuid(context.recoveryEpoch)&&financeAccountReviewReason(reason));
  const input=parseInvoiceIssueReference(reference);
  const {status,value}=await post('invoice-issue-retire',{reference:input,reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  check(status===200||status===409);
  return parseInvoiceIssueResult(value,context.businessId,input);
 },
 async readIssuedInvoice(context:FinanceAccountContext,draftId:string,signal:AbortSignal){
  check(context.invoiceIssue&&customerUuid(draftId));
  const {status,value}=await post('invoice-issue-read',{draftId},signal,context.binding);
  check(status===200);
  return parseIssuedInvoice(value,context.businessId,draftId);
 },
 async readInvoiceSetup(context:FinanceAccountContext,requestedOn:string|null,signal:AbortSignal){
  check(context.invoiceIssue&&(requestedOn===null||customerDate(requestedOn)));
  const {status,value}=await post('invoice-setup-read',{requestedOn},signal,context.binding);
  check(status===200);
  return parseInvoiceSetupRead(value,context.businessId,requestedOn);
 },
 async saveInvoiceSetup(context:FinanceAccountContext,write:ReturnType<typeof parseInvoiceSetupWrite>,signal:AbortSignal){
  check(context.invoiceIssue&&context.writeState==='ready'&&context.recoveryEpoch===write.recoveryEpoch);
  const input=parseInvoiceSetupWrite(write);
  const {status,value}=await post('invoice-setup-save',input,signal,context.binding);
  check(status===200||status===409);
  return parseInvoiceSetupResult(value,context.businessId,input);
 },
 async readInvoiceTaxMapping(context:FinanceAccountContext,jurisdiction:string,signal:AbortSignal){
  check(context.invoiceIssue&&invoiceTaxJurisdiction(jurisdiction));
  const {status,value}=await post('invoice-issue-tax-mapping-read',{jurisdiction},signal,context.binding);
  check(status===200);
  return parseInvoiceTaxMappingEditor(value,context.businessId,jurisdiction);
 },
 async approveInvoiceTaxMapping(context:FinanceAccountContext,approval:ReturnType<typeof parseInvoiceTaxMappingApproval>,signal:AbortSignal){
  check(context.invoiceIssue&&context.writeState==='ready'&&context.recoveryEpoch===approval.recoveryEpoch);
  const request=parseInvoiceTaxMappingApproval(approval);
  const {status,value}=await post('invoice-issue-tax-mapping-approve',{approval:request},signal,context.binding);
  if(status===409&&exact(value,['error'])&&typeof value.error==='string')return {state:'refused',reason:value.error} as const;
  check(status===200||status===409);
  const result=parseInvoiceTaxMappingResult(value,context.businessId,request,request);
  check(result.state!=='absent');
  return result;
 },
 async lookupInvoiceTaxMapping(context:FinanceAccountContext,reference:ReturnType<typeof parseInvoiceTaxMappingReference>,signal:AbortSignal){
  check(context.invoiceIssue);
  const input=parseInvoiceTaxMappingReference(reference);
  const {status,value}=await post('invoice-issue-tax-mapping-lookup',input,signal,context.binding);
  check(status===200);
  return parseInvoiceTaxMappingResult(value,context.businessId,input);
 },
 async readInvoiceExemption(context:FinanceAccountContext,target:ReturnType<typeof parseInvoiceExemptionTarget>,signal:AbortSignal){
  check(context.invoiceIssue);
  const input=parseInvoiceExemptionTarget(target);
  const {status,value}=await post('invoice-issue-exemption-read',input,signal,context.binding);
  check(status===200);
  return parseInvoiceExemptionEditor(value,context.businessId,input);
 },
 async approveInvoiceExemption(context:FinanceAccountContext,approval:ReturnType<typeof parseInvoiceExemptionApproval>,signal:AbortSignal){
  check(context.invoiceIssue&&context.writeState==='ready'&&context.recoveryEpoch===approval.recoveryEpoch);
  const input=parseInvoiceExemptionApproval(approval);
  const {status,value}=await post('invoice-issue-exemption-approve',{approval:input},signal,context.binding);
  check(status===200||status===409);
  return parseInvoiceExemptionResult(value,context.businessId,input);
 },
 async invoiceDrafts(context:FinanceAccountContext,jobId:string,afterDraft:string|null,signal:AbortSignal){
  check(context.invoiceDrafts&&customerUuid(jobId)&&(afterDraft===null||customerUuid(afterDraft)));
  const {status,value}=await post('invoice-draft-list',{jobId,afterDraft},signal,context.binding);
  check(status===200);return parseInvoiceDraftPage(value,context.businessId,jobId,afterDraft);
 },
 async readInvoiceDraft(context:FinanceAccountContext,draftId:string,revision:string|null,signal:AbortSignal){
  check(context.invoiceDrafts&&customerUuid(draftId));
  const {status,value}=await post('invoice-draft-read',{draftId,revision},signal,context.binding);
  check(status===200);return parseInvoiceDraftRead(value,draftId,revision);
 },
 async invoiceDraftOperation(context:FinanceAccountContext,reference:InvoiceDraftReference,signal:AbortSignal){
  check(context.invoiceDrafts);
  const {status,value}=await post('invoice-draft-lookup',parseInvoiceDraftReference(reference),signal,context.binding);
  check(status===200);
  const result=parseInvoiceDraftOperation(value,reference);
  check(result.state!=='conflict'||result.reason==='operation');
  return result;
 },
 async retireInvoiceDraft(context:FinanceAccountContext,reference:InvoiceDraftReference,reason:string,signal:AbortSignal){
  check(context.invoiceDrafts&&context.writeState==='ready'&&context.recoveryEpoch&&financeAccountReviewReason(reason));
  const {status,value}=await post('invoice-draft-retire',{reference,reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  const result=parseInvoiceDraftOperation(value,reference);
  check(status===200&&(result.state==='retired'||result.state==='committed')||status===409&&result.state==='conflict'&&result.reason==='operation');
  return result;
 },
 async saveInvoiceDraft(context:FinanceAccountContext,reference:InvoiceDraftReference,input:InvoiceDraftInput,signal:AbortSignal){
  check(context.invoiceDrafts&&context.writeState==='ready'&&context.recoveryEpoch===reference.recoveryEpoch);
  const draft=parseInvoiceDraftInput(input,parseInvoiceDraftReference(reference));
  const {status,value}=await post('invoice-draft-save',{reference,draft},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=invoiceDraftFailure.find(code=>code===value.error);check(reason);
   return {state:'rejected',reason} as const;
  }
  const result=parseInvoiceDraftOperation(value,reference);
  check(status===200&&result.state==='committed'||status===409&&result.state==='conflict');
  if(result.state==='committed'){
   const saved=result.receipt;
   check(draft.cancelReason===null?saved.state==='draft'&&saved.dueOn===draft.dueOn&&saved.lineCount===draft.outcomes.length
    :saved.state==='cancelled'&&saved.reason===draft.cancelReason);
  }
  return result;
 },
 async moneyChannels(context:FinanceAccountContext,afterChannel:string|null,signal:AbortSignal){
  check(context.moneyChannels);
  const {status,value}=await post('channel-list',{afterChannel},signal,context.binding);
  check(status===200);return parseMoneyChannelPage(value,context.businessId,afterChannel);
 },
 async moneyChannelHistory(context:FinanceAccountContext,channelId:string,beforeVersion:string|null,signal:AbortSignal):Promise<FinanceHistoryPage<ReturnType<typeof parseMoneyChannelHistory>['rows'][number]>>{
  check(context.moneyChannels);
  const {status,value}=await post('channel-history',{channelId,beforeVersion},signal,context.binding);
  check(status===200);
  if(context.historyEvidence)return parseMoneyChannelHistoryEvidence(value,context.businessId,channelId,beforeVersion);
  return parseMoneyChannelHistory(value,context.businessId,channelId,beforeVersion);
 },
 async moneyChannelAccounts(context:FinanceAccountContext,kind:MoneyChannelKind,ownershipScope:MoneyChannelScope,afterCode:string|null,signal:AbortSignal){
  check(context.moneyChannels);
  const {status,value}=await post('channel-accounts',{kind,ownershipScope,afterCode},signal,context.binding);
  check(status===200);return parseMoneyChannelAccounts(value,context.businessId,kind,ownershipScope);
 },
 async moneyChannelOperation(context:FinanceAccountContext,reference:MoneyChannelReference,signal:AbortSignal){
  check(context.moneyChannels);
  const {status,value}=await post('channel-lookup',reference,signal,context.binding);
  check(status===200);return parseMoneyChannelOperation(value,context.businessId,reference);
 },
 async saveMoneyChannel(context:FinanceAccountContext,reference:MoneyChannelReference,draft:MoneyChannelDraft,signal:AbortSignal){
  check(context.moneyChannels&&context.writeState==='ready'&&context.recoveryEpoch===reference.recoveryEpoch);
  const {status,value}=await post('channel-save',{reference,draft},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=channelFailure.find(code=>code===value.error);check(reason);
   return {state:'rejected',reason} as const;
  }
  const result=parseMoneyChannelOperation(value,context.businessId,reference);
  check(status===409&&result.state==='conflict'||status===200&&result.state==='committed'&&moneyChannelReceiptMatches(result.receipt,draft));
  return result;
 },
 async retireMoneyChannelOperation(context:FinanceAccountContext,reference:MoneyChannelReference,reason:string,signal:AbortSignal){
  check(context.moneyChannels&&context.writeState==='ready'&&context.recoveryEpoch&&financeAccountReviewReason(reason));
  const {status,value}=await post('channel-retire',{reference,reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const failure=knownFailure.find(code=>code===value.error);check(failure);
   return {state:'rejected',reason:failure} as const;
  }
  const result=parseMoneyChannelOperation(value,context.businessId,reference);
  check(status===409&&result.state==='conflict'||status===200&&(result.state==='committed'
   ||result.state==='retired'&&result.reviewEpoch===context.recoveryEpoch));
  return result;
 },
 async taxHistory(context:FinanceAccountContext,scope:FinanceTaxScope,beforeVersion:string|null,signal:AbortSignal):Promise<FinanceHistoryPage<ReturnType<typeof parseFinanceTaxHistory>['rows'][number]>>{
  check(context.taxProfiles);
  const {status,value}=await post('tax-history',{...scope,beforeVersion},signal,context.binding);
  check(status===200);
  if(context.historyEvidence)return parseFinanceTaxHistoryEvidence(value,context.businessId,scope,beforeVersion);
  return parseFinanceTaxHistory(value,context.businessId,scope,beforeVersion);
 },
 async taxPreview(context:FinanceAccountContext,scope:FinanceTaxScope,date:string,grossCents:string,discountCents:string,signal:AbortSignal){
  check(context.taxProfiles);
  const {status,value}=await post('tax-preview',{...scope,date,grossCents,discountCents},signal,context.binding);
  check(status===200);return parseFinanceTaxPreview(value,context.businessId,scope,date,grossCents,discountCents);
 },
 async taxOperation(context:FinanceAccountContext,reference:FinanceTaxReference,signal:AbortSignal){
  check(context.taxProfiles);
  const {status,value}=await post('tax-operation',reference,signal,context.binding);
  check(status===200);return parseFinanceTaxOperation(value,context.businessId,reference);
 },
 async approveTaxProfile(context:FinanceAccountContext,reference:FinanceTaxReference,approval:FinanceTaxApproval,signal:AbortSignal){
  check(context.taxProfiles&&context.writeState==='ready'&&context.recoveryEpoch===reference.recoveryEpoch);
  const {status,value}=await post('tax-approve',{reference,approval},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=taxFailure.find(code=>code===value.error);check(reason);
   return {state:'rejected',reason} as const;
  }
  const result=parseFinanceTaxOperation(value,context.businessId,reference);
  check(status===409&&result.state==='conflict'||status===200&&result.state==='committed'
   &&matchesFinanceTaxApproval(result.receipt,approval));
  return result;
 },
 async retireTaxApproval(context:FinanceAccountContext,reference:FinanceTaxReference,reason:string,signal:AbortSignal){
  check(context.taxProfiles&&context.writeState==='ready'&&context.recoveryEpoch&&financeAccountReviewReason(reason));
  const {status,value}=await post('tax-retire',{reference,reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const failure=knownFailure.find(code=>code===value.error);check(failure);
   return {state:'rejected',reason:failure} as const;
  }
  const result=parseFinanceTaxOperation(value,context.businessId,reference);
  check(status===409&&result.state==='conflict'||status===200&&(result.state==='committed'
   ||result.state==='retired'&&result.receipt.reviewEpoch===context.recoveryEpoch));
  return result;
 },
 async mappingAt(context:FinanceAccountContext,purpose:FinanceMappingPurpose,date:string,signal:AbortSignal,proof?:Proof){
  check(context.fixedMappings&&(!expenseCategoryMappingPurpose(purpose)||context.categoryMappings));
  const {status,value}=await post('mapping-at',{purpose,date},signal,context.binding,proof);
  check(status===200);return parseFinanceMappingAt(value,purpose,date);
 },
 async mappingHistory(context:FinanceAccountContext,purpose:FinanceMappingPurpose,beforeVersion:string|null,signal:AbortSignal):Promise<FinanceMappingHistoryData>{
  check(context.fixedMappings&&(!expenseCategoryMappingPurpose(purpose)||context.categoryMappings));
  const {status,value}=await post('mapping-history',{purpose,beforeVersion},signal,context.binding);
  check(status===200);
  if(context.mappingHistoryEvidence)return parseFinanceMappingHistoryEvidence(value,context.businessId,purpose,beforeVersion);
  return parseFinanceMappingHistory(value,context.businessId,purpose,beforeVersion);
 },
 async mappingEditor(context:FinanceAccountContext,purpose:FixedFinanceMappingPurpose,signal:AbortSignal){
  check(context.fixedMappings);
  const {status,value}=await post('mapping-editor',{purpose},signal,context.binding);
  check(status===200);return parseFinanceMappingEditor(value,context.businessId,purpose);
 },
 async expenseCategoryAccounts(context:FinanceAccountContext,purpose:ExpenseCategoryMappingPurpose,afterCode:string|null,signal:AbortSignal){
  check(context.fixedMappings&&context.categoryMappings);
  const {status,value}=await post('mapping-category-accounts',{purpose,afterCode},signal,context.binding);
  check(status===200);return parseExpenseCategoryMappingAccounts(value,context.businessId,purpose);
 },
 async mappingOperation(context:FinanceAccountContext,reference:FinanceMappingReference,signal:AbortSignal){
  check(context.fixedMappings&&(!expenseCategoryMappingPurpose(reference.purpose)||context.categoryMappings));
  const {status,value}=await post('mapping-operation',reference,signal,context.binding);
  check(status===200);return parseFinanceMappingOperation(value,context.businessId,reference);
 },
 async approveMapping(context:FinanceAccountContext,reference:FinanceMappingReference,approval:FinanceMappingApproval,signal:AbortSignal){
  check(context.fixedMappings&&(!expenseCategoryMappingPurpose(reference.purpose)||context.categoryMappings)&&context.writeState==='ready'&&context.recoveryEpoch===reference.recoveryEpoch);
  const {status,value}=await post('mapping-approve',{reference,approval},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const reason=mappingFailure.find(code=>code===value.error);check(reason);
   return {state:'rejected',reason} as const;
  }
  const result=parseFinanceMappingOperation(value,context.businessId,reference);
  check(status===409&&result.state==='conflict'||status===200&&result.state==='committed'
   &&result.receipt.accountId===approval.accountId&&result.receipt.effectiveFrom===approval.effectiveFrom
   &&result.receipt.reason===approval.reason);
  return result;
 },
 async retireMappingApproval(context:FinanceAccountContext,reference:FinanceMappingReference,reason:string,signal:AbortSignal){
  check(context.fixedMappings&&(!expenseCategoryMappingPurpose(reference.purpose)||context.categoryMappings)&&context.writeState==='ready'&&context.recoveryEpoch&&financeAccountReviewReason(reason));
  const {status,value}=await post('mapping-retire',{reference,reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const failure=knownFailure.find(code=>code===value.error);check(failure);
   return {state:'rejected',reason:failure} as const;
  }
  const result=parseFinanceMappingOperation(value,context.businessId,reference);
  check(status===409&&result.state==='conflict'||status===200&&(result.state==='committed'
   ||result.state==='retired'&&result.reviewEpoch===context.recoveryEpoch));
  return result;
 },
 async list(context:FinanceAccountContext,afterCode:string|null,includeArchived:boolean,signal:AbortSignal){
  const result=await post('list',{afterCode,includeArchived},signal,context.binding);
  check(result.status===200);return parseFinanceAccountPage(result.value,context.businessId);
 },
 async history(context:FinanceAccountContext,accountId:string,afterVersion:string,signal:AbortSignal):Promise<FinanceHistoryPage<FinanceAccountHistory>>{
  const result=await post('history',{accountId,afterVersion},signal,context.binding);
  check(result.status===200);
  if(context.historyEvidence)return parseFinanceAccountHistoryEvidence(result.value,context.businessId,accountId,afterVersion);
  return parseFinanceAccountHistory(result.value,context.businessId,accountId,afterVersion);
 },
 async lookup(context:FinanceAccountContext,reference:FinanceAccountReference,signal:AbortSignal){
  const result=await post('operation',reference,signal,context.binding);
  check(result.status===200);
  return parseFinanceAccountResolution(result.value,context.businessId,reference);
 },
 async retire(context:FinanceAccountContext,reference:FinanceAccountReference,reason:string,signal:AbortSignal){
  check(context.writeState==='ready'&&context.recoveryEpoch&&financeAccountReviewReason(reason));
  const {status,value}=await post('retire',{reference,reviewEpoch:context.recoveryEpoch,reason},signal,context.binding);
  if(status===409&&exact(value,['error'])){
   const failure=knownFailure.find(code=>code===value.error);check(failure);
   return {state:'rejected' as const,reason:failure};
  }
  const decision=parseFinanceAccountResolution(value,context.businessId,reference);
  check(decision.state!=='absent'&&status===(decision.state==='conflict'?409:200)
   &&(decision.state!=='retired'||decision.receipt.reviewEpoch===context.recoveryEpoch));
  return decision;
 },
 async save(context:FinanceAccountContext,reference:FinanceAccountReference,draft:FinanceAccountDraft,signal:AbortSignal){
  check(context.writeState==='ready'&&context.recoveryEpoch===reference.recoveryEpoch);
  const {status,value}=await post('save',{reference,draft},signal,context.binding);
  if(status===409){
   if(exact(value,['error'])){
    const failure=[...knownFailure,'FINANCE_CHANNEL_ACCOUNT_PINNED' as const].find(code=>code===value.error);check(failure);
    return {state:'rejected' as const,reason:failure};
   }
   if(exact(value,['state','reason'])&&value.state==='conflict'&&(value.reason==='account'||value.reason==='operation'))
    return {state:'conflict' as const,reason:value.reason};
   if(exact(value,['state','reason','currentVersion'])&&value.state==='conflict'&&value.reason==='version')
    return {state:'conflict' as const,reason:'version' as const};
  }
  check(status===200);return parseFinanceAccountReceipt(value,context.businessId,reference);
 },
};

// Only opaque references cross a page reload. Name, account details, and draft
// remain in memory. An absent lookup does not establish that a write failed.
export function readPendingFinanceAccount():Pending|null{
 const raw=sessionStorage.getItem(pendingKey);
 if(raw===null)return null;
 check(raw.length<=1500&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 return {businessId:value.businessId,binding:value.binding,reference:parseFinanceAccountReference(value.reference)};
}
export function retainPendingFinanceAccount(context:FinanceAccountContext,reference:FinanceAccountReference):Pending{
 check(readPendingFinanceAccount()===null);
 const entry={businessId:context.businessId,binding:context.binding,reference};
 sessionStorage.setItem(pendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingFinanceAccount())===JSON.stringify(entry));
 return entry;
}
export function clearPendingFinanceAccount(entry:Pending){
 check(JSON.stringify(readPendingFinanceAccount())===JSON.stringify(entry));
 sessionStorage.removeItem(pendingKey);
 check(readPendingFinanceAccount()===null);
}

// The saved approval body and review reason stay in memory only.
export function readPendingFinanceMapping():MappingPending|null{
 const raw=sessionStorage.getItem(mappingPendingKey);
 if(raw===null)return null;
 check(raw.length<=1500&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 return {businessId:value.businessId,binding:value.binding,reference:parseFinanceMappingReference(value.reference)};
}
export function retainPendingFinanceMapping(context:FinanceAccountContext,reference:FinanceMappingReference):MappingPending{
 check(readPendingFinanceMapping()===null);
 const entry={businessId:context.businessId,binding:context.binding,reference};
 sessionStorage.setItem(mappingPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingFinanceMapping())===JSON.stringify(entry));
 return entry;
}
export function clearPendingFinanceMapping(entry:MappingPending){
 check(JSON.stringify(readPendingFinanceMapping())===JSON.stringify(entry));
 sessionStorage.removeItem(mappingPendingKey);
 check(readPendingFinanceMapping()===null);
}

// Tax approvals retain only the original operation reference, never the scope or evidence.
export function readPendingFinanceTax():TaxPending|null{
 const raw=sessionStorage.getItem(taxPendingKey);
 if(raw===null)return null;
 check(raw.length<=1500&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===6);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 return {businessId:value.businessId,binding:value.binding,reference:parseFinanceTaxReference(value.reference)};
}
export function retainPendingFinanceTax(context:FinanceAccountContext,reference:FinanceTaxReference):TaxPending{
 check(readPendingFinanceTax()===null);
 const entry={businessId:context.businessId,binding:context.binding,reference};
 sessionStorage.setItem(taxPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingFinanceTax())===JSON.stringify(entry));
 return entry;
}
export function clearPendingFinanceTax(entry:TaxPending){
 check(JSON.stringify(readPendingFinanceTax())===JSON.stringify(entry));
 sessionStorage.removeItem(taxPendingKey);
 check(readPendingFinanceTax()===null);
}

// Persist an opaque request reference, never an account identifier, label or opening evidence.
export function readPendingMoneyChannel():ChannelPending|null{
 const raw=sessionStorage.getItem(channelPendingKey);
 if(raw===null)return null;
 check(raw.length<=1500&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 return {businessId:value.businessId,binding:value.binding,reference:parseMoneyChannelReference(value.reference)};
}
export function retainPendingMoneyChannel(context:FinanceAccountContext,reference:MoneyChannelReference):ChannelPending{
 check(readPendingMoneyChannel()===null);
 const entry={businessId:context.businessId,binding:context.binding,reference};
 sessionStorage.setItem(channelPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingMoneyChannel())===JSON.stringify(entry));
 return entry;
}
export function clearPendingMoneyChannel(entry:ChannelPending){
 check(JSON.stringify(readPendingMoneyChannel())===JSON.stringify(entry));
 sessionStorage.removeItem(channelPendingKey);
 check(readPendingMoneyChannel()===null);
}

type PendingInvoiceDraft=Readonly<{businessId:string;binding:string;reference:InvoiceDraftReference}>;
export function readPendingInvoiceDraft():PendingInvoiceDraft|null{
 const raw=sessionStorage.getItem(invoiceDraftPendingKey);
 if(raw===null)return null;
 check(raw.length<=1500&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===8);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 return {businessId:value.businessId,binding:value.binding,reference:parseInvoiceDraftReference(value.reference)};
}
export function retainPendingInvoiceDraft(context:FinanceAccountContext,reference:InvoiceDraftReference):PendingInvoiceDraft{
 check(readPendingInvoiceDraft()===null);
 const entry={businessId:context.businessId,binding:context.binding,reference};
 sessionStorage.setItem(invoiceDraftPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingInvoiceDraft())===JSON.stringify(entry));
 return entry;
}
export function clearPendingInvoiceDraft(entry:PendingInvoiceDraft){
 check(JSON.stringify(readPendingInvoiceDraft())===JSON.stringify(entry));
 sessionStorage.removeItem(invoiceDraftPendingKey);
 check(readPendingInvoiceDraft()===null);
}

type PendingInvoiceIssue = Readonly<{businessId:string;binding:string;reference:ReturnType<typeof parseInvoiceIssueReference>}>;
export function readPendingInvoiceIssue():PendingInvoiceIssue|null{
 const raw=sessionStorage.getItem(invoiceIssuePendingKey);
 if(raw===null)return null;
 check(raw.length<=800&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 return {businessId:value.businessId,binding:value.binding,reference:parseInvoiceIssueReference(value.reference)};
}
export function retainPendingInvoiceIssue(context:FinanceAccountContext,reference:PendingInvoiceIssue['reference']):PendingInvoiceIssue{
 check(readPendingInvoiceIssue()===null);
 const entry={businessId:context.businessId,binding:context.binding,reference};
 sessionStorage.setItem(invoiceIssuePendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingInvoiceIssue())===JSON.stringify(entry));
 return entry;
}
export function clearPendingInvoiceIssue(entry:PendingInvoiceIssue){
 check(JSON.stringify(readPendingInvoiceIssue())===JSON.stringify(entry));
 sessionStorage.removeItem(invoiceIssuePendingKey);
 check(readPendingInvoiceIssue()===null);
}

type DirectReceiptLocation=Readonly<{invoiceId:string}|{customerId:string}>;
type PendingDirectReceipt=Readonly<{businessId:string;binding:string;fundingMode?:'custody_fee'|'custody';reference:ReturnType<typeof parseDirectReceiptReference>}> & DirectReceiptLocation;
export function readPendingDirectReceipt():PendingDirectReceipt|null{
 const raw=sessionStorage.getItem(directReceiptPendingKey);
 if(raw===null)return null;
 check(raw.length<=800);
 const fields=(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length;
 check([7,8].includes(fields));
 const value:unknown=JSON.parse(raw);
 check((exact(value,['businessId','binding','invoiceId','reference'])&&customerUuid(value.invoiceId)
   ||exact(value,['businessId','binding','customerId','reference'])&&customerUuid(value.customerId)
   ||exact(value,['businessId','binding','invoiceId','reference','fundingMode'])&&customerUuid(value.invoiceId)&&(value.fundingMode==='custody_fee'||value.fundingMode==='custody')
   ||exact(value,['businessId','binding','customerId','reference','fundingMode'])&&customerUuid(value.customerId)&&(value.fundingMode==='custody_fee'||value.fundingMode==='custody'))&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 check(fields===((value.fundingMode==='custody_fee'||value.fundingMode==='custody')?8:7));
 const location=customerUuid(value.invoiceId)?{invoiceId:value.invoiceId}:{customerId:String(value.customerId)};
 return {businessId:value.businessId,binding:value.binding,...location,reference:parseDirectReceiptReference(value.reference),...((value.fundingMode==='custody_fee'||value.fundingMode==='custody')?{fundingMode:value.fundingMode as 'custody_fee'|'custody'}:{})};
}
export function retainPendingDirectReceipt(context:FinanceAccountContext,location:DirectReceiptLocation,reference:PendingDirectReceipt['reference'],fundingMode?:'custody_fee'|'custody'){
 check(readPendingDirectReceipt()===null&&('invoiceId' in location?customerUuid(location.invoiceId):customerUuid(location.customerId)));
 check(fundingMode===undefined||fundingMode==='custody_fee'&&context.custodyReceiptFees===true||fundingMode==='custody'&&context.custodyReceipts===true);
 const entry={businessId:context.businessId,binding:context.binding,...location,reference,...(fundingMode?{fundingMode}:{})};
 sessionStorage.setItem(directReceiptPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingDirectReceipt())===JSON.stringify(entry));
 return entry;
}
export function clearPendingDirectReceipt(entry:PendingDirectReceipt){
 check(JSON.stringify(readPendingDirectReceipt())===JSON.stringify(entry));
 sessionStorage.removeItem(directReceiptPendingKey);
 check(readPendingDirectReceipt()===null);
}

type PendingPaymentCorrection=Readonly<{businessId:string;binding:string;invoiceId:string;reference:ReturnType<typeof parseAllocationUnapplicationReference>}>;
export function readPendingPaymentCorrection():PendingPaymentCorrection|null{
 const raw=sessionStorage.getItem(paymentCorrectionPendingKey);
 if(raw===null)return null;
 check(raw.length<=800&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','invoiceId','reference'])&&customerUuid(value.businessId)&&customerUuid(value.invoiceId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 return {businessId:value.businessId,binding:value.binding,invoiceId:value.invoiceId,reference:parseAllocationUnapplicationReference(value.reference)};
}
export function retainPendingPaymentCorrection(context:FinanceAccountContext,invoiceId:string,reference:PendingPaymentCorrection['reference']){
 check(readPendingPaymentCorrection()===null&&customerUuid(invoiceId));
 const entry={businessId:context.businessId,binding:context.binding,invoiceId,reference:parseAllocationUnapplicationReference(reference)};
 sessionStorage.setItem(paymentCorrectionPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingPaymentCorrection())===JSON.stringify(entry));
 return entry;
}
export function clearPendingPaymentCorrection(entry:PendingPaymentCorrection){
 check(JSON.stringify(readPendingPaymentCorrection())===JSON.stringify(entry));
 sessionStorage.removeItem(paymentCorrectionPendingKey);
 check(readPendingPaymentCorrection()===null);
}

type FundApplicationLocation=Readonly<{invoiceId:string}>|Readonly<{receivableId:string}>;
type PendingFundApplication=Readonly<{businessId:string;binding:string;reference:ReturnType<typeof parseFundApplicationReference>}>&FundApplicationLocation;
export function readPendingFundApplication():PendingFundApplication|null{
 const raw=sessionStorage.getItem(fundApplicationPendingKey);
 if(raw===null)return null;
 check(raw.length<=800&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const value:unknown=JSON.parse(raw);
 check((exact(value,['businessId','binding','invoiceId','reference'])&&customerUuid(value.invoiceId)
  ||exact(value,['businessId','binding','receivableId','reference'])&&customerUuid(value.receivableId))&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 const location:FundApplicationLocation='invoiceId' in value?{invoiceId:value.invoiceId as string}:{receivableId:value.receivableId as string};
 return {businessId:value.businessId,binding:value.binding,...location,reference:parseFundApplicationReference(value.reference)};
}
export function retainPendingFundApplication(context:FinanceAccountContext,target:string|FundApplicationLocation,reference:PendingFundApplication['reference']){
 const location=typeof target==='string'?{invoiceId:target}:target;
 check(readPendingFundApplication()===null&&('invoiceId' in location&&exact(location,['invoiceId'])&&customerUuid(location.invoiceId)
  ||'receivableId' in location&&exact(location,['receivableId'])&&customerUuid(location.receivableId)));
 const entry={businessId:context.businessId,binding:context.binding,...location,reference:parseFundApplicationReference(reference)};
 sessionStorage.setItem(fundApplicationPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingFundApplication())===JSON.stringify(entry));
 return entry;
}
export function clearPendingFundApplication(entry:PendingFundApplication){
 check(JSON.stringify(readPendingFundApplication())===JSON.stringify(entry));
 sessionStorage.removeItem(fundApplicationPendingKey);
 check(readPendingFundApplication()===null);
}

type PendingPaidInvoiceCredit=Readonly<{businessId:string;binding:string;invoiceId:string;reference:ReturnType<typeof parsePairedInvoiceCreditReference>}>;
type PendingExcessReturn=Readonly<{businessId:string;binding:string;customerId:string;source?:'opening';reference:ReturnType<typeof parseExcessReturnReference>}>;
const excessReturnPendingKey='crest.excess-return.pending-reference.v1';
export function readPendingExcessReturn():PendingExcessReturn|null{
 const raw=sessionStorage.getItem(excessReturnPendingKey);
 if(raw===null)return null;
 check(raw.length<=1000&&[7,8].includes((raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length));
 const value:unknown=JSON.parse(raw);
 check((exact(value,['businessId','binding','customerId','reference'])||exact(value,['businessId','binding','customerId','source','reference'])&&value.source==='opening')&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding)&&customerUuid(value.customerId));
 check((raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===('source' in value?8:7));
 return {businessId:value.businessId,binding:value.binding,customerId:value.customerId,...('source' in value?{source:'opening' as const}:{}),reference:parseExcessReturnReference(value.reference)};
}
export function retainPendingExcessReturn(context:FinanceAccountContext,customerId:string,reference:PendingExcessReturn['reference'],opening=false){
 check(readPendingExcessReturn()===null&&customerUuid(customerId));
 const entry={businessId:context.businessId,binding:context.binding,customerId,...(opening?{source:'opening' as const}:{}),reference:parseExcessReturnReference(reference)};
 sessionStorage.setItem(excessReturnPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingExcessReturn())===JSON.stringify(entry));
 return entry;
}
export function clearPendingExcessReturn(entry:PendingExcessReturn){
 check(JSON.stringify(readPendingExcessReturn())===JSON.stringify(entry));
 sessionStorage.removeItem(excessReturnPendingKey);
 check(readPendingExcessReturn()===null);
}

type PendingTipReturn=Readonly<{businessId:string;binding:string;customerId:string;reference:ReturnType<typeof parseTipReturnReference>}>;
const tipReturnPendingKey='crest.tip-return.pending-reference.v1';
export function readPendingTipReturn():PendingTipReturn|null{
 const raw=sessionStorage.getItem(tipReturnPendingKey);
 if(raw===null)return null;
 check(raw.length<=1000&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','customerId','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding)&&customerUuid(value.customerId));
 return {businessId:value.businessId,binding:value.binding,customerId:value.customerId,reference:parseTipReturnReference(value.reference)};
}
export function retainPendingTipReturn(context:FinanceAccountContext,customerId:string,reference:PendingTipReturn['reference']){
 check(readPendingTipReturn()===null&&customerUuid(customerId));
 const entry={businessId:context.businessId,binding:context.binding,customerId,reference:parseTipReturnReference(reference)};
 sessionStorage.setItem(tipReturnPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingTipReturn())===JSON.stringify(entry));
 return entry;
}
export function clearPendingTipReturn(entry:PendingTipReturn){
 check(JSON.stringify(readPendingTipReturn())===JSON.stringify(entry));
 sessionStorage.removeItem(tipReturnPendingKey);
 check(readPendingTipReturn()===null);
}

type PendingCollectionFailure=Readonly<{businessId:string;binding:string;customerId:string;paymentId:string;reference:ReturnType<typeof parseCollectionFailureReference>}>;
const collectionFailurePendingKey='crest.collection-failure.pending-reference.v1';
export function readPendingCollectionFailure():PendingCollectionFailure|null{
 const raw=sessionStorage.getItem(collectionFailurePendingKey);
 if(raw===null)return null;
 check(raw.length<=1000&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===8);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','customerId','paymentId','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding)&&customerUuid(value.customerId)&&customerUuid(value.paymentId));
 return {businessId:value.businessId,binding:value.binding,customerId:value.customerId,paymentId:value.paymentId,reference:parseCollectionFailureReference(value.reference)};
}
export function retainPendingCollectionFailure(context:FinanceAccountContext,customerId:string,paymentId:string,reference:PendingCollectionFailure['reference']){
 check(readPendingCollectionFailure()===null&&customerUuid(customerId)&&customerUuid(paymentId));
 const entry={businessId:context.businessId,binding:context.binding,customerId,paymentId,reference:parseCollectionFailureReference(reference)};
 sessionStorage.setItem(collectionFailurePendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingCollectionFailure())===JSON.stringify(entry));
 return entry;
}
export function clearPendingCollectionFailure(entry:PendingCollectionFailure){
 check(JSON.stringify(readPendingCollectionFailure())===JSON.stringify(entry));
 sessionStorage.removeItem(collectionFailurePendingKey);
 check(readPendingCollectionFailure()===null);
}

type PendingRefundTransfer=Readonly<{businessId:string;binding:string;customerId:string;reference:ReturnType<typeof parseRefundTransferReference>}>;
const refundTransferPendingKey='crest.refund-transfer.pending-reference.v1';
export function readPendingRefundTransfer():PendingRefundTransfer|null{
 const raw=sessionStorage.getItem(refundTransferPendingKey);
 if(raw===null)return null;
 check(raw.length<=1000&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const parsed:unknown=JSON.parse(raw);
 check(exact(parsed,['businessId','binding','customerId','reference'])&&customerUuid(parsed.businessId)
  &&typeof parsed.binding==='string'&&bindingPattern.test(parsed.binding)&&customerUuid(parsed.customerId));
 return {businessId:parsed.businessId,binding:parsed.binding,customerId:parsed.customerId,reference:parseRefundTransferReference(parsed.reference)};
}
export function retainPendingRefundTransfer(context:FinanceAccountContext,customerId:string,reference:PendingRefundTransfer['reference']){
 check(readPendingRefundTransfer()===null&&customerUuid(customerId));
 const entry={businessId:context.businessId,binding:context.binding,customerId,reference:parseRefundTransferReference(reference)};
 sessionStorage.setItem(refundTransferPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingRefundTransfer())===JSON.stringify(entry));
 return entry;
}
export function clearPendingRefundTransfer(entry:PendingRefundTransfer){
 check(JSON.stringify(readPendingRefundTransfer())===JSON.stringify(entry));
 sessionStorage.removeItem(refundTransferPendingKey);
 check(readPendingRefundTransfer()===null);
}

type PendingServiceRefund=Readonly<{businessId:string;binding:string;invoiceId:string;reference:ReturnType<typeof parseServiceRefundReference>}>;
const serviceRefundPendingKey='crest.service-refund.pending-reference.v1';
export function readPendingServiceRefund():PendingServiceRefund|null{
 const raw=sessionStorage.getItem(serviceRefundPendingKey);
 if(raw===null)return null;
 check(raw.length<=1000);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','invoiceId','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding)&&customerUuid(value.invoiceId));
 return {businessId:value.businessId,binding:value.binding,invoiceId:value.invoiceId,reference:parseServiceRefundReference(value.reference)};
}
export function retainPendingServiceRefund(context:FinanceAccountContext,invoiceId:string,reference:PendingServiceRefund['reference']){
 check(readPendingServiceRefund()===null&&customerUuid(invoiceId));
 const entry={businessId:context.businessId,binding:context.binding,invoiceId,reference:parseServiceRefundReference(reference)};
 sessionStorage.setItem(serviceRefundPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingServiceRefund())===JSON.stringify(entry));
 return entry;
}
export function clearPendingServiceRefund(entry:PendingServiceRefund){
 check(JSON.stringify(readPendingServiceRefund())===JSON.stringify(entry));
 sessionStorage.removeItem(serviceRefundPendingKey);
 check(readPendingServiceRefund()===null);
}

export function readPendingPaidInvoiceCredit():PendingPaidInvoiceCredit|null{
 const raw=sessionStorage.getItem(paidInvoiceCreditPendingKey);
 if(raw===null)return null;
 check(raw.length<=1000);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','invoiceId','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding)&&customerUuid(value.invoiceId));
 return {businessId:value.businessId,binding:value.binding,invoiceId:value.invoiceId,reference:parsePairedInvoiceCreditReference(value.reference)};
}
export function retainPendingPaidInvoiceCredit(context:FinanceAccountContext,invoiceId:string,reference:PendingPaidInvoiceCredit['reference']){
 check(readPendingPaidInvoiceCredit()===null&&customerUuid(invoiceId));
 const entry={businessId:context.businessId,binding:context.binding,invoiceId,reference:parsePairedInvoiceCreditReference(reference)};
 sessionStorage.setItem(paidInvoiceCreditPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingPaidInvoiceCredit())===JSON.stringify(entry));
 return entry;
}
export function clearPendingPaidInvoiceCredit(entry:PendingPaidInvoiceCredit){
 check(JSON.stringify(readPendingPaidInvoiceCredit())===JSON.stringify(entry));
 sessionStorage.removeItem(paidInvoiceCreditPendingKey);
 check(readPendingPaidInvoiceCredit()===null);
}

type PendingInvoiceCredit=Readonly<{businessId:string;binding:string;invoiceId:string;reference:ReturnType<typeof parseInvoiceCreditReference>}>;
export function readPendingInvoiceCredit():PendingInvoiceCredit|null{
 const raw=sessionStorage.getItem(invoiceCreditPendingKey);
 if(raw===null)return null;
 check(raw.length<=1000);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','invoiceId','reference'])&&customerUuid(value.businessId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding)&&customerUuid(value.invoiceId));
 return {businessId:value.businessId,binding:value.binding,invoiceId:value.invoiceId,reference:parseInvoiceCreditReference(value.reference)};
}
export function retainPendingInvoiceCredit(context:FinanceAccountContext,invoiceId:string,reference:PendingInvoiceCredit['reference']){
 check(readPendingInvoiceCredit()===null&&customerUuid(invoiceId));
 const entry={businessId:context.businessId,binding:context.binding,invoiceId,reference:parseInvoiceCreditReference(reference)};
 sessionStorage.setItem(invoiceCreditPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingInvoiceCredit())===JSON.stringify(entry));
 return entry;
}
export function clearPendingInvoiceCredit(entry:PendingInvoiceCredit){
 check(JSON.stringify(readPendingInvoiceCredit())===JSON.stringify(entry));
 sessionStorage.removeItem(invoiceCreditPendingKey);
 check(readPendingInvoiceCredit()===null);
}

type PendingHeldTip=Readonly<{businessId:string;binding:string;customerId:string;reference:ReturnType<typeof parseHeldTipReference>}>;
export function readPendingHeldTip():PendingHeldTip|null{
 const raw=sessionStorage.getItem(heldTipPendingKey);
 if(raw===null)return null;
 check(raw.length<=800&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','customerId','reference'])&&customerUuid(value.businessId)&&customerUuid(value.customerId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 return {businessId:value.businessId,binding:value.binding,customerId:value.customerId,reference:parseHeldTipReference(value.reference)};
}

export function retainPendingHeldTip(context:FinanceAccountContext,customerId:string,reference:PendingHeldTip['reference']){
 check(readPendingHeldTip()===null&&customerUuid(customerId));
 const entry={businessId:context.businessId,binding:context.binding,customerId,reference:parseHeldTipReference(reference)};
 sessionStorage.setItem(heldTipPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingHeldTip())===JSON.stringify(entry));
 return entry;
}

export function clearPendingHeldTip(entry:PendingHeldTip){
 check(JSON.stringify(readPendingHeldTip())===JSON.stringify(entry));
 sessionStorage.removeItem(heldTipPendingKey);
 check(readPendingHeldTip()===null);
}

type PendingSameDayExpense=Readonly<{businessId:string;binding:string;expenseId:string;reference:ReturnType<typeof parseSameDayExpenseReference>}>;
export function readPendingSameDayExpense():PendingSameDayExpense|null{
 const raw=sessionStorage.getItem(sameDayExpensePendingKey);
 if(raw===null)return null;
 check(raw.length<=800&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const value:unknown=JSON.parse(raw);
 check(exact(value,['businessId','binding','expenseId','reference'])&&customerUuid(value.businessId)&&customerUuid(value.expenseId)
  &&typeof value.binding==='string'&&bindingPattern.test(value.binding));
 return {businessId:value.businessId,binding:value.binding,expenseId:value.expenseId,reference:parseSameDayExpenseReference(value.reference)};
}
export function retainPendingSameDayExpense(context:FinanceAccountContext,expenseId:string,reference:PendingSameDayExpense['reference']){
 check(readPendingSameDayExpense()===null&&customerUuid(expenseId));
 const entry={businessId:context.businessId,binding:context.binding,expenseId,reference};
 sessionStorage.setItem(sameDayExpensePendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingSameDayExpense())===JSON.stringify(entry));
 return entry;
}
export function clearPendingSameDayExpense(entry:PendingSameDayExpense){
 check(JSON.stringify(readPendingSameDayExpense())===JSON.stringify(entry));
 sessionStorage.removeItem(sameDayExpensePendingKey);
 check(readPendingSameDayExpense()===null);
}

export function financeHistoryCsv(rows:readonly (readonly (string|bigint)[])[]){
 const csv=(value:string|bigint)=>{
  const escaped=typeof value==='bigint'?String(value):/^[=+\-@']/.test(value.trimStart())?"'"+value:value;
  return '"'+escaped.replaceAll('"','""')+'"';
 };
 return rows.map(row=>row.map(csv).join(',')).join('\r\n')+'\r\n';
}
export function downloadFinanceHistory(filename:string,rows:readonly (readonly (string|bigint)[])[]){
 const data=financeHistoryCsv(rows);
 const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;link.download=filename;link.click();
 window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

type PendingCollectionFailureRecredit=Readonly<{businessId:string;binding:string;customerId:string;reference:ReturnType<typeof parseCollectionFailureRecreditReference>}>;
const collectionFailureRecreditPendingKey='crest.collection-failure-recredit.pending-reference.v1';
export function readPendingCollectionFailureRecredit():PendingCollectionFailureRecredit|null{
 const raw=sessionStorage.getItem(collectionFailureRecreditPendingKey);
 if(raw===null)return null;
 check(raw.length<=1000&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const parsed:unknown=JSON.parse(raw);
 check(exact(parsed,['businessId','binding','customerId','reference'])&&customerUuid(parsed.businessId)
  &&typeof parsed.binding==='string'&&bindingPattern.test(parsed.binding)&&customerUuid(parsed.customerId));
 return {businessId:parsed.businessId,binding:parsed.binding,customerId:parsed.customerId,reference:parseCollectionFailureRecreditReference(parsed.reference)};
}
export function retainPendingCollectionFailureRecredit(context:FinanceAccountContext,customerId:string,reference:PendingCollectionFailureRecredit['reference']){
 check(readPendingCollectionFailureRecredit()===null&&customerUuid(customerId));
 const entry={businessId:context.businessId,binding:context.binding,customerId,reference:parseCollectionFailureRecreditReference(reference)};
 sessionStorage.setItem(collectionFailureRecreditPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingCollectionFailureRecredit())===JSON.stringify(entry));
 return entry;
}
export function clearPendingCollectionFailureRecredit(entry:PendingCollectionFailureRecredit){
 check(JSON.stringify(readPendingCollectionFailureRecredit())===JSON.stringify(entry));
 sessionStorage.removeItem(collectionFailureRecreditPendingKey);
 check(readPendingCollectionFailureRecredit()===null);
}

type PendingGroupedRecredit=Readonly<{businessId:string;binding:string;customerId:string;reference:ReturnType<typeof parseGroupedRecreditReference>}>;
const groupedRecreditPendingKey='crest.grouped-payment-recredit.pending-reference.v1';
export function readPendingGroupedRecredit():PendingGroupedRecredit|null{
 const raw=sessionStorage.getItem(groupedRecreditPendingKey);
 if(raw===null)return null;
 check(raw.length<=1000&&(raw.match(/"(?:[^"\\]|\\.)*"|:/g)??[]).filter(token=>token===':').length===7);
 const parsed:unknown=JSON.parse(raw);
 check(exact(parsed,['businessId','binding','customerId','reference'])&&customerUuid(parsed.businessId)
  &&typeof parsed.binding==='string'&&bindingPattern.test(parsed.binding)&&customerUuid(parsed.customerId));
 return {businessId:parsed.businessId,binding:parsed.binding,customerId:parsed.customerId,reference:parseGroupedRecreditReference(parsed.reference)};
}
export function retainPendingGroupedRecredit(context:FinanceAccountContext,customerId:string,reference:PendingGroupedRecredit['reference']){
 check(readPendingGroupedRecredit()===null&&customerUuid(customerId));
 const entry={businessId:context.businessId,binding:context.binding,customerId,reference:parseGroupedRecreditReference(reference)};
 sessionStorage.setItem(groupedRecreditPendingKey,JSON.stringify(entry));
 check(JSON.stringify(readPendingGroupedRecredit())===JSON.stringify(entry));
 return entry;
}
export function clearPendingGroupedRecredit(entry:PendingGroupedRecredit){
 check(JSON.stringify(readPendingGroupedRecredit())===JSON.stringify(entry));
 sessionStorage.removeItem(groupedRecreditPendingKey);
 check(readPendingGroupedRecredit()===null);
}
