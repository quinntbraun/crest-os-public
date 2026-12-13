# Consolidated existing-file integration review

Prepared from be8a2862486865f9db1596d5bb5d4863dcd43aee on December 3, 2026. This consolidates sixteen pending, specifically named existing-file edits into one review. None has been applied. It does not expand production, public-publication, financial-activation, real-data or spending authority. The approved installed173 workflow fixture edit is already applied and is not requested again.

The exact before/after hashes and reasons are in PENDING_SOURCE_INTEGRATION.json. The 46,962-byte patch is proposals/pending_source_integration.patch, SHA-256 0622c3fbd4f942e2cc807256eac65952d47398ed895f20c6683bb4bab0ef4b23. It passes git apply --check on the current checkout. It supersedes the overlapping existing-file hunks in the separate review patches; do not apply those hunks twice. Existing canonical rules, original migration bytes, current registration and source provenance remain unchanged.

| Existing file | Prepared change |
|---|---|
| src/bookkeeping/fee-source-hashes.ts | Recognize the exact held source; unknown versions remain refused. |
| src/bookkeeping/embedded-fee-command.ts | Preserve the retained original evidence attribution. |
| tests/integration/unclassified-inflow-return.test.mjs | Export and reuse the complete passing workflow with a callback; preserve all assertions. |
| src/tooling/recovery-schema-catalog.ts | Add the explicitly selected held-return comparison; preserve ordinary admission. |
| src/tooling/unclassified173-schema-normalization.ts | Keep exact predecessor and held-return protection comparisons separate. |
| src/bookkeeping/unclassified-inflow-contract.ts | Return a retired deposit's recorded historical review epoch. |
| tests/unit/unclassified-inflow-command.test.ts | Preserve malformed-epoch refusal and allow valid historical epochs. |
| src/bookkeeping/direct-receipt-fee-command.ts | Preserve original retirement receipts after recovery. |
| src/bookkeeping/owner-custody-receipt-command.ts | Preserve original retirement receipts after recovery. |
| src/bookkeeping/owner-capital-return-command.ts | Preserve original retirement receipts after recovery. |
| src/bookkeeping/owner-capital-return-reversal-command.ts | Preserve original retirement receipts after recovery. |
| src/bookkeeping/owner-repayment-command.ts | Preserve original retirement receipts after recovery. |
| src/bookkeeping/expenses/owner-custody-expense-command.ts | Preserve original retirement receipts after recovery. |
| src/bookkeeping/expenses/mixed-owner-expense-command.ts | Preserve original retirement receipts after recovery. |
| tests/unit/owner-capital-return-reversal.test.ts | Test malformed epoch rejection while permitting valid historical epochs. |
| src/bookkeeping/finance-account-http.ts | Correct thirteen original-receipt responses; retain all four stricter configuration contracts. |

New regression cases remain in the already prepared individual patches: seven initial-deposit cases, thirty-five financial-adapter cases, seventy-two web-matrix cases and the genuine-MFA/HTTPS integration launcher. The new files are authorized construction; they must accompany their corresponding application edits. Earlier independent source/recovery evidence remains separately identified. This consolidated combination has not run its complete gate and must not inherit a release claim from the isolated runs.

## Integration sequence after approval

1. Recheck all sixteen original hashes, apply the grouped existing-file patch once, then bring in the new regression files without reapplying overlapping source hunks.
2. Run type checking, affected lint and the focused regression groups. Repeat the genuine restricted-database and MFA/HTTPS journeys on the integrated development source.
3. Run the combined populated recovery/lifecycle scenarios and required complete tests. Diagnose failures without weakening checks. Record a single exact Git candidate and its source/build identity.
4. Keep full accounting registration, complete export/restore coverage, normal runtime admission and public publication as separate verified steps. Do not install or activate a held proposal.

The public recovery-capture diagnostic has its own outstanding exact-package publication approval: scheduling source 739f41bd1008a383bc9f222841d7e0ce277fca87, 5,329 files, archive SHA-256 51998174c7bdb957b3fefbfb7fbaaf04639e131c5ac729930c8671d77548b4cb. Approval for the sixteen local edits does not publish that archive. Public PR #178 remains draft at 18460fab3a5fbc1a6f5ec48cf92c25df5b60aa51; main run 47026141489 is failed. No live hosted run is being awaited, and an unchanged rerun is not justified.

## Full V1 scope remains open

These corrections improve reliability; they do not complete V1. ACCOUNTING §24.4 still requires each unidentified-deposit classification and its corrections: customer attribution on the same funding root, owner contribution, borrowing, matched transfer arrival, an evidenced missing origin leg, supplier refunds with/without prior claim, and supported non-service income. Direct mistaken returns and bank recredits have held posting/recovery evidence, but normal owner delivery and complete integration remain gated. Existing initial-deposit and exact-portion machinery should be reused; no cash leg may be posted twice and customer descendants cannot be reopened without their own controls.

Complete reporting/export/recovery, scheduled independent backups, normal accounting/closing admission, Google Calendar's applicable provider checks, all other approved operational/financial workflows and mobile/desktop acceptance remain required. No lower percentage, smaller release or passing narrow test removes them. Before real Crest use: exact-source release checks, guarded database installation, private hosting/storage, verified password recovery, independent recovery/monitoring, genuine owner import/reconciliation and physical-phone acceptance remain required. Imported real customers remain 0/160; new spending remains $0.

The next independent construction target is customer attribution of an unidentified deposit while preserving its original root and exact portions, with linked correction and downstream-consumption controls. Integration into the existing shared source/history/export/runtime still requires its specifically identified edits; those are not implicitly authorized by this review of sixteen different files.

Current estimate: roughly 75% V1 coding, low confidence; actual Crest use is not ready. The next integration and focused checks are roughly 4–8 active hours after approval, low confidence, excluding full hosted CI, deployment and remaining V1 workflow construction. A reliable full-V1 completion date is not established. Repository and live evidence are sufficient to continue. README and older WORKING_STATE prose retain historical version/readiness descriptions; exact compatibility, source and executed acceptance records take precedence.
