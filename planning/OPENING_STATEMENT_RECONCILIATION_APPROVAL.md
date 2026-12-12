# Retained first-statement opening approvals

2026-11-25. Held source7c5522f; final extended native fixture2f3285c.

`20270325180000_opening_statement_reconciliation_approval.sql` follows the existing
held initial reconciliation storage/approval package and opening review2. It
reuses the existing account generation, immutable reconciliation, ordinary match,
operation, audit and receipt contracts. A separate append-only typed table retains
actual opening clearance children with statement-row and primary-cutover foreign
keys and exact original reference/evidence SHA/signed cents. RLS and the existing
pending finance approval operation fence apply; update/delete/truncate refuse.
No clearance is a financial posting or a new money movement.

The distinct opening approval command obtains fresh finance mutation authority,
claims its original operation, independently recomputes review2 under the finance
fence, requires exact plan hash and account generation, and commits the parent,
ordinary/opening children, audit and receipt atomically. Its payload digest has a
distinct opening/version2 namespace; the unchanged existing receipt is version1.
Exact replay retrieves that original receipt even after sources change. Same
operation with changed payload conflicts. A separate original lookup preserves
epoch-bound absent/review-required/conflict outcomes.

Existing deferred reconciliation proof remains enabled. Additional deferred
parent/ordinary-child/opening-child proof independently revalidates retained
opening history, actual bank/statement/approval identities, bank evidence hashes,
exact opening children, original statement metadata and checked plan metadata.
It derives current selected-date account journal hash and balance, actual money
movements, original timing sources, combined row matches/capacity/signs/dates,
per-source remaining amounts and exact individually supported timing inventory.
It requires B = original book stock + actual movements = statement closing +
supported outstanding and exact immutable plan/operation/audit proofs. It does
not accept the review's boolean flags as the sole monetary proof.

Current approval read is distinct from original lookup/replay. It serializes with
the finance fence, recomputes the current latest draft and exact original opening
clearances/timing evidence, and checks the latest account generation, readiness
and plan hash. Changed selected-date sources yield `needs_review`; the old receipt
remains unchanged. A newly reviewed generation retains the earlier approval.
This is account/statement evidence, not complete books or a period-close claim.

Executed evidence: affected syntax/lint/diff checks pass. Final isolated native
`.local/opening-reconciliation-approval-b/result.json` passes1/1 full journey on
2f3285c, source stable and owned cleanup awaited. It retains the complete prior
opening/report/invoice/statement journey and verifies:

- Exact approved partial150 deposit/full100 withdrawal children, generation1,
  original receipt/replay/lookup, changed-request conflict and immutable rows.
- A test-owned BEFORE INSERT child fault changing one positive cent makes actual
  deferred COMMIT refuse; every production trigger remains enabled. Failed hash
  and fault paths leave no extra operations or journal history.
- Approval adds no financial event, entry or line. Unauthorized web role refuses.
- Later June7 activity preserves the June6 approval; a newly recorded June2
  receipt makes current read `needs_review`. Original replay/lookup still returns
  generation1. Explicit support for the new100 timing item allows generation2;
  current read becomes current while the original generation remains retrievable.
- A separately staged matching overlapping first statement has a mathematically
  ready review, but its approval is refused by the shared account continuity/
  generation namespace. It cannot consume opening clearances a second time.
  Same-epoch missing lookup, different-epoch missing lookup and wrong original
  epoch return absent, review_required and conflict respectively.

The preceding run on7c5522f also passed; the final run adds overlap/lookup coverage.
No runtime app code changed, so no new app build or deployed acceptance is claimed.
No public publication, owner installation, provisioning, provider activation,
real business data or spending was performed. Registered schema143 and its
declared export/recovery coverage remain; these proposals are not yet adopted.

Next: initial empty ordinary-match drafts for empty/opening-only statements through
coherent storage/writer/receipt/parser/UI capability changes; later-statement
continuity with exact outstanding carry and dependent invalidation; strict browser
contracts, owner history/approval and interrupted-save recovery/retirement; complete
source dictionaries/independent restore/coherent profile adoption and release
installation. The original first-statement continuity refusal is intentional
until the later-statement source chain is actually implemented; do not remove it
to make a second interval appear approved. Full scope and other launch gates in
WORKING_STATE remain required.
