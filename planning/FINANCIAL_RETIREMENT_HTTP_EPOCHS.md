# Financial retirement web handlers — prepared correction

Base: 495202d9fa66c0ec1c13082c517fc310198eb1b6. Existing application source remains unchanged. This extends the separately retained invoice-credit diagnosis, not its approval scope. The grouped patch includes that one-line correction; apply either the grouped patch or the older invoice-credit-only patch, never both.

## Finding and correction

Thirteen direct web handlers reject valid historical retirement receipts returned by their database commands after a recovery-authority epoch changes. Their existing parsers already validate the original attempt's identity and stored review-epoch UUID. A second handler comparison wrongly requires the original receipt's review epoch to equal the current request's review epoch, producing HTTP 503 FINANCE_ACCOUNT_OUTCOME_UNKNOWN instead of the original recorded outcome.

The prepared change removes only those thirteen extra comparisons in src/bookkeeping/finance-account-http.ts: refund-transfer adjustments, grouped payment recredits, held payment recredits, collection failures, tip returns, excess returns, service refunds, paired invoice credits, invoice credits, held tips, same-day expenses, direct receipts and invoice issuance. It retains current SQL authorization, original-reference validation, absent-outcome refusal and every other guard. No retry is introduced. The added 72-case web matrix exercises each distinct response contract.

Four superficially similar comparisons must remain. Money-channel setup, tax profiles, fixed mappings and finance-account setup have deliberately stricter SQL duplicate-retirement contracts. After an epoch change, their duplicate retirement returns an operation conflict; ordinary lookup still returns the original immutable retirement receipt. The grouped patch leaves those four handlers, SQL contracts, original lookup paths and committed-tax actor check unchanged.

## Executed evidence

- Final current-source web matrix: 59/72 pass, with precisely thirteen valid historical-receipt cases failing (503 instead of 200). All four stricter configuration contracts pass. Log: .local/financial-retirement-http-matrix-final-red.json.
- Final isolated prepared source: 84/84 pass across the 72-case matrix, seven earlier invoice-credit regression cases and five existing invoice-credit HTTP cases. Historical malformed epochs, mismatched identities and absent results remain refused; configuration guards remain intact. Log: .local/inflow-return-prepared-68714c46-fa1a-47b5-9577-4addfff06b82/.local/financial-retirement-http-matrix-final-green.json.
- Actual disposable installed173 database: the complete existing financial workflow plus all seventeen real retirement commands passes in 75.077 seconds. Thirteen authorized duplicates preserve their original receipts. Four configuration duplicates return the expected conflicts and their ordinary lookups preserve original receipts. All seventeen operation records and audit records remain identical. All financial-event, journal-entry, journal-line, money-movement, funding-origin and funding-partition fingerprints remain identical. No function permission is added. Log: .local/financial-retirement-http-epoch-db-matrix-r3.log.
- Final full type checking and affected source/test lint pass in the isolated prepared checkout. New main-source native helpers also pass lint. An initial mixed-checkout lint invocation was rejected because it discovered two configuration roots; separate invocations resolve each checkout correctly. The initial new-test type error was corrected before the final run.
- The first native run stopped behind the existing privacy-preserving harness. A bounded stage diagnostic in the second run identified the stricter money-channel contract. The final matrix tests the actual distinct contracts; no SQL or established assertion was relaxed to force identical behavior. The broader seventeen-line prototype is superseded and must not be applied.

New reusable native coverage is in tests/support/financial-retirement-http-epoch-matrix.mjs and tests/integration/financial-retirement-http-epochs.test.mjs. The proposed application integration and new web matrix are in proposals/financial_retirement_http_epochs.patch. git apply --check passes. Exact source/patch hashes are retained in .local/financial-retirement-http-review.json.

## Boundaries and next step

The native acceptance uses the established restricted financial role and genuine installed migration history, with synthetic session authority. It does not exercise real provider MFA or HTTP transport. Web tests mock authentication and database transport. A controlled authority-epoch change is not an independent-host restore, device acceptance or complete backup. The private prepared copy is not an exact Git release candidate. Proposed173 remains unregistered; production, customer import, public publication and paid services remain untouched.

Specific approval is required before editing src/bookkeeping/finance-account-http.ts. After approval, apply the thirteen-line correction plus its new matrix and verify on the development source. The other pending source corrections retain their own approval boundaries. The public exact-source application/worker recovery-capture failure, remaining accounting/export integration, full release checks, hosting and physical-phone acceptance remain required. No V1 requirement, including Google Calendar, is removed or deferred by this checkpoint.

V1 coding estimate remains roughly 75%, low confidence. Actual Crest use is not ready; customer import remains 0/160 and new spending is $0. Repository and retained verification evidence are sufficient to continue. Historical WORKING_STATE.md prose does not establish current release acceptance.
