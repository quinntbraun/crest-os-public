import {legacyRouteFields,dispatchLegacy} from './legacy-command.ts';
import {isLegacyRefusal} from './legacy-messages.ts';
import {registerQuery,parsePhysicalRegister} from './physical-money-register.ts';
import {bookRouteFields,dispatchBook} from './reviewed-book-command.ts';
import {reviewedBooksAvailable} from './reviewed-book-capability.ts';
import {isBookRefusal} from './reviewed-book-messages.ts';
import {clearingRouteFields,dispatchClearing} from './clearing-command.ts';
import {clearingAvailable} from './clearing-capability.ts';
import {periodCloseBatch} from './period-close-batch.ts';
import {analyticalRead,closingLimits,wholeBookLimits} from '../reports/analytical-reads.ts';
import {ownerActivityEdition,ownerActivityAvailable} from '../reports/owner-activity-capability.ts';
import {statementFields,parseCustomerStatement,parseStatementRequest} from '../reports/customer-statement.ts';
import {parseReviewFilter,parseReviewPage,parseReviewResult,parseReviewSave,reviewFields,reviewSaveFields} from '../reports/owner-review.ts';
import {activityFields, ActivityChanged, parseActivityReport, parseActivityRequest} from '../reports/owner-activity.ts';
import {unclassifiedResolutionSourcesAvailable} from './unclassified-resolution-source-capability.ts';
import {registeredPeriodClosingRuntimeBuild} from './period-closing-runtime-build.ts';
import {recordReportDownloadAccess} from './report-download-access.ts';
import {reportDownloadAccessAvailable} from './report-download-capability.ts';
import {registeredUnclassifiedOutflowRuntimeBuild} from './unclassified-outflow-runtime-build.ts';
import {unclassifiedOutflowsAvailable} from './unclassified-outflow-capability.ts';
import {unclassifiedReportsAvailable} from './unclassified-report-capability.ts';
import {parseUnclassifiedTrialBalanceV16,parseUnclassifiedRecordedIncomeV7} from './unclassified-report-contract.ts';
import {parseUnclassifiedJournalV21} from './fee-journal-report-contract.ts';
import {unclassifiedResolutionReferencesAvailable} from './unclassified-resolution-reference-capability.ts';
import {dispatchUnclassifiedOutflow,unclassifiedOutflowRouteFields,unclassifiedOutflowRefusals} from './unclassified-outflow-workspace.ts';
import {SessionAvailabilityError} from '../security/session-availability-error.ts';
import {readTransferTransitControl} from './transfer-transit-control.ts';
import {transferTransitControlWire} from './transfer-transit-contract.ts';
import {transferTransitControlAvailable} from './transfer-transit-capability.ts';
import {periodClosingAvailable} from './period-closing-capability.ts';
import {reviewPeriodClosing,savePeriodClosing,recoverPeriodClosing,retirePeriodClosing} from './period-closing-command.ts';
import {parsePeriodClosingBody,parsePeriodClosingReference} from './period-closing-contract.ts';
import {periodReopeningAvailable} from './period-reopening-capability.ts';
import {savePeriodReopening,recoverPeriodReopening,retirePeriodReopening} from './period-reopening-command.ts';
import {parsePeriodReopeningBody,parsePeriodReopeningReference} from './period-reopening-contract.ts';
import {heldTaxClassificationsAvailable} from './period-close-tax-classifications-capability.ts';
import {heldOwnerMatchingAvailable} from './period-close-owner-matching-capability.ts';
import {readOwnerCustodyInitialInterval} from './owner-custody-initial-interval.ts';
import {saveCustodyInitialReview,recoverCustodyInitialReview,retireCustodyInitialReview,readCustodyInitialReviewStatus} from './owner-custody-initial-review-command.ts';
import {custodyInitialReviewsAvailable,readCustodyInitialReviewHistory} from './owner-custody-initial-history.ts';
import {heldOwnerCloseBalancesAvailable} from './period-close-owner-balance-capability.ts';
import {heldCustodyCloseReviewsAvailable,heldOrderedCustodyCloseReviewsAvailable} from './period-close-custody-review-capability.ts';
import {heldOwnerOwnershipInventoryAvailable} from './period-close-owner-ownership-capability.ts';
import {heldDocumentReviewsAvailable} from './period-close-document-review-capability.ts';
import {saveDocumentDuplicateReview,recoverDocumentDuplicateReview,retireDocumentDuplicateReview} from './period-close-document-review-command.ts';
import {parseDocumentDuplicateReviewReference,parseDocumentDuplicateReviewSave} from './period-close-document-review-contract.ts';
import {heldDocumentDuplicatesAvailable} from './period-close-document-duplicate-capability.ts';
import {heldSupplierCancellationAvailable,heldSupplierExpenseCancellationAvailable} from './expenses/supplier-cancellation-controls-capability.ts';
import {saveSupplierCancellation,recoverSupplierCancellation,retireSupplierCancellation} from './expenses/supplier-draft-cancellation-command.ts';
import {parseSupplierCancellationReference,parseSupplierCancellationInput,parseSupplierCancellationStates} from './expenses/supplier-draft-cancellation-contract.ts';
import {heldCancelledCostsAvailable} from './period-close-cancelled-cost-capability.ts';
import {heldDuplicateReviewsAvailable} from './period-close-duplicate-review-capability.ts';
import {saveDuplicateReview,recoverDuplicateReview,retireDuplicateReview} from './period-close-duplicate-review-command.ts';
import {parseDuplicateReviewReference,parseDuplicateReviewSave} from './period-close-duplicate-review-contract.ts';
import {custodyReviewHistoryAvailable,readCustodyReviewHistory} from './owner-custody-review-history.ts';
import {custodyIntervalReviewsAvailable} from './owner-custody-interval-review-capability.ts';
import {saveCustodyIntervalReview,recoverCustodyIntervalReview,retireCustodyIntervalReview,readCustodyIntervalReviewStatus} from './owner-custody-interval-review-command.ts';
import {readCustodyIntervalReviewJsonBody} from '../security/private-http.ts';
import {ownerExternalAliasesAvailable} from './owner-external-alias-capability.ts';
import {parseOwnerExternalAliasWorkspace} from './owner-external-alias-workspace.ts';
import {saveOwnerExternalAlias,lookupOwnerExternalAlias,retireOwnerExternalAlias} from './owner-external-alias-command.ts';
import {ownerExternalAliasRefusals} from './owner-external-alias-contract.ts';
import {reviewOwnerCustodyIntervalAliases} from './owner-custody-interval-aliases.ts';
import {parseOwnerCustodyIntervalRequest} from './owner-custody-interval-boundaries.ts';
import {ownerExternalMatchAvailable} from './owner-external-match-capability.ts';
import {parseOwnerExternalMatchSave,parseOwnerExternalMatchRelease,parseOwnerExternalMatchReference} from './owner-external-match-contract.ts';
import {saveOwnerExternalMatch,releaseOwnerExternalMatch,recoverOwnerExternalMatch} from './owner-external-match-command.ts';
import {readOwnerExternalMatchWorkspace,readOwnerExternalMatchHistory} from './owner-external-match-workspace.ts';
import {ownerExternalEvidenceAvailable} from './owner-external-evidence-capability.ts';
import {parseOwnerExternalEvidenceSave,parseOwnerExternalEvidenceReference} from './owner-external-evidence-contract.ts';
import {saveOwnerExternalEvidence,lookupOwnerExternalEvidence,retireOwnerExternalEvidence} from './owner-external-evidence-command.ts';
import {readOwnerExternalEvidenceDirectory,readOwnerExternalEvidenceHistory} from './owner-external-evidence-workspace.ts';
import {ownerActualReturnsAvailable} from './owner-actual-return-capability.ts';
import {parseOwnerActualReturnReference} from './owner-actual-return-contract.ts';
import {saveOwnerActualReturn,recoverOwnerActualReturn} from './owner-actual-return-command.ts';
import {canReadOwnerMoneyReports} from './owner-money-report-capability.ts';
import {parseOwnerActualReturnTrialBalanceV15,parseOwnerActualReturnRecordedIncomeV6,parseOwnerMoneyTrialBalanceV14,parseOwnerMoneyRecordedIncomeV5} from './owner-money-report-contract.ts';
import {parseOwnerActualReturnJournalV20,parseOwnerMoneyJournalV19} from './fee-journal-report-contract.ts';
import {registeredOwnerWorkspace167Build,registeredCustodyHistoryBuild,registeredCustodyIntervalReviewBuild,registeredCustodyReceiptBuild,registeredCurrentFeeOriginalBuild,registeredOwnerFundedFeeBuild,registeredOwnerReferenceBuild,registeredOwnerExternalMatchBuild,registeredOwnerExternalEvidenceBuild,registeredOwnerActualReturnBuild,registeredOwnerMoneyBuild,registeredFeeRuntimeBuild,registeredOwnerMoneyReportBuild} from './owner-money-runtime-build.ts';
import {readOwnerReturnReview} from './owner-return-review.ts';
import {parseOwnerCapitalReturnReversalReference} from './owner-capital-return-reversal-contract.ts';
import {ownerReturnReversalsAvailable} from './owner-return-reversal-capability.ts';
import {saveOwnerCapitalReturnReversal,recoverOwnerCapitalReturnReversal} from './owner-capital-return-reversal-command.ts';
import {parseOwnerFundingEdit,parseOwnerFundingEditReference} from './owner-funding-edit-contract.ts';
import {saveOwnerFundingEdit,recoverOwnerFundingEdit} from './owner-funding-edit-command.ts';
import {ownerFundingEditsAvailable} from './owner-funding-edit-capability.ts';
import {parseOwnerCapitalReturnInput,parseOwnerCapitalReturnReference} from './owner-capital-return-contract.ts';
import {ownerCapitalReturnsAvailable} from './owner-capital-return-capability.ts';
import {saveOwnerCapitalReturn,recoverOwnerCapitalReturn} from './owner-capital-return-command.ts';
import {parseOwnerRepaymentInput,parseOwnerRepaymentReference} from './owner-repayment-contract.ts';
import {ownerRepaymentsAvailable} from './owner-repayment-capability.ts';
import {saveOwnerRepayment,recoverOwnerRepayment} from './owner-repayment-command.ts';
import {readOwnerActualReturnHistory,readOwnerMoneyHistory,readOwnerMoneyActionOptions} from './owner-money-activity.ts';
import {readOwnerActualReturnDirectory,readOwnerMoneyDirectory} from './owner-money-workspace.ts';
import {ownerMoneyAvailable} from './owner-money-capability.ts';
import {closeWorkReviewsAvailable} from './period-close-work-review-capability.ts';
import {saveCloseWorkReview,recoverCloseWorkReview} from './period-close-work-review-command.ts';
import {readCloseWorkReviewHistory} from './period-close-work-review-workspace.ts';
import {parseCloseWorkReviewScope} from './period-close-work-review-contract.ts';
import {refundFeesAvailable} from './refund-fee-capability.ts';
import {saveRefundTransferWithFeeIdentity} from './refund-transfer-fee-command.ts';
import {parseRefundTransferFeeSave} from './refund-transfer-fee-contract.ts';
import {feeAttributionAvailable} from './fee-attribution-capability.ts';
import {readFeeReviewDirectory,readFeeReferenceHistory} from './fee-review-workspace.ts';
import {saveFeeAttribution,recoverFeeAttribution} from './fee-attribution-command.ts';
import {receiptFeesAvailable} from './receipt-fee-capability.ts';
import {custodyReceiptsAvailable} from './custody-receipt-capability.ts';
import {custodyReceiptFeesAvailable} from './custody-receipt-fee-capability.ts';
import {readCustodyReceiptOptions} from './owner-custody-receipt-options.ts';
import {saveOwnerCustodyReceiptWithFee} from './owner-custody-receipt-fee-command.ts';
import {saveOwnerCustodyReceipt,lookupOwnerCustodyReceipt,recoverOwnerCustodyReceipt} from './owner-custody-receipt-command.ts';
import {saveDirectReceiptWithFeeIdentity} from './direct-receipt-fee-command.ts';
import {parseDirectReceiptResultForFeeMode} from './direct-receipt-fee-contract.ts';
import {saveBusinessTransferWithFeeIdentity} from './business-transfer-fee-command.ts';
import {saveOpeningTransferWithFeeIdentity} from './opening-transfer-fee-command.ts';
import {readTransferFeeOptions} from './transfer-fee-options.ts';
import {transferFeesAvailable} from './transfer-fee-capability.ts';
import {feeOriginalCurrentAvailable,readFeeOriginalCurrent} from './fee-original-current.ts';
import {feeOriginalKind} from './fee-original-current-contract.ts';
import {ownerFundedFeesAvailable} from './owner-funded-fee-capability.ts';
import {saveOwnerCustodyFee,recoverOwnerCustodyFee} from './owner-custody-fee-command.ts';
import {saveOwnerMixedFee,recoverOwnerMixedFee} from './owner-mixed-fee-command.ts';
import {moneyAccountFeesAvailable} from './money-account-fee-capability.ts';
import {readMoneyAccountFeeOptions,readMoneyAccountFeeDirectory} from './money-account-fee-workspace.ts';
import {saveMoneyAccountFee,recoverMoneyAccountFee} from './money-account-fee-command.ts';
import {feeReportsAvailable} from './fee-report-capability.ts';
import {parseFeeTrialBalanceV13,parseFeeRecordedIncomeV4} from './fee-report-contract.ts';
import {parseFeeJournalV18} from './fee-journal-report-contract.ts';
import {openingTransferControlsAvailable} from './opening-transfer-capability.ts';
import {saveOpeningTransfer,recoverOpeningTransfer,retireOpeningTransfer,readOpeningTransferLots,readOpeningTransferHistory,readOpeningTransferOptions} from './opening-transfer-command.ts';
import {openingTransferInputRefusals} from './opening-transfer-command-contract.ts';
import {businessTransferControlsAvailable} from './business-transfer-capability.ts';
import {registeredBusinessTransferBuild,registeredOpeningTransferBuild} from './business-transfer-runtime-build.ts';
import {saveBusinessTransfer,recoverBusinessTransfer,retireBusinessTransfer,readBusinessTransferHistory,readBusinessTransferOptions,readBusinessTransferDirectory} from './business-transfer-command.ts';
import {businessTransferInputRefusals} from './business-transfer-command-contract.ts';
import {periodCloseCountInputRefusals} from './period-close-count-command-contract.ts';
import {periodCloseControlsAvailable} from './period-close-capability.ts';
import {readPeriodCloseOwnerWorkspace,readPeriodCloseCountOwnerHistory} from './period-close-owner-workspace.ts';
import {savePeriodClosePhysicalCount,recoverPeriodClosePhysicalCount} from './period-close-count-command.ts';
import {approveOpeningJournal,postOpeningJournal,recoverOpeningJournal,readOpeningJournalStatus} from './opening-journal-command.ts';
import {parseOpeningBalanceDetailsContext,parseOpeningBalanceDetailsStored,parseOpeningBalanceDetailsView,parseOpeningBalanceDetailsWireSave,parseOpeningBalanceDetailsOperation,parseOpeningBalanceDetailsHistory} from './opening-balance-details-schedule-contract.ts';
import {parseFinanceAccountHistoryEvidence,parseFinanceTaxHistoryEvidence,parseMoneyChannelHistoryEvidence} from './finance-history-recording.ts';
import 'server-only';
import {readUnclassifiedOutflowDirectory} from './unclassified-outflow-directory-command.ts';
import {readOpeningJournalWorkspace,prepareOpeningJournalWorkspace} from './opening-journal-workspace.ts';
import {parseOpeningJournalPrepare,openingJournalReviewRefusals} from './opening-journal-workspace-contract.ts';
import {registeredPostedOpeningBuild,registeredOpeningCommandBuild} from './opening-runtime-build.ts';
import {getServerBuildIdentity} from '../server/build-identity.ts';
import {openingBalanceDetails143SourceProfile} from '../tooling/opening-balance-details143-catalog.ts';
import {parseOpeningSourceCursor,parseOpeningSourceHistory,parseOpeningPayablesHistorical,parseOpeningAllocationsHistorical} from './opening-source-history-contract.ts';
import {parseOpeningAllocationsStored,parseOpeningAllocationsOperation,parseOpeningAllocationsSave} from './opening-allocations-schedule-contract.ts';
import {prepareOpeningPayablesAllocations} from './opening-payables-allocation.ts';
import {openingPayablesDraftFromEvidence} from './opening-payables-schedule-contract.ts';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {customerDate,customerUuid,customerVersion,exactCustomerObject as exact} from '../customer/customer-contract.ts';
import {readBrowserCookies} from '../security/browser-http.ts';
import {createBusinessSettingsContextReader} from '../security/business-settings-context.ts';
import {privateJsonResponse,readOwnerExternalMatchJsonBody,readOwnerExternalEvidenceJsonBody,readNestedJsonBody,readOpeningEvidenceJsonBody,readOpeningBalanceDetailsJsonBody,readReconciliationJsonBody} from '../security/private-http.ts';
import {parseReconciliationReview,parseReconciliationApproval,parseReconciliationReference,parseReconciliationPlan,parseReconciliationOutcome,parseReconciliationCurrent,reconciliationRefusals} from './statement-reconciliation-contract.ts';
import {parseReconciliationStatements,parseReconciliationWorkspace} from './reconciliation-workspace-contract.ts';
import {parseReconciliationPendingOperation,parseReconciliationRetirement,parseReconciliationRecovery} from './reconciliation-recovery-contract.ts';
import {createRequestProtection} from '../security/request-protection.ts';
import {sessionCredentialHash} from '../security/session-credential.ts';
import {financePreviewDatabase,productionFinanceDatabase} from '../security/session-database.ts';
import {productionCapability} from '../security/production-capabilities.ts';
import type {ProductionCapabilities} from '../security/production-capabilities.ts';
import {validateFinanceRuntimeConnection} from './finance-runtime-configuration.ts';
import type {SessionDatabaseConfiguration} from '../security/session-database.ts';
import {createSessionLifecycle} from '../security/session-lifecycle.ts';
import {createSessionRequestAdmission} from '../security/session-request-admission.ts';
import {createSessionCsrfVerifier} from '../security/session-request-guard.ts';
import {createTrustedTransport} from '../security/trusted-transport.ts';
import type {IngressConfiguration,transportFromIncomingMessage} from '../security/trusted-transport.ts';
import {
 financeAccountCode,financeAccountReviewReason,parseFinanceAccountDraft,parseFinanceAccountHistory,parseFinanceAccountPage,
 parseFinanceAccountReceipt,parseFinanceAccountReference,parseFinanceAccountResolution,requireFinanceAccount as check,
} from './finance-account-contract.ts';
import {
 expenseCategoryMappingPurpose,fixedFinanceMappingPurpose,parseExpenseCategoryMappingAccounts,parseFinanceMappingApproval,parseFinanceMappingAt,parseFinanceMappingEditor,parseFinanceMappingHistory,parseFinanceMappingHistoryEvidence,
 parseFinanceMappingOperation,parseFinanceMappingReference,
} from './finance-mapping-contract.ts';
import type {FinanceMappingPurpose} from './finance-mapping-contract.ts';

import {
 financeTaxCents,matchesFinanceTaxApproval,parseFinanceTaxApproval,parseFinanceTaxHistory,parseFinanceTaxOperation,
 parseFinanceTaxPreview,parseFinanceTaxReference,parseFinanceTaxScope,
} from './finance-tax-contract.ts';

import {
 moneyChannelKind,moneyChannelScope,moneyChannelReceiptMatches,parseMoneyChannelAccounts,parseMoneyChannelDraft,
 parseMoneyChannelHistory,parseMoneyChannelOperation,parseMoneyChannelPage,parseMoneyChannelReference,
} from './finance-money-channel-contract.ts';

import {parseInvoiceOutstanding} from './invoice-outstanding-contract.ts';
import {parseInvoicePreparation} from './invoice-preparation-contract.ts';
import {parseInvoiceDraftInput,parseInvoiceDraftOperation,parseInvoiceDraftPage,parseInvoiceDraftRead,parseInvoiceDraftReference} from './invoice-draft-contract.ts';

import {parseInvoiceIssueReadiness,parseInvoiceIssueTaxRequest} from './invoice-issue-tax-review-contract.ts';
import {parseInvoiceIssueReference,parseInvoiceIssueRequest,parseInvoiceIssueResult,parseIssuedInvoice,
 parseReviewedInvoiceIssue} from './issued-invoice-contract.ts';
import {invoiceTaxJurisdiction,parseInvoiceTaxMappingApproval,parseInvoiceTaxMappingEditor,parseInvoiceTaxMappingReference,parseInvoiceTaxMappingResult}
 from './invoice-tax-payable-contract.ts';
import {parseInvoiceExemptionApproval,parseInvoiceExemptionEditor,parseInvoiceExemptionResult,parseInvoiceExemptionTarget}
 from './invoice-exemption-contract.ts';
import {parseInvoiceSetupRead,parseInvoiceSetupResult,parseInvoiceSetupWrite} from './invoice-setup-contract.ts';
import {directReceiptMatchesInput,directReceiptRefusals,parseDirectReceiptInput,parseDirectReceiptOptions,parseDirectReceiptTipOptions,
 parseDirectReceiptReference,parseDirectReceiptResult} from './direct-receipt-contract.ts';
import {parsePaidExpenseResult,parsePaidExpenseOptions,parseFundedExpense,fundingRefusals} from './expenses/paid-expense-outcome.ts';
import {saveMixedOwnerExpense} from './expenses/mixed-owner-expense-command.ts';
import {saveOwnerCustodyExpense} from './expenses/owner-custody-expense-command.ts';
import {parseSameDayExpenseInput,parseSameDayExpenseReference,parseSameDayExpenseResult,
 sameDayExpenseMatchesInput,sameDayExpenseRefusals} from './expenses/same-day-expense-contract.ts';
import {fictionalJournalPageSize,parseFictionalJournal,parseFictionalTrialBalance} from './trial-balance-contract.ts';
import {fictionalJournalV2PageSize,parseFictionalJournalV2,parseFictionalTrialBalanceV2} from './posted-report-v2-contract.ts';
import {fictionalJournalV3PageSize,parseFictionalJournalV3,parseFictionalTrialBalanceV3} from './posted-report-v3-contract.ts';
import {fictionalJournalV4PageSize,parseFictionalJournalV4,parseFictionalTrialBalanceV4} from './posted-report-v4-contract.ts';
import {fictionalJournalV5PageSize,parseFictionalJournalV5,parseFictionalTrialBalanceV5} from './posted-report-v5-contract.ts';
import {fictionalJournalV6PageSize,parseFictionalJournalV6,parseFictionalTrialBalanceV6} from './posted-report-v6-contract.ts';
import {fictionalJournalV7PageSize,parseFictionalJournalV7,parseFictionalTrialBalanceV7} from './posted-report-v7-contract.ts';
import {fictionalJournalV8PageSize,parseFictionalJournalV8,parseFictionalTrialBalanceV8} from './posted-report-v8-contract.ts';
import {parseCustomerFundsReport} from './customer-funds-report-contract.ts';
import {parseReceivableAging} from './receivable-aging-contract.ts';
import {invoiceCreditMatchesInput,invoiceCreditRefusal,parseInvoiceCreditInput,parseInvoiceCreditOptions,
 parseInvoiceCreditReference,parseInvoiceCreditResult} from './invoice-credit-contract.ts';
import {pairedInvoiceCreditRefusal,parsePairedInvoiceCreditInput,parsePairedInvoiceCreditOptions,
 parsePairedInvoiceCreditReference,parsePairedInvoiceCreditResolution,parsePairedInvoiceCreditResult} from './paired-invoice-credit-contract.ts';
import {parseServiceRefundCredits,parseServiceRefundInput,parseServiceRefundOptions,parseServiceRefundReference,parseServiceRefundResult,
 serviceRefundMatchesInput,serviceRefundRefusal} from './service-refund-contract.ts';
import {excessReturnMatchesInput,openingExcessReturnMatchesInput,excessReturnRefusal,parseExcessReturnInput,parseOpeningExcessReturnInput,parseExcessReturnOptions,parseOpeningExcessReturnOptions,
 parseExcessReturnReference,parseExcessReturnResult} from './excess-return-contract.ts';
import {parseTipReturnInput,parseTipReturnOptions,parseTipReturnReference,parseTipReturnResult,tipReturnMatchesInput,tipReturnRefusal}
 from './tip-return-contract.ts';
import {collectionFailureMatchesInput,collectionFailureRefusal,parseCollectionFailureInput,parseCollectionFailureOptions,parseCollectionFailurePayments,
 parseCollectionFailureReference,parseCollectionFailureResult} from './collection-failure-contract.ts';
import {fictionalJournalV10PageSize,parseFictionalJournalV10,parseFictionalTrialBalanceV10} from './posted-report-v10-contract.ts';
import {fictionalJournalV11PageSize,parseFictionalJournalV11} from './posted-report-v11-contract.ts';
import {fictionalJournalV12PageSize,parseFictionalJournalV12} from './posted-report-v12-contract.ts';
import {fictionalJournalV13PageSize,parseFictionalJournalV13} from './posted-report-v13-contract.ts';
import {fictionalJournalV14PageSize,parseFictionalJournalV14} from './posted-report-v14-contract.ts';
import {fictionalJournalV15PageSize,parseFictionalJournalV15} from './posted-report-v15-contract.ts';
import {fictionalJournalV9PageSize,parseFictionalJournalV9,parseFictionalTrialBalanceV9} from './posted-report-v9-contract.ts';
import {parseRefundTransferInput,parseRefundTransferFeeOption,parseRefundTransferOptions,parseRefundTransferReference,parseRefundTransferResult,
 refundTransferMatchesInput,refundTransferRefusal} from './refund-transfer-adjustment-contract.ts';
import {heldTipMatchesInput,parseHeldTipInput,parseHeldTipOptions,parseHeldTipReference,parseHeldTipResult} from './held-tip-contract.ts';
import {fundApplicationMatchesInput,parseFundApplicationInput,parseFundApplicationOptions,parseReceivableFundApplicationOptions,
 parseFundApplicationReference,parseFundApplicationResult} from './fund-application-contract.ts';
import {allocationUnapplicationMatchesInput,parseAllocationUnapplicationInput,parseAllocationUnapplicationOptions,
 parseAllocationUnapplicationReference,parseAllocationUnapplicationResult,parseInvoicePaymentAllocations} from './allocation-unapplication-contract.ts';
import {collectionFailureRecreditMatchesInput, collectionFailureRecreditRefusal, parseCollectionFailureRecreditList, parseCollectionFailureRecreditInput, parseCollectionFailureRecreditOptions,
 parseCollectionFailureRecreditReference, parseCollectionFailureRecreditResult} from './collection-failure-recredit-contract.ts';
import {groupedRecreditMatchesInput, parseGroupedRecreditInput, groupedRecreditOptionsForCapability,
 parseGroupedRecreditReference, parseGroupedRecreditResult} from './collection-failure-grouped-recredit-contract.ts';
import {parseCsvInput,parseCsvReview,parseCsvSource,parseStagingEnvelope} from './statement-csv-contract.ts';
import {parseStatementReference,parseStatementResult} from './statement-staging-contract.ts';
import {parseStatementMatchSnapshot} from './statement-match-review.ts';
import {parseStatementMatchDraftInput,parseStatementMatchDraftRead,parseStatementMatchDraftSave} from './statement-match-draft-contract.ts';
import {parseSupplierBillDraftPage,parseSupplierBillDraftPayload,parseSupplierBillDraftReference,parseSupplierBillDraftResult,
 parseSupplierBillDraftReview} from './expenses/supplier-bill-draft-contract.ts';
import {parseSupplierPayableReviewRequest,parseSupplierPayableReview,supplierPayableReviewRefusals} from './expenses/supplier-payable-review-contract.ts';
import {parseSupplierPayableRegister} from './expenses/supplier-payable-register-contract.ts';
import {parseSupplierAccrualRequest,parseSupplierSettlementRequest,parseSupplierSettlementOptions,parseSupplierOperationReference,
 parseSupplierOperationResult,supplierPostingRefusals} from './expenses/supplier-payable-posting-contract.ts';
import {parseFictionalJournalV16,parseFictionalTrialBalanceV11} from './supplier-payable-report-contract.ts';
import {parseFictionalTrialBalanceV12} from './opening-posted-report-contract.ts';
import {parseFictionalJournalV17} from './opening-journal-report-contract.ts';
import {parseOpeningLedgerSource} from './opening-ledger-source-contract.ts';
import {expenseDate} from './expenses/expense-contract.ts';
import {assessStatementRows} from './statement-reconciliation.ts';
import {parseOpeningDraft,parseOpeningProjection,parseOpeningReference,parseOpeningResult} from './opening-worksheet-contract.ts';
import {parseRecordedIncomeStatement,parseRecordedIncomeStatementV2,parseRecordedIncomeStatementV3} from './recorded-income-statement.ts';
import {parseOpeningArInput,previewOpeningReceivables,requireOpeningAr} from './opening-receivables-preview.ts';
import {parseOpeningArOperation,parseOpeningArSave,parseOpeningArStored} from './opening-receivables-schedule-contract.ts';
import {parseOpeningFundsOperation,parseOpeningFundsSave,parseOpeningFundsStored} from './opening-funds-schedule-contract.ts';
import {parseOpeningPayablesOperation,parseOpeningPayablesSave,parseOpeningPayablesStored} from './opening-payables-schedule-contract.ts';
import {normalizeOpeningPayablesEvidence} from './opening-payables-contract.ts';
import {normalizeOpeningFundsEvidence} from './opening-funds-contract.ts';

export const financeAccountPrefix='/api/business/finance-accounts/';
const fields={'physical-money-read':['reviewEpoch','payload'],...legacyRouteFields,...bookRouteFields,...clearingRouteFields,...unclassifiedOutflowRouteFields,'unclassified-outflow-options':[],'period-closing-review':['requestedOn','periodId','expectedGeneration','confirmation'],'period-closing-save':['requestedOn','reviewEpoch','save'],'period-closing-lookup':['reference'],'period-closing-retire':['reviewEpoch','reference','reason'],'period-reopening-save':['reviewEpoch','save'],'period-reopening-lookup':['reference'],'period-reopening-retire':['reviewEpoch','reference','reason'],'period-close-document-review-save':['reviewEpoch','save'],'period-close-document-review-lookup':['reference'],'period-close-document-review-retire':['reviewEpoch','reference','reason'],'supplier-cancellation-states':['billIds'],'supplier-cancellation-save':['reviewEpoch','save'],'supplier-cancellation-lookup':['reference'],'supplier-cancellation-retire':['reviewEpoch','reference','reason'],'period-close-duplicate-review-save':['reviewEpoch','save'],'period-close-duplicate-review-lookup':['reference'],'period-close-duplicate-review-retire':['reviewEpoch','reference','reason'],'owner-external-match-workspace':['envelopeId','fromOn','throughOn'],'owner-external-match-history':['envelopeId','beforeSequence'],'owner-external-match-save':['reviewEpoch','save'],'owner-external-match-release':['reviewEpoch','release'],'owner-external-match-lookup':['reviewEpoch','reference'],'owner-external-match-retire':['reviewEpoch','reference','reason'],'owner-external-evidence-directory':['channelId','filter','afterId'],'owner-external-evidence-history':['envelopeId','beforeSequence'],'owner-external-evidence-save':['reviewEpoch','save'],'owner-external-evidence-lookup':['reviewEpoch','reference'],'owner-external-evidence-retire':['reviewEpoch','reference','reason'],'owner-money-actual-return-save':['reviewEpoch','save'],'owner-money-actual-return-lookup':['reviewEpoch','reference'],'owner-money-actual-return-retire':['reviewEpoch','reference','reason'],'owner-money-return-reversal-review':['settlementId','actualOn'],'owner-money-return-reversal-save':['reviewEpoch','save'],'owner-money-return-reversal-lookup':['reviewEpoch','reference'],'owner-money-return-reversal-retire':['reviewEpoch','reference','reason'],'owner-money-funding-edit-save':['reviewEpoch','save'],'owner-money-funding-edit-lookup':['reviewEpoch','reference'],'owner-money-funding-edit-retire':['reviewEpoch','reference','reason'],'owner-money-capital-return-save':['reviewEpoch','save'],'owner-money-capital-return-lookup':['reviewEpoch','reference'],'owner-money-capital-return-retire':['reviewEpoch','reference','reason'],'owner-money-repayment-save':['reviewEpoch','save'],'owner-money-repayment-lookup':['reviewEpoch','reference'],'owner-money-repayment-retire':['reviewEpoch','reference','reason'],'owner-money-history':['kind','rootId','actualOn','beforeCursor'],'owner-money-options':['actualOn'],'owner-money-directory':['actualOn','kind','afterId'],context:[],list:['afterCode','includeArchived'],history:['accountId','afterVersion'],
 operation:['operationId','recoveryEpoch','accountId','expectedVersion'],save:['reference','draft'],
 retire:['reference','reviewEpoch','reason'], 'mapping-at':['purpose','date'],
 'mapping-history':['purpose','beforeVersion'], 'mapping-editor':['purpose'], 'mapping-category-accounts':['purpose','afterCode'],
 'mapping-operation':['operationId','recoveryEpoch','purpose','expectedVersion'],
 'mapping-approve':['reference','approval'], 'mapping-retire':['reference','reviewEpoch','reason'],
 'tax-history':['jurisdiction','applicability','serviceId','beforeVersion'],
 'tax-preview':['jurisdiction','applicability','serviceId','date','grossCents','discountCents'],
 'tax-operation':['operationId','recoveryEpoch','expectedVersion'], 'tax-approve':['reference','approval'],
 'tax-retire':['reference','reviewEpoch','reason'],
 'channel-list':['afterChannel'], 'channel-history':['channelId','beforeVersion'],
 'channel-accounts':['kind','ownershipScope','afterCode'], 'channel-lookup':['operationId','recoveryEpoch','channelId','expectedVersion'],
 'channel-save':['reference','draft'], 'channel-retire':['reference','reviewEpoch','reason'],
 'opening-transfer-options':['actualOn'],'opening-transfer-lots':['status','afterSequence'],'opening-transfer-history':['componentId','afterSequence'],
 'opening-transfer-fee-save':['reviewEpoch','save'],'opening-transfer-save':['reviewEpoch','save'],'opening-transfer-lookup':['reviewEpoch','operation'],'opening-transfer-retire':['reviewEpoch','operation','reason'],
 'close-work-review-history':['periodId','periodGeneration','itemKind','itemId','beforeSequence','latestSequence'],'close-work-review-save':['reviewEpoch','save'],'close-work-review-lookup':['reviewEpoch','operation'],'close-work-review-retire':['reviewEpoch','operation','reason'],
 'refund-transfer-identity-save':['reviewEpoch','save'],
 'fee-attribution-directory':['filter','cursor'],'fee-attribution-history':['journalLineId','beforeRemaining'],'fee-attribution-save':['reviewEpoch','save'],'fee-attribution-lookup':['reviewEpoch','operation'],'fee-attribution-retire':['reviewEpoch','operation','reason'],
 'fee-original-current':['fundingMode','operation'],
 'owner-fee-save':['fundingMode','reviewEpoch','save'],'owner-fee-lookup':['fundingMode','reviewEpoch','operation'],'owner-fee-retire':['fundingMode','reviewEpoch','operation','reason'],
 'money-account-fee-options':['actualOn'],'money-account-fee-directory':['beforeSequence'],'money-account-fee-save':['reviewEpoch','save'],'money-account-fee-lookup':['reviewEpoch','operation'],'money-account-fee-retire':['reviewEpoch','operation','reason'],
 'business-transfer-options':['actualOn'],'business-transfer-directory':['status','afterSequence'],'business-transfer-history':['transferId'],'business-transfer-transit-control':['throughOn'],
 'business-transfer-fee-save':['reviewEpoch','save'],'business-transfer-save':['reviewEpoch','save'],'business-transfer-lookup':['reviewEpoch','operation'],'business-transfer-retire':['reviewEpoch','operation','reason'],
 'period-close-workspace':['requestedOn'],'period-close-count-save':['reviewEpoch','save'],
 'period-close-count-lookup':['reviewEpoch','operation'],'period-close-count-retire':['reviewEpoch','operation','reason'],
 'period-close-count-history':['requestedOn','periodId','periodGeneration','accountId','beforeRevision','pageSize','latestRevision'],
 'opening-journal-workspace':['reviewEpoch'],'opening-journal-prepare':['reviewEpoch','preparation'],
 'opening-journal-approve':['reviewEpoch','approval'],'opening-journal-post':['reviewEpoch','posting'],
 'opening-journal-status':[],'opening-journal-lookup':['reviewEpoch','operation'],'opening-journal-retire':['reviewEpoch','operation','reason'],
 'invoice-preparation':['jobId'], 'invoice-issue-tax-review':['draftId','revision','jurisdictions'],
 'invoice-issue-prepare':['draftId','revision','jurisdictions'],
 'invoice-issue-submit':['reference','jurisdictions','reviewDigest'],
 'invoice-issue-lookup':['operationId','recoveryEpoch','draftId','revision'],
 'invoice-issue-retire':['reference','reviewEpoch','reason'],
 'invoice-issue-read':['draftId'],
 'invoice-issue-tax-mapping-read':['jurisdiction'],
 'invoice-issue-tax-mapping-approve':['approval'],
 'invoice-issue-tax-mapping-lookup':['operationId','recoveryEpoch','jurisdiction','expectedVersion'],
 'invoice-issue-exemption-read':['draftId','draftRevision','outcomeId','jurisdiction','profileId'],
 'invoice-issue-exemption-approve':['approval'],
 'invoice-setup-read':['requestedOn'],
 'invoice-setup-save':['operationId','recoveryEpoch','request'],
 'statement-staging-save':['reference','draft'],
 'statement-staging-csv-save':['reference','draft'],
 'statement-staging-csv-compare':['channelId','fileSha256','csv'],
 'statement-staging-csv-source':['statementId'],
 'statement-staging-lookup':['reference'],
 'statement-staging-csv-retire':['reference','reviewEpoch','reason'],
 'statement-match-review':['statementId','fromOn'],
 'statement-match-draft-read':['statementId','revision'],
 'statement-match-draft-save':['draft'],
 'statement-reconciliation-review':['review'],
 'statement-reconciliation-list':['afterStatementId'],
 'statement-reconciliation-workspace':['statementId'],
 'statement-reconciliation-approve':['approval'],
 'statement-reconciliation-current':['statementId'],
 'statement-reconciliation-lookup':['reference'],
 'statement-reconciliation-recover':['operation'],
 'statement-reconciliation-retire':['operation','reason'],
 'supplier-payable-review':['billId','revision','originalId','taxTreatment','reason'],
 'supplier-payable-register':['throughOn','afterPayable'],
 'opening-report-trial-balance':['throughOn'],
 'opening-report-journal':['throughOn','accountId','afterLineId','sourceSha256'],
 'opening-report-source':['componentId','sourceSha256'],
 'opening-report-income':['fromOn','throughOn'],
 'owner-activity':activityFields,
 'customer-statement':statementFields,
 'owner-review':reviewFields,
 'owner-review-save':reviewSaveFields,
 'owner-batch':activityFields,
 'owner-today':[],
 'supplier-payable-accrual':['reference','review','planSha256','reviewedDuplicates','distinctReason'],
 'supplier-payable-settlement':['reference','payableId','channelId','channelVersion','actualOn','paidCents','remainingCents','evidence','confirmation'],
 'supplier-payable-settlement-options':['payableId','actualOn'],
 'supplier-payable-lookup':['reference'],
 'supplier-bill-draft-list':['afterBill'],
 'supplier-bill-draft-save':['reference','payload'],
 'supplier-bill-draft-lookup':['reference'],
 'supplier-bill-draft-review':['billId','revision'],
 'opening-worksheet-read':['reviewEpoch','requestedOn'],
 'recorded-income-statement':['fromOn','throughOn'],
 'report-download-access':['metadata'],
 'opening-balance-details-context':['reviewEpoch','worksheetRevision'],
 'opening-balance-details-read':['reviewEpoch','worksheetRevision'],
 'opening-balance-details-revision':['reviewEpoch','worksheetRevision','revision'],
 'opening-balance-details-history':['reviewEpoch','worksheetRevision','beforeRevision','pageSize'],
 'opening-balance-details-save':['reference','worksheetRevisionId','draft'],
 'opening-balance-details-lookup':['reference','reviewEpoch'],
 'opening-balance-details-retire':['reference','reviewEpoch','reason'],
 'opening-worksheet-funds-read':['reviewEpoch','worksheetRevision'],
 'opening-worksheet-funds-save':['reference','worksheetRevisionId','cutoverOn','draft'],
 'opening-worksheet-funds-lookup':['reference','reviewEpoch'],
 'opening-worksheet-funds-retire':['reference','reviewEpoch','reason'],
 'opening-worksheet-payables-read':['reviewEpoch','worksheetRevision'],
 'opening-worksheet-payables-save':['reference','worksheetRevisionId','cutoverOn','draft'],
 'opening-worksheet-payables-lookup':['reference','reviewEpoch'],
 'opening-worksheet-payables-retire':['reference','reviewEpoch','reason'],
 'opening-worksheet-allocations-read':['reviewEpoch','worksheetRevision'],
 'opening-worksheet-allocations-save':['reference','worksheetRevisionId','cutoverOn','draft'],
 'opening-worksheet-allocations-lookup':['reference','reviewEpoch'],
 'opening-worksheet-allocations-retire':['reference','reviewEpoch','reason'],
 'opening-worksheet-payables-history':['reviewEpoch','cursor'],
 'opening-worksheet-payables-revision':['reviewEpoch','revisionId'],
 'opening-worksheet-allocations-history':['reviewEpoch','cursor'],
 'opening-worksheet-allocations-revision':['reviewEpoch','revisionId'],
 'opening-worksheet-ar-preview':['reviewEpoch','preview'],
 'opening-worksheet-ar-read':['reviewEpoch','worksheetRevision'],
 'opening-worksheet-ar-save':['reference','worksheetRevisionId','draft'],
 'opening-worksheet-ar-lookup':['reference','reviewEpoch'],
 'opening-worksheet-ar-retire':['reference','reviewEpoch','reason'],
 'opening-worksheet-save':['reference','expectedRevision','draft'],
 'opening-worksheet-lookup':['reviewEpoch','reference'],
 'opening-worksheet-retire':['reviewEpoch','reference','reason'],
 'invoice-outstanding':['customerId','invoiceId'],
 'receipt-options':['customerId','actualOn'],
 'receipt-tip-options':['customerId','actualOn','jurisdiction'],
 'receipt-tip-record':['reference','customerId','channelId','channelVersion','actualOn','grossCents','confirmation','distinctReason',
  'externalIdentity','applications','fundsMappingId','tip'],
 'receipt-fee-options':['actualOn'],'receipt-fee-record':['reviewEpoch','save'],
 'owner-external-alias-save':['reviewEpoch','save'],
 'owner-external-alias-workspace':['envelopeId'],
 'owner-external-alias-lookup':['operationId','recoveryEpoch','actionId','actionKind'],
 'owner-external-alias-retire':['reviewEpoch','reference','reason'],
 'owner-custody-interval-aliases':['channelId','fromExclusiveOn','throughOn'],
 'custody-initial-review-history':['channelId','beforeSequence'],
 'custody-initial-review-inventory':['channelId','throughOn'],
 'custody-initial-review-save':['reviewEpoch','save'],
 'custody-initial-review-lookup':['operationId','recoveryEpoch','reviewId'],
 'custody-initial-review-status':['reviewId'],
 'custody-initial-review-retire':['reviewEpoch','reference','reason'],
 'custody-interval-review-history':['channelId','beforeSequence'],
 'custody-interval-review-inventory':['channelId','fromExclusiveOn','throughOn'],
 'custody-interval-review-save':['reviewEpoch','save'],
 'custody-interval-review-lookup':['operationId','recoveryEpoch','reviewId'],
 'custody-interval-review-status':['reviewId'],
 'custody-interval-review-retire':['reviewEpoch','reference','reason'],
 'custody-receipt-record':['reviewEpoch','save'],
 'custody-receipt-plain-options':['customerId','actualOn'],
 'custody-receipt-fee-record':['reviewEpoch','save'],
 'custody-receipt-options':['customerId','actualOn'],
 'custody-receipt-lookup':['operationId','recoveryEpoch','paymentId'],
 'custody-receipt-retire':['reference','reviewEpoch','reason'],
 'receipt-record':['reference','customerId','channelId','channelVersion','actualOn','grossCents','confirmation','distinctReason','externalIdentity','applications'],
 'receipt-lookup':['operationId','recoveryEpoch','paymentId'],
 'receipt-retire':['reference','reviewEpoch','reason'],
 'payment-correction-list':['customerId','invoiceId'],
 'payment-correction-options':['customerId','allocationId','effectiveOn'],
 'payment-correction-submit':['reference','allocationId','customerId','fundsMappingId','effectiveOn','firstCent','lastCent','reason'],
 'payment-correction-lookup':['operationId','recoveryEpoch','unapplicationId'],
 'payment-correction-retire':['reference','reviewEpoch','reason'],
 'fund-application-options':['customerId','invoiceId','effectiveOn'],
 'fund-application-receivable-options':['customerId','receivableId','effectiveOn'],
 'fund-application-submit':['reference','fundLotId','receivableId','customerId','effectiveOn','firstCent','lastCent','reason'],
 'fund-application-lookup':['operationId','recoveryEpoch','fundApplicationId'],
 'fund-application-retire':['reference','reviewEpoch','reason'],
 'held-tip-options':['customerId','jurisdiction','effectiveOn'],
 'held-tip-submit':['reference','fundLotId','customerId','effectiveOn','firstCent','lastCent','jurisdiction',
  'taxProfileId','revenueMappingId','taxMappingId','customerIntentEvidence','reason'],
 'held-tip-lookup':['operationId','recoveryEpoch','tipRealizationId'],
 'held-tip-retire':['reference','reviewEpoch','reason'],
 'invoice-credit-options':['customerId','invoiceId','effectiveOn'],
 'invoice-credit-submit':['reference','invoiceItemId','customerId','effectiveOn','firstCent','lastCent','returnsMappingId','reason'],
 'invoice-credit-lookup':['operationId','recoveryEpoch','invoiceCreditId'],
 'invoice-credit-retire':['reference','reviewEpoch','reason'],
 'paid-invoice-credit-options':['customerId','invoiceId','allocationId','effectiveOn'],
 'paid-invoice-credit-submit':['credit','release','reviewedArCents'],
 'paid-invoice-credit-lookup':['operationId','recoveryEpoch','invoiceCreditId','unapplicationId'],
 'paid-invoice-credit-retire':['reference','reviewEpoch','reason'],
 'service-refund-credits':['customerId','invoiceId'],
 'service-refund-options':['customerId','pairedCreditId','actualOn'],
 'service-refund-submit':['reference','pairedCreditId','fundLotId','customerId','channelId','channelVersion',
  'actualOn','firstCent','lastCent','confirmation','reason','externalIdentity'],
 'service-refund-lookup':['operationId','recoveryEpoch','serviceRefundId'],
 'service-refund-retire':['reference','reviewEpoch','reason'],
 'excess-return-options':['customerId','actualOn'],
 'excess-return-opening-options':['customerId','actualOn'],
 'excess-return-opening-submit':['reference','openingCutoverId','openingItemId','fundLotId','customerId','channelId','channelVersion',
  'actualOn','firstCent','lastCent','verifiedCents','confirmation','reason','externalIdentity'],
 'excess-return-submit':['reference','originalPaymentId','fundLotId','customerId','channelId','channelVersion',
  'actualOn','firstCent','lastCent','verifiedCents','confirmation','reason','externalIdentity'],
 'excess-return-lookup':['operationId','recoveryEpoch','excessReturnId'],
 'excess-return-retire':['reference','reviewEpoch','reason'],
 'tip-return-options':['customerId','actualOn'],
 'tip-return-submit':['reference','tipRealizationId','customerId','channelId','channelVersion','actualOn',
  'verifiedCents','confirmation','reason','externalIdentity'],
 'tip-return-lookup':['operationId','recoveryEpoch','tipReturnId'],
 'tip-return-retire':['reference','reviewEpoch','reason'],
 'collection-failure-options':['customerId','originalPaymentId','effectiveOn'],

 'grouped-payment-recredit-list':['customerId'],
 'grouped-payment-recredit-options':['customerId','failureId','actualOn'],
 'grouped-payment-recredit-submit':['reference','failureId','customerId','channelId','channelVersion','actualOn',
  'verifiedCents','confirmation','reason','externalIdentity','ranges'],
 'grouped-payment-recredit-lookup':['operationId','recoveryEpoch','settlementId'],
 'grouped-payment-recredit-retire':['reference','reviewEpoch','reason'],
 'payment-recredit-list':['customerId'],
 'payment-recredit-options':['customerId','failureId','actualOn'],
 'payment-recredit-submit':['reference','failureId','customerId','failureComponentId','channelId','channelVersion',
  'actualOn','firstCent','lastCent','verifiedCents','confirmation','reason','externalIdentity'],
 'payment-recredit-lookup':['operationId','recoveryEpoch','recreditId'],
 'payment-recredit-retire':['reference','reviewEpoch','reason'],
 'collection-failure-payments':['customerId'],
 'collection-failure-submit':['reference','originalPaymentId','customerId','kind','channelId','channelVersion','effectiveOn',
  'verifiedCents','confirmation','reason','externalIdentity','components'],
 'collection-failure-lookup':['operationId','recoveryEpoch','collectionFailureId'],
 'collection-failure-retire':['reference','reviewEpoch','reason'],
 'refund-transfer-options':['customerId','kind','actualOn'],
 'refund-transfer-fee-option':['customerId','priorEventId','actualOn'],
 'refund-transfer-submit':['reference','priorEventId','customerId','kind','channelId','channelVersion','actualOn','verifiedCents',
  'confirmation','reason','externalIdentity','ranges'],
 'refund-transfer-fee-submit':['reference','priorEventId','customerId','kind','channelId','channelVersion','actualOn','verifiedCents',
  'confirmation','reason','externalIdentity','ranges','embeddedFee'],
 'refund-transfer-lookup':['operationId','recoveryEpoch','refundTransferAdjustmentId'],
 'refund-transfer-retire':['reference','reviewEpoch','reason'],
 'expense-post-options':['expenseId'],
   'expense-post-funding':['reviewEpoch','save'],
 'expense-post-submit':['reference','expenseId','expenseRevision','channelId','channelVersion','mappingId','incurredOn','paidOn',
  'purchaseTaxTreatment','purchaseTaxCents','receiptId','missingReceiptReason','unknownVendorReason','reviewReason','externalIdentity'],
 'expense-post-lookup':['operationId','recoveryEpoch','postedExpenseId'],
 'expense-post-retire':['reference','reviewEpoch','reason'],
 'trial-balance':['throughOn'],
 'receivable-aging':['throughOn'],
 'customer-funds-report':['throughOn'],
 'posted-journal':['throughOn','accountId','afterLineId'],
 'invoice-draft-list':['jobId','afterDraft'], 'invoice-draft-read':['draftId','revision'],
 'invoice-draft-lookup':['operationId','recoveryEpoch','draftId','jobId','expectedRevision'],
 'invoice-draft-save':['reference','draft'], 'invoice-draft-retire':['reference','reviewEpoch','reason']} as const;
const authority='$1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid';
type Config=SessionDatabaseConfiguration&{origin:string;ingress:IngressConfiguration;businessId:string;productionCapabilities?:ProductionCapabilities};

export function financeAccountFailure(status:400|404|405|503=400){
 const response=privateJsonResponse({error:'FINANCE_ACCOUNT_REQUEST_FAILED'},status);
 if(status===405)response.headers.set('Allow','POST');
 return response;
}

export function createFinanceAccountHttp(config:Config,connectionString:string,
 provider:Parameters<typeof createSessionLifecycle>[1],tokens:Parameters<typeof createSessionLifecycle>[2],{diagnostic,syntheticReportPdfDownloads=false,periodClosing=false,syntheticPeriodClosing168=false,syntheticUnclassified174=false,syntheticOwnerWorkspace167=false,heldTaxClassifications167:heldTaxClassificationsTest167=false,heldDuplicateReviews167:heldDuplicateReviewsTest167=false,ownerExternalMatching=false,ownerExternalEvidence=false,ownerActualReturns=false,ownerMoneyReports=false,ownerMoney=false,fixedMappings=false,mappingHistoryEvidence=false,historyEvidence=false,taxProfiles=false,categoryMappings=false,moneyChannels=false,invoicePreparation=false,invoiceDrafts=false,invoiceIssueTaxReview=false,invoiceIssue=false,invoiceOutstanding=false,directReceipts=false,sameDayExpenses=false,trialBalance=false,paymentCorrections=false,fundApplications=false,heldTips=false,invoiceCredits=false,paidInvoiceCredits=false,serviceRefunds=false,receivableAging=false,customerFundsReport=false,excessReceipts=false,excessReturns=false,tipReturns=false,collectionFailures=false,refundTransfers=false,directReceiptTips=false,refundTransferFees=false,collectionFailureRecredits=false,collectionFailureGroupedRecredits=false,collectionFailureTipReinstatements=false,openingWorksheet=false,openingArPreview=false,openingFunds=false,openingPostedReports=false,feeReports=false,feeAttribution=false,moneyAccountFees=false,embeddedTransferFees=false,embeddedReceiptFees=false,embeddedRefundFees=false,openingJournalCommands=false,periodCloseControls=false,closeWorkReviews=false,businessTransfers=false,openingTransferSettlements=false,openingBalanceDetails=false,openingPayables=false,statementStaging=false,statementMatchReview=false,statementMatchDrafts=false,supplierBillDrafts=false,supplierPayableReview=false,supplierPayablePosting=false,supplierOriginalUploads=false,recordedIncomeStatement=false}:Readonly<{
  diagnostic?:(detail:Readonly<{stage:string;aborted:boolean;code?:string;elapsedMs?:number}>)=>void;syntheticReportPdfDownloads?:boolean;periodClosing?:boolean;syntheticPeriodClosing168?:boolean;syntheticUnclassified174?:boolean;syntheticOwnerWorkspace167?:boolean;heldTaxClassifications167?:boolean;heldDuplicateReviews167?:boolean;ownerExternalMatching?:boolean;ownerExternalEvidence?:boolean;ownerActualReturns?:boolean;ownerMoneyReports?:boolean;ownerMoney?:boolean;fixedMappings?:boolean;mappingHistoryEvidence?:boolean;historyEvidence?:boolean;taxProfiles?:boolean;categoryMappings?:boolean;moneyChannels?:boolean;invoicePreparation?:boolean;invoiceDrafts?:boolean;invoiceIssueTaxReview?:boolean;invoiceIssue?:boolean;invoiceOutstanding?:boolean;directReceipts?:boolean;sameDayExpenses?:boolean;trialBalance?:boolean;paymentCorrections?:boolean;fundApplications?:boolean;heldTips?:boolean;invoiceCredits?:boolean;paidInvoiceCredits?:boolean;serviceRefunds?:boolean;receivableAging?:boolean;customerFundsReport?:boolean;excessReceipts?:boolean;excessReturns?:boolean;tipReturns?:boolean;collectionFailures?:boolean;refundTransfers?:boolean;directReceiptTips?:boolean;refundTransferFees?:boolean;collectionFailureRecredits?:boolean;collectionFailureGroupedRecredits?:boolean;collectionFailureTipReinstatements?:boolean;openingWorksheet?:boolean;openingArPreview?:boolean;openingFunds?:boolean;openingPostedReports?:boolean;feeReports?:boolean;feeAttribution?:boolean;moneyAccountFees?:boolean;embeddedTransferFees?:boolean;embeddedReceiptFees?:boolean;embeddedRefundFees?:boolean;openingJournalCommands?:boolean;periodCloseControls?:boolean;closeWorkReviews?:boolean;businessTransfers?:boolean;openingTransferSettlements?:boolean;openingBalanceDetails?:boolean;openingPayables?:boolean;statementStaging?:boolean;statementMatchReview?:boolean;statementMatchDrafts?:boolean;supplierBillDrafts?:boolean;supplierPayableReview?:boolean;supplierPayablePosting?:boolean;supplierOriginalUploads?:boolean;recordedIncomeStatement?:boolean;
 }>={}){
 check(typeof syntheticOwnerWorkspace167==='boolean'&&(!syntheticOwnerWorkspace167||config.environment==='test'));
 check(typeof heldTaxClassificationsTest167==='boolean'&&(!heldTaxClassificationsTest167||config.environment==='test'&&ownerActualReturns&&feeReports&&periodCloseControls&&closeWorkReviews));
 check(typeof heldDuplicateReviewsTest167==='boolean'&&(!heldDuplicateReviewsTest167||config.environment==='test'&&ownerActualReturns&&feeReports&&periodCloseControls&&closeWorkReviews));
 const workspace167=config.environment==='production'?registeredOwnerWorkspace167Build(getServerBuildIdentity()):syntheticOwnerWorkspace167;
 check(!workspace167||ownerActualReturns&&ownerExternalEvidence&&ownerExternalMatching&&feeReports&&periodCloseControls&&closeWorkReviews);
 check(typeof syntheticPeriodClosing168==='boolean'&&(!syntheticPeriodClosing168||config.environment==='test'&&workspace167));
 check(typeof periodClosing==='boolean'&&(!periodClosing||config.environment==='production'&&workspace167&&closeWorkReviews&&periodCloseControls&&ownerExternalMatching&&registeredPeriodClosingRuntimeBuild(getServerBuildIdentity())));
 const periodClosingRuntime=syntheticPeriodClosing168||periodClosing;
 check(typeof syntheticUnclassified174==='boolean'&&(!syntheticUnclassified174||config.environment==='test'&&workspace167&&ownerMoney&&moneyChannels&&fixedMappings));
 const unclassifiedOutflowRuntime=syntheticUnclassified174||config.environment==='production'&&workspace167&&ownerMoney&&moneyChannels&&fixedMappings&&registeredUnclassifiedOutflowRuntimeBuild(getServerBuildIdentity());
 const unclassifiedReportsRuntime=unclassifiedOutflowRuntime&&ownerActualReturns&&ownerMoneyReports&&feeReports&&openingPostedReports;
 const sourceVersion:number|undefined=getServerBuildIdentity()?.sourceSchemaVersion;
 const checkedRuntime=unclassifiedReportsRuntime&&(config.environment==='test'||sourceVersion===179||sourceVersion===180||sourceVersion===181||sourceVersion===182||sourceVersion===183||sourceVersion===184);
 // Reuse the negotiated wire contract; normal release selection is source-bound.
 const heldTaxClassifications167=workspace167||heldTaxClassificationsTest167,heldDuplicateReviews167=workspace167||heldDuplicateReviewsTest167;
 check((config.environment==='test'||productionCapability(config,'finance'))&&customerUuid(config.businessId)&&(!categoryMappings||fixedMappings)&&(!invoiceDrafts||invoicePreparation)&&(!invoiceIssueTaxReview||invoiceDrafts&&taxProfiles)&&(!invoiceIssue||invoiceIssueTaxReview&&fixedMappings)&&(!directReceipts||invoiceIssue&&moneyChannels));
 // Explicit registered runtime option; database capability checks retain closed
 // defaults unless every private reader/command grant has been adopted.
 check(typeof ownerExternalMatching==='boolean'&&(!ownerExternalMatching||ownerExternalEvidence&&(config.environment==='test'||registeredOwnerExternalMatchBuild(getServerBuildIdentity()))));
 check(typeof ownerExternalEvidence==='boolean'&&(!ownerExternalEvidence||ownerActualReturns&&ownerMoney&&moneyChannels&&(config.environment==='test'||registeredOwnerExternalEvidenceBuild(getServerBuildIdentity()))));
 const ownerReportMode=ownerActualReturns?'actualReturn' as const:ownerMoneyReports;
 check(typeof ownerActualReturns==='boolean'&&(!ownerActualReturns||ownerMoney&&ownerMoneyReports&&fixedMappings&&(config.environment==='test'||registeredOwnerActualReturnBuild(getServerBuildIdentity()))));
 check(config.environment==='test'||!registeredOwnerActualReturnBuild(getServerBuildIdentity())||!ownerMoney||ownerActualReturns);
 check(typeof ownerMoneyReports==='boolean'&&(!ownerMoneyReports||ownerMoney&&feeReports&&(config.environment==='test'||registeredOwnerMoneyReportBuild(getServerBuildIdentity()))));
 check(typeof ownerMoney==='boolean'&&(!ownerMoney||trialBalance&&moneyChannels&&(config.environment==='test'||registeredOwnerMoneyBuild(getServerBuildIdentity()))));
 check(typeof historyEvidence==='boolean');
 check(typeof mappingHistoryEvidence==='boolean'&&(!mappingHistoryEvidence||fixedMappings));
 check(typeof invoiceOutstanding==='boolean'&&(!invoiceOutstanding||invoiceIssue));
 check((!sameDayExpenses||directReceipts&&categoryMappings)&&(!trialBalance||sameDayExpenses));
 check(!paymentCorrections||trialBalance);
 check(!fundApplications||paymentCorrections);
 check(!heldTips||fundApplications&&taxProfiles);
 check(!invoiceCredits||heldTips);
 check(!paidInvoiceCredits||invoiceCredits);
 check(!serviceRefunds||paidInvoiceCredits&&directReceipts);
 check(typeof receivableAging==='boolean'&&(!receivableAging||serviceRefunds));
 check(typeof customerFundsReport==='boolean'&&(!customerFundsReport||serviceRefunds));
 check(typeof excessReceipts==='boolean'&&(!excessReceipts||directReceipts&&customerFundsReport));
 check(typeof excessReturns==='boolean'&&(!excessReturns||excessReceipts));
 check(typeof tipReturns==='boolean'&&(!tipReturns||excessReturns&&heldTips));
 check(typeof collectionFailures==='boolean'&&(!collectionFailures||tipReturns&&trialBalance));
 check(typeof refundTransfers==='boolean'&&(!refundTransfers||collectionFailures&&serviceRefunds));
 check(typeof directReceiptTips==='boolean'&&(!directReceiptTips||refundTransfers&&excessReceipts&&taxProfiles));
 check(typeof refundTransferFees==='boolean'&&(!refundTransferFees||refundTransfers&&directReceiptTips));
 check(typeof collectionFailureRecredits==='boolean'&&(!collectionFailureRecredits||refundTransferFees&&collectionFailures&&fundApplications));
 check(typeof collectionFailureGroupedRecredits==='boolean'&&(!collectionFailureGroupedRecredits||collectionFailureRecredits));
 check(typeof collectionFailureTipReinstatements==='boolean'&&(!collectionFailureTipReinstatements||collectionFailureGroupedRecredits));
 check(typeof statementStaging==='boolean'&&(!statementStaging||moneyChannels));
 check(typeof statementMatchDrafts==='boolean'&&(!statementMatchDrafts||statementMatchReview));
 check(typeof supplierBillDrafts==='boolean'&&(!supplierBillDrafts||moneyChannels));
 check(typeof supplierPayableReview==='boolean'&&(!supplierPayableReview||supplierBillDrafts));
 check(typeof supplierPayablePosting==='boolean'&&(!supplierPayablePosting||supplierPayableReview));
 check(typeof openingWorksheet==='boolean'&&(!openingWorksheet||moneyChannels));
 check(typeof recordedIncomeStatement==='boolean'&&(!recordedIncomeStatement||trialBalance&&refundTransfers));
 check(typeof openingArPreview==='boolean'&&(!openingArPreview||openingWorksheet));
 check(typeof openingFunds==='boolean'&&(!openingFunds||openingWorksheet));
 // Typed posted opening reports require an exact registered opening-aware build.
 const postedBuild=openingPostedReports&&config.environment==='production'?getServerBuildIdentity():null;
 const registeredPostedBuild=registeredPostedOpeningBuild(postedBuild);
 check(typeof openingPostedReports==='boolean'&&(!openingPostedReports||trialBalance&&supplierPayablePosting&&openingFunds&&(config.environment==='test'||registeredPostedBuild)));
 // Production writes additionally require the registered145 command/recovery build.
 // Explicit test mode can exercise the held candidate without activating production.
 check(typeof openingJournalCommands==='boolean'&&(!openingJournalCommands||(config.environment==='test'||registeredOpeningCommandBuild(postedBuild))&&openingPostedReports&&openingBalanceDetails&&openingPayables&&openingArPreview&&invoiceIssue));
 check(typeof feeAttribution==='boolean'&&(!feeAttribution||feeReports));
 check(typeof closeWorkReviews==='boolean'&&(!closeWorkReviews||feeReports&&periodCloseControls));
 check(typeof embeddedRefundFees==='boolean'&&(!embeddedRefundFees||feeReports&&refundTransferFees&&embeddedTransferFees));
 check(typeof embeddedReceiptFees==='boolean'&&(!embeddedReceiptFees||feeReports&&directReceiptTips));
 check(typeof embeddedTransferFees==='boolean'&&(!embeddedTransferFees||feeReports));
 check(typeof moneyAccountFees==='boolean'&&(!moneyAccountFees||feeReports));
 const feeBuild=feeReports&&config.environment==='production'?getServerBuildIdentity():null;
 // Read review never supplies a mutable settings context.
 const feeOriginalCurrentRead=moneyAccountFees&&(config.environment==='test'||registeredCurrentFeeOriginalBuild(feeBuild));
 const ownerFundedFees=moneyAccountFees&&ownerMoney&&(config.environment==='test'||registeredOwnerFundedFeeBuild(feeBuild));
 check(typeof feeReports==='boolean'&&(!feeReports||openingPostedReports&&recordedIncomeStatement&&businessTransfers&&openingTransferSettlements&&(config.environment==='test'||registeredFeeRuntimeBuild(feeBuild))));
 const transferBuild=(businessTransfers||periodCloseControls||openingTransferSettlements)&&config.environment==='production'?getServerBuildIdentity():null;
 check(typeof openingTransferSettlements==='boolean'&&(!openingTransferSettlements||moneyChannels&&invoiceIssue&&(config.environment==='test'||registeredOpeningTransferBuild(transferBuild))));
 check(typeof businessTransfers==='boolean'&&(!businessTransfers||moneyChannels&&invoiceIssue&&(config.environment==='test'||registeredBusinessTransferBuild(transferBuild))));
 check(typeof periodCloseControls==='boolean'&&(!periodCloseControls||openingJournalCommands&&statementMatchDrafts&&(config.environment==='test'||registeredBusinessTransferBuild(transferBuild))));
 const detailsBuild=(openingBalanceDetails||openingPayables)&&config.environment==='production'?getServerBuildIdentity():null;
 check(typeof openingBalanceDetails==='boolean'&&(!openingBalanceDetails||openingWorksheet&&(config.environment==='test'||openingPostedReports&&registeredPostedBuild||openingBalanceDetails143SourceProfile.registered&&detailsBuild?.sourceSchemaVersion===143&&detailsBuild.migrationRegistrySha256===openingBalanceDetails143SourceProfile.migrationRegistrySha256)));
 check(typeof openingPayables==='boolean'&&(!openingPayables||openingWorksheet&&(config.environment==='test'||openingPostedReports&&registeredPostedBuild||openingBalanceDetails143SourceProfile.registered&&detailsBuild?.sourceSchemaVersion===143&&detailsBuild.migrationRegistrySha256===openingBalanceDetails143SourceProfile.migrationRegistrySha256)));
 check(typeof syntheticReportPdfDownloads==='boolean'&&(!syntheticReportPdfDownloads||config.environment==='test'));
 const ownerDb=new URL(config.connectionString),financeDb=new URL(connectionString);
 if(config.environment==='production')validateFinanceRuntimeConnection(config.connectionString,connectionString);
 check(ownerDb.hostname===financeDb.hostname&&ownerDb.port===financeDb.port
  &&ownerDb.pathname===financeDb.pathname&&ownerDb.username!==financeDb.username);
 const database=config.environment==='production'?productionFinanceDatabase({...config,connectionString}):financePreviewDatabase({connectionString,environment:'test',testDiagnostic:detail=>diagnostic?.({stage:'finance-database-'+detail.stage,aborted:detail.aborted,code:detail.code,...(detail.elapsedMs===undefined?{}:{elapsedMs:detail.elapsedMs})})});
 const transport=createTrustedTransport(config),protect=createRequestProtection(config);
 const csrf=createSessionCsrfVerifier(config),admit=createSessionRequestAdmission(config);
 const sessions=createSessionLifecycle(config,provider,tokens),context=createBusinessSettingsContextReader(config,provider,tokens,detail=>diagnostic?.({...detail,stage:'context-'+detail.stage}));
 const businessId=config.businessId;
 const custodyIntervalRuntime=ownerMoney&&ownerExternalMatching&&ownerExternalEvidence&&(config.environment==='test'||registeredCustodyIntervalReviewBuild(getServerBuildIdentity()));
 const custodyReceiptRuntime=ownerMoney&&(config.environment==='test'||registeredCustodyReceiptBuild(getServerBuildIdentity()));
 const mappingPurpose=(value:unknown):value is FinanceMappingPurpose=>
  fixedFinanceMappingPurpose(value)||categoryMappings&&expenseCategoryMappingPurpose(value);
 return async(request:Request,peer:ReturnType<typeof transportFromIncomingMessage>)=>{
  let submitted=false,credentialHash:Buffer|undefined,diagnosticStage='request';
  try{
   const ordinaryRequestMs=40000;
   transport(request,peer);
   const url=new URL(request.url),route=url.pathname.slice(financeAccountPrefix.length) as keyof typeof fields;
   if(url.search||url.hash||!url.pathname.startsWith(financeAccountPrefix)||!Object.hasOwn(fields,route))return financeAccountFailure(404);
   const budget=checkedRuntime?wholeBookLimits(route):null;
   const scan=unclassifiedReportsRuntime&&analyticalRead(route);
   const checkedRead=scan&&checkedRuntime;
   const signal=AbortSignal.any([request.signal,AbortSignal.timeout(budget?.requestMs??ordinaryRequestMs)]);
   const closeTransaction=budget===closingLimits?database.monthCloseTransaction:database.commandTransaction;
   const reportTransaction=checkedRead?database.analyticalTransaction:database.commandTransaction;
   if((route==='physical-money-read'||route.startsWith('reviewed-books-')||route.startsWith('earlier-payments-'))&&(!unclassifiedReportsRuntime||!unclassifiedOutflowRuntime))return financeAccountFailure(404);
   if(route.startsWith('unclassified-')&&!unclassifiedOutflowRuntime)return financeAccountFailure(404);
   if((route==='owner-review'||route==='owner-review-save'||route==='owner-activity'||route==='owner-batch'||route==='owner-today')&&!unclassifiedReportsRuntime)return financeAccountFailure(404);
   if(route==='customer-statement'&&!checkedRuntime)return financeAccountFailure(404);
   // shortcut: normal PDF admission stays closed until its exact migration and
   // recovery catalog are registered; synthetic acceptance is explicit test mode.
   if(route==='report-download-access'&&!syntheticReportPdfDownloads&&!unclassifiedReportsRuntime)return financeAccountFailure(404);
   if(route.startsWith('period-closing-')&&!periodClosingRuntime)return financeAccountFailure(404);
   if(route.startsWith('period-reopening-')&&(!workspace167||!periodCloseControls))return financeAccountFailure(404);
   if((route.startsWith('period-close-document-review-')||route.startsWith('supplier-cancellation-')||route.startsWith('period-close-duplicate-review-'))&&!heldDuplicateReviews167)return financeAccountFailure(404);
   if(route.startsWith('owner-external-match-')&&!ownerExternalMatching)return financeAccountFailure(404);
   if(route.startsWith('owner-external-evidence-')&&!ownerExternalEvidence)return financeAccountFailure(404);
   if(!fixedMappings&&route.startsWith('mapping-')||!taxProfiles&&route.startsWith('tax-')||!moneyChannels&&route.startsWith('channel-')||!invoicePreparation&&route==='invoice-preparation'||!invoiceDrafts&&route.startsWith('invoice-draft-'))return financeAccountFailure(404);
   if(route==='invoice-outstanding'&&!invoiceOutstanding)return financeAccountFailure(404);
   if(route==='invoice-issue-tax-review'&&!invoiceIssueTaxReview)return financeAccountFailure(404);
   if(route.startsWith('invoice-issue-')&&route!=='invoice-issue-tax-review'&&!invoiceIssue)return financeAccountFailure(404);
   if(route.startsWith('invoice-setup-')&&!invoiceIssue)return financeAccountFailure(404);
   if(route.startsWith('statement-staging-')&&!statementStaging)return financeAccountFailure(404);
   if(route.startsWith('statement-staging-csv-')&&!checkedRuntime)return financeAccountFailure(404);
   if(route==='statement-match-review'&&!statementMatchReview)return financeAccountFailure(404);
   if(route.startsWith('statement-match-draft-')&&!statementMatchDrafts)return financeAccountFailure(404);
   if(route.startsWith('statement-reconciliation-')&&(!openingPostedReports||!statementMatchDrafts||!statementMatchReview))return financeAccountFailure(404);
   if(route.startsWith('supplier-bill-draft-')&&!supplierBillDrafts)return financeAccountFailure(404);
   if(route.startsWith('supplier-payable-')&&!supplierPayableReview)return financeAccountFailure(404);
   if((route==='supplier-payable-accrual'||route==='supplier-payable-settlement'||route==='supplier-payable-settlement-options'||route==='supplier-payable-lookup')&&!supplierPayablePosting)
    return financeAccountFailure(404);
   if(route==='recorded-income-statement'&&!recordedIncomeStatement&&!supplierPayablePosting)return financeAccountFailure(404);
   if(route.startsWith('opening-worksheet-')&&!openingWorksheet)return financeAccountFailure(404);
   if(route.startsWith('opening-worksheet-ar-')&&!openingArPreview)return financeAccountFailure(404);
   if(route.startsWith('opening-balance-details-')&&!openingBalanceDetails)return financeAccountFailure(404);
   if(route.startsWith('opening-worksheet-funds-')&&!openingFunds)return financeAccountFailure(404);
   if(route.startsWith('opening-worksheet-payables-')&&!openingPayables)return financeAccountFailure(404);
   if(route.startsWith('opening-worksheet-allocations-')&&!openingPayables)return financeAccountFailure(404);
   if(route.startsWith('receipt-')&&!directReceipts)return financeAccountFailure(404);
   if(route.startsWith('close-work-review-')&&!closeWorkReviews)return financeAccountFailure(404);
   if(route==='refund-transfer-identity-save'&&!embeddedRefundFees)return financeAccountFailure(404);
   if(route.startsWith('receipt-fee-')&&!embeddedReceiptFees)return financeAccountFailure(404);
   if(route.startsWith('receipt-tip-')&&!directReceiptTips)return financeAccountFailure(404);
   if(route.startsWith('payment-correction-')&&!paymentCorrections)return financeAccountFailure(404);
   if(route.startsWith('fund-application-')&&!fundApplications)return financeAccountFailure(404);
   if(route.startsWith('held-tip-')&&!heldTips)return financeAccountFailure(404);
   if(route.startsWith('invoice-credit-')&&!invoiceCredits)return financeAccountFailure(404);
   if(route.startsWith('paid-invoice-credit-')&&!paidInvoiceCredits)return financeAccountFailure(404);
   if(route.startsWith('service-refund-')&&!serviceRefunds)return financeAccountFailure(404);
   if(route.startsWith('excess-return-')&&!excessReturns)return financeAccountFailure(404);
   if(route.startsWith('excess-return-opening-')&&!openingFunds)return financeAccountFailure(404);
   if(['opening-journal-status','opening-journal-approve','opening-journal-post','opening-journal-lookup','opening-journal-retire'].includes(route)&&!openingJournalCommands)return financeAccountFailure(404);
   if(route.startsWith('opening-journal-')&&(!openingPostedReports||!openingWorksheet||!openingArPreview||!openingFunds||!openingPayables||!openingBalanceDetails))return financeAccountFailure(404);
   if(route.startsWith('opening-report-')&&(!openingPostedReports||!trialBalance||!supplierPayablePosting||!openingFunds))return financeAccountFailure(404);
   if(route.startsWith('tip-return-')&&!tipReturns)return financeAccountFailure(404);
   if(route.startsWith('collection-failure-')&&!collectionFailures)return financeAccountFailure(404);
   if(route.startsWith('payment-recredit-')&&!collectionFailureRecredits)return financeAccountFailure(404);
   if(route.startsWith('grouped-payment-recredit-')&&!collectionFailureGroupedRecredits)return financeAccountFailure(404);
   if(route.startsWith('refund-transfer-')&&!refundTransfers)return financeAccountFailure(404);
   if(route.startsWith('refund-transfer-fee-')&&!refundTransferFees)return financeAccountFailure(404);
   if(route==='expense-post-funding'&&(!ownerMoney||!unclassifiedReportsRuntime||!unclassifiedOutflowRuntime))return financeAccountFailure(404);
   if(route.startsWith('expense-post-')&&!sameDayExpenses)return financeAccountFailure(404);
   if((route==='trial-balance'||route==='posted-journal')&&!trialBalance&&!supplierPayablePosting)return financeAccountFailure(404);
   if(route==='receivable-aging'&&!receivableAging)return financeAccountFailure(404);
   if(route==='customer-funds-report'&&!customerFundsReport)return financeAccountFailure(404);
   if((route==='opening-transfer-fee-save'||route==='business-transfer-fee-save')&&!embeddedTransferFees)return financeAccountFailure(404);
   if(route.startsWith('opening-transfer-')&&!openingTransferSettlements)return financeAccountFailure(404);
   if(route.startsWith('fee-attribution-')&&!feeAttribution)return financeAccountFailure(404);
   if(route==='fee-original-current'&&!feeOriginalCurrentRead)return financeAccountFailure(404);
   if(route.startsWith('owner-fee-')&&!ownerFundedFees)return financeAccountFailure(404);
   if((route.startsWith('owner-external-alias-')||route==='owner-custody-interval-aliases')&&!((config.environment==='test'||registeredOwnerReferenceBuild(getServerBuildIdentity()))&&ownerMoney&&ownerExternalMatching&&ownerExternalEvidence))return financeAccountFailure(404);
   // Only the corrected exact164 build admits normal custody receipt workflows.
   if(route==='custody-interval-review-history'&&!(config.environment==='test'||registeredCustodyHistoryBuild(getServerBuildIdentity())))return financeAccountFailure(404);
   if(route.startsWith('custody-initial-review-')&&(!heldDuplicateReviews167||!custodyIntervalRuntime))return financeAccountFailure(404);
   if(route.startsWith('custody-interval-review-')&&!custodyIntervalRuntime)return financeAccountFailure(404);
   if(route.startsWith('custody-receipt-')&&!custodyReceiptRuntime)return financeAccountFailure(404);
   if(route.startsWith('money-account-fee-')&&!moneyAccountFees)return financeAccountFailure(404);
   if(route.startsWith('owner-money-')&&!ownerMoney)return financeAccountFailure(404);
   if(route.startsWith('business-transfer-')&&!businessTransfers)return financeAccountFailure(404);
   if(route.startsWith('period-close-')&&!periodCloseControls)return financeAccountFailure(404);
   if(request.method!=='POST')return financeAccountFailure(405);
   protect.requireOrigin(request);
   const bounded=new Request(request,{signal}),cookie=readBrowserCookies(bounded.headers).session;
   check(cookie);
   const input=route==='statement-staging-csv-save'||route==='statement-staging-csv-compare'?await readNestedJsonBody(bounded,fields[route]):route==='owner-review-save'?await readNestedJsonBody(bounded,fields[route],65536):route==='custody-interval-review-save'||route==='custody-initial-review-save'?await readCustodyIntervalReviewJsonBody(bounded,fields[route]):route==='owner-external-match-save'?await readOwnerExternalMatchJsonBody(bounded,fields[route]):route==='owner-external-evidence-save'?await readOwnerExternalEvidenceJsonBody(bounded,fields[route]):route==='statement-reconciliation-review'||route==='statement-reconciliation-approve'?await readReconciliationJsonBody(bounded,fields[route]):route==='period-close-count-save'||route==='opening-balance-details-save'||route==='opening-journal-prepare'||route==='opening-journal-approve'?await readOpeningBalanceDetailsJsonBody(bounded,fields[route]):(route==='opening-worksheet-payables-save'||route==='opening-worksheet-allocations-save')?await readOpeningEvidenceJsonBody(bounded,fields[route]):await readNestedJsonBody(bounded,fields[route],route.startsWith('unclassified-')||route.startsWith('reviewed-books-')||route.startsWith('earlier-payments-')||route==='expense-post-funding'?131072:(route==='owner-money-actual-return-save'||route==='owner-money-return-reversal-save'||route==='owner-money-funding-edit-save'||route==='owner-money-repayment-save'||route==='owner-money-capital-return-save')?65536:(route==='business-transfer-save'||route==='opening-transfer-save'||route==='money-account-fee-save'||route==='owner-fee-save'||route==='fee-attribution-save'||route==='close-work-review-save'||route==='refund-transfer-identity-save'||route==='business-transfer-fee-save'||route==='opening-transfer-fee-save')?24576:route==='opening-worksheet-funds-save'?131072:route.startsWith('invoice-issue-')?131072:route==='supplier-bill-draft-save'||route==='statement-match-draft-save'||route==='statement-staging-save'||route==='opening-worksheet-save'||route==='opening-worksheet-ar-preview'||route==='opening-worksheet-ar-save'||route==='receipt-record'||route==='receipt-tip-record'||route==='receipt-fee-record'||route==='custody-receipt-record'||route==='custody-receipt-fee-record'||route==='expense-post-submit'||route==='collection-failure-submit'||route==='refund-transfer-submit'||route==='refund-transfer-fee-submit'||route==='grouped-payment-recredit-submit'?49152:8192,
    excessReceipts&&route==='receipt-record'?'fundsMappingId':undefined);
   diagnosticStage='csrf';const sessionId=await csrf(bounded,cookie,signal);
   const binding=createHash('sha256').update('crest.finance.account.edit.v1\0').update(businessId).update('\0')
    .update(sessionId).digest('base64url');
   if(route!=='context')check(request.headers.get('X-Crest-Edit-Binding')===binding);
   diagnosticStage='admission';if(!await admit(cookie,'ordinary',signal)){
    const response=privateJsonResponse({error:'FINANCE_ACCOUNT_REQUEST_LIMITED'},429);
    response.headers.set('Retry-After','60');return response;
   }
   if(route==='context'){
    diagnosticStage='context-reader';const c=(await context(cookie,businessId,signal)).forServer();
    diagnosticStage='context-capabilities';
    const response=privateJsonResponse({businessId,recoveryEpoch:c.recoveryEpoch,writeState:c.writeState});
    response.headers.set('X-Crest-Edit-Binding',binding);
    if(fixedMappings)response.headers.set('X-Crest-Finance-Fixed-Mappings','1');
    if(mappingHistoryEvidence)response.headers.set('X-Crest-Finance-Mapping-History-Evidence','1');
    if(historyEvidence)response.headers.set('X-Crest-Finance-History-Evidence','1');
    if(taxProfiles)response.headers.set('X-Crest-Finance-Tax-Profiles','1');
    if(categoryMappings)response.headers.set('X-Crest-Finance-Category-Mappings','1');
    if(moneyChannels)response.headers.set('X-Crest-Finance-Money-Channels','1');
    if(statementStaging)response.headers.set('X-Crest-Statement-Staging','1');
    if(openingWorksheet)response.headers.set('X-Crest-Opening-Worksheet','1');
    if(statementMatchReview)response.headers.set('X-Crest-Statement-Match-Review','1');
    if(statementMatchDrafts)response.headers.set('X-Crest-Statement-Match-Drafts','1');
    if(supplierBillDrafts)response.headers.set('X-Crest-Supplier-Bill-Drafts','1');
    if(supplierPayableReview)response.headers.set('X-Crest-Supplier-Payable-Review','1');
    if(supplierOriginalUploads)response.headers.set('X-Crest-Supplier-Original-Uploads','1');
    if(supplierPayablePosting){
     response.headers.set('X-Crest-Supplier-Payable-Reports','1');
     response.headers.set('X-Crest-Supplier-Payable-Posting','1');
    }
    if(recordedIncomeStatement||supplierPayablePosting)response.headers.set('X-Crest-Recorded-Income-Statement','1');
    if(openingArPreview)response.headers.set('X-Crest-Opening-AR-Preview','1');
    if(openingBalanceDetails)response.headers.set('X-Crest-Opening-Balance-Details','1');
    if(openingFunds)response.headers.set('X-Crest-Opening-Funds','1');
    if(openingPostedReports)response.headers.set('X-Crest-Opening-Posted-Reports','1');
    // Catalog capability readers share one guarded connection. No authority or
    // readiness result is cached, and no header response escapes before COMMIT.
    if(feeAttribution||heldTaxClassifications167||heldDuplicateReviews167||closeWorkReviews||embeddedRefundFees||embeddedReceiptFees||custodyIntervalRuntime||custodyReceiptRuntime||embeddedTransferFees||moneyAccountFees||ownerExternalMatching||ownerExternalEvidence||ownerMoneyReports||feeReports||openingTransferSettlements||ownerMoney||businessTransfers||periodCloseControls||syntheticReportPdfDownloads)await database.commandTransaction(async(query,capabilitySignal)=>{
     const contextCapability=async(name:string,reader:Parameters<typeof database.commandTransaction<boolean>>[0])=>{diagnosticStage='context-capability-'+name;return reader(query,capabilitySignal);};
     if(syntheticReportPdfDownloads&&await contextCapability('reportDownloadAccessAvailable',reportDownloadAccessAvailable))response.headers.set('X-Crest-Report-Pdf-Downloads','1');
    if(unclassifiedOutflowRuntime&&await contextCapability('unclassifiedOutflowsAvailable',unclassifiedOutflowsAvailable)){
     response.headers.set('X-Crest-Unclassified-Outflows-174','1');
     if(await contextCapability('unclassifiedResolutionReferencesAvailable',unclassifiedResolutionReferencesAvailable))response.headers.set('X-Crest-Unclassified-Resolution-References-176','1');
     if(unclassifiedReportsRuntime&&await contextCapability('unclassifiedReportsAvailable',unclassifiedReportsAvailable))response.headers.set('X-Crest-Unclassified-Reports-176','1');
     diagnosticStage='context-capability-ownerActivityAvailable';
     const edition=unclassifiedReportsRuntime?await ownerActivityEdition(query):null;
     if(edition!==null){
      if((edition===180||edition===181||edition===182||edition===183||edition===184)&&checkedRuntime)response.headers.set('X-Crest-Customer-Statement','1');
      response.headers.set('X-Crest-Owner-Activity','1');
      if((edition===181||edition===182||edition===183||edition===184)&&await contextCapability('reviewedBooksAvailable',query=>reviewedBooksAvailable(query,edition>=182,edition>=183,edition===184))){
        response.headers.set('X-Crest-Reviewed-Books','1');
        if(edition>=182)response.headers.set('X-Crest-Physical-Money','1');
        if(edition>=183)response.headers.set('X-Crest-Earlier-Payments','1');
        if(edition===184&&statementStaging)response.headers.set('X-Crest-Statement-Csv','1');
      }
      if(await contextCapability('clearingAvailable',clearingAvailable))response.headers.set('X-Crest-Clearing','1');
      if(await contextCapability('reportDownloadAccessAvailable',reportDownloadAccessAvailable))response.headers.set('X-Crest-Report-Pdf-Downloads','1');
     }
     if(unclassifiedOutflowRuntime&&await contextCapability('unclassifiedResolutionSourcesAvailable',unclassifiedResolutionSourcesAvailable))response.headers.set('X-Crest-Unclassified-Resolution-Sources-176','1');
    }
    if(periodClosingRuntime&&await contextCapability('periodClosingAvailable',periodClosingAvailable))response.headers.set('X-Crest-Period-Closing-168','1');
    if(workspace167&&periodCloseControls&&await contextCapability('periodReopeningAvailable',periodReopeningAvailable))response.headers.set('X-Crest-Period-Reopening-167','1');
    if(feeAttribution&&await contextCapability('feeAttributionAvailable',feeAttributionAvailable))response.headers.set('X-Crest-Fee-Attribution','1');
    if(heldTaxClassifications167&&await contextCapability('heldTaxClassificationsAvailable',heldTaxClassificationsAvailable))response.headers.set('X-Crest-Held-Tax-Classifications-167','1');
    if(heldDuplicateReviews167&&await contextCapability('heldDuplicateReviewsAvailable',heldDuplicateReviewsAvailable)){if(workspace167)response.headers.set('X-Crest-Owner-Workspace-167','1');response.headers.set('X-Crest-Held-Duplicate-Reviews-167','1');if(!heldTaxClassifications167&&await contextCapability('heldTaxClassificationsAvailable',heldTaxClassificationsAvailable))response.headers.set('X-Crest-Held-Tax-Classifications-167','1');if(custodyIntervalRuntime&&await contextCapability('custodyInitialReviewsAvailable',custodyInitialReviewsAvailable))response.headers.set('X-Crest-Held-Initial-Custody-Reviews-167','1');if(ownerReportMode==='actualReturn'&&await contextCapability('heldOwnerCloseBalancesAvailable',heldOwnerCloseBalancesAvailable))response.headers.set('X-Crest-Held-Owner-Balances-167','1');if(ownerExternalEvidence&&await contextCapability('heldOwnerOwnershipInventoryAvailable',heldOwnerOwnershipInventoryAvailable)){response.headers.set('X-Crest-Held-Owner-Ownership-167','1');if(await contextCapability('heldOwnerMatchingAvailable',heldOwnerMatchingAvailable)){response.headers.set('X-Crest-Held-Owner-Matching-167','1');response.headers.set('X-Crest-Held-Owner-Personal-Boundaries-167','1');}if(custodyIntervalRuntime&&await contextCapability('heldCustodyCloseReviewsAvailable',heldCustodyCloseReviewsAvailable)){response.headers.set('X-Crest-Held-Custody-Reviews-167','1');if(await contextCapability('heldOrderedCustodyCloseReviewsAvailable',heldOrderedCustodyCloseReviewsAvailable))response.headers.set('X-Crest-Held-Ordered-Custody-Reviews-167','1');}}if(await contextCapability('heldCancelledCostsAvailable',heldCancelledCostsAvailable)){response.headers.set('X-Crest-Held-Cancelled-Costs-167','1');if(await contextCapability('heldDocumentDuplicatesAvailable',heldDocumentDuplicatesAvailable)){response.headers.set('X-Crest-Held-Document-Duplicates-167','1');if(await contextCapability('heldDocumentReviewsAvailable',heldDocumentReviewsAvailable))response.headers.set('X-Crest-Held-Document-Reviews-167','1');}if(await contextCapability('heldSupplierCancellationAvailable',heldSupplierCancellationAvailable)){response.headers.set('X-Crest-Held-Supplier-Cancellation-167','1');if(await contextCapability('heldSupplierExpenseCancellationAvailable',heldSupplierExpenseCancellationAvailable))response.headers.set('X-Crest-Held-Supplier-Expense-Cancellation-167','1');}}}
    if(closeWorkReviews&&await contextCapability('closeWorkReviewsAvailable',closeWorkReviewsAvailable))response.headers.set('X-Crest-Close-Work-Reviews','1');
    if(embeddedRefundFees&&await contextCapability('refundFeesAvailable',refundFeesAvailable))response.headers.set('X-Crest-Embedded-Refund-Fees','1');
    if(embeddedReceiptFees&&await contextCapability('receiptFeesAvailable',receiptFeesAvailable))response.headers.set('X-Crest-Embedded-Receipt-Fees','1');
    if((config.environment==='test'||registeredOwnerReferenceBuild(getServerBuildIdentity()))&&ownerMoney&&ownerExternalMatching&&ownerExternalEvidence&&await contextCapability('ownerExternalAliasesAvailable',ownerExternalAliasesAvailable))response.headers.set('X-Crest-Owner-External-Aliases','1');
    if(custodyIntervalRuntime&&await contextCapability('custodyIntervalReviewsAvailable',custodyIntervalReviewsAvailable))response.headers.set('X-Crest-Custody-Interval-Reviews','1');
    if((config.environment==='test'||registeredCustodyHistoryBuild(getServerBuildIdentity()))&&custodyIntervalRuntime&&await contextCapability('custodyReviewHistoryAvailable',custodyReviewHistoryAvailable))response.headers.set('X-Crest-Custody-Review-History','1');
    if(custodyReceiptRuntime&&await contextCapability('custodyReceiptsAvailable',custodyReceiptsAvailable))response.headers.set('X-Crest-Custody-Receipts','1');
    if(custodyReceiptRuntime&&embeddedReceiptFees&&await contextCapability('custodyReceiptFeesAvailable',custodyReceiptFeesAvailable))response.headers.set('X-Crest-Custody-Receipt-Fees','1');
    if(embeddedTransferFees&&await contextCapability('transferFeesAvailable',transferFeesAvailable))response.headers.set('X-Crest-Embedded-Transfer-Fees','1');
    if(moneyAccountFees&&await contextCapability('moneyAccountFeesAvailable',moneyAccountFeesAvailable))response.headers.set('X-Crest-Money-Account-Fees','1');
    if(ownerFundedFees&&await contextCapability('ownerFundedFeesAvailable',ownerFundedFeesAvailable))response.headers.set('X-Crest-Owner-Funded-Fees','1');
    if(feeOriginalCurrentRead&&await contextCapability('feeOriginalCurrentAvailable',feeOriginalCurrentAvailable))response.headers.set('X-Crest-Fee-Original-Current-Read','1');
    if(ownerExternalMatching&&await contextCapability('ownerExternalMatchAvailable',ownerExternalMatchAvailable))response.headers.set('X-Crest-Owner-External-Matching','1');
    if(ownerExternalEvidence&&await contextCapability('ownerExternalEvidenceAvailable',ownerExternalEvidenceAvailable))response.headers.set('X-Crest-Owner-External-Evidence','1');
    if(ownerMoneyReports&&await contextCapability('canReadOwnerMoneyReports',canReadOwnerMoneyReports))response.headers.set('X-Crest-Owner-Money-Reports','1');
    if(feeReports&&await contextCapability('feeReportsAvailable',feeReportsAvailable))response.headers.set('X-Crest-Fee-Reports','1');
    if(openingTransferSettlements&&await contextCapability('openingTransferControlsAvailable',openingTransferControlsAvailable))response.headers.set('X-Crest-Opening-Transfer-Settlements','1');
    if(ownerMoney&&await contextCapability('ownerMoneyAvailable',ownerMoneyAvailable)){response.headers.set('X-Crest-Owner-Money','1');if(ownerActualReturns&&await contextCapability('ownerActualReturnsAvailable',ownerActualReturnsAvailable))response.headers.set('X-Crest-Owner-Actual-Returns','1');if(await contextCapability('ownerReturnReversalsAvailable',ownerReturnReversalsAvailable))response.headers.set('X-Crest-Owner-Return-Reversals','1');if(await contextCapability('ownerFundingEditsAvailable',ownerFundingEditsAvailable))response.headers.set('X-Crest-Owner-Funding-Edits','1');if(await contextCapability('ownerCapitalReturnsAvailable',ownerCapitalReturnsAvailable))response.headers.set('X-Crest-Owner-Capital-Returns','1');if(await contextCapability('ownerRepaymentsAvailable',ownerRepaymentsAvailable))response.headers.set('X-Crest-Owner-Repayments','1');}
    if(businessTransfers&&await contextCapability('businessTransferControlsAvailable',businessTransferControlsAvailable)){response.headers.set('X-Crest-Business-Transfers','1');if(await contextCapability('transferTransitControlAvailable',transferTransitControlAvailable))response.headers.set('X-Crest-Transfer-Transit-Control','1');}
    if(periodCloseControls&&await contextCapability('periodCloseControlsAvailable',query=>periodCloseControlsAvailable(query,feeReports)))response.headers.set('X-Crest-Period-Close-Controls','1');
    },signal);
    if(openingJournalCommands)response.headers.set('X-Crest-Opening-Journal-Commands','1');
    if(openingPayables)response.headers.set('X-Crest-Opening-Payables','1');
    if(invoicePreparation)response.headers.set('X-Crest-Invoice-Preparation','1');
    if(invoiceDrafts)response.headers.set('X-Crest-Invoice-Drafts','1');
    if(invoiceIssueTaxReview)response.headers.set('X-Crest-Invoice-Issue-Tax-Review','1');
    if(invoiceIssue)response.headers.set('X-Crest-Invoice-Issue','1');
    if(invoiceOutstanding)response.headers.set('X-Crest-Invoice-Outstanding','1');
    if(directReceipts)response.headers.set('X-Crest-Direct-Receipts','1');
    if(excessReceipts)response.headers.set('X-Crest-Excess-Receipts','1');
    if(excessReturns)response.headers.set('X-Crest-Excess-Returns','1');
    if(tipReturns)response.headers.set('X-Crest-Tip-Returns','1');
    if(collectionFailures)response.headers.set('X-Crest-Collection-Failures','1');
    if(refundTransfers)response.headers.set('X-Crest-Refund-Transfers','1');
    if(directReceiptTips)response.headers.set('X-Crest-Direct-Receipt-Tips','1');
    if(refundTransferFees)response.headers.set('X-Crest-Refund-Transfer-Fees','1');
    if(collectionFailureRecredits)response.headers.set('X-Crest-Collection-Failure-Recredits','1');
    if(collectionFailureGroupedRecredits)response.headers.set('X-Crest-Collection-Failure-Grouped-Recredits','1');
    if(collectionFailureTipReinstatements)response.headers.set('X-Crest-Collection-Failure-Tip-Reinstatements','1');
    if(paymentCorrections)response.headers.set('X-Crest-Payment-Corrections','1');
    if(fundApplications)response.headers.set('X-Crest-Fund-Applications','1');
    if(heldTips)response.headers.set('X-Crest-Held-Tips','1');
    if(invoiceCredits)response.headers.set('X-Crest-Invoice-Credits','1');
    if(paidInvoiceCredits)response.headers.set('X-Crest-Paid-Invoice-Credits','1');
    if(serviceRefunds)response.headers.set('X-Crest-Service-Refunds','1');
    if(receivableAging)response.headers.set('X-Crest-Receivable-Aging','1');
    if(customerFundsReport)response.headers.set('X-Crest-Customer-Funds-Report','1');
    if(sameDayExpenses)response.headers.set('X-Crest-Same-Day-Expenses','1');
    if(trialBalance||supplierPayablePosting)response.headers.set('X-Crest-Trial-Balance','1');

    return response;
   }
   credentialHash=sessionCredentialHash(cookie);
   const verified=await sessions.verify(cookie,signal,'background',route.startsWith('earlier-payments-')||route==='physical-money-read'||route==='expense-post-funding'||route==='owner-review'||route==='owner-review-save'||scan||route==='report-download-access'||route.startsWith('unclassified-')||route.startsWith('owner-external-match-')||route.startsWith('owner-external-evidence-')||route.startsWith('owner-money-actual-return-')||route.startsWith('owner-money-return-reversal-')||route.startsWith('owner-money-funding-edit-')||route.startsWith('owner-money-capital-return-')||route.startsWith('owner-money-repayment-')||route.startsWith('opening-journal-')||route.startsWith('period-close-')||route.startsWith('opening-transfer-'));
   check(!signal.aborted&&sessionId===verified.sessionId);
   const args=[credentialHash,sessionId,verified.actorId,verified.provider.issuer,verified.provider.subject,
    verified.provider.sessionId,new Date(verified.provider.expiresAt),businessId];

   if(route==='customer-statement'){
    const filter=parseStatementRequest(input);
    const data=await reportTransaction(async query=>{
     const edition=await ownerActivityEdition(query);
     if(edition!==180&&edition!==181&&edition!==182&&edition!==183&&edition!==184)return null;
     return query(`SELECT crest_commands.read_owner_statement180(
       $1,$2,$3,$4,$5,$6,$7,$8,$9::text,$10::uuid,$11::text,$12::uuid,$13::integer,$14::text
     ) AS result`,[...args,...statementFields.map(key=>filter[key])]);
    },signal);
    if(data===null)return financeAccountFailure(404);
    try{return privateJsonResponse(parseCustomerStatement(data,businessId,filter));}
    catch(error){
     if(error instanceof ActivityChanged)return privateJsonResponse({changed:true},409);
     throw error;
    }
   }
   if(route==='owner-review'){
    const filter=parseReviewFilter(input);
    const page=await database.commandTransaction(async query=>{
     if(!await ownerActivityAvailable(query))return null;
     const raw=await query('SELECT crest_commands.read_owner_review177($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) AS result',
       [...args,JSON.stringify(filter)]);
     return parseReviewPage(raw,businessId,filter);
    },signal);
    return page===null?financeAccountFailure(404):privateJsonResponse(page);
   }
   if(route==='owner-review-save'){
    const save=parseReviewSave(input);
    const current=(await context(cookie,businessId,signal)).forServer();
    if(current.writeState!=='ready')return privateJsonResponse({state:'recovery_paused'},409);
    check(current.recoveryEpoch===save.reviewEpoch);
    const outcome=await database.commandTransaction(async query=>{
     if(!await ownerActivityAvailable(query))return null;
     submitted=true;
     const raw=await query('SELECT crest_commands.save_owner_review177($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid,$10::uuid,$11::jsonb) AS result',
       [...args,save.reviewEpoch,save.operationId,JSON.stringify(save.body)]);
     const result=parseReviewResult(raw,businessId,save);
     if(result.state==='committed')check(result.receipt.actorId===verified.actorId);
     return result;
    },signal);
    return outcome===null?financeAccountFailure(404):privateJsonResponse(outcome,outcome.state==='conflict'?409:200);
   }
   if(route==='owner-activity'||route==='owner-batch'||route==='owner-today'){
    const bulk=route==='owner-batch';
    const filter=route==='owner-today'?'today':parseActivityRequest(input);
    const params=filter==='today'?[null,null,null,null,null,0,null]:activityFields.map(key=>filter[key]);
    const report=await reportTransaction(async query=>{
     if(!await ownerActivityAvailable(query))return null;
     return query(`SELECT crest_commands.read_owner_activity177(
       $1,$2,$3,$4,$5,$6,$7,$8,$9::date,$10::date,$11::text,$12::text,$13::text,$14::integer,$15::text,$16::boolean
    ) AS result`,[...args,...params,bulk]);
    },signal);
    if(report===null)return financeAccountFailure(404);
    try{return privateJsonResponse(parseActivityReport(report,businessId,filter,bulk));}
    catch(error){
     if(error instanceof ActivityChanged)return privateJsonResponse({changed:true},409);
     throw error;
    }
   }
   if(route==='report-download-access'){
    if(!await database.commandTransaction(async query=>
      (syntheticReportPdfDownloads||await ownerActivityAvailable(query))&&await reportDownloadAccessAvailable(query),signal))return financeAccountFailure(404);
    const current=(await context(cookie,businessId,signal)).forServer();check(current.writeState==='ready'&&customerUuid(current.recoveryEpoch));
    const result=await database.commandTransaction(query=>recordReportDownloadAccess(query,args,businessId,current.recoveryEpoch!,input.metadata),signal);
    return privateJsonResponse(result);
   }

   if(route==='physical-money-read'){
    const scope=registerQuery(input.payload);
    const current=(await context(cookie,businessId,signal)).forServer();
    if(current.writeState!=='ready')return privateJsonResponse({state:'recovery_paused'},409);
    const epoch=current.recoveryEpoch;
    check(customerUuid(epoch)&&input.reviewEpoch===epoch);
    const result=await database.commandTransaction(async query=>{
     if(!await reviewedBooksAvailable(query,true))return null;
     const data=await query(
      'SELECT crest_commands.read_physical_money182($1,$2,$3,$4,$5,$6,$7,$8,$9::uuid,$10::jsonb) AS result',
      [...args,epoch,JSON.stringify(scope)]);
     const page=parsePhysicalRegister(data,businessId,epoch,scope);
     return {schemaVersion:1,businessId,recoveryEpoch:epoch,...page};
    },signal);
    if(result===null)return financeAccountFailure(404);
    check(Buffer.byteLength(JSON.stringify(result))<=1048576);
    return privateJsonResponse(result);
   }
   if(route==='reviewed-books-read'||route==='reviewed-books-save'||route==='reviewed-books-retire'
     ||route==='earlier-payments-read'||route==='earlier-payments-save'||route==='earlier-payments-retire'){
    const current=(await context(cookie,businessId,signal)).forServer();
    if(current.writeState!=='ready')return privateJsonResponse({state:'recovery_paused'},409);
    const epoch=current.recoveryEpoch;
    check(customerUuid(epoch)&&input.reviewEpoch===epoch);
    const result=await database.commandTransaction(async query=>{
     if(route==='earlier-payments-read'||route==='earlier-payments-save'||route==='earlier-payments-retire'){
      if(!await reviewedBooksAvailable(query,true,true))return null;
      return dispatchLegacy(route,query,args,businessId,epoch,input,()=>{submitted=true;});
     }
     if(!await reviewedBooksAvailable(query))return null;
     return dispatchBook(route,query,args,businessId,epoch,input,()=>{submitted=true;});
    },signal);
    if(result===null)return financeAccountFailure(404);
    check(Buffer.byteLength(JSON.stringify(result))<=1048576);
    return privateJsonResponse(result,'state' in result&&result.state==='conflict'?409:200);
   }
   if(route==='unclassified-incoming-read'||route==='unclassified-incoming-save'||route==='unclassified-incoming-retire'){
    if(!unclassifiedReportsRuntime)return financeAccountFailure(404);
    const current=(await context(cookie,businessId,signal)).forServer();
    if(current.writeState!=='ready')return privateJsonResponse({state:'recovery_paused'},409);
    const epoch=current.recoveryEpoch;
    check(customerUuid(epoch)&&input.reviewEpoch===epoch);
    const result=await database.commandTransaction(async query=>{
     if(!await clearingAvailable(query))return null;
     return dispatchClearing(route,query,args,businessId,epoch,input,()=>{submitted=true;});
    },signal);
    if(result===null)return financeAccountFailure(404);
    check(Buffer.byteLength(JSON.stringify(result))<=1048576);
    return privateJsonResponse(result,'state' in result&&result.state==='conflict'?409:200);
   }
   if(route.startsWith('unclassified-')){
    if(!await database.commandTransaction(unclassifiedOutflowsAvailable,signal))return financeAccountFailure(404);
    if((route.startsWith('unclassified-resolution-reference-')||route.startsWith('unclassified-capital-recognition-reference-'))&&!await database.commandTransaction(unclassifiedResolutionReferencesAvailable,signal))return financeAccountFailure(404);
    if(route==='unclassified-resolution-source'&&!await database.commandTransaction(unclassifiedResolutionSourcesAvailable,signal))return financeAccountFailure(404);
    if(route==='unclassified-outflow-directory')return privateJsonResponse(await database.commandTransaction(query=>readUnclassifiedOutflowDirectory(query,args,businessId,input.afterItem),signal));
    if(route==='unclassified-outflow-options'){
     const current=(await context(cookie,businessId,signal)).forServer();
     return privateJsonResponse({businessId,ownerActorId:verified.actorId,recoveryEpoch:current.recoveryEpoch,writeState:current.writeState});
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch;
    const writes=route.endsWith('-save')||route.endsWith('-retire');
    if(writes||route==='unclassified-outflow-review'){
     const current=(await context(cookie,businessId,signal)).forServer();
     if(current.writeState!=='ready')return privateJsonResponse({state:'recovery_paused'},409);
     check(current.recoveryEpoch===epoch);
    }
    const result=await database.commandTransaction(query=>dispatchUnclassifiedOutflow(route,query,args,businessId,epoch,input,()=>{submitted=true;}),signal);
    check(Buffer.byteLength(JSON.stringify(result))<=8388608);
    return privateJsonResponse(result,'state' in result&&result.state==='conflict'?409:200);
   }

   if(route.startsWith('owner-external-match-')){
    if(!await database.commandTransaction(ownerExternalMatchAvailable,signal))return financeAccountFailure(404);
    if(route==='owner-external-match-workspace')return privateJsonResponse(await database.commandTransaction(query=>readOwnerExternalMatchWorkspace(query,args,businessId,input),signal));
    if(route==='owner-external-match-history')return privateJsonResponse(await database.commandTransaction(query=>readOwnerExternalMatchHistory(query,args,businessId,input),signal));
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch;
    if(route==='owner-external-match-lookup')return privateJsonResponse(await database.commandTransaction(query=>recoverOwnerExternalMatch(query,args,businessId,epoch,input.reference),signal));
    const current=(await context(cookie,businessId,signal)).forServer();
    check(route==='owner-external-match-retire'&&current.writeState!=='ready'||current.recoveryEpoch===epoch&&(route==='owner-external-match-retire'||current.writeState==='ready'));
    const save=route==='owner-external-match-save'?parseOwnerExternalMatchSave(input.save):null,release=route==='owner-external-match-release'?parseOwnerExternalMatchRelease(input.release):null;
    if(save)check(save.reference.recoveryEpoch===epoch);if(release)check(release.reference.recoveryEpoch===epoch);
    if(!save&&!release){check(route==='owner-external-match-retire'&&financeAccountReviewReason(input.reason));parseOwnerExternalMatchReference(input.reference);}
    const result=await database.commandTransaction(async query=>{
     if(save){submitted=true;return saveOwnerExternalMatch(query,args,businessId,epoch,save);}
     if(release){submitted=true;return releaseOwnerExternalMatch(query,args,businessId,epoch,release);}
     const original=await recoverOwnerExternalMatch(query,args,businessId,epoch,input.reference);
     if(original.state==='committed'||original.state==='retired')return original;
     if(current.writeState!=='ready')return {state:'recovery_paused' as const};
     submitted=true;return recoverOwnerExternalMatch(query,args,businessId,epoch,input.reference,input.reason as string);
    },signal);
    if(result.state==='recovery_paused')return privateJsonResponse({error:'OWNER_EXTERNAL_MATCH_RECOVERY_PAUSED'},409);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('owner-external-evidence-')){
    if(!await database.commandTransaction(ownerExternalEvidenceAvailable,signal))return financeAccountFailure(404);
    if(route==='owner-external-evidence-directory')return privateJsonResponse(await database.commandTransaction(query=>readOwnerExternalEvidenceDirectory(query,args,businessId,input),signal));
    if(route==='owner-external-evidence-history')return privateJsonResponse(await database.commandTransaction(query=>readOwnerExternalEvidenceHistory(query,args,businessId,input),signal));
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch;
    if(route==='owner-external-evidence-lookup'){
     const reference=parseOwnerExternalEvidenceReference(input.reference);
     return privateJsonResponse(await database.commandTransaction(query=>lookupOwnerExternalEvidence(query,args,businessId,epoch,reference),signal));
    }
    const current=(await context(cookie,businessId,signal)).forServer();
    check(route==='owner-external-evidence-retire'&&current.writeState!=='ready'||current.recoveryEpoch===epoch&&(route!=='owner-external-evidence-save'||current.writeState==='ready'));
    // Validate before submission. Once a write is sent, transport/commit failures
    // remain unknown and must be resolved using the original four references.
    const save=route==='owner-external-evidence-save'?parseOwnerExternalEvidenceSave(input.save):null;
    if(save)check(save.reference.recoveryEpoch===epoch);
    const reference=save?.reference??parseOwnerExternalEvidenceReference(input.reference);
    if(!save)check(route==='owner-external-evidence-retire'&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     if(save){submitted=true;return saveOwnerExternalEvidence(query,args,businessId,epoch,save);}
     const original=await lookupOwnerExternalEvidence(query,args,businessId,epoch,reference);
     if(original.state==='committed'||original.state==='retired')return original;
     if(current.writeState!=='ready')return {state:'recovery_paused' as const};
     submitted=true;return retireOwnerExternalEvidence(query,args,businessId,epoch,reference,input.reason as string);
    },signal);
    if(result.state==='recovery_paused')return privateJsonResponse({error:'OWNER_EXTERNAL_EVIDENCE_RECOVERY_PAUSED'},409);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('owner-money-funding-edit-')){
    if(!await database.commandTransaction(ownerMoneyAvailable,signal)||!await database.commandTransaction(ownerFundingEditsAvailable,signal))return financeAccountFailure(404);
    if(route==='owner-money-funding-edit-lookup'){
     const reference=parseOwnerFundingEditReference(input.reference);check(input.reviewEpoch===reference.reference.recoveryEpoch);
     const result=await database.commandTransaction(query=>recoverOwnerFundingEdit(query,args,businessId,reference.reference.recoveryEpoch,reference),signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();
    // Paused contexts withhold a usable write epoch. Original lookup may still
    // return an existing outcome; the transaction below refuses a new retirement.
    check(route==='owner-money-funding-edit-retire'&&current.writeState!=='ready'||current.recoveryEpoch===epoch&&(route!=='owner-money-funding-edit-save'||current.writeState==='ready'));
    const result=await database.commandTransaction(async query=>{
     if(route==='owner-money-funding-edit-retire'){const original=await recoverOwnerFundingEdit(query,args,businessId,epoch,input.reference);if(original.state==='committed'||original.state==='retired')return original;if(current.writeState!=='ready')return {state:'recovery_paused' as const};check(typeof input.reason==='string');submitted=true;return recoverOwnerFundingEdit(query,args,businessId,epoch,input.reference,input.reason);}
     check(route==='owner-money-funding-edit-save');const prepared=parseOwnerFundingEdit(input.save),setup=await readOwnerMoneyActionOptions(query,args,businessId,prepared.save.actualOn);
     if(setup.period?.state!=='open'||(prepared.direction==='contribution_to_obligation'?setup.payableMappingId!==prepared.save.payableMappingId:prepared.save.contributionMappingId!==null&&setup.contributionMappingId!==prepared.save.contributionMappingId))return {state:'setup_required' as const};
     submitted=true;return saveOwnerFundingEdit(query,args,businessId,epoch,prepared);
    },signal);if(result.state==='recovery_paused')return privateJsonResponse({error:'OWNER_MONEY_RECOVERY_PAUSED'},409);if(result.state==='setup_required')return privateJsonResponse({error:'OWNER_FUNDING_EDIT_SETUP_REQUIRED'},409);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('owner-money-actual-return-')){
    if(!ownerActualReturns||!await database.commandTransaction(ownerMoneyAvailable,signal)||!await database.commandTransaction(ownerActualReturnsAvailable,signal))return financeAccountFailure(404);
    if(route==='owner-money-actual-return-lookup'){
     const reference=parseOwnerActualReturnReference(input.reference);check(input.reviewEpoch===reference.recoveryEpoch);
     const result=await database.commandTransaction(query=>recoverOwnerActualReturn(query,args,businessId,reference.recoveryEpoch,reference),signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();
    // Paused contexts withhold a usable write epoch. Original lookup may still
    // return an existing outcome; the transaction below refuses a new retirement.
    check(route==='owner-money-actual-return-retire'&&current.writeState!=='ready'||current.recoveryEpoch===epoch&&(route!=='owner-money-actual-return-save'||current.writeState==='ready'));
    const result=await database.commandTransaction(async query=>{
     if(route==='owner-money-actual-return-retire'){const original=await recoverOwnerActualReturn(query,args,businessId,epoch,input.reference);if(original.state==='committed'||original.state==='retired')return original;if(current.writeState!=='ready')return {state:'recovery_paused' as const};check(typeof input.reason==='string');submitted=true;return recoverOwnerActualReturn(query,args,businessId,epoch,input.reference,input.reason);}
     check(route==='owner-money-actual-return-save');submitted=true;return saveOwnerActualReturn(query,args,businessId,epoch,input.save);
    },signal);if(result.state==='recovery_paused')return privateJsonResponse({error:'OWNER_MONEY_RECOVERY_PAUSED'},409);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('owner-money-return-reversal-')){
    if(!await database.commandTransaction(ownerMoneyAvailable,signal)||!await database.commandTransaction(ownerReturnReversalsAvailable,signal))return financeAccountFailure(404);
    if(route==='owner-money-return-reversal-review'){const result=await database.commandTransaction(query=>readOwnerReturnReview(query,args,businessId,input.settlementId,input.actualOn),signal);return privateJsonResponse(result);}
    if(route==='owner-money-return-reversal-lookup'){
     const reference=parseOwnerCapitalReturnReversalReference(input.reference);check(input.reviewEpoch===reference.recoveryEpoch);
     const result=await database.commandTransaction(query=>recoverOwnerCapitalReturnReversal(query,args,businessId,reference.recoveryEpoch,reference),signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();
    // Paused contexts withhold a usable write epoch. Original lookup may still
    // return an existing outcome; the transaction below refuses a new retirement.
    check(route==='owner-money-return-reversal-retire'&&current.writeState!=='ready'||current.recoveryEpoch===epoch&&(route!=='owner-money-return-reversal-save'||current.writeState==='ready'));
    const result=await database.commandTransaction(async query=>{
     if(route==='owner-money-return-reversal-retire'){const original=await recoverOwnerCapitalReturnReversal(query,args,businessId,epoch,input.reference);if(original.state==='committed'||original.state==='retired')return original;if(current.writeState!=='ready')return {state:'recovery_paused' as const};check(typeof input.reason==='string');submitted=true;return recoverOwnerCapitalReturnReversal(query,args,businessId,epoch,input.reference,input.reason);}
     check(route==='owner-money-return-reversal-save');submitted=true;return saveOwnerCapitalReturnReversal(query,args,businessId,epoch,input.save);
    },signal);if(result.state==='recovery_paused')return privateJsonResponse({error:'OWNER_MONEY_RECOVERY_PAUSED'},409);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('owner-money-capital-return-')){
    if(!await database.commandTransaction(ownerMoneyAvailable,signal)||!await database.commandTransaction(ownerCapitalReturnsAvailable,signal))return financeAccountFailure(404);
    if(route==='owner-money-capital-return-lookup'){
     const reference=parseOwnerCapitalReturnReference(input.reference);check(input.reviewEpoch===reference.recoveryEpoch);
     const result=await database.commandTransaction(query=>recoverOwnerCapitalReturn(query,args,businessId,reference.recoveryEpoch,reference),signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();
    // Paused contexts withhold a usable write epoch. Original lookup may still
    // return an existing outcome; the transaction below refuses a new retirement.
    check(route==='owner-money-capital-return-retire'&&current.writeState!=='ready'||current.recoveryEpoch===epoch&&(route!=='owner-money-capital-return-save'||current.writeState==='ready'));
    const result=await database.commandTransaction(async query=>{
     if(route==='owner-money-capital-return-retire'){const original=await recoverOwnerCapitalReturn(query,args,businessId,epoch,input.reference);if(original.state==='committed'||original.state==='retired')return original;if(current.writeState!=='ready')return {state:'recovery_paused' as const};check(typeof input.reason==='string');submitted=true;return recoverOwnerCapitalReturn(query,args,businessId,epoch,input.reference,input.reason);}
     check(route==='owner-money-capital-return-save');const prepared=parseOwnerCapitalReturnInput(input.save),setup=await readOwnerMoneyActionOptions(query,args,businessId,prepared.actualOn);
     if(!setup.contributionMappingId||setup.period?.state!=='open')return {state:'setup_required' as const};
     submitted=true;return saveOwnerCapitalReturn(query,args,businessId,epoch,prepared);
    },signal);if(result.state==='recovery_paused')return privateJsonResponse({error:'OWNER_MONEY_RECOVERY_PAUSED'},409);if(result.state==='setup_required')return privateJsonResponse({error:'OWNER_CAPITAL_RETURN_SETUP_REQUIRED'},409);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('owner-money-repayment-')){
    if(!await database.commandTransaction(ownerMoneyAvailable,signal)||!await database.commandTransaction(ownerRepaymentsAvailable,signal))return financeAccountFailure(404);
    if(route==='owner-money-repayment-lookup'){
     const reference=parseOwnerRepaymentReference(input.reference);check(input.reviewEpoch===reference.recoveryEpoch);
     const result=await database.commandTransaction(query=>recoverOwnerRepayment(query,args,businessId,reference.recoveryEpoch,reference),signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();
    // Paused contexts withhold a usable write epoch. Original lookup may still
    // return an existing outcome; the transaction below refuses a new retirement.
    check(route==='owner-money-repayment-retire'&&current.writeState!=='ready'||current.recoveryEpoch===epoch&&(route!=='owner-money-repayment-save'||current.writeState==='ready'));
    const result=await database.commandTransaction(async query=>{
     if(route==='owner-money-repayment-retire'){const original=await recoverOwnerRepayment(query,args,businessId,epoch,input.reference);if(original.state==='committed'||original.state==='retired')return original;if(current.writeState!=='ready')return {state:'recovery_paused' as const};check(typeof input.reason==='string');submitted=true;return recoverOwnerRepayment(query,args,businessId,epoch,input.reference,input.reason);}
     check(route==='owner-money-repayment-save');const prepared=parseOwnerRepaymentInput(input.save),setup=await readOwnerMoneyActionOptions(query,args,businessId,prepared.actualOn);
     if(!setup.payableMappingId||setup.period?.state!=='open')return {state:'setup_required' as const};
     submitted=true;return saveOwnerRepayment(query,args,businessId,epoch,prepared);
    },signal);if(result.state==='recovery_paused')return privateJsonResponse({error:'OWNER_MONEY_RECOVERY_PAUSED'},409);if(result.state==='setup_required')return privateJsonResponse({error:'OWNER_REPAYMENT_SETUP_REQUIRED'},409);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(['owner-money-directory','owner-money-history','owner-money-options'].includes(route)){
    if(!await database.commandTransaction(ownerMoneyAvailable,signal))return financeAccountFailure(404);
    const result=await database.commandTransaction<object>(query=>route==='owner-money-history'?(ownerActualReturns?readOwnerActualReturnHistory:readOwnerMoneyHistory)(query,args,businessId,input):route==='owner-money-options'?readOwnerMoneyActionOptions(query,args,businessId,input.actualOn):(ownerActualReturns?readOwnerActualReturnDirectory:readOwnerMoneyDirectory)(query,args,businessId,input),signal);
    return privateJsonResponse(result);
   }
   if(route.startsWith('opening-transfer-')){
    if(embeddedTransferFees&&!await database.commandTransaction(transferFeesAvailable,signal))return financeAccountFailure(404);
    if(!await database.commandTransaction(openingTransferControlsAvailable,signal))return financeAccountFailure(404);
    if(route==='opening-transfer-options'||route==='opening-transfer-lots'||route==='opening-transfer-history'){
     const result=await database.commandTransaction<object>(query=>{
      if(route==='opening-transfer-options')return embeddedTransferFees?readTransferFeeOptions(query,args,businessId,input.actualOn):readOpeningTransferOptions(query,args,businessId,input.actualOn);
      if(route==='opening-transfer-lots')return readOpeningTransferLots(query,args,businessId,input.status,input.afterSequence);
      return readOpeningTransferHistory(query,args,businessId,input.componentId,input.afterSequence);
     },signal);check(Buffer.byteLength(JSON.stringify(result))<=16777216);return privateJsonResponse(result);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();
    check(current.recoveryEpoch===epoch&&(route==='opening-transfer-retire'||current.writeState==='ready'));
    const result=await database.commandTransaction(async query=>{
     if(route==='opening-transfer-lookup')return recoverOpeningTransfer(query,args,businessId,epoch,input.operation);
     submitted=true;
     if(route==='opening-transfer-fee-save')return saveOpeningTransferWithFeeIdentity(query,args,businessId,epoch,input.save);
     if(route==='opening-transfer-save')return saveOpeningTransfer(query,args,businessId,epoch,input.save);
     check(route==='opening-transfer-retire');return retireOpeningTransfer(query,args,businessId,epoch,input.operation,input.reason);
    },signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('supplier-cancellation-')){
    if(!await database.commandTransaction(heldSupplierCancellationAvailable,signal))return financeAccountFailure(404);
    if(route==='supplier-cancellation-states'){check(Array.isArray(input.billIds)&&input.billIds.length>=1&&input.billIds.length<=8&&input.billIds.every(customerUuid)&&new Set(input.billIds).size===input.billIds.length);const ids=[...input.billIds] as string[],result=await database.commandTransaction(query=>query('SELECT crest_commands.read_fictional_supplier_draft_cancellation_states('+authority+',$9::uuid[]) AS result',[...args,ids]),signal);const states=parseSupplierCancellationStates(result,businessId,ids);return privateJsonResponse({schemaVersion:1,businessId,states});}
    if(route==='supplier-cancellation-lookup'){const reference=parseSupplierCancellationReference(input.reference);return privateJsonResponse(await database.commandTransaction(query=>recoverSupplierCancellation(query,args,businessId,reference),signal));}
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&current.writeState==='ready');
    const save=route==='supplier-cancellation-save'?parseSupplierCancellationInput(input.save):null,reference=route==='supplier-cancellation-retire'?parseSupplierCancellationReference(input.reference):null;check(save?save.reference.recoveryEpoch===epoch:reference!==null&&typeof input.reason==='string'&&financeAccountReviewReason(input.reason));
    if(save&&'retainedExpenseId'in save&&!await database.commandTransaction(heldSupplierExpenseCancellationAvailable,signal))return financeAccountFailure(404);
    const result=await database.commandTransaction(async query=>{submitted=true;return save?saveSupplierCancellation(query,args,businessId,epoch,save):retireSupplierCancellation(query,args,businessId,epoch,reference,input.reason as string);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('period-close-document-review-')){
    if(!await database.commandTransaction(heldDocumentReviewsAvailable,signal))return financeAccountFailure(404);
    if(route==='period-close-document-review-lookup'){const reference=parseDocumentDuplicateReviewReference(input.reference);const result=await database.commandTransaction(query=>recoverDocumentDuplicateReview(query,args,businessId,reference),signal);return privateJsonResponse(result);}
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&current.writeState==='ready');
    const reference=route==='period-close-document-review-retire'?parseDocumentDuplicateReviewReference(input.reference):null,save=route==='period-close-document-review-save'?parseDocumentDuplicateReviewSave(input.save):null;
    check(save?save.reference.recoveryEpoch===epoch:reference!==null&&typeof input.reason==='string'&&financeAccountReviewReason(input.reason));
    const result=await closeTransaction(async query=>{submitted=true;return save?saveDocumentDuplicateReview(query,args,businessId,epoch,save):retireDocumentDuplicateReview(query,args,businessId,epoch,reference,input.reason as string);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('period-close-duplicate-review-')){
    if(!await database.commandTransaction(heldDuplicateReviewsAvailable,signal))return financeAccountFailure(404);
    if(route==='period-close-duplicate-review-lookup'){const reference=parseDuplicateReviewReference(input.reference);const result=await database.commandTransaction(query=>recoverDuplicateReview(query,args,businessId,reference),signal);return privateJsonResponse(result);}
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&current.writeState==='ready');
    const reference=route==='period-close-duplicate-review-retire'?parseDuplicateReviewReference(input.reference):null,save=route==='period-close-duplicate-review-save'?parseDuplicateReviewSave(input.save):null;
    check(save?save.reference.recoveryEpoch===epoch:reference!==null&&typeof input.reason==='string'&&financeAccountReviewReason(input.reason));
    const result=await closeTransaction(async query=>{submitted=true;return save?saveDuplicateReview(query,args,businessId,epoch,save):retireDuplicateReview(query,args,businessId,epoch,reference,input.reason as string);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('close-work-review-')){
    if(!await database.commandTransaction(closeWorkReviewsAvailable,signal))return financeAccountFailure(404);
    if(route==='close-work-review-history'){const scope=parseCloseWorkReviewScope({periodId:input.periodId,periodGeneration:input.periodGeneration,itemKind:input.itemKind,itemId:input.itemId});check(input.beforeSequence===null||customerVersion(input.beforeSequence));check(input.latestSequence===null||customerVersion(input.latestSequence,true));const value=await closeTransaction(async query=>readCloseWorkReviewHistory(query,args,businessId,scope,input.beforeSequence as string|null,input.latestSequence as string|null,ownerReportMode,heldDuplicateReviews167&&ownerReportMode==='actualReturn'&&await heldOwnerCloseBalancesAvailable(query)),signal);check(Buffer.byteLength(JSON.stringify(value))<=2097152);return privateJsonResponse(value);}
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&(route!=='close-work-review-save'||current.writeState==='ready'));
    const result=await closeTransaction(async query=>{if(route==='close-work-review-lookup')return recoverCloseWorkReview(query,args,businessId,epoch,input.operation);submitted=true;if(route==='close-work-review-save')return saveCloseWorkReview(query,args,businessId,epoch,input.save,ownerReportMode,heldDuplicateReviews167&&ownerReportMode==='actualReturn'&&await heldOwnerCloseBalancesAvailable(query));check(route==='close-work-review-retire'&&typeof input.reason==='string');return recoverCloseWorkReview(query,args,businessId,epoch,input.operation,input.reason);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('fee-attribution-')){
    if(!await database.commandTransaction(feeAttributionAvailable,signal))return financeAccountFailure(404);
    if(route==='fee-attribution-directory'||route==='fee-attribution-history'){
     const result=await database.commandTransaction<object>(query=>route==='fee-attribution-directory'?readFeeReviewDirectory(query,args,businessId,input.filter,input.cursor):readFeeReferenceHistory(query,args,businessId,input.journalLineId,input.beforeRemaining),signal);check(Buffer.byteLength(JSON.stringify(result))<=4194304);return privateJsonResponse(result);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&(route==='fee-attribution-retire'||current.writeState==='ready'));
    const result=await database.commandTransaction(async query=>{if(route==='fee-attribution-lookup')return recoverFeeAttribution(query,args,businessId,epoch,input.operation);submitted=true;if(route==='fee-attribution-save')return saveFeeAttribution(query,args,businessId,epoch,input.save);check(route==='fee-attribution-retire'&&typeof input.reason==='string');return recoverFeeAttribution(query,args,businessId,epoch,input.operation,input.reason);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='fee-original-current'){
    if(!await database.commandTransaction(feeOriginalCurrentAvailable,signal))return financeAccountFailure(404);
    feeOriginalKind(input.fundingMode);if(input.fundingMode!=='dedicated'&&!ownerFundedFees)return financeAccountFailure(404);
    const result=await database.commandTransaction(query=>readFeeOriginalCurrent(query,args,businessId,input.fundingMode as 'dedicated'|'custody'|'mixed',input.operation),signal);
    return privateJsonResponse(result,result.outcome.state==='conflict'?409:200);
   }
   if(route.startsWith('owner-fee-')){
    if(!await database.commandTransaction(ownerFundedFeesAvailable,signal))return financeAccountFailure(404);
    check(input.fundingMode==='custody'||input.fundingMode==='mixed');check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();
    // Paused original reads carry only the saved epoch; the DB independently
    // requires that it is still current. Retirement and posting remain writes.
    check(route==='owner-fee-lookup'?(current.writeState==='paused'||current.recoveryEpoch===epoch):current.writeState==='ready'&&current.recoveryEpoch===epoch);
    const result=await database.commandTransaction(async query=>{
     const recover=input.fundingMode==='custody'?recoverOwnerCustodyFee:recoverOwnerMixedFee;
     if(route==='owner-fee-lookup')return recover(query,args,businessId,epoch,input.operation);
     submitted=true;if(route==='owner-fee-save')return (input.fundingMode==='custody'?saveOwnerCustodyFee:saveOwnerMixedFee)(query,args,businessId,epoch,input.save);
     check(route==='owner-fee-retire'&&typeof input.reason==='string');return recover(query,args,businessId,epoch,input.operation,input.reason);
    },signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('money-account-fee-')){
    if(!await database.commandTransaction(moneyAccountFeesAvailable,signal))return financeAccountFailure(404);
    if(route==='money-account-fee-options'||route==='money-account-fee-directory'){
     const result=await database.commandTransaction<object>(query=>route==='money-account-fee-options'?readMoneyAccountFeeOptions(query,args,businessId,input.actualOn):readMoneyAccountFeeDirectory(query,args,businessId,input.beforeSequence),signal);
     check(Buffer.byteLength(JSON.stringify(result))<=1048576);return privateJsonResponse(result);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(route==='money-account-fee-lookup'?(current.writeState==='paused'||current.recoveryEpoch===epoch):current.recoveryEpoch===epoch&&current.writeState==='ready');
    const result=await database.commandTransaction(async query=>{
     if(route==='money-account-fee-lookup')return recoverMoneyAccountFee(query,args,businessId,epoch,input.operation);
     submitted=true;if(route==='money-account-fee-save')return saveMoneyAccountFee(query,args,businessId,epoch,input.save);
     check(route==='money-account-fee-retire'&&typeof input.reason==='string');return recoverMoneyAccountFee(query,args,businessId,epoch,input.operation,input.reason);
    },signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('business-transfer-')){
    if(embeddedTransferFees&&!await database.commandTransaction(transferFeesAvailable,signal))return financeAccountFailure(404);
    if(!await database.commandTransaction(businessTransferControlsAvailable,signal))return financeAccountFailure(404);
    if(route==='business-transfer-transit-control'){
     if(!await database.commandTransaction(transferTransitControlAvailable,signal))return financeAccountFailure(404);check(customerDate(input.throughOn));const result=await database.commandTransaction(query=>readTransferTransitControl(query,args,businessId,input.throughOn as string),signal);return privateJsonResponse(transferTransitControlWire(result));
    }
    if(route==='business-transfer-options'||route==='business-transfer-directory'||route==='business-transfer-history'){
     const result=await database.commandTransaction<object>(query=>{
      if(route==='business-transfer-options')return embeddedTransferFees?readTransferFeeOptions(query,args,businessId,input.actualOn):readBusinessTransferOptions(query,args,businessId,input.actualOn);
      if(route==='business-transfer-directory')return readBusinessTransferDirectory(query,args,businessId,input.status,input.afterSequence);
      check(customerUuid(input.transferId));return readBusinessTransferHistory(query,args,businessId,input.transferId);
     },signal);check(Buffer.byteLength(JSON.stringify(result))<=16777216);return privateJsonResponse(result);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();
    check(current.recoveryEpoch===epoch&&(route==='business-transfer-retire'||current.writeState==='ready'));
    const result=await database.commandTransaction(async query=>{
     if(route==='business-transfer-lookup')return recoverBusinessTransfer(query,args,businessId,epoch,input.operation);
     submitted=true;
     if(route==='business-transfer-fee-save')return saveBusinessTransferWithFeeIdentity(query,args,businessId,epoch,input.save);
     if(route==='business-transfer-save')return saveBusinessTransfer(query,args,businessId,epoch,input.save);
     check(route==='business-transfer-retire');return retireBusinessTransfer(query,args,businessId,epoch,input.operation,input.reason);
    },signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('period-close-')){
    if(!await database.commandTransaction(query=>periodCloseControlsAvailable(query,feeReports),signal)||closeWorkReviews&&!await database.commandTransaction(closeWorkReviewsAvailable,signal))return financeAccountFailure(404);
    if(route==='period-close-workspace'||route==='period-close-count-history'){
     const result=await closeTransaction<object>(async query=>{
      // Test-only bounded source timing; never expose SQL, values or raw causes.
      let timedReads=0;
      const readQuery:typeof query=config.environment==='test'&&diagnostic?async(sql,values)=>{const started=Date.now();try{return await query(sql,values);}finally{const name=/^SELECT crest_commands\.([a-z0-9_]{1,100})\(/.exec(sql)?.[1];if(name&&timedReads++<64)try{diagnostic(Object.freeze({stage:'period-close-source:'+name,aborted:signal.aborted,elapsedMs:Math.max(0,Date.now()-started)}));}catch{/* Observation never changes a read. */}}}:query;
      const taxClassifications=route==='period-close-workspace'&&(heldTaxClassifications167||heldDuplicateReviews167)&&await heldTaxClassificationsAvailable(query),ownerBalances=heldDuplicateReviews167&&ownerReportMode==='actualReturn'&&await heldOwnerCloseBalancesAvailable(query),ownership=route==='period-close-workspace'&&heldDuplicateReviews167&&ownerExternalEvidence&&await heldOwnerOwnershipInventoryAvailable(query),ownerMatching=ownership&&await heldOwnerMatchingAvailable(query),custodyReviews=ownership&&custodyIntervalRuntime&&await heldCustodyCloseReviewsAvailable(query),orderedCustodyReviews=custodyReviews&&await heldOrderedCustodyCloseReviewsAvailable(query),cancelledCosts=route==='period-close-workspace'&&heldDuplicateReviews167&&await heldCancelledCostsAvailable(query),documentDuplicates=cancelledCosts&&await heldDocumentDuplicatesAvailable(query),documentReviews=documentDuplicates&&await heldDocumentReviewsAvailable(query);return route==='period-close-workspace'?readPeriodCloseOwnerWorkspace((sourceVersion===183||sourceVersion===184)&&documentReviews&&ownerBalances?periodCloseBatch(readQuery):readQuery,args,businessId,input.requestedOn,feeReports,closeWorkReviews,ownerReportMode,heldDuplicateReviews167,heldDuplicateReviews167,heldDuplicateReviews167,(heldTaxClassifications167||heldDuplicateReviews167)?{taxClassifications,...(heldDuplicateReviews167?{ownerPersonalBoundaries:ownerMatching,ownerMatching,ownerBalances,custodyReviews,orderedCustodyReviews,ownership,suspense:true,costDuplicates:true,duplicateReviews:true,cancelledCosts,documentDuplicates,documentReviews}:{})}:{}):readPeriodCloseCountOwnerHistory(query,args,businessId,input,feeReports,ownerReportMode,ownerBalances);},signal);
     check(Buffer.byteLength(JSON.stringify(result))<=16777216);return privateJsonResponse(result);
    }
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch;
    const current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&(route==='period-close-count-retire'||current.writeState==='ready'));
    const result=await closeTransaction(async query=>{
     if(route==='period-close-count-lookup')return recoverPeriodClosePhysicalCount(query,args,businessId,epoch,input.operation);
     submitted=true;
     if(route==='period-close-count-save')return savePeriodClosePhysicalCount(query,args,businessId,epoch,input.save,feeReports,ownerReportMode,heldDuplicateReviews167&&ownerReportMode==='actualReturn'&&await heldOwnerCloseBalancesAvailable(query));
     check(route==='period-close-count-retire'&&typeof input.reason==='string');return recoverPeriodClosePhysicalCount(query,args,businessId,epoch,input.operation,input.reason);
    },signal);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='opening-journal-status'){
    const result=await database.commandTransaction(query=>readOpeningJournalStatus(query,args,businessId),signal);
    return privateJsonResponse(result);
   }
   if(route==='opening-journal-workspace'||route==='opening-journal-prepare'){
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch;
    const current=(await context(cookie,businessId,signal)).forServer();check(current.writeState==='ready'&&current.recoveryEpoch===epoch);
    const preparation=route==='opening-journal-prepare'?parseOpeningJournalPrepare(input.preparation):null;
    const value=await database.commandTransaction<object>(query=>preparation?prepareOpeningJournalWorkspace(query,args,businessId,epoch,preparation):readOpeningJournalWorkspace(query,args,businessId,epoch),signal);
    check(Buffer.byteLength(JSON.stringify(value))<=3145728);return privateJsonResponse(value);
   }
   if(['opening-journal-approve','opening-journal-post','opening-journal-lookup','opening-journal-retire'].includes(route)){
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch;
    const current=(await context(cookie,businessId,signal)).forServer();
    check(current.recoveryEpoch===epoch&&(route==='opening-journal-retire'||current.writeState==='ready'));
    const result=await database.commandTransaction(async query=>{
     if(route==='opening-journal-lookup')return recoverOpeningJournal(query,args,businessId,epoch,input.operation);
     submitted=true;
     if(route==='opening-journal-approve')return approveOpeningJournal(query,args,businessId,epoch,input.approval);
     if(route==='opening-journal-post')return postOpeningJournal(query,args,businessId,epoch,input.posting);
     check(typeof input.reason==='string');return recoverOpeningJournal(query,args,businessId,epoch,input.operation,input.reason);
    },signal);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='statement-staging-csv-retire'){
    const reference=parseStatementReference(input.reference);
    const {reviewEpoch,reason}=input;
    check(customerUuid(reviewEpoch)&&financeAccountReviewReason(reason));
    const result=await database.commandTransaction(async query=>{
     check(await reviewedBooksAvailable(query,true,true,true));
     submitted=true;
     const value=await query('SELECT crest_commands.retire_statement_import184('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.statementId,reason]);
     const checked=parseStatementResult(value,businessId,reference);
     check(checked.state!=='absent');
     return {value:value as object,state:checked.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='statement-staging-csv-compare'||route==='statement-staging-csv-source'){
    const value=await database.commandTransaction(async query=>{
     if(!await reviewedBooksAvailable(query,true,true,true))return null;
     if(route==='statement-staging-csv-source'){
      check(customerUuid(input.statementId));
      const source=await query('SELECT crest_commands.read_statement_csv184('+authority+',$9::uuid) AS result',[...args,input.statementId]);
      parseCsvSource(source,businessId,input.statementId);
      return source as object;
     }
     check(customerUuid(input.channelId)&&typeof input.fileSha256==='string'&&/^[a-f0-9]{64}$/.test(input.fileSha256));
     const file=parseCsvInput(input.csv);
     const review=await query('SELECT crest_commands.review_statement_csv184('+authority+',$9::uuid,$10::text,$11::jsonb) AS result',
      [...args,input.channelId,input.fileSha256,JSON.stringify(file)]);
     return parseCsvReview(review,businessId,input.channelId,file);
    },signal);
    if(value===null)return financeAccountFailure(404);
    check(Buffer.byteLength(JSON.stringify(value))<=1048576);
    return privateJsonResponse(value);
   }
   if(route==='statement-staging-save'||route==='statement-staging-csv-save'||route==='statement-staging-lookup'){
    const reference=parseStatementReference(input.reference);
    const {operationId,recoveryEpoch,statementId}=reference;
    const original=[...args,recoveryEpoch,operationId,statementId];
    if(route==='statement-staging-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_statement_import('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',original,signal);
     const result=parseStatementResult(value,businessId,reference);
     return privateJsonResponse(value as object,result.state==='conflict'?409:200);
    }
    const mapped=route==='statement-staging-csv-save';
    const {draft,csv}=parseStagingEnvelope(input.draft,mapped);
    check(!mapped||csv!==null);
    const expected=assessStatementRows(draft,draft.rows);
    const result=await database.commandTransaction(async query=>{
     if(mapped)check(await reviewedBooksAvailable(query,true,true,true));
     submitted=true;
     const value=await query('SELECT crest_commands.stage_fictional_statement_import('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::date,$15::date,$16::bigint,$17::bigint,$18::text,$19::text,$20::text,$21::jsonb) AS result',
      [...original,draft.channelId,draft.channelVersion,draft.startsOn,draft.endsOn,draft.openingCents,draft.closingCents,
       draft.fileSha256,draft.dateConvention,draft.completenessEvidence,JSON.stringify(csv??draft.rows)]);
     const checked=parseStatementResult(value,businessId,reference);
     check(checked.state==='conflict'||checked.state==='committed'&&checked.receipt.fileSha256===draft.fileSha256
      &&checked.receipt.startsOn===draft.startsOn&&checked.receipt.endsOn===draft.endsOn
      &&checked.receipt.openingCents===draft.openingCents&&checked.receipt.closingCents===draft.closingCents
      &&checked.receipt.dateConvention===draft.dateConvention&&checked.receipt.completenessEvidence===draft.completenessEvidence
      &&checked.receipt.rowCount===draft.rows.length&&checked.receipt.signedRowsCents===String(expected.rowTotal)
      &&checked.receipt.statementDifferenceCents===String(expected.difference));
     return {value:value as object,state:checked.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='statement-match-review'){
    const {statementId,fromOn}=input;
    check(customerUuid(statementId)&&(fromOn===null||customerDate(fromOn)));
    const command=supplierPayablePosting?'read_fictional_statement_match_review_v2':'read_fictional_statement_match_review';
    const value=await database('SELECT crest_commands.'+command+'('+authority+',$9::uuid,$10::date) AS result',
     [...args,statementId,fromOn],signal);
    parseStatementMatchSnapshot(value,businessId,statementId,fromOn);
    return privateJsonResponse(value as object);
   }
   if(route==='statement-match-draft-read'){
    const {statementId,revision}=input;
    check(customerUuid(statementId)&&(revision===null||customerVersion(revision)));
    const value=await database('SELECT crest_commands.read_fictional_statement_match_draft('+authority+',$9::uuid,$10::bigint) AS result',
     [...args,statementId,revision],signal);
    parseStatementMatchDraftRead(value,businessId,statementId,revision,openingPostedReports);
    return privateJsonResponse(value as object);
   }
   if(route==='statement-match-draft-save'){
    const draft=parseStatementMatchDraftInput(input.draft,openingPostedReports);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const command=openingPostedReports?'save_fictional_statement_match_draft_v2':'save_fictional_statement_match_draft';
     const value=await query('SELECT crest_commands.'+command+'('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::jsonb,$14::text,$15::date) AS result',
      [...args,draft.recoveryEpoch,draft.operationId,draft.statementId,draft.expectedRevision,
       JSON.stringify(draft.allocations),draft.reason,draft.movementFromOn]);
     let checked:ReturnType<typeof parseStatementMatchDraftSave>;
     try{checked=parseStatementMatchDraftSave(value,businessId,draft,openingPostedReports);}
     catch{throw Error('FINANCE_ACCOUNT_OUTCOME_UNKNOWN');}
     return {value:value as object,conflict:checked.state==='conflict'};
    },signal);
    return privateJsonResponse(result.value,result.conflict?409:200);
   }
   if(route==='statement-reconciliation-review'){
    const review=parseReconciliationReview(input.review);
    const value=await database.commandTransaction(async query=>{
     const result=await query('SELECT crest_commands.review_fictional_statement_reconciliation_v3('+authority+',$9::uuid,$10::bigint,$11::uuid,$12::jsonb,$13::jsonb) AS result',
      [...args,review.statementId,review.draftRevision,review.previousReconciliationId,JSON.stringify(review.openingAllocations),JSON.stringify(review.timingEvidence)]);
     parseReconciliationPlan(result,businessId,review);return result as object;
    },signal);
    return privateJsonResponse(value);
   }
   if(route==='statement-reconciliation-list'){
    check(input.afterStatementId===null||customerUuid(input.afterStatementId));const after=input.afterStatementId;
    const value=await database('SELECT crest_commands.read_fictional_reconciliation_statements('+authority+',$9::uuid) AS result',[...args,after],signal);
    parseReconciliationStatements(value,businessId,after);return privateJsonResponse(value as object);
   }
   if(route==='statement-reconciliation-workspace'){
    check(customerUuid(input.statementId));const statementId=input.statementId;
    const value=await database.commandTransaction(async query=>{
     const result=await query('SELECT crest_commands.read_fictional_reconciliation_workspace('+authority+',$9::uuid) AS result',[...args,statementId]);
     parseReconciliationWorkspace(result,businessId,statementId);return result as object;
    },signal);
    return privateJsonResponse(value);
   }
   if(route==='statement-reconciliation-approve'){
    const approval=parseReconciliationApproval(input.approval),{reference,review}=approval;
    const value=await database.commandTransaction(async query=>{
     submitted=true;
     const result=await query('SELECT crest_commands.approve_fictional_statement_reconciliation_v3('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::uuid,$15::bigint,$16::text,$17::jsonb,$18::jsonb,$19::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.reconciliationId,reference.statementId,review.draftRevision,review.previousReconciliationId,
       approval.expectedGeneration,approval.planSha256,JSON.stringify(review.openingAllocations),JSON.stringify(review.timingEvidence),approval.reason]);
     try{const checked=parseReconciliationOutcome(result,businessId,reference,approval,verified.actorId);return {result:result as object,conflict:checked.state==='conflict'};}
     catch{throw Error('FINANCE_ACCOUNT_OUTCOME_UNKNOWN');}
    },signal);
    return privateJsonResponse(value.result,value.conflict?409:200);
   }
   if(route==='statement-reconciliation-current'){
    check(customerUuid(input.statementId));const statementId=input.statementId;
    const value=await database.commandTransaction(async query=>{
     const result=await query('SELECT crest_commands.read_fictional_statement_reconciliation_v3('+authority+',$9::uuid) AS result',[...args,statementId]);
     parseReconciliationCurrent(result,businessId,statementId);return result as object;
    },signal);
    return privateJsonResponse(value);
   }
   if(route==='statement-reconciliation-lookup'){
    const reference=parseReconciliationReference(input.reference),fresh=(await context(cookie,businessId,signal)).forServer();check(customerUuid(fresh.recoveryEpoch));
    const value=await database.commandTransaction(async query=>{
     const result=await query('SELECT crest_commands.lookup_fictional_statement_reconciliation_v3('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,fresh.recoveryEpoch,reference.operationId,reference.recoveryEpoch]);
     parseReconciliationOutcome(result,businessId,reference);return result as object;
    },signal);
    return privateJsonResponse(value);
   }
   if(route==='statement-reconciliation-recover'||route==='statement-reconciliation-retire'){
    const retiring=route==='statement-reconciliation-retire',retirement=retiring?parseReconciliationRetirement(input):null;
    const operation=retirement?.operation??parseReconciliationPendingOperation(input.operation),r=operation.reference,fresh=(await context(cookie,businessId,signal)).forServer();check(customerUuid(fresh.recoveryEpoch));
    const value=await database.commandTransaction(async query=>{
     if(retiring)submitted=true;
     const command=retiring?'retire_fictional_reconciliation_original':'lookup_fictional_reconciliation_original';
     const result=await query('SELECT crest_commands.'+command+'('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::text,$13::uuid,$14::bigint,$15::uuid'+(retiring?',$16::text':'')+') AS result',
      [...args,fresh.recoveryEpoch,r.operationId,r.recoveryEpoch,operation.kind,r.statementId,operation.kind==='draft'?operation.reference.expectedRevision:null,operation.kind==='approval'?operation.reference.reconciliationId:null,...(retirement?[retirement.reason]:[])]);
     try{parseReconciliationRecovery(result,businessId,operation,retiring,verified.actorId);}catch{if(retiring)throw Error('FINANCE_ACCOUNT_OUTCOME_UNKNOWN');throw Error('RECONCILIATION_ORIGINAL_REVIEW_REQUIRED');}
     return result as object;
    },signal);
    return privateJsonResponse(value);
   }
   if(route==='supplier-payable-review'){
    const review=parseSupplierPayableReviewRequest(input);
    const result=await database('SELECT crest_commands.review_fictional_supplier_payable_from_original('+authority+
     ',$9::uuid,$10::bigint,$11::uuid,$12::text,$13::text) AS result',
     [...args,review.billId,review.revision,review.originalId,review.taxTreatment,review.reason],signal);
    parseSupplierPayableReview(result,businessId,review);
    return privateJsonResponse(result as object);
   }
   if(route==='supplier-payable-register'){
    const {throughOn,afterPayable}=input;
    check((throughOn===null||expenseDate(throughOn))&&(afterPayable===null||customerUuid(afterPayable)));
    const value=await database('SELECT crest_commands.read_fictional_supplier_payables('+authority+
     ',$9::date,$10::uuid) AS result',[...args,throughOn,afterPayable],signal);
    return privateJsonResponse(parseSupplierPayableRegister(value,businessId,throughOn,afterPayable));
   }
   // Evaluate all applicable procedure checks on a single short-lived connection.
   const verifiedReports=feeReports&&analyticalRead(route)?await database.commandTransaction(async query=>{
    if(!await feeReportsAvailable(query))return null;
    return scan&&await unclassifiedReportsAvailable(query);
   },signal):false;
   // An active checked release must never silently fall back to an earlier report.
   if(verifiedReports===null||scan&&checkedRuntime&&config.environment==='production'&&!verifiedReports)return financeAccountFailure(404);
   const currentUnclassifiedReport=verifiedReports;
   const reportDatabase=(sql:string,values:unknown[])=>currentUnclassifiedReport
    ?reportTransaction(query=>query(sql,values),signal):database(sql,values,signal);
   if(route==='opening-report-trial-balance'){
    check(input.throughOn===null||customerDate(input.throughOn));
    const value=await reportDatabase('SELECT crest_commands.'+(currentUnclassifiedReport?'read_fictional_trial_balance_v16':ownerActualReturns?'read_fictional_trial_balance_v15':ownerMoneyReports?'read_fictional_trial_balance_v14':feeReports?'read_fictional_trial_balance_v13':'read_fictional_trial_balance_v12')+'('+authority+',$9::date) AS result',[...args,input.throughOn]);
    if(currentUnclassifiedReport)parseUnclassifiedTrialBalanceV16(value,businessId,input.throughOn);else if(ownerActualReturns)parseOwnerActualReturnTrialBalanceV15(value,businessId,input.throughOn);else if(ownerMoneyReports)parseOwnerMoneyTrialBalanceV14(value,businessId,input.throughOn);else if(feeReports)parseFeeTrialBalanceV13(value,businessId,input.throughOn);else parseFictionalTrialBalanceV12(value,businessId,input.throughOn);
    return privateJsonResponse(value as object);
   }
   if(route==='opening-report-income'){
    const {fromOn,throughOn}=input;
    check(customerDate(fromOn)&&customerDate(throughOn)&&fromOn<=throughOn);
    const value=await reportDatabase('SELECT crest_commands.'+(currentUnclassifiedReport?'read_fictional_recorded_income_statement_v7':ownerActualReturns?'read_fictional_recorded_income_statement_v6':ownerMoneyReports?'read_fictional_recorded_income_statement_v5':feeReports?'read_fictional_recorded_income_statement_v4':'read_fictional_recorded_income_statement_v3')+'('+authority+
     ',$9::date,$10::date) AS result',[...args,fromOn,throughOn]);
    if(currentUnclassifiedReport)parseUnclassifiedRecordedIncomeV7(value,businessId,fromOn,throughOn);else if(ownerActualReturns)parseOwnerActualReturnRecordedIncomeV6(value,businessId,fromOn,throughOn);else if(ownerMoneyReports)parseOwnerMoneyRecordedIncomeV5(value,businessId,fromOn,throughOn);else if(feeReports)parseFeeRecordedIncomeV4(value,businessId,fromOn,throughOn);else parseRecordedIncomeStatementV3(value,businessId,fromOn,throughOn);
    return privateJsonResponse(value as object);
   }
   if(route==='opening-report-journal'){
    const {throughOn,accountId,afterLineId,sourceSha256}=input;
    check(customerDate(throughOn)&&(accountId===null||customerUuid(accountId))&&(afterLineId===null||customerUuid(afterLineId))
     &&(afterLineId===null)===(sourceSha256===null)&&(sourceSha256===null||typeof sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(sourceSha256)));
    const value=await reportDatabase('SELECT crest_commands.'+(currentUnclassifiedReport?'read_fictional_journal_v21':ownerActualReturns?'read_fictional_journal_v20':ownerMoneyReports?'read_fictional_journal_v19':feeReports?'read_fictional_journal_v18':'read_fictional_journal_v17')+'('+authority+
     ',$9::date,$10::uuid,$11::uuid,$12::integer,$13::text) AS result',[...args,throughOn,accountId,afterLineId,40,sourceSha256]);
    if(currentUnclassifiedReport)parseUnclassifiedJournalV21(value,businessId,throughOn,accountId,afterLineId,sourceSha256);else if(ownerActualReturns)parseOwnerActualReturnJournalV20(value,businessId,throughOn,accountId,afterLineId,sourceSha256);else if(ownerMoneyReports)parseOwnerMoneyJournalV19(value,businessId,throughOn,accountId,afterLineId,sourceSha256);else if(feeReports)parseFeeJournalV18(value,businessId,throughOn,accountId,afterLineId,sourceSha256);else parseFictionalJournalV17(value,businessId,throughOn,accountId,afterLineId,sourceSha256);
    return privateJsonResponse(value as object);
   }
   if(route==='opening-report-source'){
    const {componentId,sourceSha256}=input;
    check(customerUuid(componentId)&&typeof sourceSha256==='string'&&/^[a-f0-9]{64}$/.test(sourceSha256));
    const value=await database('SELECT crest_commands.read_fictional_opening_ledger_source('+authority+
     ',$9::uuid,$10::text) AS result',[...args,componentId,sourceSha256],signal);
    parseOpeningLedgerSource(value,businessId,componentId,sourceSha256);
    return privateJsonResponse(value as object);
   }
   if(route==='supplier-payable-settlement-options'){
    const {payableId,actualOn}=input;
    check(customerUuid(payableId)&&expenseDate(actualOn));
    const value=await database('SELECT crest_commands.read_fictional_supplier_settlement_options('+authority+
     ',$9::uuid,$10::date) AS result',[...args,payableId,actualOn],signal);
    parseSupplierSettlementOptions(value,businessId,payableId,actualOn);
    return privateJsonResponse(value as object);
   }
   if(route==='supplier-payable-lookup'){
    const reference=parseSupplierOperationReference(input.reference);
    const value=await database('SELECT crest_commands.lookup_fictional_supplier_payable_operation('+authority+
     ',$9::uuid,$10::uuid,$11::uuid,$12::text) AS result',
     [...args,reference.recoveryEpoch,reference.operationId,reference.id,reference.kind],signal);
    const result=parseSupplierOperationResult(value,businessId,reference);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='supplier-payable-accrual'){
    const {reference,review,planSha256,reviewedDuplicates,distinctReason}=parseSupplierAccrualRequest(input);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.post_fictional_supplier_payable('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::uuid,$15::text,$16::text,$17::text,$18::uuid[],$19::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.id,review.billId,review.revision,review.originalId,
       review.taxTreatment,review.reason,planSha256,reviewedDuplicates,distinctReason]);
     const checked=parseSupplierOperationResult(value,businessId,reference);
     check(checked.state==='conflict'||checked.state==='committed'&&checked.receipt.billId===review.billId
      &&checked.receipt.billRevision===review.revision&&checked.receipt.originalId===review.originalId&&checked.receipt.reviewSha256===planSha256
      &&JSON.stringify(checked.receipt.duplicatePayableIds)===JSON.stringify(reviewedDuplicates)&&checked.receipt.distinctReason===distinctReason);
     return checked;
    },signal);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='supplier-payable-settlement'){
    const {reference,payableId,channelId,channelVersion,actualOn,paidCents,remainingCents,evidence,confirmation}=parseSupplierSettlementRequest(input);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.settle_fictional_supplier_payable('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::bigint,$15::date,$16::bigint,$17::bigint,$18::text,$19::text,$20::text,$21::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.id,payableId,channelId,channelVersion,actualOn,
       paidCents,remainingCents,evidence.namespace,evidence.id,evidence.reference,confirmation]);
     const checked=parseSupplierOperationResult(value,businessId,reference);
     check(checked.state==='conflict'||checked.state==='committed'&&checked.receipt.payableId===payableId
      &&checked.receipt.actualOn===actualOn&&checked.receipt.paidCents===paidCents
      &&checked.receipt.remainingCents===(BigInt(remainingCents)-BigInt(paidCents)).toString());
     return checked;
    },signal);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='supplier-bill-draft-list'){
    const {afterBill}=input;
    check(afterBill===null||customerUuid(afterBill));
    const value=await database('SELECT crest_commands.list_fictional_supplier_bill_drafts('+authority+',$9::uuid) AS result',
     [...args,afterBill],signal);
    parseSupplierBillDraftPage(value,businessId,afterBill);
    return privateJsonResponse(value as object);
   }
   if(route==='supplier-bill-draft-review'){
    const {billId,revision}=input;
    check(customerUuid(billId)&&customerVersion(revision));
    const value=await database('SELECT crest_commands.review_fictional_supplier_bill_draft('+authority+',$9::uuid,$10::bigint) AS result',
     [...args,billId,revision],signal);
    const result=parseSupplierBillDraftReview(value,billId,revision);
    return privateJsonResponse(value as object,result.state==='conflict'?409:200);
   }
   if(route==='supplier-bill-draft-save'||route==='supplier-bill-draft-lookup'){
    const reference=parseSupplierBillDraftReference(input.reference);
    const original=[...args,reference.recoveryEpoch,reference.operationId,reference.billId,reference.expectedRevision];
    if(route==='supplier-bill-draft-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_supplier_bill_draft('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::bigint) AS result',original,signal);
     const result=parseSupplierBillDraftResult(value,businessId,reference);
     return privateJsonResponse(value as object,result.state==='conflict'?409:200);
    }
    const payload=parseSupplierBillDraftPayload(input.payload);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.save_fictional_supplier_bill_draft('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::jsonb) AS result',[...original,JSON.stringify(payload)]);
     const checked=parseSupplierBillDraftResult(value,businessId,reference,payload);
     return {value:value as object,conflict:checked.state==='conflict'};
    },signal);
    return privateJsonResponse(result.value,result.conflict?409:200);
   }
   if(route==='recorded-income-statement'){
    const {fromOn,throughOn}=input;
    check(customerDate(fromOn)&&customerDate(throughOn)&&fromOn<=throughOn);
    const command=supplierPayablePosting?'read_fictional_recorded_income_statement_v2':'read_fictional_recorded_income_statement';
    const value=await database('SELECT crest_commands.'+command+'('+authority+',$9::date,$10::date) AS result',
     [...args,fromOn,throughOn],signal);
    if(supplierPayablePosting)parseRecordedIncomeStatementV2(value,businessId,fromOn,throughOn);
    else parseRecordedIncomeStatement(value,businessId,fromOn,throughOn);
    return privateJsonResponse(value as object);
   }
   if(route==='opening-worksheet-ar-preview'){
    const {reviewEpoch}=input;
    check(customerUuid(reviewEpoch));
    const preview=parseOpeningArInput(input.preview);
    const customers=[...new Set(preview.lines.map(row=>row.customerId))];
    const boundary=await database('SELECT crest_commands.review_fictional_opening_receivables('+authority+
     ',$9::uuid,$10::bigint,$11::uuid[]) AS result',[...args,reviewEpoch,preview.revision,customers],signal);
    requireOpeningAr(exact(boundary,['schemaVersion','businessId','revision','worksheetRevisionId','cutoverOn'])&&
     boundary.schemaVersion===1&&boundary.businessId===businessId&&boundary.revision===preview.revision&&
     customerUuid(boundary.worksheetRevisionId)&&customerDate(boundary.cutoverOn));
    return privateJsonResponse(previewOpeningReceivables(preview,boundary.cutoverOn));
   }
   if(route==='opening-balance-details-context'||route==='opening-balance-details-read'||route==='opening-balance-details-revision'||route==='opening-balance-details-history'){
    check(customerUuid(input.reviewEpoch)&&customerVersion(input.worksheetRevision));
    const base=[...args,input.reviewEpoch,input.worksheetRevision];
    if(route==='opening-balance-details-context'){
     const value=await database('SELECT crest_commands.read_fictional_opening_balance_details_context('+authority+',$9::uuid,$10::bigint) AS result',base,signal);
     try{parseOpeningBalanceDetailsContext(value,businessId);}catch{return financeAccountFailure(503);}const response=privateJsonResponse(value as object);response.headers.set('X-Crest-Opening-Reviewer',verified.actorId);return response;
    }
    if(route==='opening-balance-details-revision'){
     check(customerVersion(input.revision));
     const value=await database('SELECT crest_commands.read_fictional_opening_balance_details_revision('+authority+',$9::uuid,$10::bigint,$11::bigint) AS result',[...base,input.revision],signal);
     try{check(parseOpeningBalanceDetailsView(value,businessId).revision===input.revision);}catch{return financeAccountFailure(503);}return privateJsonResponse(value as object);
    }
    if(route==='opening-balance-details-history'){
     check((input.beforeRevision===null||customerVersion(input.beforeRevision))&&typeof input.pageSize==='number'&&Number.isInteger(input.pageSize)&&input.pageSize>=1&&input.pageSize<=50);
     const value=await database('SELECT crest_commands.read_fictional_opening_balance_details_history('+authority+',$9::uuid,$10::bigint,$11::bigint,$12::integer) AS result',[...base,input.beforeRevision,input.pageSize],signal);
     try{parseOpeningBalanceDetailsHistory(value,businessId,input.beforeRevision,input.pageSize);}catch{return financeAccountFailure(503);}return privateJsonResponse(value as object);
    }
    const value=await database('SELECT crest_commands.read_fictional_opening_balance_details_schedule('+authority+',$9::uuid,$10::bigint) AS result',base,signal);
    try{parseOpeningBalanceDetailsStored(value,businessId);}catch{return financeAccountFailure(503);}
    const response=privateJsonResponse(value as object);response.headers.set('X-Crest-Opening-Worksheet-Revision',input.worksheetRevision);return response;
   }
   if(route==='opening-balance-details-save'||route==='opening-balance-details-lookup'||route==='opening-balance-details-retire'){
    const reference=parseOpeningReference(input.reference);
    const parseResult=(value:unknown)=>{try{return parseOpeningBalanceDetailsOperation(value,businessId,reference.operationId);}catch{throw Error('FINANCE_ACCOUNT_RESPONSE_INVALID');}};
    if(route==='opening-balance-details-lookup'){
     check(customerUuid(input.reviewEpoch));
     const value=await database('SELECT crest_commands.lookup_fictional_opening_balance_details_save('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch],signal);
     return privateJsonResponse(value as object,parseResult(value).state==='conflict'?409:200);
    }
    if(route==='opening-balance-details-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_fictional_opening_balance_details_save('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::text) AS result',[...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,input.reason]);
      const {state}=parseResult(value);check(state==='conflict'||state==='retired'||state==='committed');return {value:value as object,state};
     },signal);
     return privateJsonResponse(result.value,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.worksheetRevisionId));const draft=parseOpeningBalanceDetailsWireSave(input.draft);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.save_fictional_opening_balance_details_schedule('+authority+',$9::uuid,$10::uuid,$11::bigint,$12::bigint,$13::jsonb) AS result',[...args,reference.recoveryEpoch,reference.operationId,draft.worksheetRevision,draft.expectedRevision,JSON.stringify(draft.evidence)]);
     const parsed=parseResult(value);check(parsed.state==='conflict'||parsed.state==='retired'||parsed.state==='committed'&&parsed.receipt.worksheetRevisionId===input.worksheetRevisionId&&parsed.receipt.recordedBy===verified.actorId&&parsed.receipt.revision===String(BigInt(draft.expectedRevision)+1n));return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='opening-worksheet-funds-read'){
    check(customerUuid(input.reviewEpoch)&&customerVersion(input.worksheetRevision));
    const value=await database('SELECT crest_commands.read_fictional_opening_funds_schedule('+authority+',$9::uuid,$10::bigint) AS result',
     [...args,input.reviewEpoch,input.worksheetRevision],signal);
    parseOpeningFundsStored(value,businessId);
    return privateJsonResponse(value as object);
   }
   if(route==='opening-worksheet-funds-save'||route==='opening-worksheet-funds-lookup'||route==='opening-worksheet-funds-retire'){
    const reference=parseOpeningReference(input.reference);
    const parseResult=(value:unknown)=>{
     try{return parseOpeningFundsOperation(value,businessId,reference.operationId);}
     catch{throw Error('FINANCE_ACCOUNT_RESPONSE_INVALID');}
    };
    if(route==='opening-worksheet-funds-lookup'){
     check(customerUuid(input.reviewEpoch));
     const value=await database('SELECT crest_commands.lookup_fictional_opening_funds_save('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
      [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch],signal);
     return privateJsonResponse(value as object,parseResult(value).state==='conflict'?409:200);
    }
    if(route==='opening-worksheet-funds-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_fictional_opening_funds_save('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::text) AS result',
       [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,input.reason]);
      const {state}=parseResult(value);check(state==='conflict'||state==='retired'||state==='committed');
      return {value:value as object,state};
     },signal);
     return privateJsonResponse(result.value,result.state==='conflict'?409:200);
    }
    check(customerDate(input.cutoverOn)&&customerUuid(input.worksheetRevisionId));
    const {worksheetRevision,expectedRevision,input:draft}=parseOpeningFundsSave(input.draft,input.cutoverOn);
    const expected=normalizeOpeningFundsEvidence(draft,input.cutoverOn);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.save_fictional_opening_funds_schedule('+authority+
      ',$9::uuid,$10::uuid,$11::bigint,$12::bigint,$13::jsonb,$14::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,worksheetRevision,expectedRevision,JSON.stringify(draft.roots),draft.reason]);
     const parsed=parseResult(value);
     check(parsed.state==='conflict'||parsed.state==='retired'||parsed.state==='committed'
      &&parsed.receipt.worksheetRevisionId===input.worksheetRevisionId&&parsed.receipt.recordedBy===verified.actorId
      &&parsed.receipt.revision===String(BigInt(expectedRevision)+1n)&&isDeepStrictEqual(parsed.receipt.evidence,expected));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='opening-worksheet-payables-history'||route==='opening-worksheet-allocations-history'){
    check(customerUuid(input.reviewEpoch));const cursor=parseOpeningSourceCursor(input.cursor),kind=route==='opening-worksheet-payables-history'?'payables':'allocations';
    const value=await database('SELECT crest_commands.read_fictional_opening_'+kind+'_history('+authority+',$9::uuid,$10::timestamptz,$11::uuid,20) AS result',[...args,input.reviewEpoch,cursor?.recordedAt??null,cursor?.id??null],signal);
    parseOpeningSourceHistory(value,businessId,kind);return privateJsonResponse(value as object);
   }
   if(route==='opening-worksheet-payables-revision'||route==='opening-worksheet-allocations-revision'){
    check(customerUuid(input.reviewEpoch)&&customerUuid(input.revisionId));const kind=route==='opening-worksheet-payables-revision'?'payables':'allocations';
    const value=await database('SELECT crest_commands.read_fictional_opening_'+kind+'_revision('+authority+',$9::uuid,$10::uuid) AS result',[...args,input.reviewEpoch,input.revisionId],signal);
    if(kind==='payables')parseOpeningPayablesHistorical(value,businessId,input.revisionId);else parseOpeningAllocationsHistorical(value,businessId,input.revisionId);return privateJsonResponse(value as object);
   }
   if(route==='opening-worksheet-payables-read'){
    check(customerUuid(input.reviewEpoch)&&customerVersion(input.worksheetRevision));
    const value=await database('SELECT crest_commands.read_fictional_opening_payables_schedule('+authority+',$9::uuid,$10::bigint) AS result',
     [...args,input.reviewEpoch,input.worksheetRevision],signal);
    parseOpeningPayablesStored(value,businessId);
    return privateJsonResponse(value as object);
   }
   if(route==='opening-worksheet-allocations-read'){
    check(customerUuid(input.reviewEpoch)&&customerVersion(input.worksheetRevision));
    const value=await database('SELECT crest_commands.read_fictional_opening_allocations_schedule_v2('+authority+',$9::uuid,$10::bigint) AS result',[...args,input.reviewEpoch,input.worksheetRevision],signal);
    parseOpeningAllocationsStored(value,businessId);return privateJsonResponse(value as object);
   }
   if(route==='opening-worksheet-allocations-save'||route==='opening-worksheet-allocations-lookup'||route==='opening-worksheet-allocations-retire'){
    const reference=parseOpeningReference(input.reference);
    const parseResult=(value:unknown)=>{try{return parseOpeningAllocationsOperation(value,businessId,reference.operationId);}catch{throw Error('FINANCE_ACCOUNT_RESPONSE_INVALID');}};
    if(route==='opening-worksheet-allocations-lookup'){
     check(customerUuid(input.reviewEpoch));
     const value=await database('SELECT crest_commands.lookup_fictional_opening_allocations_save_v2('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch],signal);
     return privateJsonResponse(value as object,parseResult(value).state==='conflict'?409:200);
    }
    if(route==='opening-worksheet-allocations-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_fictional_opening_allocations_save_v2('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::text) AS result',[...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,input.reason]);
      const {state}=parseResult(value);check(state==='conflict'||state==='retired'||state==='committed');return {value:value as object,state};
     },signal);return privateJsonResponse(result.value,result.state==='conflict'?409:200);
    }
    check(customerDate(input.cutoverOn)&&customerUuid(input.worksheetRevisionId)&&exact(input.draft,['worksheetRevision','payablesRevision','expectedRevision','input'])&&customerVersion(input.draft.worksheetRevision));
    const draftInput=input.draft;
    const result=await database.commandTransaction(async query=>{
     const originalValue=await query('SELECT crest_commands.lookup_fictional_opening_allocations_save_v2('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,reference.recoveryEpoch,reference.operationId,reference.recoveryEpoch]);
     const original=parseResult(originalValue);
     if(original.state==='retired'||original.state==='conflict')return {value:originalValue as object,state:original.state};
     const parent=original.state==='committed'?original.supplierSchedule:parseOpeningPayablesStored(await query('SELECT crest_commands.read_fictional_opening_payables_schedule('+authority+',$9::uuid,$10::bigint) AS result',[...args,reference.recoveryEpoch,draftInput.worksheetRevision]),businessId).schedule;
     if(!parent||parent.revision!==draftInput.payablesRevision)throw Error('OPENING_PAYABLES_REVISION_CONFLICT');
     check(parent.worksheetRevisionId===input.worksheetRevisionId&&parent.evidence.cutoverOn===input.cutoverOn);
     const {worksheetRevision,payablesRevision,expectedRevision,input:draft}=parseOpeningAllocationsSave(draftInput,parent);
     const expected=prepareOpeningPayablesAllocations(openingPayablesDraftFromEvidence(parent.evidence),parent.evidence.cutoverOn,draft);
     submitted=true;
     const value=await query('SELECT crest_commands.save_fictional_opening_allocations_schedule_v2('+authority+',$9::uuid,$10::uuid,$11::bigint,$12::bigint,$13::bigint,$14::jsonb,$15::text) AS result',[...args,reference.recoveryEpoch,reference.operationId,worksheetRevision,payablesRevision,expectedRevision,JSON.stringify(draft.roots),draft.reason]);
     const parsed=parseResult(value);
     check(parsed.state==='conflict'||parsed.state==='retired'||parsed.state==='committed'&&parsed.receipt.worksheetRevisionId===input.worksheetRevisionId&&parsed.receipt.payablesRevision===payablesRevision&&parsed.receipt.recordedBy===verified.actorId&&parsed.receipt.revision===String(BigInt(expectedRevision)+1n)&&isDeepStrictEqual(parsed.receipt.evidence,expected));
     return {value:value as object,state:parsed.state};
    },signal);return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='opening-worksheet-payables-save'||route==='opening-worksheet-payables-lookup'||route==='opening-worksheet-payables-retire'){
    const reference=parseOpeningReference(input.reference);
    const parseResult=(value:unknown)=>{
     try{return parseOpeningPayablesOperation(value,businessId,reference.operationId);}
     catch{throw Error('FINANCE_ACCOUNT_RESPONSE_INVALID');}
    };
    if(route==='opening-worksheet-payables-lookup'){
     check(customerUuid(input.reviewEpoch));
     const value=await database('SELECT crest_commands.lookup_fictional_opening_payables_save('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
      [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch],signal);
     return privateJsonResponse(value as object,parseResult(value).state==='conflict'?409:200);
    }
    if(route==='opening-worksheet-payables-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_fictional_opening_payables_save('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::text) AS result',
       [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,input.reason]);
      const {state}=parseResult(value);check(state==='conflict'||state==='retired'||state==='committed');
      return {value:value as object,state};
     },signal);
     return privateJsonResponse(result.value,result.state==='conflict'?409:200);
    }
    check(customerDate(input.cutoverOn)&&customerUuid(input.worksheetRevisionId));
    const {worksheetRevision,expectedRevision,input:draft}=parseOpeningPayablesSave(input.draft,input.cutoverOn);
    const expected=normalizeOpeningPayablesEvidence(draft,input.cutoverOn);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.save_fictional_opening_payables_schedule('+authority+
      ',$9::uuid,$10::uuid,$11::bigint,$12::bigint,$13::jsonb,$14::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,worksheetRevision,expectedRevision,JSON.stringify(draft.bills),draft.reason]);
     const parsed=parseResult(value);
     check(parsed.state==='conflict'||parsed.state==='retired'||parsed.state==='committed'
      &&parsed.receipt.worksheetRevisionId===input.worksheetRevisionId&&parsed.receipt.recordedBy===verified.actorId
      &&parsed.receipt.revision===String(BigInt(expectedRevision)+1n)&&isDeepStrictEqual(parsed.receipt.evidence,expected));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='opening-worksheet-ar-read'){
    check(customerUuid(input.reviewEpoch)&&customerVersion(input.worksheetRevision));
    const value=await database('SELECT crest_commands.read_fictional_opening_ar_schedule('+authority+',$9::uuid,$10::bigint) AS result',
     [...args,input.reviewEpoch,input.worksheetRevision],signal);
    parseOpeningArStored(value,businessId);
    return privateJsonResponse(value as object);
   }
   if(route==='opening-worksheet-ar-save'||route==='opening-worksheet-ar-lookup'||route==='opening-worksheet-ar-retire'){
    const reference=parseOpeningReference(input.reference);
    const parseResult=(value:unknown)=>parseOpeningArOperation(value,businessId,reference.operationId);
    if(route==='opening-worksheet-ar-lookup'){
     check(customerUuid(input.reviewEpoch));
     const value=await database('SELECT crest_commands.lookup_fictional_opening_ar_save('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
      [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch],signal);
     return privateJsonResponse(value as object,parseResult(value).state==='conflict'?409:200);
    }
    if(route==='opening-worksheet-ar-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_fictional_opening_ar_save('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::text) AS result',
       [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,input.reason]);
      const {state}=parseResult(value);
      check(state==='conflict'||state==='retired'||state==='committed');
      return {value:value as object,state};
     },signal);
     return privateJsonResponse(result.value,result.state==='conflict'?409:200);
    }
    const {preview,expectedRevision,reason}=parseOpeningArSave(input.draft);
    const {worksheetRevisionId}=input;
    check(customerUuid(worksheetRevisionId));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.save_fictional_opening_ar_schedule('+authority+
      ',$9::uuid,$10::uuid,$11::bigint,$12::bigint,$13::jsonb,$14::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,preview.revision,expectedRevision,JSON.stringify(preview.lines),reason]);
     const parsed=parseResult(value);
     check(parsed.state==='conflict'||parsed.state==='retired'||parsed.state==='committed'
      &&parsed.receipt.worksheetRevisionId===worksheetRevisionId&&parsed.receipt.recordedBy===verified.actorId
      &&parsed.receipt.revision===String(BigInt(expectedRevision)+1n)&&parsed.receipt.evidence.reason===reason
      &&isDeepStrictEqual(parsed.receipt.evidence.lines,previewOpeningReceivables(preview,parsed.receipt.evidence.cutoverOn).lines));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='opening-worksheet-read'){
    const {reviewEpoch,requestedOn}=input;
    check(customerUuid(reviewEpoch)&&(requestedOn===null||customerDate(requestedOn)));
    const value=await database('SELECT crest_commands.read_fictional_opening_worksheet('+authority+',$9::uuid,$10::date) AS result',
     [...args,reviewEpoch,requestedOn],signal);
    return privateJsonResponse(parseOpeningProjection(value,businessId,requestedOn));
   }
   if(route==='opening-worksheet-save'||route==='opening-worksheet-lookup'||route==='opening-worksheet-retire'){
    const {operationId,recoveryEpoch}=parseOpeningReference(input.reference);
    const parse=(value:unknown)=>parseOpeningResult(value,businessId,operationId);
    if(route==='opening-worksheet-lookup'){
     check(customerUuid(input.reviewEpoch));
     const value=await database('SELECT crest_commands.lookup_fictional_opening_worksheet_operation('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
      [...args,input.reviewEpoch,operationId,recoveryEpoch],signal);
     return privateJsonResponse(value as object,parse(value).state==='conflict'?409:200);
    }
    if(route==='opening-worksheet-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_fictional_opening_worksheet_operation('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::text) AS result',
       [...args,input.reviewEpoch,operationId,recoveryEpoch,input.reason]);
      const checked=parse(value);
      return {value:value as object,state:checked.state};
     },signal);
     return privateJsonResponse(result.value,result.state==='conflict'?409:200);
    }
    const {expectedRevision}=input,draft=parseOpeningDraft(input.draft);
    check(customerVersion(expectedRevision,true)&&BigInt(expectedRevision)<9223372036854775807n);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.save_fictional_opening_worksheet('+authority+',$9::uuid,$10::uuid,$11::bigint,$12::jsonb) AS result',
      [...args,recoveryEpoch,operationId,expectedRevision,draft]);
     const checked=parse(value);
     check(checked.state==='conflict'||checked.state==='retired'||checked.state==='committed'&&
      checked.receipt.revision===(BigInt(expectedRevision)+1n).toString()&&checked.receipt.cutoverOn===draft.cutoverOn&&checked.receipt.cutoverAt===draft.cutoverAt);
     return {value:value as object,state:checked.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='refund-transfer-options'){
    const {customerId,kind,actualOn}=input;
    check(customerUuid(customerId)&&(kind==='recredit'||kind==='retry')&&customerDate(actualOn));
    const value=await database('SELECT crest_commands.read_fictional_refund_transfer_options('+authority+',$9::uuid,$10::text,$11::date) AS result',
     [...args,customerId,kind,actualOn],signal);
    parseRefundTransferOptions(value,businessId,customerId,kind,actualOn);
    return privateJsonResponse(value as object);
   }
   if(route==='refund-transfer-fee-option'){
    const {customerId,priorEventId,actualOn}=input;
    check(customerUuid(customerId)&&customerUuid(priorEventId)&&customerDate(actualOn));
    const value=await database('SELECT crest_commands.read_fictional_refund_transfer_fee_option('+authority+',$9::uuid,$10::uuid,$11::date) AS result',
     [...args,customerId,priorEventId,actualOn],signal);
    parseRefundTransferFeeOption(value,businessId,customerId,priorEventId,actualOn);
    return privateJsonResponse(value as object);
   }
   if(route==='refund-transfer-lookup'||route==='refund-transfer-retire'){
    const reference=parseRefundTransferReference(route==='refund-transfer-lookup'?input:input.reference);
    const {recoveryEpoch,operationId,refundTransferAdjustmentId}=reference;
    if(route==='refund-transfer-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_refund_transfer_adjustment('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
      [...args,recoveryEpoch,operationId,refundTransferAdjustmentId],signal);
     const result=parseRefundTransferResult(value,businessId,reference);
     return privateJsonResponse(value as object,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_refund_transfer_adjustment('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,operationId,recoveryEpoch,refundTransferAdjustmentId,input.reason]);
     const parsed=parseRefundTransferResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='refund-transfer-identity-save'){
    if(!await database.commandTransaction(refundFeesAvailable,signal))return financeAccountFailure(404);
    check(customerUuid(input.reviewEpoch));const current=(await context(cookie,businessId,signal)).forServer();check(current.writeState==='ready'&&current.recoveryEpoch===input.reviewEpoch);const epoch=input.reviewEpoch,save=parseRefundTransferFeeSave(input.save,businessId);check(save.transfer.reference.recoveryEpoch===epoch);
    const result=await database.commandTransaction(async query=>{submitted=true;return saveRefundTransferWithFeeIdentity(query,args,businessId,epoch,save);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='refund-transfer-submit'||route==='refund-transfer-fee-submit'){
    const transfer=parseRefundTransferInput(input),{recoveryEpoch,operationId,refundTransferAdjustmentId}=transfer.reference;
    const fee=transfer.embeddedFee;
    check(route==='refund-transfer-fee-submit'?fee!==undefined&&refundTransferFees:fee===undefined);
    const command=fee?'record_fictional_refund_transfer_adjustment_with_fee':'record_fictional_refund_transfer_adjustment';
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.'+command+'('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text,$15::uuid,$16::bigint,$17::date,$18::bigint,$19::text,$20::text,$21::jsonb,$22::jsonb'
      +(fee?',$23::jsonb':'')+') AS result',
      [...args,recoveryEpoch,operationId,refundTransferAdjustmentId,transfer.priorEventId,transfer.customerId,transfer.kind,
       transfer.channelId,transfer.channelVersion,transfer.actualOn,transfer.verifiedCents,transfer.confirmation,transfer.reason,
       transfer.externalIdentity,JSON.stringify(transfer.ranges),...(fee?[fee]:[])]);
     const parsed=parseRefundTransferResult(value,businessId,transfer.reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&refundTransferMatchesInput(parsed.receipt,transfer));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='grouped-payment-recredit-list'){
    const {customerId}=input;
    check(customerUuid(customerId));
    const value=await database('SELECT crest_commands.list_fictional_collection_failure_recredits('+authority+
     ',$9::uuid) AS result',[...args,customerId],signal);
    parseCollectionFailureRecreditList(value,businessId,customerId);
    return privateJsonResponse(value as object);
   }
   if(route==='grouped-payment-recredit-options'){
    const {customerId,failureId,actualOn}=input;
    check(customerUuid(customerId)&&customerUuid(failureId)&&customerDate(actualOn));
    const value=await database('SELECT crest_commands.read_fictional_collection_failure_recredit_options('+authority+
     ',$9::uuid,$10::uuid,$11::date) AS result',[...args,customerId,failureId,actualOn],signal);
    const response=groupedRecreditOptionsForCapability(value,businessId,customerId,failureId,actualOn,collectionFailureTipReinstatements);
    return privateJsonResponse(response as object);
   }
   if(route==='grouped-payment-recredit-lookup'||route==='grouped-payment-recredit-retire'){
    const reference=parseGroupedRecreditReference(route==='grouped-payment-recredit-lookup'?input:input.reference);
    const {recoveryEpoch,operationId,settlementId}=reference;
    if(route==='grouped-payment-recredit-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_collection_failure_recredit('+authority+
      ',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,recoveryEpoch,operationId,settlementId],signal);
     const parsed=parseGroupedRecreditResult(value,businessId,reference);
     return privateJsonResponse(value as object,parsed.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_collection_failure_recredit('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,recoveryEpoch,operationId,settlementId,input.reason]);
     const parsed=parseGroupedRecreditResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='grouped-payment-recredit-submit'){
    const change=parseGroupedRecreditInput(input),{recoveryEpoch,operationId,settlementId}=change.reference;
    check(collectionFailureTipReinstatements||change.ranges.every(range=>range.disposition!=='tip'));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.record_fictional_collection_failure_recredit('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::uuid,$15::bigint,$16::date,$17::bigint,$18::text,$19::text,$20::jsonb,$21::jsonb) AS result',
      [...args,recoveryEpoch,operationId,settlementId,change.failureId,change.customerId,change.channelId,change.channelVersion,
       change.actualOn,change.verifiedCents,change.confirmation,change.reason,change.externalIdentity,JSON.stringify(change.ranges)]);
     const parsed=parseGroupedRecreditResult(value,businessId,change.reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&groupedRecreditMatchesInput(parsed.receipt,change));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='payment-recredit-list'){
    const {customerId}=input;
    check(customerUuid(customerId));
    const value=await database('SELECT crest_commands.list_fictional_collection_failure_held_recredits('+authority+
     ',$9::uuid) AS result',[...args,customerId],signal);
    parseCollectionFailureRecreditList(value,businessId,customerId);
    return privateJsonResponse(value as object);
   }
   if(route==='payment-recredit-options'){
    const {customerId,failureId,actualOn}=input;
    check(customerUuid(customerId)&&customerUuid(failureId)&&customerDate(actualOn));
    const value=await database('SELECT crest_commands.read_fictional_collection_failure_held_recredit_options('+authority+
     ',$9::uuid,$10::uuid,$11::date) AS result',[...args,customerId,failureId,actualOn],signal);
    parseCollectionFailureRecreditOptions(value,businessId,customerId,failureId,actualOn);
    return privateJsonResponse(value as object);
   }
   if(route==='payment-recredit-lookup'||route==='payment-recredit-retire'){
    const reference=parseCollectionFailureRecreditReference(route==='payment-recredit-lookup'?input:input.reference);
    const {recoveryEpoch,operationId,recreditId}=reference;
    if(route==='payment-recredit-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_collection_failure_held_recredit('+authority+
      ',$9::uuid,$10::uuid,$11::uuid) AS result',[...args,recoveryEpoch,operationId,recreditId],signal);
     const parsed=parseCollectionFailureRecreditResult(value,businessId,reference);
     return privateJsonResponse(value as object,parsed.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_collection_failure_held_recredit('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,recoveryEpoch,operationId,recreditId,input.reason]);
     const parsed=parseCollectionFailureRecreditResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='payment-recredit-submit'){
    const change=parseCollectionFailureRecreditInput(input),{recoveryEpoch,operationId,recreditId}=change.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.record_fictional_collection_failure_held_recredit('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::uuid,$15::uuid,$16::bigint,$17::date,$18::bigint,$19::bigint,$20::bigint,$21::text,$22::text,$23::jsonb) AS result',
      [...args,recoveryEpoch,operationId,recreditId,change.failureId,change.customerId,change.failureComponentId,
       change.channelId,change.channelVersion,change.actualOn,change.firstCent,change.lastCent,change.verifiedCents,
       change.confirmation,change.reason,change.externalIdentity]);
     const parsed=parseCollectionFailureRecreditResult(value,businessId,change.reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&collectionFailureRecreditMatchesInput(parsed.receipt,change));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='collection-failure-payments'){
    const {customerId}=input;
    check(customerUuid(customerId));
    const value=await database('SELECT crest_commands.list_fictional_collection_failure_payments('+authority+',$9::uuid) AS result',
     [...args,customerId],signal);
    parseCollectionFailurePayments(value,businessId,customerId);
    return privateJsonResponse(value as object);
   }
   if(route==='collection-failure-options'){
    const {customerId,originalPaymentId,effectiveOn}=input;
    check(customerUuid(customerId)&&customerUuid(originalPaymentId)&&customerDate(effectiveOn));
    const value=await database('SELECT crest_commands.read_fictional_collection_failure_options('+authority+',$9::uuid,$10::uuid,$11::date) AS result',
     [...args,customerId,originalPaymentId,effectiveOn],signal);
    parseCollectionFailureOptions(value,businessId,customerId,originalPaymentId,effectiveOn);
    return privateJsonResponse(value as object);
   }
   if(route==='collection-failure-lookup'||route==='collection-failure-retire'){
    const reference=parseCollectionFailureReference(route==='collection-failure-lookup'?input:input.reference);
    const {recoveryEpoch,operationId,collectionFailureId}=reference;
    if(route==='collection-failure-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_collection_failure('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
      [...args,recoveryEpoch,operationId,collectionFailureId],signal);
     const result=parseCollectionFailureResult(value,businessId,reference);
     return privateJsonResponse(value as object,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_collection_failure('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,operationId,recoveryEpoch,collectionFailureId,input.reason]);
     const parsed=parseCollectionFailureResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='collection-failure-submit'){
    const change=parseCollectionFailureInput(input),{recoveryEpoch,operationId,collectionFailureId}=change.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.record_fictional_collection_failure('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text,$15::uuid,$16::bigint,$17::date,$18::bigint,$19::text,$20::text,$21::jsonb,$22::jsonb) AS result',
      [...args,recoveryEpoch,operationId,collectionFailureId,change.originalPaymentId,change.customerId,change.kind,
       change.channelId,change.channelVersion,change.effectiveOn,change.verifiedCents,change.confirmation,change.reason,
       change.externalIdentity,JSON.stringify(change.components)]);
     const parsed=parseCollectionFailureResult(value,businessId,change.reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&collectionFailureMatchesInput(parsed.receipt,change));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='tip-return-options'){
    const {customerId,actualOn}=input;
    check(customerUuid(customerId)&&customerDate(actualOn));
    const value=await database('SELECT crest_commands.read_fictional_tip_return_options('+authority+',$9::uuid,$10::date) AS result',
     [...args,customerId,actualOn],signal);
    parseTipReturnOptions(value,businessId,customerId,actualOn);
    return privateJsonResponse(value as object);
   }
   if(route==='tip-return-lookup'||route==='tip-return-retire'){
    const reference=parseTipReturnReference(route==='tip-return-lookup'?input:input.reference);
    const {recoveryEpoch,operationId,tipReturnId}=reference;
    if(route==='tip-return-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_tip_return('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
      [...args,recoveryEpoch,operationId,tipReturnId],signal);
     const result=parseTipReturnResult(value,businessId,reference);
     return privateJsonResponse(value as object,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_tip_return('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,operationId,recoveryEpoch,tipReturnId,input.reason]);
     const parsed=parseTipReturnResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='tip-return-submit'){
    const refund=parseTipReturnInput(input),{recoveryEpoch,operationId,tipReturnId}=refund.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.record_fictional_tip_return('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::uuid,$15::bigint,$16::date,$17::text,$18::text,$19::jsonb,$20::bigint) AS result',
      [...args,recoveryEpoch,operationId,tipReturnId,refund.tipRealizationId,refund.customerId,refund.channelId,
       refund.channelVersion,refund.actualOn,refund.confirmation,refund.reason,refund.externalIdentity,refund.verifiedCents]);
     const parsed=parseTipReturnResult(value,businessId,refund.reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&tipReturnMatchesInput(parsed.receipt,refund));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='excess-return-options'||route==='excess-return-opening-options'){
    const {customerId,actualOn}=input;
    check(customerUuid(customerId)&&customerDate(actualOn));
    const command=route==='excess-return-opening-options'?'read_fictional_opening_excess_return_options':'read_fictional_excess_return_options';
    const value=await database('SELECT crest_commands.'+command+'('+authority+',$9::uuid,$10::date) AS result',
     [...args,customerId,actualOn],signal);
    (route==='excess-return-opening-options'?parseOpeningExcessReturnOptions:parseExcessReturnOptions)(value,businessId,customerId,actualOn);
    return privateJsonResponse(value as object);
   }
   if(route==='excess-return-lookup'||route==='excess-return-retire'){
    const reference=parseExcessReturnReference(route==='excess-return-lookup'?input:input.reference);
    const {recoveryEpoch,operationId,excessReturnId}=reference;
    if(route==='excess-return-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_excess_return('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
      [...args,recoveryEpoch,operationId,excessReturnId],signal);
     const result=parseExcessReturnResult(value,businessId,reference);
     return privateJsonResponse(value as object,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_excess_return('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,operationId,recoveryEpoch,excessReturnId,input.reason]);
     const parsed=parseExcessReturnResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='excess-return-submit'){
    const refund=parseExcessReturnInput(input),{recoveryEpoch,operationId,excessReturnId}=refund.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.record_fictional_excess_return('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::uuid,$15::uuid,$16::bigint,$17::date,$18::bigint,$19::bigint,$20::text,$21::text,$22::jsonb,$23::bigint) AS result',
      [...args,recoveryEpoch,operationId,excessReturnId,refund.originalPaymentId,refund.fundLotId,refund.customerId,refund.channelId,
       refund.channelVersion,refund.actualOn,refund.firstCent,refund.lastCent,refund.confirmation,refund.reason,refund.externalIdentity,refund.verifiedCents]);
     const parsed=parseExcessReturnResult(value,businessId,refund.reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&excessReturnMatchesInput(parsed.receipt,refund));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='excess-return-opening-submit'){
    const refund=parseOpeningExcessReturnInput(input),{recoveryEpoch,operationId,excessReturnId}=refund.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.record_fictional_opening_excess_return('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::uuid,$15::uuid,$16::bigint,$17::date,$18::bigint,$19::bigint,$20::text,$21::text,$22::jsonb,$23::bigint) AS result',
      [...args,recoveryEpoch,operationId,excessReturnId,refund.openingCutoverId,refund.fundLotId,refund.customerId,refund.channelId,
       refund.channelVersion,refund.actualOn,refund.firstCent,refund.lastCent,refund.confirmation,refund.reason,refund.externalIdentity,refund.verifiedCents]);
     const parsed=parseExcessReturnResult(value,businessId,refund.reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&openingExcessReturnMatchesInput(parsed.receipt,refund));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='service-refund-credits'){
    const {customerId,invoiceId}=input;
    check(customerUuid(customerId)&&customerUuid(invoiceId));
    const value=await database('SELECT crest_commands.list_fictional_service_refund_credits('+authority+',$9::uuid,$10::uuid) AS result',
     [...args,customerId,invoiceId],signal);
    parseServiceRefundCredits(value,businessId,customerId,invoiceId);
    return privateJsonResponse(value as object);
   }
   if(route==='service-refund-options'){
    const {customerId,pairedCreditId,actualOn}=input;
    check(customerUuid(customerId)&&customerUuid(pairedCreditId)&&customerDate(actualOn));
    const value=await database('SELECT crest_commands.read_fictional_service_refund_options('+authority+',$9::uuid,$10::uuid,$11::date) AS result',
     [...args,customerId,pairedCreditId,actualOn],signal);
    parseServiceRefundOptions(value,businessId,customerId,pairedCreditId,actualOn);
    return privateJsonResponse(value as object);
   }
   if(route==='service-refund-lookup'||route==='service-refund-retire'){
    const reference=parseServiceRefundReference(route==='service-refund-lookup'?input:input.reference);
    const {recoveryEpoch,operationId,serviceRefundId}=reference;
    if(route==='service-refund-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_service_refund('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
      [...args,recoveryEpoch,operationId,serviceRefundId],signal);
     const result=parseServiceRefundResult(value,businessId,reference);
     return privateJsonResponse(value as object,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_service_refund('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,operationId,recoveryEpoch,serviceRefundId,input.reason]);
     const parsed=parseServiceRefundResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='service-refund-submit'){
    const refund=parseServiceRefundInput(input),{recoveryEpoch,operationId,serviceRefundId}=refund.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.record_fictional_service_refund('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::uuid,$15::uuid,$16::bigint,$17::date,$18::bigint,$19::bigint,$20::text,$21::text,$22::jsonb) AS result',
     [...args,recoveryEpoch,operationId,serviceRefundId,refund.pairedCreditId,refund.fundLotId,refund.customerId,refund.channelId,
      refund.channelVersion,refund.actualOn,refund.firstCent,refund.lastCent,refund.confirmation,refund.reason,refund.externalIdentity]);
     const parsed=parseServiceRefundResult(value,businessId,refund.reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&serviceRefundMatchesInput(parsed.receipt,refund));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='paid-invoice-credit-options'){
    const {customerId,invoiceId,allocationId,effectiveOn}=input;
    check(customerUuid(customerId)&&customerUuid(invoiceId)&&customerUuid(allocationId)&&(effectiveOn===null||customerDate(effectiveOn)));
    const value=await database('SELECT crest_commands.read_fictional_paired_invoice_credit_options('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::date) AS result',
     [...args,customerId,invoiceId,allocationId,effectiveOn],signal);
    parsePairedInvoiceCreditOptions(value,businessId,customerId,invoiceId,allocationId,effectiveOn);
    return privateJsonResponse(value as object);
   }
   if(route==='paid-invoice-credit-lookup'||route==='paid-invoice-credit-retire'){
    const reference=parsePairedInvoiceCreditReference(route==='paid-invoice-credit-lookup'?input:input.reference);
    const {recoveryEpoch,operationId,invoiceCreditId,unapplicationId}=reference;
    if(route==='paid-invoice-credit-lookup'){
     const value=await database('SELECT crest_commands.lookup_fictional_paired_invoice_credit('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid) AS result',
      [...args,recoveryEpoch,operationId,invoiceCreditId,unapplicationId],signal);
     const result=parsePairedInvoiceCreditResolution(value,businessId,reference);
     return privateJsonResponse(value as object,result.state==='conflict'?409:200);
    }
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_paired_invoice_credit('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::text) AS result',
      [...args,input.reviewEpoch,operationId,recoveryEpoch,invoiceCreditId,unapplicationId,input.reason]);
     const parsed=parsePairedInvoiceCreditResolution(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='paid-invoice-credit-submit'){
    const request=parsePairedInvoiceCreditInput(input),{credit,release,reviewedArCents}=request;
    const {recoveryEpoch,operationId,invoiceCreditId}=credit.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.credit_fictional_paid_invoice_line('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::date,$15::bigint,$16::bigint,$17::uuid,$18::uuid,$19::uuid,$20::bigint,$21::bigint,$22::uuid,$23::bigint,$24::text) AS result',
     [...args,recoveryEpoch,operationId,invoiceCreditId,credit.invoiceItemId,credit.customerId,credit.effectiveOn,
      credit.firstCent,credit.lastCent,credit.returnsMappingId,release.reference.unapplicationId,release.allocationId,
      release.firstCent,release.lastCent,release.fundsMappingId,reviewedArCents,credit.reason]);
     const parsed=parsePairedInvoiceCreditResult(value,businessId,request);
     check(parsed.state==='conflict'||parsed.state==='committed');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='invoice-credit-options'){
    const {customerId,invoiceId,effectiveOn}=input;
    check(customerUuid(customerId)&&customerUuid(invoiceId)&&(effectiveOn===null||customerDate(effectiveOn)));
    const value=await database('SELECT crest_commands.read_fictional_invoice_credit_options('+authority+',$9::uuid,$10::uuid,$11::date) AS result',
     [...args,customerId,invoiceId,effectiveOn],signal);
    parseInvoiceCreditOptions(value,businessId,customerId,invoiceId,effectiveOn);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-credit-lookup'){
    const reference=parseInvoiceCreditReference(input);
    const value=await database('SELECT crest_commands.lookup_fictional_invoice_credit('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
     [...args,reference.recoveryEpoch,reference.operationId,reference.invoiceCreditId],signal);
    const result=parseInvoiceCreditResult(value,businessId,reference);
    return privateJsonResponse(value as object,result.state==='conflict'?409:200);
   }
   if(route==='invoice-credit-retire'){
    const reference=parseInvoiceCreditReference(input.reference);
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_invoice_credit('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.invoiceCreditId,input.reason]);
     const parsed=parseInvoiceCreditResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='invoice-credit-submit'){
    const credit=parseInvoiceCreditInput(input),reference=credit.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.credit_fictional_open_invoice_line('+authority
      +',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::date,$15::bigint,$16::bigint,$17::uuid,$18::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.invoiceCreditId,credit.invoiceItemId,credit.customerId,
       credit.effectiveOn,credit.firstCent,credit.lastCent,credit.returnsMappingId,credit.reason]);
     const parsed=parseInvoiceCreditResult(value,businessId,reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&invoiceCreditMatchesInput(parsed,credit));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='held-tip-options'){
    const {customerId,jurisdiction,effectiveOn}=input;
    check(customerUuid(customerId)&&(jurisdiction===null||financeAccountReviewReason(jurisdiction)&&[...jurisdiction].length<=200)
     &&(effectiveOn===null||customerDate(effectiveOn)));
    const value=await database('SELECT crest_commands.read_fictional_held_tip_options('+authority+',$9::uuid,$10::text,$11::date) AS result',
     [...args,customerId,jurisdiction,effectiveOn],signal);
    parseHeldTipOptions(value,businessId,customerId,jurisdiction,effectiveOn);
    return privateJsonResponse(value as object);
   }
   if(route==='held-tip-lookup'){
    const reference=parseHeldTipReference(input);
    const value=await database('SELECT crest_commands.lookup_fictional_held_tip('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
     [...args,reference.recoveryEpoch,reference.operationId,reference.tipRealizationId],signal);
    const result=parseHeldTipResult(value,businessId,reference);
    return privateJsonResponse(value as object,result.state==='conflict'?409:200);
   }
   if(route==='held-tip-retire'){
    const reference=parseHeldTipReference(input.reference);
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_held_tip('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.tipRealizationId,input.reason]);
     const parsed=parseHeldTipResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='held-tip-submit'){
    const tip=parseHeldTipInput(input),reference=tip.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.realize_fictional_held_tip('+authority
      +',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::date,$15::bigint,$16::bigint,$17::text,$18::uuid,$19::uuid,$20::uuid,$21::text,$22::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.tipRealizationId,tip.fundLotId,tip.customerId,
       tip.effectiveOn,tip.firstCent,tip.lastCent,tip.jurisdiction,tip.taxProfileId,tip.revenueMappingId,tip.taxMappingId,tip.customerIntentEvidence,tip.reason]);
     const parsed=parseHeldTipResult(value,businessId,reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&heldTipMatchesInput(parsed,tip));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='fund-application-options'){
    check(customerUuid(input.customerId)&&customerUuid(input.invoiceId)&&(input.effectiveOn===null||customerDate(input.effectiveOn)));
    const value=await database('SELECT crest_commands.read_fictional_customer_funds_application_options('+authority+',$9::uuid,$10::uuid,$11::date) AS result',
     [...args,input.customerId,input.invoiceId,input.effectiveOn],signal);
    parseFundApplicationOptions(value,businessId,input.customerId,input.invoiceId,input.effectiveOn);
    return privateJsonResponse(value as object);
   }
   if(route==='fund-application-receivable-options'){
    check(customerUuid(input.customerId)&&customerUuid(input.receivableId)&&(input.effectiveOn===null||customerDate(input.effectiveOn)));
    const value=await database('SELECT crest_commands.read_fictional_receivable_funds_application_options('+authority+',$9::uuid,$10::uuid,$11::date) AS result',
     [...args,input.customerId,input.receivableId,input.effectiveOn],signal);
    parseReceivableFundApplicationOptions(value,businessId,input.customerId,input.receivableId,input.effectiveOn);
    return privateJsonResponse(value as object);
   }
   if(route==='fund-application-lookup'){
    const reference=parseFundApplicationReference(input);
    const value=await database('SELECT crest_commands.lookup_fictional_customer_fund_application('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
     [...args,reference.recoveryEpoch,reference.operationId,reference.fundApplicationId],signal);
    const result=parseFundApplicationResult(value,businessId,reference);
    return privateJsonResponse(value as object,result.state==='conflict'?409:200);
   }
   if(route==='fund-application-retire'){
    const reference=parseFundApplicationReference(input.reference);
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_customer_fund_application('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.fundApplicationId,input.reason]);
     const parsed=parseFundApplicationResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='fund-application-submit'){
    const application=parseFundApplicationInput(input),reference=application.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.apply_fictional_customer_funds('+authority
      +',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::uuid,$15::date,$16::bigint,$17::bigint,$18::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.fundApplicationId,application.fundLotId,application.receivableId,
       application.customerId,application.effectiveOn,application.firstCent,application.lastCent,application.reason]);
     const parsed=parseFundApplicationResult(value,businessId,reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&fundApplicationMatchesInput(parsed,application));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='payment-correction-list'){
    check(customerUuid(input.customerId)&&customerUuid(input.invoiceId));
    const value=await database('SELECT crest_commands.list_fictional_invoice_payment_allocations('+authority+',$9::uuid,$10::uuid) AS result',
     [...args,input.customerId,input.invoiceId],signal);
    parseInvoicePaymentAllocations(value,businessId,input.customerId,input.invoiceId);
    return privateJsonResponse(value as object);
   }
   if(route==='payment-correction-options'){
    check(customerUuid(input.customerId)&&customerUuid(input.allocationId)&&(input.effectiveOn===null||customerDate(input.effectiveOn)));
    const value=await database('SELECT crest_commands.read_fictional_allocation_unapplication_options('+authority+',$9::uuid,$10::uuid,$11::date) AS result',
     [...args,input.customerId,input.allocationId,input.effectiveOn],signal);
    parseAllocationUnapplicationOptions(value,businessId,input.customerId,input.allocationId,input.effectiveOn);
    return privateJsonResponse(value as object);
   }
   if(route==='payment-correction-lookup'){
    const reference=parseAllocationUnapplicationReference(input);
    const value=await database('SELECT crest_commands.lookup_fictional_allocation_unapplication('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
     [...args,reference.recoveryEpoch,reference.operationId,reference.unapplicationId],signal);
    const result=parseAllocationUnapplicationResult(value,businessId,reference);
    return privateJsonResponse(value as object,result.state==='conflict'?409:200);
   }
   if(route==='payment-correction-retire'){
    const reference=parseAllocationUnapplicationReference(input.reference);
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_allocation_unapplication('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.unapplicationId,input.reason]);
     const parsed=parseAllocationUnapplicationResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='payment-correction-submit'){
    const correction=parseAllocationUnapplicationInput(input),reference=correction.reference;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.unapply_fictional_payment_allocation('+authority
      +',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::uuid,$15::date,$16::bigint,$17::bigint,$18::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.unapplicationId,correction.allocationId,correction.customerId,
       correction.fundsMappingId,correction.effectiveOn,correction.firstCent,correction.lastCent,correction.reason]);
     const parsed=parseAllocationUnapplicationResult(value,businessId,reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&allocationUnapplicationMatchesInput(parsed,correction));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='customer-funds-report'){
    check(input.throughOn===null||customerDate(input.throughOn));
    const value=await reportDatabase('SELECT crest_commands.'+(ownerActualReturns?'read_fictional_customer_funds_v157':ownerMoneyReports?'read_fictional_customer_funds_with_owner_money':feeReports?'read_fictional_customer_funds_with_fees':'read_fictional_customer_funds')+'('+authority+',$9::date) AS result',
     [...args,input.throughOn]);
    parseCustomerFundsReport(value,businessId,input.throughOn);
    return privateJsonResponse(value as object);
   }
   if(route==='receivable-aging'){
    check(input.throughOn===null||customerDate(input.throughOn));
    const value=await reportDatabase('SELECT crest_commands.'+(ownerActualReturns?'read_fictional_receivable_aging_v157':ownerMoneyReports?'read_fictional_receivable_aging_with_owner_money':feeReports?'read_fictional_receivable_aging_with_fees':'read_fictional_receivable_aging')+'('+authority+',$9::date) AS result',
     [...args,input.throughOn]);
    parseReceivableAging(value,businessId,input.throughOn);
    return privateJsonResponse(value as object);
   }
   if(route==='trial-balance'){
    check(input.throughOn===null||customerDate(input.throughOn));
    const command=supplierPayablePosting?'read_fictional_trial_balance_v11':refundTransfers?'read_fictional_trial_balance_v10':collectionFailures?'read_fictional_trial_balance_v9':tipReturns?'read_fictional_trial_balance_v8':excessReturns?'read_fictional_trial_balance_v7':serviceRefunds?'read_fictional_trial_balance_v6':invoiceCredits?'read_fictional_trial_balance_v5':heldTips?'read_fictional_trial_balance_v4':fundApplications?'read_fictional_trial_balance_v3'
     :paymentCorrections?'read_fictional_trial_balance_v2':'read_fictional_trial_balance';
    const value=await database('SELECT crest_commands.'+command+'('+authority+',$9::date) AS result',
     [...args,input.throughOn],signal);
    if(supplierPayablePosting)parseFictionalTrialBalanceV11(value,businessId,input.throughOn);
    else if(refundTransfers)parseFictionalTrialBalanceV10(value,businessId,input.throughOn);
    else if(collectionFailures)parseFictionalTrialBalanceV9(value,businessId,input.throughOn);
    else if(tipReturns)parseFictionalTrialBalanceV8(value,businessId,input.throughOn);
    else if(excessReturns)parseFictionalTrialBalanceV7(value,businessId,input.throughOn);
    else if(serviceRefunds)parseFictionalTrialBalanceV6(value,businessId,input.throughOn);
    else if(invoiceCredits)parseFictionalTrialBalanceV5(value,businessId,input.throughOn);
    else if(heldTips)parseFictionalTrialBalanceV4(value,businessId,input.throughOn);
    else if(fundApplications)parseFictionalTrialBalanceV3(value,businessId,input.throughOn);
    else if(paymentCorrections)parseFictionalTrialBalanceV2(value,businessId,input.throughOn);
    else parseFictionalTrialBalance(value,businessId,input.throughOn);
    return privateJsonResponse(value as object);
   }
   if(route==='posted-journal'){
    const {throughOn,accountId,afterLineId}=input;
    check(customerDate(throughOn)&&(accountId===null||customerUuid(accountId))&&(afterLineId===null||customerUuid(afterLineId)));
    const command=supplierPayablePosting?'read_fictional_journal_v16':collectionFailureTipReinstatements?'read_fictional_journal_v15':collectionFailureGroupedRecredits?'read_fictional_journal_v14':collectionFailureRecredits?'read_fictional_journal_v13':refundTransferFees?'read_fictional_journal_v12':directReceiptTips?'read_fictional_journal_v11':refundTransfers?'read_fictional_journal_v10':collectionFailures?'read_fictional_journal_v9':tipReturns?'read_fictional_journal_v8':excessReturns?'read_fictional_journal_v7':serviceRefunds?'read_fictional_journal_v6':invoiceCredits?'read_fictional_journal_v5':heldTips?'read_fictional_journal_v4':fundApplications?'read_fictional_journal_v3'
     :paymentCorrections?'read_fictional_journal_v2':'read_fictional_journal';
    const pageSize=supplierPayablePosting||collectionFailureTipReinstatements?fictionalJournalV15PageSize:collectionFailureGroupedRecredits?fictionalJournalV14PageSize:collectionFailureRecredits?fictionalJournalV13PageSize:refundTransferFees?fictionalJournalV12PageSize:directReceiptTips?fictionalJournalV11PageSize:refundTransfers?fictionalJournalV10PageSize:collectionFailures?fictionalJournalV9PageSize:tipReturns?fictionalJournalV8PageSize:excessReturns?fictionalJournalV7PageSize:serviceRefunds?fictionalJournalV6PageSize:invoiceCredits?fictionalJournalV5PageSize:heldTips?fictionalJournalV4PageSize:fundApplications?fictionalJournalV3PageSize
     :paymentCorrections?fictionalJournalV2PageSize:fictionalJournalPageSize;
    const value=await database('SELECT crest_commands.'+command+'('+authority+',$9::date,$10::uuid,$11::uuid,$12::integer) AS result',
     [...args,throughOn,accountId,afterLineId,pageSize],signal);
    if(supplierPayablePosting)parseFictionalJournalV16(value,businessId,throughOn,accountId,afterLineId);
    else if(collectionFailureTipReinstatements)parseFictionalJournalV15(value,businessId,throughOn,accountId,afterLineId);
    else if(collectionFailureGroupedRecredits)parseFictionalJournalV14(value,businessId,throughOn,accountId,afterLineId);
    else if(collectionFailureRecredits)parseFictionalJournalV13(value,businessId,throughOn,accountId,afterLineId);
    else if(refundTransferFees)parseFictionalJournalV12(value,businessId,throughOn,accountId,afterLineId);
    else if(directReceiptTips)parseFictionalJournalV11(value,businessId,throughOn,accountId,afterLineId);
    else if(refundTransfers)parseFictionalJournalV10(value,businessId,throughOn,accountId,afterLineId);
    else if(collectionFailures)parseFictionalJournalV9(value,businessId,throughOn,accountId,afterLineId);
    else if(tipReturns)parseFictionalJournalV8(value,businessId,throughOn,accountId,afterLineId);
    else if(excessReturns)parseFictionalJournalV7(value,businessId,throughOn,accountId,afterLineId);
    else if(serviceRefunds)parseFictionalJournalV6(value,businessId,throughOn,accountId,afterLineId);
    else if(invoiceCredits)parseFictionalJournalV5(value,businessId,throughOn,accountId,afterLineId);
    else if(heldTips)parseFictionalJournalV4(value,businessId,throughOn,accountId,afterLineId);
    else if(fundApplications)parseFictionalJournalV3(value,businessId,throughOn,accountId,afterLineId);
    else if(paymentCorrections)parseFictionalJournalV2(value,businessId,throughOn,accountId,afterLineId);
    else parseFictionalJournal(value,businessId,throughOn,accountId,afterLineId);
    return privateJsonResponse(value as object);
   }
   if(route==='expense-post-funding'){
    const current=(await context(cookie,businessId,signal)).forServer();
    if(current.writeState!=='ready')return privateJsonResponse({state:'recovery_paused'},409);
    const epoch=current.recoveryEpoch;
    check(customerUuid(epoch)&&input.reviewEpoch===epoch);
    const save=parseFundedExpense(input.save);
    const result=await database.commandTransaction(async query=>{
     if(!await reviewedBooksAvailable(query,true))return null;
     let wire:unknown;
     const submit=async(sql:string,params:unknown[])=>{
      submitted=true;
      wire=await query(sql,params);
      return wire;
     };
     const command='personalFunding' in save?saveMixedOwnerExpense:saveOwnerCustodyExpense;
     const parsed=await command(submit,args,businessId,epoch,save);
     // The recovery endpoint verifies the full retired reference again in the browser.
     return {value:wire as object,state:parsed.state};
    },signal);
    if(result===null)return financeAccountFailure(404);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='expense-post-options'){
    check(customerUuid(input.expenseId));
    const value=await database('SELECT crest_commands.read_fictional_same_day_expense_options('+authority+',$9::uuid) AS result',
     [...args,input.expenseId],signal);
    parsePaidExpenseOptions(value,businessId,input.expenseId);
    return privateJsonResponse(value as object);
   }
   if(route==='expense-post-lookup'){
    const reference=parseSameDayExpenseReference(input);
    const value=await database('SELECT crest_commands.lookup_fictional_same_day_expense('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
     [...args,reference.recoveryEpoch,reference.operationId,reference.postedExpenseId],signal);
    parsePaidExpenseResult(value,businessId,reference);
    return privateJsonResponse(value as object);
   }
   if(route==='expense-post-retire'){
    const reference=parseSameDayExpenseReference(input.reference);
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_fictional_same_day_expense('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.postedExpenseId,input.reason]);
     const parsed=parsePaidExpenseResult(value,businessId,reference);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='expense-post-submit'){
    const expense=parseSameDayExpenseInput(input),{reference}=expense;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.post_fictional_same_day_expense('+authority+
      ',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::uuid,$15::bigint,$16::uuid,$17::date,$18::date,$19::text,$20::bigint,$21::uuid,$22::text,$23::text,$24::text,$25::jsonb) AS result',
     [...args,reference.recoveryEpoch,reference.operationId,reference.postedExpenseId,expense.expenseId,expense.expenseRevision,
      expense.channelId,expense.channelVersion,expense.mappingId,expense.incurredOn,expense.paidOn,expense.purchaseTaxTreatment,
      expense.purchaseTaxCents,expense.receiptId,expense.missingReceiptReason,expense.unknownVendorReason,expense.reviewReason,expense.externalIdentity]);
     const parsed=parseSameDayExpenseResult(value,businessId,reference);
     check(parsed.state==='conflict'||parsed.state==='retired'||parsed.state==='committed'&&sameDayExpenseMatchesInput(parsed,expense));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='invoice-outstanding'){
    check(customerUuid(input.customerId)&&customerUuid(input.invoiceId));
    const value=await database('SELECT crest_commands.read_fictional_invoice_outstanding('+authority+',$9::uuid,$10::uuid) AS result',
     [...args,input.customerId,input.invoiceId],signal);
    parseInvoiceOutstanding(value,businessId,input.customerId,input.invoiceId);
    return privateJsonResponse(value as object);
   }
   if(route==='receipt-options'){
    check(customerUuid(input.customerId)&&(input.actualOn===null||customerDate(input.actualOn)));
    const command=excessReceipts?'read_direct_fictional_receipt_funds_options':'read_direct_fictional_receipt_options';
    const value=await database('SELECT crest_commands.'+command+'('+authority+',$9::uuid,$10::date) AS result',
     [...args,input.customerId,input.actualOn],signal);
    parseDirectReceiptOptions(value,businessId,input.customerId,input.actualOn,excessReceipts);
    return privateJsonResponse(value as object);
   }
   if(route.startsWith('period-closing-')){
    if(!await database.commandTransaction(periodClosingAvailable,signal))return financeAccountFailure(404);
    if(route==='period-closing-lookup')return privateJsonResponse(await database.commandTransaction(query=>recoverPeriodClosing(query,args,businessId,input.reference),signal));
    if(route==='period-closing-retire'){
     const reference=parsePeriodClosingReference(input.reference);check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===input.reviewEpoch&&current.writeState==='ready');
     return privateJsonResponse(await database.commandTransaction(async query=>{submitted=true;return retirePeriodClosing(query,args,businessId,input.reviewEpoch as string,reference,input.reason as string);},signal));
    }
    check(customerDate(input.requestedOn));const requestedOn=input.requestedOn;
    const save=route==='period-closing-save'?parsePeriodClosingBody(input.save):null;
    if(save){check(customerUuid(input.reviewEpoch)&&save.reference.recoveryEpoch===input.reviewEpoch);const current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===input.reviewEpoch&&current.writeState==='ready');}
    else check(route==='period-closing-review'&&customerUuid(input.periodId)&&customerVersion(input.expectedGeneration,true));
    const result=await closeTransaction(async query=>{
     const setup=parseInvoiceSetupRead(await query('SELECT crest_commands.read_fictional_invoice_setup('+authority+',$9::date) AS result',[...args,requestedOn]),businessId,requestedOn),p=setup.period;
     const periodId=save?.periodId??input.periodId,generation=save?.expectedGeneration??input.expectedGeneration;
     check(p&&p.id===periodId&&typeof generation==='string');
     // A duplicate save must recover its original even after the month changes.
     // The save adapter checks current generation after its original lookup.
     if(!save&&(p.generation!==generation||p.state!=='open'))return {state:'conflict' as const,reason:'generation' as const};
     const binding={businessId,periodId:p.id,generation,startsOn:p.startsOn,throughOn:p.throughOn,timeZone:p.timeZone,state:'open' as const};
     if(save)submitted=true;
     const outcome=await(save?savePeriodClosing(query,args,businessId,input.reviewEpoch as string,save,binding):reviewPeriodClosing(query,args,businessId,binding,input.confirmation));
     check(Buffer.byteLength(JSON.stringify(outcome))<=8388608);return outcome;
    },signal);
    return privateJsonResponse(result,result.state==='conflict'||result.state==='blocked'?409:200);
   }
   if(route.startsWith('period-reopening-')){
    if(!await database.commandTransaction(periodReopeningAvailable,signal))return financeAccountFailure(404);
    const save=route==='period-reopening-save'?parsePeriodReopeningBody(input.save):null,reference=save?.reference??parsePeriodReopeningReference(input.reference);
    if(route==='period-reopening-lookup')return privateJsonResponse(await database.commandTransaction(async query=>{const result=await recoverPeriodReopening(query,args,businessId,reference);check(Buffer.byteLength(JSON.stringify(result))<=8388608);return result;},signal));
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&current.writeState==='ready');
    if(save)check(save.reference.recoveryEpoch===epoch);else check(route==='period-reopening-retire'&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{submitted=true;const result=await(save?savePeriodReopening(query,args,businessId,epoch,save):retirePeriodReopening(query,args,businessId,epoch,reference,input.reason as string));check(Buffer.byteLength(JSON.stringify(result))<=8388608);return result;},signal);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('custody-initial-review-')){
    if(!await database.commandTransaction(custodyInitialReviewsAvailable,signal))return financeAccountFailure(404);
    if(route==='custody-initial-review-history')return privateJsonResponse(await database.commandTransaction(query=>readCustodyInitialReviewHistory(query,args,businessId,input),signal));
    if(route==='custody-initial-review-inventory'){const result=await database.commandTransaction(query=>readOwnerCustodyInitialInterval(query,args,businessId,input),signal);return privateJsonResponse(result.raw as object);}
    if(route==='custody-initial-review-lookup')return privateJsonResponse(await database.commandTransaction(query=>recoverCustodyInitialReview(query,args,businessId,input),signal));
    if(route==='custody-initial-review-status'){check(customerUuid(input.reviewId));return privateJsonResponse(await database.commandTransaction(query=>readCustodyInitialReviewStatus(query,args,businessId,input.reviewId as string),signal));}
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&current.writeState==='ready');
    const result=await database.commandTransaction(async query=>{submitted=true;if(route==='custody-initial-review-save')return saveCustodyInitialReview(query,args,businessId,epoch,input.save);check(route==='custody-initial-review-retire'&&financeAccountReviewReason(input.reason));return retireCustodyInitialReview(query,args,businessId,epoch,input.reference,input.reason as string);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('custody-interval-review-')){
    if(!await database.commandTransaction(custodyIntervalReviewsAvailable,signal))return financeAccountFailure(404);
    if(route==='custody-interval-review-history'){if(!await database.commandTransaction(custodyReviewHistoryAvailable,signal))return financeAccountFailure(404);return privateJsonResponse(await database.commandTransaction(query=>readCustodyReviewHistory(query,args,businessId,input),signal));}
    if(route==='custody-interval-review-inventory'){
     const selection=parseOwnerCustodyIntervalRequest(input),value=await database.commandTransaction(query=>query('SELECT crest_commands.read_fictional_owner_custody_interval_alias_inventory('+authority+',$9::uuid,$10::date,$11::date) AS result',[...args,selection.channelId,selection.fromExclusiveOn,selection.throughOn]),signal);
     reviewOwnerCustodyIntervalAliases(value,businessId,selection);return privateJsonResponse(value as object);
    }
    if(route==='custody-interval-review-lookup')return privateJsonResponse(await database.commandTransaction(query=>recoverCustodyIntervalReview(query,args,businessId,input),signal));
    if(route==='custody-interval-review-status'){check(customerUuid(input.reviewId));return privateJsonResponse(await database.commandTransaction(query=>readCustodyIntervalReviewStatus(query,args,businessId,input.reviewId as string),signal));}
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&current.writeState==='ready');
    const result=await database.commandTransaction(async query=>{submitted=true;if(route==='custody-interval-review-save')return saveCustodyIntervalReview(query,args,businessId,epoch,input.save);check(route==='custody-interval-review-retire'&&financeAccountReviewReason(input.reason));return retireCustodyIntervalReview(query,args,businessId,epoch,input.reference,input.reason as string);},signal);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('owner-external-alias-')||route==='owner-custody-interval-aliases'){
    if(!await database.commandTransaction(ownerExternalAliasesAvailable,signal))return financeAccountFailure(404);
    if(route==='owner-external-alias-workspace'){check(customerUuid(input.envelopeId));const value=await database.commandTransaction(query=>query('SELECT crest_commands.read_fictional_owner_external_alias_workspace('+authority+',$9::uuid) AS result',[...args,input.envelopeId]),signal);parseOwnerExternalAliasWorkspace(value,businessId,input.envelopeId);return privateJsonResponse(value as object);}
    if(route==='owner-custody-interval-aliases'){const selection=parseOwnerCustodyIntervalRequest(input),value=await database.commandTransaction(query=>query('SELECT crest_commands.read_fictional_owner_custody_interval_alias_inventory('+authority+',$9::uuid,$10::date,$11::date) AS result',[...args,selection.channelId,selection.fromExclusiveOn,selection.throughOn]),signal);reviewOwnerCustodyIntervalAliases(value,businessId,selection);return privateJsonResponse(value as object);}
    if(route==='owner-external-alias-lookup')return privateJsonResponse(await database.commandTransaction(query=>lookupOwnerExternalAlias(query,args,businessId,input),signal));
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&current.writeState==='ready');
    const result=await database.commandTransaction(async query=>{submitted=true;if(route==='owner-external-alias-save')return saveOwnerExternalAlias(query,args,businessId,epoch,input.save);check(route==='owner-external-alias-retire'&&financeAccountReviewReason(input.reason));return retireOwnerExternalAlias(query,args,businessId,epoch,input.reference,input.reason as string);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route.startsWith('custody-receipt-')){
    const feeRoute=route==='custody-receipt-options'||route==='custody-receipt-fee-record',plainRoute=route==='custody-receipt-plain-options'||route==='custody-receipt-record';
    const plainAvailable=await database.commandTransaction(custodyReceiptsAvailable,signal),feeAvailable=embeddedReceiptFees&&await database.commandTransaction(custodyReceiptFeesAvailable,signal);
    if(feeRoute?!feeAvailable:plainRoute?!plainAvailable:!plainAvailable&&!feeAvailable)return financeAccountFailure(404);
    if(route==='custody-receipt-plain-options'){check(customerUuid(input.customerId)&&(input.actualOn===null||customerDate(input.actualOn)));const value=await database.commandTransaction(query=>query('SELECT crest_commands.read_fictional_owner_custody_receipt_options('+authority+',$9::uuid,$10::date) AS result',[...args,input.customerId,input.actualOn]),signal);parseDirectReceiptOptions(value,businessId,input.customerId,input.actualOn,true);return privateJsonResponse(value as object);}
    if(route==='custody-receipt-options')return privateJsonResponse(await database.commandTransaction(query=>readCustodyReceiptOptions(query,args,businessId,input),signal));
    if(route==='custody-receipt-lookup')return privateJsonResponse(await database.commandTransaction(query=>lookupOwnerCustodyReceipt(query,args,businessId,input),signal));
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&current.writeState==='ready');
    if(route==='custody-receipt-record'){const result=await database.commandTransaction(async query=>{submitted=true;return saveOwnerCustodyReceipt(query,args,businessId,epoch,input.save);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);}
    if(route==='custody-receipt-fee-record'){
     const result=await database.commandTransaction(async query=>{submitted=true;return saveOwnerCustodyReceiptWithFee(query,args,businessId,epoch,input.save);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
    }
    check(route==='custody-receipt-retire'&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{submitted=true;return recoverOwnerCustodyReceipt(query,args,businessId,epoch,input.reference,input.reason as string);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='receipt-fee-options'||route==='receipt-fee-record'){
    if(!await database.commandTransaction(receiptFeesAvailable,signal))return financeAccountFailure(404);
    if(route==='receipt-fee-options'){const result=await database.commandTransaction(query=>readMoneyAccountFeeOptions(query,args,businessId,input.actualOn),signal);return privateJsonResponse(result);}
    check(customerUuid(input.reviewEpoch));const epoch=input.reviewEpoch,current=(await context(cookie,businessId,signal)).forServer();check(current.recoveryEpoch===epoch&&current.writeState==='ready');
    const result=await database.commandTransaction(async query=>{submitted=true;return saveDirectReceiptWithFeeIdentity(query,args,businessId,epoch,input.save);},signal);return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='receipt-tip-options'){
    check(customerUuid(input.customerId)&&customerDate(input.actualOn)&&(input.jurisdiction===null
      ||financeAccountReviewReason(input.jurisdiction)&&[...input.jurisdiction].length<=200));
    const value=await database('SELECT crest_commands.read_direct_fictional_receipt_tip_options('+authority+',$9::uuid,$10::date,$11::text) AS result',
     [...args,input.customerId,input.actualOn,input.jurisdiction],signal);
    parseDirectReceiptTipOptions(value,businessId,input.customerId,input.actualOn,input.jurisdiction);
    return privateJsonResponse(value as object);
   }
   if(route==='receipt-lookup'){
    const reference=parseDirectReceiptReference(input);
    const value=await database('SELECT crest_commands.lookup_direct_fictional_receipt('+authority+',$9::uuid,$10::uuid,$11::uuid) AS result',
     [...args,reference.recoveryEpoch,reference.operationId,reference.paymentId],signal);
    parseDirectReceiptResultForFeeMode(value,businessId,reference,embeddedReceiptFees);
    return privateJsonResponse(value as object);
   }
   if(route==='receipt-retire'){
    const reference=parseDirectReceiptReference(input.reference);
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_direct_fictional_receipt('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::text) AS result',
      [...args,input.reviewEpoch,reference.operationId,reference.recoveryEpoch,reference.paymentId,input.reason]);
     const parsed=parseDirectReceiptResultForFeeMode(value,businessId,reference,embeddedReceiptFees);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='receipt-record'||route==='receipt-tip-record'){
    const receipt=parseDirectReceiptInput(input),reference=receipt.reference;
    check(route==='receipt-tip-record'?receipt.tip!==undefined&&directReceiptTips:receipt.tip===undefined);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const mapping=receipt.fundsMappingId,tip=receipt.tip;
     const command=tip?'record_direct_fictional_receipt_with_tip'
      :mapping?'record_direct_fictional_receipt_with_funds':'record_direct_fictional_receipt';
     const signature=authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::uuid,$14::bigint,$15::date,$16::bigint,$17::text,$18::text,$19::jsonb,$20::jsonb';
     const value=await query('SELECT crest_commands.'+command+'('+signature+(mapping?',$21::uuid':'')+(tip?',$22::jsonb':'')+') AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.paymentId,receipt.customerId,receipt.channelId,
       receipt.channelVersion,receipt.actualOn,receipt.grossCents,receipt.confirmation,receipt.distinctReason,receipt.externalIdentity,receipt.applications,
       ...(mapping?[mapping]:[]),...(tip?[tip]:[])]);
     const parsed=parseDirectReceiptResult(value,businessId,reference);
     check(parsed.state==='conflict'||parsed.state==='committed'&&directReceiptMatchesInput(parsed,receipt));
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='invoice-setup-read'){
    check(input.requestedOn===null||customerDate(input.requestedOn));
    const value=await database('SELECT crest_commands.read_fictional_invoice_setup('+authority+',$9::date) AS result',
     [...args,input.requestedOn],signal);
    parseInvoiceSetupRead(value,businessId,input.requestedOn);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-setup-save'){
    const write=parseInvoiceSetupWrite(input);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.configure_fictional_invoice_setup('+authority+',$9::uuid,$10::uuid,$11::jsonb) AS result',
      [...args,write.recoveryEpoch,write.operationId,write.request]);
     const parsed=parseInvoiceSetupResult(value,businessId,write);
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='invoice-preparation'){
    check(customerUuid(input.jobId));
    const value=await database('SELECT crest_commands.read_invoice_preparation('+authority+',$9::uuid) AS result',
     [...args,input.jobId],signal);
    parseInvoicePreparation(value,businessId,input.jobId);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-issue-tax-review'){
    const review=parseInvoiceIssueTaxRequest(input);
    const value=await database('SELECT crest_commands.review_invoice_issue_accounts('+authority+',$9::uuid,$10::bigint,$11::jsonb) AS result',
     [...args,review.draftId,review.revision,review.jurisdictions],signal);
    parseInvoiceIssueReadiness(value,businessId,review);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-issue-prepare'){
    const review=parseInvoiceIssueTaxRequest(input);
    const value=await database('SELECT crest_commands.prepare_reviewed_invoice_issue('+authority+',$9::uuid,$10::bigint,$11::jsonb) AS result',
     [...args,review.draftId,review.revision,review.jurisdictions],signal);
    parseReviewedInvoiceIssue(value,businessId,review);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-issue-read'){
    check(customerUuid(input.draftId));
    const value=await database('SELECT crest_commands.read_issued_invoice('+authority+',$9::uuid) AS result',[...args,input.draftId],signal);
    parseIssuedInvoice(value,businessId,input.draftId);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-issue-tax-mapping-read'){
    check(invoiceTaxJurisdiction(input.jurisdiction));
    const value=await database('SELECT crest_commands.read_invoice_tax_payable_mapping('+authority+',$9::text) AS result',
     [...args,input.jurisdiction],signal);
    parseInvoiceTaxMappingEditor(value,businessId,input.jurisdiction);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-issue-tax-mapping-lookup'){
    const ref=parseInvoiceTaxMappingReference(input);
    const value=await database('SELECT crest_commands.lookup_invoice_tax_payable_mapping_approval('+authority
     +',$9::uuid,$10::uuid,$11::text,$12::bigint) AS result',
     [...args,ref.operationId,ref.recoveryEpoch,ref.jurisdiction,ref.expectedVersion],signal);
    parseInvoiceTaxMappingResult(value,businessId,ref);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-issue-tax-mapping-approve'){
    const approval=parseInvoiceTaxMappingApproval(input.approval);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.approve_invoice_tax_payable_mapping('+authority
      +',$9::uuid,$10::uuid,$11::text,$12::bigint,$13::uuid,$14::date,$15::text) AS result',
      [...args,approval.recoveryEpoch,approval.operationId,approval.jurisdiction,approval.expectedVersion,approval.accountId,
       approval.effectiveFrom,approval.reason]);
     const parsed=parseInvoiceTaxMappingResult(value,businessId,approval,approval);
     check(parsed.state!=='absent');
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='invoice-issue-exemption-read'){
    const target=parseInvoiceExemptionTarget(input);
    const value=await database('SELECT crest_commands.read_invoice_exemption_evidence('+authority
     +',$9::uuid,$10::bigint,$11::uuid,$12::text,$13::uuid) AS result',
     [...args,target.draftId,target.draftRevision,target.outcomeId,target.jurisdiction,target.profileId],signal);
    parseInvoiceExemptionEditor(value,businessId,target);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-issue-exemption-approve'){
    const approval=parseInvoiceExemptionApproval(input.approval),target=approval.target;
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.approve_invoice_exemption_evidence('+authority
      +',$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::uuid,$14::text,$15::uuid,$16::bigint,$17::date,$18::date,$19::text,$20::text) AS result',
      [...args,approval.recoveryEpoch,approval.operationId,target.draftId,target.draftRevision,target.outcomeId,target.jurisdiction,
       target.profileId,approval.expectedVersion,approval.validFrom,approval.validThrough,approval.evidenceReference,approval.reason]);
     const parsed=parseInvoiceExemptionResult(value,businessId,approval);
     return {value:value as object,state:parsed.state};
    },signal);
    return privateJsonResponse(result.value,result.state==='conflict'?409:200);
   }
   if(route==='invoice-issue-lookup'||route==='invoice-issue-submit'||route==='invoice-issue-retire'){
    if(route==='invoice-issue-lookup'){
     const ref=parseInvoiceIssueReference(input);
     const value=await database('SELECT crest_commands.lookup_invoice_issue('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::bigint) AS result',
      [...args,ref.recoveryEpoch,ref.operationId,ref.draftId,ref.revision],signal);
     return privateJsonResponse(parseInvoiceIssueResult(value,businessId,ref));
    }
    if(route==='invoice-issue-retire'){
     const ref=parseInvoiceIssueReference(input.reference);
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_invoice_issue('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::text) AS result',
       [...args,input.reviewEpoch,ref.operationId,ref.recoveryEpoch,ref.draftId,ref.revision,input.reason]);
      const parsed=parseInvoiceIssueResult(value,businessId,ref);
      check(parsed.state!=='absent');
      return parsed;
     },signal);
     return privateJsonResponse(result,result.state==='conflict'?409:200);
    }
    const {reference:ref,jurisdictions,reviewDigest}=parseInvoiceIssueRequest(input);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.issue_reviewed_invoice('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::jsonb,$14::text) AS result',
      [...args,ref.recoveryEpoch,ref.operationId,ref.draftId,ref.revision,jurisdictions,reviewDigest]);
     const parsed=parseInvoiceIssueResult(value,businessId,ref);
     check(parsed.state!=='absent');
     return parsed;
    },signal);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='invoice-draft-list'){
    check(customerUuid(input.jobId)&&(input.afterDraft===null||customerUuid(input.afterDraft)));
    const value=await database('SELECT crest_commands.list_invoice_drafts('+authority+',$9::uuid,$10::uuid) AS result',
     [...args,input.jobId,input.afterDraft],signal);
    parseInvoiceDraftPage(value,businessId,input.jobId,input.afterDraft);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-draft-read'){
    check(customerUuid(input.draftId)&&(input.revision===null||customerVersion(input.revision)));
    const value=await database('SELECT crest_commands.read_invoice_draft('+authority+',$9::uuid,$10::bigint) AS result',
     [...args,input.draftId,input.revision],signal);
    parseInvoiceDraftRead(value,input.draftId,input.revision);
    return privateJsonResponse(value as object);
   }
   if(route==='invoice-draft-lookup'||route==='invoice-draft-save'||route==='invoice-draft-retire'){
    const ref=parseInvoiceDraftReference(route==='invoice-draft-lookup'?input:input.reference);
    if(route==='invoice-draft-lookup'){
     const value=await database('SELECT crest_commands.lookup_invoice_draft_operation('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::uuid) AS result',
      [...args,ref.operationId,ref.recoveryEpoch,ref.draftId,ref.expectedRevision,ref.jobId],signal);
     return privateJsonResponse(parseInvoiceDraftOperation(value,ref));
    }
    if(route==='invoice-draft-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const decision=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_invoice_draft_operation('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::uuid,$15::text) AS result',
       [...args,input.reviewEpoch,ref.operationId,ref.recoveryEpoch,ref.draftId,ref.expectedRevision,ref.jobId,input.reason]);
      const parsed=parseInvoiceDraftOperation(value,ref);
      check(parsed.state==='committed'||parsed.state==='retired'||parsed.state==='conflict'&&parsed.reason==='operation');
      return value as object;
     },signal);
     const result=parseInvoiceDraftOperation(decision,ref);
     return privateJsonResponse(decision,result.state==='conflict'?409:200);
    }
    const draft=parseInvoiceDraftInput(input.draft,ref);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.save_invoice_draft('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::uuid,$14::date,$15::uuid[],$16::text) AS result',
      [...args,ref.recoveryEpoch,ref.operationId,ref.draftId,ref.expectedRevision,ref.jobId,draft.dueOn,draft.outcomes,draft.cancelReason]);
     const parsed=parseInvoiceDraftOperation(value,ref);
     check(parsed.state==='committed'||parsed.state==='conflict');
     if(parsed.state==='committed'){
      const saved=parsed.receipt;
      check(draft.cancelReason===null?saved.state==='draft'&&saved.dueOn===draft.dueOn&&saved.lineCount===draft.outcomes.length
       :saved.state==='cancelled'&&saved.reason===draft.cancelReason);
     }
     return parsed;
    },signal);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   if(route==='channel-list'){
    check(input.afterChannel===null||customerUuid(input.afterChannel));
    const value=await database('SELECT crest_commands.read_money_channels('+authority+',$9::uuid,25) AS result',
     [...args,input.afterChannel],signal);
    parseMoneyChannelPage(value,businessId,input.afterChannel);
    return privateJsonResponse(value as object);
   }
   if(route==='channel-history'){
    check(customerUuid(input.channelId)&&(input.beforeVersion===null||customerVersion(input.beforeVersion)));
    const reader=historyEvidence?'read_money_channel_history_evidence':'read_money_channel_history';
    const value=await database('SELECT crest_commands.'+reader+'('+authority+',$9::uuid,$10::bigint,25) AS result',
     [...args,input.channelId,input.beforeVersion],signal);
    if(historyEvidence)parseMoneyChannelHistoryEvidence(value,businessId,input.channelId,input.beforeVersion);
    else parseMoneyChannelHistory(value,businessId,input.channelId,input.beforeVersion);
    return privateJsonResponse(value as object);
   }
   if(route==='channel-accounts'){
    check(moneyChannelKind(input.kind)&&moneyChannelScope(input.kind,input.ownershipScope)
     &&(input.afterCode===null||financeAccountCode(input.afterCode)));
    const value=await database('SELECT crest_commands.list_money_channel_accounts('+authority+',$9::text,$10::text,$11::text,25) AS result',
     [...args,input.kind,input.ownershipScope,input.afterCode],signal);
    parseMoneyChannelAccounts(value,businessId,input.kind,input.ownershipScope);
    return privateJsonResponse(value as object);
   }
   if(route==='channel-lookup'||route==='channel-save'||route==='channel-retire'){
    const reference=parseMoneyChannelReference(route==='channel-lookup'?input:input.reference);
    const original=[reference.operationId,reference.recoveryEpoch,reference.channelId,reference.expectedVersion];
    if(route==='channel-lookup'){
     const value=await database('SELECT crest_commands.lookup_money_channel_operation('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::bigint) AS result',
      [...args,...original],signal);
     parseMoneyChannelOperation(value,businessId,reference);
     return privateJsonResponse(value as object);
    }
    if(route==='channel-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_money_channel_operation('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::text) AS result',
       [...args,input.reviewEpoch,...original,input.reason]);
      const outcome=parseMoneyChannelOperation(value,businessId,reference);
      check(outcome.state!=='absent'&&(outcome.state!=='retired'||outcome.reviewEpoch===input.reviewEpoch));
      return {value:value as object,status:outcome.state==='conflict'?409:200};
     },signal);
     return privateJsonResponse(result.value,result.status);
    }
    const draft=parseMoneyChannelDraft(input.draft,reference.expectedVersion);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.save_money_channel('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::jsonb) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.channelId,reference.expectedVersion,draft]);
     const outcome=parseMoneyChannelOperation(value,businessId,reference);
     check(outcome.state==='conflict'||outcome.state==='committed'&&moneyChannelReceiptMatches(outcome.receipt,draft));
     return {value:value as object,status:outcome.state==='conflict'?409:200};
    },signal);
    return privateJsonResponse(result.value,result.status);
   }
   if(route==='tax-history'){
    const scope=parseFinanceTaxScope({jurisdiction:input.jurisdiction,applicability:input.applicability,serviceId:input.serviceId});
    check(input.beforeVersion===null||customerVersion(input.beforeVersion));
    const reader=historyEvidence?'read_finance_tax_profile_history_evidence':'read_finance_tax_profile_history';
    const value=await database('SELECT crest_commands.'+reader+'('+authority+',$9::text,$10::text,$11::uuid,$12::bigint,25) AS result',
     [...args,scope.jurisdiction,scope.applicability,scope.serviceId,input.beforeVersion],signal);
    if(historyEvidence)parseFinanceTaxHistoryEvidence(value,businessId,scope,input.beforeVersion);
    else parseFinanceTaxHistory(value,businessId,scope,input.beforeVersion);
    return privateJsonResponse(value as object);
   }
   if(route==='tax-preview'){
    const scope=parseFinanceTaxScope({jurisdiction:input.jurisdiction,applicability:input.applicability,serviceId:input.serviceId});
    check(customerDate(input.date)&&financeTaxCents(input.grossCents)&&financeTaxCents(input.discountCents)
     &&BigInt(input.discountCents)<=BigInt(input.grossCents));
    const value=await database('SELECT crest_commands.preview_finance_tax_charge('+authority+',$9::text,$10::text,$11::uuid,$12::date,$13::bigint,$14::bigint) AS result',
     [...args,scope.jurisdiction,scope.applicability,scope.serviceId,input.date,input.grossCents,input.discountCents],signal);
    parseFinanceTaxPreview(value,businessId,scope,input.date,input.grossCents,input.discountCents);
    return privateJsonResponse(value as object);
   }
   if(route==='tax-operation'||route==='tax-approve'||route==='tax-retire'){
    const reference=parseFinanceTaxReference(route==='tax-operation'?input:input.reference);
    const original=[reference.operationId,reference.recoveryEpoch,reference.expectedVersion];
    if(route==='tax-operation'){
     const value=await database('SELECT crest_commands.lookup_finance_tax_profile_approval('+authority+',$9::uuid,$10::uuid,$11::bigint) AS result',
      [...args,...original],signal);
     const outcome=parseFinanceTaxOperation(value,businessId,reference);
     check(outcome.state!=='committed'||outcome.receipt.reviewedBy===verified.actorId);
     return privateJsonResponse(value as object);
    }
    if(route==='tax-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_finance_tax_profile_approval('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::text) AS result',
       [...args,input.reviewEpoch,...original,input.reason]);
      const outcome=parseFinanceTaxOperation(value,businessId,reference);
      check(outcome.state!=='absent'&&(outcome.state!=='retired'||outcome.receipt.reviewEpoch===input.reviewEpoch)
       &&(outcome.state!=='committed'||outcome.receipt.reviewedBy===verified.actorId));
      return {value:value as object,status:outcome.state==='conflict'?409:200};
     },signal);
     return privateJsonResponse(result.value,result.status);
    }
    const approval=parseFinanceTaxApproval(input.approval);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.approve_finance_tax_profile('+authority+',$9::uuid,$10::uuid,$11::text,$12::text,$13::uuid,$14::bigint,$15::date,$16::text,$17::numeric,$18::text,$19::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,approval.jurisdiction,approval.applicability,approval.serviceId,
       reference.expectedVersion,approval.effectiveFrom,approval.treatment,approval.rate,approval.verificationEvidence,approval.reason]);
     const outcome=parseFinanceTaxOperation(value,businessId,reference);
     check(outcome.state==='conflict'||outcome.state==='committed'&&outcome.receipt.reviewedBy===verified.actorId
      &&matchesFinanceTaxApproval(outcome.receipt,approval));
     return {value:value as object,status:outcome.state==='conflict'?409:200};
    },signal);
    return privateJsonResponse(result.value,result.status);
   }
   if(route==='mapping-category-accounts'){
    check(categoryMappings&&expenseCategoryMappingPurpose(input.purpose)
     &&(input.afterCode===null||financeAccountCode(input.afterCode)));
    const value=await database('SELECT crest_commands.list_expense_category_mapping_accounts('+authority+',$9::text,$10::text,25) AS result',
     [...args,input.purpose,input.afterCode],signal);
    parseExpenseCategoryMappingAccounts(value,businessId,input.purpose);
    return privateJsonResponse(value as object);
   }
   if(route==='mapping-at'){
    check(mappingPurpose(input.purpose)&&customerDate(input.date));
    const value=await database('SELECT crest_commands.resolve_fixed_finance_mapping('+authority+',$9::text,$10::date) AS result',
     [...args,input.purpose,input.date],signal);
    check(parseFinanceMappingAt(value,input.purpose,input.date));
    return privateJsonResponse(value as object);
   }
   if(route==='mapping-history'){
    check(mappingPurpose(input.purpose)&&(input.beforeVersion===null||customerVersion(input.beforeVersion)));
    const reader=mappingHistoryEvidence?'read_finance_mapping_history_evidence':'read_fixed_finance_mapping_history';
    const value=await database('SELECT crest_commands.'+reader+'('+authority+',$9::text,$10::bigint,25) AS result',
     [...args,input.purpose,input.beforeVersion],signal);
    if(mappingHistoryEvidence)parseFinanceMappingHistoryEvidence(value,businessId,input.purpose,input.beforeVersion);
    else parseFinanceMappingHistory(value,businessId,input.purpose,input.beforeVersion);
    return privateJsonResponse(value as object);
   }
   if(route==='mapping-editor'){
    check(fixedFinanceMappingPurpose(input.purpose));
    const value=await database('SELECT crest_commands.fixed_finance_mapping_editor('+authority+',$9::text) AS result',
     [...args,input.purpose],signal);
    parseFinanceMappingEditor(value,businessId,input.purpose);
    return privateJsonResponse(value as object);
   }
   if(route==='mapping-operation'||route==='mapping-approve'||route==='mapping-retire'){
    const reference=parseFinanceMappingReference(route==='mapping-operation'?input:input.reference);
    check(mappingPurpose(reference.purpose));
    const original=[reference.operationId,reference.recoveryEpoch,reference.purpose,reference.expectedVersion];
    if(route==='mapping-operation'){
     const value=await database('SELECT crest_commands.lookup_fixed_finance_mapping_operation('+authority+',$9::uuid,$10::uuid,$11::text,$12::bigint) AS result',
      [...args,...original],signal);
     parseFinanceMappingOperation(value,businessId,reference);
     return privateJsonResponse(value as object);
    }
    if(route==='mapping-retire'){
     check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
     const result=await database.commandTransaction(async query=>{
      submitted=true;
      const value=await query('SELECT crest_commands.retire_fixed_finance_mapping_approval('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::text,$13::bigint,$14::text) AS result',
       [...args,input.reviewEpoch,...original,input.reason]);
      const outcome=parseFinanceMappingOperation(value,businessId,reference);
      check(outcome.state!=='absent'&&(outcome.state!=='retired'||outcome.reviewEpoch===input.reviewEpoch));
      return {value:value as object,status:outcome.state==='conflict'?409:200};
     },signal);
     return privateJsonResponse(result.value,result.status);
    }
    const approval=parseFinanceMappingApproval(input.approval);
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.approve_fixed_finance_mapping('+authority+',$9::uuid,$10::uuid,$11::text,$12::bigint,$13::uuid,$14::date,$15::text) AS result',
      [...args,reference.recoveryEpoch,reference.operationId,reference.purpose,reference.expectedVersion,
       approval.accountId,approval.effectiveFrom,approval.reason]);
     const outcome=parseFinanceMappingOperation(value,businessId,reference);
     check(outcome.state==='conflict'||outcome.state==='committed'&&outcome.receipt.accountId===approval.accountId
      &&outcome.receipt.effectiveFrom===approval.effectiveFrom&&outcome.receipt.reason===approval.reason);
     return {value:value as object,status:outcome.state==='conflict'?409:200};
    },signal);
    return privateJsonResponse(result.value,result.status);
   }
   if(route==='list'){
    check((input.afterCode===null||financeAccountCode(input.afterCode))&&typeof input.includeArchived==='boolean');
    const value=await database('SELECT crest_commands.list_finance_accounts('+authority+',$9::text,$10::boolean,25) AS result',
     [...args,input.afterCode,input.includeArchived],signal);
    parseFinanceAccountPage(value,businessId);
    return privateJsonResponse(value as object);
   }
   if(route==='history'){
    check(customerUuid(input.accountId)&&customerVersion(input.afterVersion,true));
    const reader=historyEvidence?'read_finance_account_history_evidence':'read_finance_account_history';
    const value=await database('SELECT crest_commands.'+reader+'('+authority+',$9::uuid,$10::bigint,25) AS result',
     [...args,input.accountId,input.afterVersion],signal);
    if(historyEvidence)parseFinanceAccountHistoryEvidence(value,businessId,input.accountId,input.afterVersion);
    else parseFinanceAccountHistory(value,businessId,input.accountId,input.afterVersion);
    return privateJsonResponse(value as object);
   }
   const reference=parseFinanceAccountReference(route==='operation'?input:input.reference);
   const original=[reference.operationId,reference.recoveryEpoch,reference.accountId,reference.expectedVersion];
   if(route==='operation'){
    const value=await database('SELECT crest_commands.lookup_finance_account_operation('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::bigint) AS result',
     [...args,...original],signal);
    return privateJsonResponse(parseFinanceAccountResolution(value,businessId,reference));
   }
   if(route==='retire'){
    check(customerUuid(input.reviewEpoch)&&financeAccountReviewReason(input.reason));
    const result=await database.commandTransaction(async query=>{
     submitted=true;
     const value=await query('SELECT crest_commands.retire_finance_account_save('+authority+',$9::uuid,$10::uuid,$11::uuid,$12::uuid,$13::bigint,$14::text) AS result',
      [...args,input.reviewEpoch,...original,input.reason]);
     const decision=parseFinanceAccountResolution(value,businessId,reference);
     check(decision.state!=='absent'&&(decision.state!=='retired'||decision.receipt.reviewEpoch===input.reviewEpoch));
     return decision;
    },signal);
    return privateJsonResponse(result,result.state==='conflict'?409:200);
   }
   const draft=parseFinanceAccountDraft(input.draft,reference.expectedVersion);
   const result=await database.commandTransaction(async(query)=>{
    submitted=true;
    const value=await query('SELECT crest_commands.save_finance_account('+authority+',$9::uuid,$10::uuid,1,$11::uuid,$12::bigint,$13::jsonb) AS result',
     [...args,reference.recoveryEpoch,reference.operationId,reference.accountId,reference.expectedVersion,draft]);
    if(exact(value,['state','reason'])&&value.state==='conflict'&&(value.reason==='operation'||value.reason==='account'))return value;
    if(exact(value,['state','reason','currentVersion'])&&value.state==='conflict'&&value.reason==='version'
     &&customerVersion(value.currentVersion,true))return value;
    return parseFinanceAccountReceipt(value,businessId,reference);
   },signal);
   return privateJsonResponse(result,result.state==='conflict'?409:200);
  }catch(error){
   if(config.environment==='test')try{diagnostic?.(Object.freeze({stage:diagnosticStage,aborted:request.signal.aborted}));}catch{/* Diagnostics never change a private response. */}
   if(!submitted&&!request.signal.aborted&&error instanceof SessionAvailabilityError)return financeAccountFailure(503);
   // Context catalog discovery has no financial command outcome. A database
   // outage here returns unavailable without handing off partial capability headers.
   if(!submitted&&(diagnosticStage==='context-capabilities'||diagnosticStage.startsWith('context-capability-'))&&error instanceof Error&&error.message==='SESSION_DATABASE_FAILED')return financeAccountFailure(503);
   if(error instanceof Error&&(isBookRefusal(error.message)||isLegacyRefusal(error.message)))return privateJsonResponse({error:error.message},409);
   if(error instanceof Error&&ownerExternalAliasRefusals.some(reason=>reason===error.message))return privateJsonResponse({error:error.message},409);
   if(!submitted&&error instanceof Error&&['PERIOD_CLOSING_REVIEW_REQUIRED','PERIOD_CLOSING_PLAN_REQUIRED','PERIOD_CLOSE_SOURCE_SNAPSHOT_REQUIRED'].includes(error.message))return privateJsonResponse({error:error.message},409);
   if(!submitted&&error instanceof Error&&['OWNER_EXTERNAL_MATCH_REVIEW_REQUIRED','OWNER_EXTERNAL_MATCH_WORKSPACE_REQUIRED'].includes(error.message))return privateJsonResponse({error:error.message},409);
   if(!submitted&&error instanceof Error&&['OWNER_EXTERNAL_EVIDENCE_REVIEW_REQUIRED','OWNER_EXTERNAL_EVIDENCE_WORKSPACE_REQUIRED'].includes(error.message))return privateJsonResponse({error:error.message},409);
   if(error instanceof Error&&error.message==='FINANCE_MAPPING_NOT_READY')return privateJsonResponse({state:'unavailable'});
   if(error instanceof Error&&(invoiceCreditRefusal(error.message)||pairedInvoiceCreditRefusal(error.message)||serviceRefundRefusal(error.message)||
     excessReturnRefusal(error.message)||tipReturnRefusal(error.message)||collectionFailureRefusal(error.message)||collectionFailureRecreditRefusal(error.message)||refundTransferRefusal(error.message)||
     error.message==='REFUND_TRANSFER_OPTIONS_LIMIT'||
     error.message==='COLLECTION_FAILURE_OPTIONS_LIMIT'||error.message==='TIP_RETURN_OPTIONS_LIMIT'||error.message==='EXCESS_RETURN_OPTIONS_LIMIT'||
     error.message==='INVOICE_CREDIT_OPTIONS_LIMIT'||error.message==='SERVICE_REFUND_OPTIONS_LIMIT'))
    return privateJsonResponse({error:error.message},409);
   if(error instanceof Error&&openingTransferInputRefusals.some(reason=>reason===error.message))return privateJsonResponse({error:error.message},409);
   if(error instanceof Error&&businessTransferInputRefusals.some(reason=>reason===error.message))return privateJsonResponse({error:error.message},409);
   if(error instanceof Error&&periodCloseCountInputRefusals.some(reason=>reason===error.message))return privateJsonResponse({error:error.message},409);
   if(error instanceof Error&&openingJournalReviewRefusals.some(reason=>reason===error.message))return privateJsonResponse({error:error.message},409);
   if(error instanceof Error&&(error.message==='RECONCILIATION_ORIGINAL_REVIEW_REQUIRED'||reconciliationRefusals.some(reason=>reason===error.message)))return privateJsonResponse({error:error.message},409);
   if(error instanceof Error&&['RECOVERY_REVIEW_REQUIRED','FINANCE_ACCOUNT_SIGN_IN_REQUIRED','FINANCE_ACCOUNT_SETUP_REQUIRED',
    'STATEMENT_IMPORT_INPUT_REQUIRED','STATEMENT_IMPORT_DEDICATED_CHANNEL_REQUIRED','STATEMENT_IMPORT_FILE_ALREADY_RETAINED','STATEMENT_IMPORT_REVIEW_CHANGED',
    'STATEMENT_MATCH_DRAFT_INPUT_REQUIRED','STATEMENT_MATCH_DRAFT_SOURCE_REQUIRED','STATEMENT_MATCH_DRAFT_REVISION_CONFLICT',
    'SUPPLIER_BILL_DRAFT_INPUT_REQUIRED','SUPPLIER_BILL_DRAFT_INCURRED_DATE_REQUIRED',
    'OPENING_WORKSHEET_BOUNDARY_REQUIRED','OPENING_WORKSHEET_BANK_REQUIRED','OPENING_WORKSHEET_BANK_INVENTORY_REQUIRED',
    'OPENING_WORKSHEET_INPUT_REQUIRED','OPENING_WORKSHEET_REVISION_CONFLICT','OPENING_WORKSHEET_DUPLICATE_BANK',
    'OPENING_WORKSHEET_CONTROL_EVIDENCE_REQUIRED','OPENING_WORKSHEET_BANK_UNKNOWN_AMOUNTS','OPENING_WORKSHEET_BANK_EVIDENCE_REQUIRED',
    'OPENING_WORKSHEET_TIMING_EVIDENCE_REQUIRED','OPENING_WORKSHEET_DUPLICATE_TIMING','OPENING_WORKSHEET_BANK_BRIDGE_REQUIRED',
    'OPENING_RECEIVABLES_EVIDENCE_REQUIRED','OPENING_RECEIVABLES_CUSTOMER_REQUIRED',
    'OPENING_AR_EVIDENCE_REQUIRED','OPENING_AR_DATE_REQUIRED','OPENING_AR_AMOUNT_REQUIRED','OPENING_AR_DUPLICATE_EVIDENCE',
    'OPENING_AR_BALANCE_REQUIRED','OPENING_AR_REVISION_CONFLICT',
    'OPENING_ALLOCATIONS_EVIDENCE_REQUIRED','OPENING_ALLOCATIONS_REVISION_CONFLICT','OPENING_ALLOCATIONS_ORIGIN_IDENTITY_CONFLICT','OPENING_PAYABLES_ALLOCATION_REVIEW_REQUIRED',
    'OPENING_PAYABLES_EVIDENCE_REQUIRED','OPENING_PAYABLES_DATE_REQUIRED','OPENING_PAYABLES_AMOUNT_REQUIRED','OPENING_PAYABLES_DUPLICATE_ORIGIN','OPENING_PAYABLES_REVISION_CONFLICT','OPENING_PAYABLES_ORIGIN_IDENTITY_CONFLICT',
    'OPENING_FUNDS_EVIDENCE_REQUIRED','OPENING_FUNDS_DATE_REQUIRED','OPENING_FUNDS_AMOUNT_REQUIRED',
    'OPENING_FUNDS_DUPLICATE_ORIGIN','OPENING_FUNDS_DUPLICATE_REDUCTION','OPENING_FUNDS_DUPLICATE_ITEM',
    'OPENING_FUNDS_CUSTOMER_REQUIRED','OPENING_FUNDS_REFUND_CEILING_REQUIRED','OPENING_FUNDS_BALANCE_REQUIRED',
    'OPENING_FUNDS_REVISION_CONFLICT','OPENING_FUNDS_ORIGIN_IDENTITY_CONFLICT','OPENING_FUNDS_ITEM_IDENTITY_CONFLICT',
    'OPENING_BALANCE_DETAILS_REVIEW_REQUIRED','OPENING_BALANCE_DETAILS_EVIDENCE_REQUIRED','OPENING_BALANCE_DETAILS_REVISION_CONFLICT','OPENING_BALANCE_DETAILS_ITEM_IDENTITY_CONFLICT','OPENING_BALANCE_DETAILS_ACCOUNT_REQUIRED','OPENING_BALANCE_DETAILS_CHANNEL_REQUIRED','OPENING_BALANCE_DETAILS_OWNER_REQUIRED','OPENING_BALANCE_DETAILS_TAX_PROFILE_REQUIRED','OPENING_BALANCE_DETAILS_TRANSFER_ACCOUNT_REQUIRED','OPENING_BALANCE_DETAILS_BOUNDARY_REQUIRED','OPENING_BALANCE_DETAILS_ACCOUNT_LIMIT',
    'PERIOD_CLOSE_GENERATION_CONFLICT','CLOSE_WORK_REVIEW_REQUIRED','CLOSE_WORK_SOURCE_CONFLICT','CLOSE_WORK_REVIEW_CONFLICT','CLOSE_WORK_ITEM_REQUIRED','CLOSE_WORK_ORIGINAL_REQUIRED','CLOSE_WORK_HISTORY_REQUIRED',
    'FEE_REVIEW_REQUIRED','FEE_ATTRIBUTION_REVIEW_REQUIRED','FEE_ATTRIBUTION_COMMAND_REVIEW_REQUIRED','FEE_ATTRIBUTION_BALANCE_CONFLICT','FEE_ATTRIBUTION_INPUT_REQUIRED','FEE_ATTRIBUTION_SOURCE_REQUIRED','DIRECT_RECEIPT_FEE_REVIEW_REQUIRED','TRANSFER_FEE_REVIEW_REQUIRED','BUSINESS_TRANSFER_FEE_REVIEW_REQUIRED','OPENING_TRANSFER_FEE_REVIEW_REQUIRED','EMBEDDED_FEE_COMMAND_REVIEW_REQUIRED','MONEY_ACCOUNT_FEE_INPUT_REQUIRED','MONEY_ACCOUNT_FEE_COMMAND_REVIEW_REQUIRED','MONEY_ACCOUNT_FEE_WORKSPACE_REVIEW_REQUIRED','MONEY_ACCOUNT_FEE_DATE_REQUIRED','MONEY_ACCOUNT_FEE_CURSOR_REQUIRED','MONEY_ACCOUNT_FEE_EXISTING_IDENTITIES_REQUIRED','MONEY_ACCOUNT_FEE_CHANNEL_REQUIRED','MONEY_ACCOUNT_FEE_MAPPING_REQUIRED','FINANCE_REPORT_SNAPSHOT_CHANGED',
    'FINANCE_MAPPING_VERSION_CONFLICT','FINANCE_MAPPING_EFFECTIVE_ORDER_REQUIRED','FINANCE_MAPPING_ACCOUNT_REQUIRED',
    'FINANCE_MAPPING_CLOSURE_REQUIRED','FINANCE_TAX_VERSION_CONFLICT','FINANCE_TAX_EFFECTIVE_ORDER_REQUIRED',
    'FINANCE_CHANNEL_VERSION_CONFLICT','FINANCE_CHANNEL_EFFECTIVE_ORDER_REQUIRED','FINANCE_CHANNEL_ACCOUNT_REQUIRED',
    'FINANCE_CHANNEL_ACCOUNT_PINNED','FINANCE_CHANNEL_IDENTITY_RETAINED',
    'INVOICE_DRAFT_JOB_REQUIRED','INVOICE_DRAFT_COMPLETED_SCOPE_REQUIRED','INVOICE_ISSUE_DRAFT_REQUIRED',
    'INVOICE_ISSUE_REVIEW_REQUIRED','INVOICE_SCOPE_ALREADY_CONSUMED','ACCOUNTING_OPEN_PERIOD_REQUIRED',
    'APPROVED_INVOICE_SERIES_REQUIRED','INVOICE_TAX_MAPPING_VERSION_CONFLICT','INVOICE_TAX_MAPPING_EFFECTIVE_ORDER_REQUIRED',
    'INVOICE_TAX_MAPPING_ACCOUNT_REQUIRED','UNAPPLICATION_DATE_REQUIRED','UNAPPLICATION_ALLOCATION_REQUIRED',
    'UNAPPLICATION_RANGE_UNAVAILABLE','UNAPPLICATION_FUNDS_MAPPING_REQUIRED','UNAPPLICATION_ALREADY_RECORDED',
    'UNAPPLICATION_OPTIONS_LIMIT','FUND_APPLICATION_DATE_REQUIRED','FUND_APPLICATION_LOT_REQUIRED',
    'FUND_APPLICATION_RECEIVABLE_REQUIRED','FUND_APPLICATION_CONTROL_ACCOUNTS_REQUIRED','FUND_APPLICATION_RANGE_UNAVAILABLE',
    'FUND_APPLICATION_ALREADY_RECORDED','FUND_APPLICATION_EXCEEDS_BALANCE','FUND_APPLICATION_OPTIONS_LIMIT',
    'TIP_REALIZATION_DATE_REQUIRED','TIP_REALIZATION_INPUT_REQUIRED','TIP_REALIZATION_LOT_REQUIRED','TIP_REALIZATION_RANGE_UNAVAILABLE',
    'TIP_REALIZATION_BASIS_REQUIRED','TIP_REALIZATION_ALREADY_RECORDED','TIP_REALIZATION_OPTIONS_LIMIT',
    ...unclassifiedOutflowRefusals,...directReceiptRefusals,...sameDayExpenseRefusals,...fundingRefusals,...supplierPayableReviewRefusals,...supplierPostingRefusals].includes(error.message))
    return privateJsonResponse({error:error.message},409);
   return submitted?privateJsonResponse({error:'FINANCE_ACCOUNT_OUTCOME_UNKNOWN'},503):financeAccountFailure();
  }finally{credentialHash?.fill(0);}
 };
}
