# Candidate168 committed close/reopen/qualified-close cycle, 2026-11-29

Follows57ee2d35. The actual SQL/Node close path now commits a clean close, recovers its original from a different connection, returns the original on retry, reopens the period and commits a qualified close retaining an explicitly disclosed pending expense. Both close originals remain recoverable. Candidate168 remains unregistered and unavailable to normal runtime callers.

## Product fixes

The first positive close exposed three previously unexercised defects. Fixes are later SQL fragments; no earlier accepted bytes or registered167 migrations were overwritten.

1. The application report parser adds refundDue.truncated to the raw report. Comparing the parsed plan report directly with the raw SQL original always returned a plan conflict. period_close_report_binding168.sql independently derives that one pagination flag from the original count and shown-row count, checks the raw pagination shape/bounds, and leaves the original report unchanged. period_close_command168_v2.sql compares the plan with that independently normalized report. period_close_report_evidence168.sql adds the same exact binding to retained receipt verification.
2. Nested source/original readers can change the retained operation context used by RLS. The ready command then failed42501 at the operations insert. period_close_command168_v3.sql rechecks live mutation authority and restores this command's exact business/actor/operation scope immediately before reserving the operation. RLS policies and authority checks stay intact.
3. The deferred receipt verifier selected an unqualified result column while also declaring a result variable, failing42702 at COMMIT. period_close_report_evidence168_v2.sql explicitly qualifies the operation fields. The earlier receipt fragment is superseded by this required final definition; it must not be activated alone.

## Actual committed custody source

tests/support/period-close-custody-committed168.mjs uses the registered custody inventory and save commands in the existing genuine owner/MFA fixture. It commits an elapsed-month interval review, recovers the original, verifies current status and persisted evidence-order binding, and reads it back through the fresh eighteen-component close collector. That collector authenticates the original receipt/audit and evidence watermark/membership against database history. The new SQL calculation matches the application for currentness, arithmetic, allocation coverage, ending balance and covering-review status. Both mark this actual custody control verified. The populated fixture still has seven other SQL control blockers/nine application review blockers and remains safely blocked.

Native63725 PASS1/1, 50124.2401ms(total51609.7775ms), .local/period-close-source-snapshot168-c025a6b5-b14d-4e21-84bc-7345c320fde4. This supersedes the prior limitation that all covering-review examples were constructed wire objects.

## Committed cycle proof

tests/support/period-close-clean168.mjs creates a separate disposable new-business SQL authority fixture, supplies explicitly verified zero opening schedules through normal business commands, approves and posts its zero-effect opening, and collects a fully ready source-bound clean plan. This separate fixture is not an additional browser/MFA proof and does not replace the populated genuine-owner fixture.

Native92997 PASS1/1, 54967.9677ms(total56420.0751ms), .local/period-close-source-snapshot168-5fbce335-c643-4eb0-8f55-fcdf41f18dde: actual close COMMIT/deferred evidence checks succeed; compact receipt parses; period locks at generation1; a distinct connection recovers the exact original; duplicate save returns that original and leaves exactly one close.

Native14825 PASS1/1, 52971.0784ms(total54923.9579ms), .local/period-close-source-snapshot168-8fc4e1e2-f796-42d7-9a1b-e2abf9107400: additionally refuses an expense revision dated inside the locked month with ACCOUNTING_PERIOD_LOCKED and no reserved operation; reopens through the existing reopening adapter to generation2; accepts that expense while open; explicitly approves its pending-cost disclosure; commits a qualified close with exactly one exception and locks generation3. Moving that expense outside the locked month also refuses because its original date belongs to the locked period. Both clean and qualified close originals recover unchanged; exactly two close evidence rows remain. The pending cost is unposted: this does not prove a close containing nonzero posted ordinary activity.

The populated fixture's eight posted events, eighteen known source components, blocked close/adapter, copied capability refusals, scope/generation checks, orphan lock refusal and immutable history checks remain passing, with that fixture's journal/lock history unchanged. Earlier custody arithmetic/component/alias/graph/saved-review comparisons remain passing. Affected lint and diff whitespace checks pass.

Retained failed attempts explain the fixes:83975 fixture openingWorksheet22023 used fractional seconds where the worksheet's existing wire contract requires whole-second UTC; corrected fixture only.89540/85567 reached ready plan but returned plan conflict; raw versus parsed report mismatch fixed above.95545/4986 reached operation insert but42501 denied operations; exact authenticated write scope restored.16846 reached COMMIT but42702 in receipt line39; operation result qualified.15305 reached qualified cost disclosure but the fixture omitted required openingBoundary in the cost-source binding; supplied the actual reopened period field. No business rule, financial control or source-integrity check was relaxed.

## Accepted bytes

Keep these exact fragments; subsequent changes require a new fragment/version. The verified install chain includes the final v3 command and v2 receipt definitions after their superseded predecessors.

- period_close_report_binding168.sql: 1f47269eb97320538ae20177a7606cc0662a25a8255cc7472b2a8dc738d9b052
- period_close_report_evidence168.sql: 26d479eda6959661ae22e9e59da0657c484c3cc1ef05c78e5fbe2f856c5cb207
- period_close_report_evidence168_v2.sql: 41b6fb217f2f6d1d669239d24f3ccd91a79fd74c9be8b58aa3859f2516a78352
- period_close_command168_v2.sql: 13f033b480869534955d4ec65904d8e5e93be2f80fe5691139d89bcb8d7a4c91
- period_close_command168_v3.sql: 2b05d98351562d66c1f13a94bcdc084895fa87ffed63ddf704ffbf26d918024c

## Remaining essential gates

Close with nonzero posted ordinary activity and its independent reconciliation evidence; concurrent saves/conflicts and remaining financial/source write fences; retirement of abandoned intent; normal owner HTTP/UI and interrupted-save flow; candidate source/CSV/metadata export and encoded-size coverage; recovery of the new evidence table; schema168 registration and a freshly built release. All earlier cost cancellation/cutover and owner-match alias completeness requirements still apply. The original populated fixture's unresolved controls were not fabricated away.

No owner installation, publication, provisioning, real business data or spend. Registered167 and deployed release artifacts remain unchanged. V1 coding estimate75–85%, low confidence; actual use NOT READY; context sufficient; $0. Operator/storage/network/provider configuration, independent recovery, owner facts/access and physical iPhone pilot remain project launch gates.
