# Finance session availability correction

2026-12-03. Separate candidate based on local source `03387f405f6cb2c137e7f217b8c20643aec48706`; the delivery checkout remains on that exact published source while this correction is verified. No migration, permission, accounting rule, timeout or retry policy changes.

## Reproduced cause and limits

Repeated fictional owner-action scenarios exposed HTTP400 failures before a new financial command was submitted. Redacted boundary observation traced them to session verification and guarded database access. A six-case reproduction retained four failures and two passes; one failure explicitly records database stage `connect`, `CONNECTION_TIMEOUT`, 1001 ms, followed by the public lifecycle converting the failure to `SESSION_LIFECYCLE_FAILED`. Other failures remain less specifically diagnosed. Earlier passing attempts do not eliminate these failures.

The existing database layer already emits the closed `SessionAvailabilityError` for recognized read-side startup failure or autocommit lock contention. The public lifecycle and CSRF verifier discarded this distinction, and the finance handler then returned its invalid-request fallback. Two lifecycle/HTTP regression cases and one CSRF regression case fail before correction; the other negative cases already pass.

Private diagnostic failures are tracked separately: an initial focused callback omitted its required return value, and an observation preload referenced an out-of-scope route variable. Neither is an application failure or a successful acceptance result. Corrected, explicitly loaded observation preloads subsequently captured the original session/database failure. No raw SQL, credentials, private error messages or customer data enter the retained diagnostic records.

## Small production correction

- `session-lifecycle.ts` preserves only the existing typed read-side availability exception during verification. Cancellation and every untyped/identity failure keep their existing closed lifecycle error. Refresh, uncertain token-exchange cleanup and all credential checks are unchanged.
- `session-request-guard.ts` preserves the same typed exception before any CSRF proof is accepted. Invalid, absent, malformed or cancelled proofs still fail closed.
- `finance-account-http.ts` maps only that recognized exception to private HTTP503 when no command has been submitted and the request is not cancelled. It grants no session evidence, capability or permission. A submitted command still returns `FINANCE_ACCOUNT_OUTCOME_UNKNOWN`; the new branch cannot relabel it as an unsubmitted request.

There is no automatic retry, session cache, timeout increase, widened role or financial mutation. This corrects reporting of recognized infrastructure unavailability; it does not eliminate connection latency or establish that every earlier refusal has the same cause.

## Executed acceptance

- Final focused suite: 56/56 cases across seven files, including the existing session/admission/finance-capability cases. Known typed outages, untyped lookalike messages, malformed credentials, cancellation, missing stored proofs, no-command admission and uncertain-command outcome preservation are covered.
- Full unit suite on the corrected application code: 12,235/12,235 cases across 812 files, 237.22 seconds. Four later test-only cases were added to strengthen command-outcome and diagnostic privacy coverage; they pass in the final focused run. Do not describe that earlier full run as the final 12,239-case suite.
- Genuine local MFA/PostgreSQL startup-failure scenario: 1/1 passes, 39,847.3101 ms; runner total 41,372.263 ms. Temporarily disabling only the synthetic web login produces private HTTP503 with no cookie clearing or capability headers and no added financial events. Restoring login lets the original session succeed; invalid CSRF remains refused. The fixture restores the login in `finally`.
- Full types, affected lint, workflow validation and whitespace checks pass. The new native scenario is required after the existing genuine-authentication group; no previous check is removed.

Private evidence: `.local/session-availability-red.log`, `.local/session-csrf-availability-red.log`, `.local/session-availability-full-units.log`, `.local/availability-export-final-focused.log`, `.local/finance-session-availability-native.log` and its printed proof directory. Hosted acceptance and rebuilt actual application/worker recovery for this changed application source remain required. Earlier image/source acceptance is not transferred to it.

## Separate current hosted export failure

Published source `9d3dca0a20ed31624a6ee0c0eefe5169dd4b2fc7` / tested merge `487300697179822c9227205a7b867cca8b3adf9c` has exact tree `4a8ee0461feaabfafb04b6d9dca462cf13cb73c7`. Main run `47212242046`, domain job `144632404631`, fails the held170 HTTP export scenario while receiving an expected valid file: HTTP503 instead of HTTP200. The frozen registry/catalog, source/reimport, installer and encrypted recovery checks in that group pass. The failure is not the earlier historical-registry mismatch.

The unchanged published source passes that same full scenario twice locally: 1/1 in 103,991.1373 ms and 1/1 in 94,216.6775 ms. Its deliberate invalid-request, foreign-file and revoked-session refusals are expected and remain asserted. These later passes do not explain or fix the hosted valid-file failure. An initial Windows preload URL setup error was corrected before either successful test.

The next candidate adds a bounded failure-only observation to that original test. It passes existing test-diagnostic callbacks through the session/provider boundaries and includes the last 20 closed-category records only when the original expected-HTTP200 assertion fails. Messages, SQL, IDs, tokens, causes and arbitrary fields are not retained. Secret-canary and bounded-history tests pass. No request is repeated and no expected result, file hash, financial-access denial or existing assertion is removed.

The modified scenario also passes locally on the availability candidate: 1/1, 94,768.2909 ms; total runner 95,839.9904 ms. That third local pass verifies the diagnostic integration but still does not explain the hosted failure. Fresh exact-source hosted evidence remains required. Preserve remaining results from the current hosted run before grouping the follow-up.

The corrected application input identity is `e8e841607fe5f83776882ed808645bc22484964bf3cc4c51b1e5f7ffb7488c78`; the unchanged schema172 registry digest remains `e757dbd703f4da5fa1aede861d9beb417113e4a13d15b861a3f1429ecf15b7ff`. This is a source-input calculation, not an accepted compiled application image.

## Release status

This is an independently verified correction candidate, not production activation or full V1 acceptance. Full V1/held173/customer attribution/Calendar, qualified storage/email/complete independent recovery, owner import and physical-phone requirements remain. Real import is 0/160; new spend is $0. Rough V1 coding completion remains about 75%, low confidence. Canonical source and fresh local/hosted evidence are sufficient to continue.
