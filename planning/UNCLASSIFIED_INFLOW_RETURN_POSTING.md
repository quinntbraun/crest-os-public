# Unidentified incoming-money returns: held implementation checkpoint

This supplements the existing checkpoint; it does not amend the canonical rules
or adopt a migration. The local predecessor is d8851e83a44e4a11b85570e5f537e737e4581673.
Registered compatibility remains 172, production activation blocked. The original
173 proposal, its source parts and all registered migration bytes remain intact.
Existing tracked source has not changed in this slice. The earlier approved
installed-workflow test mode was already implemented before this checkpoint.

## Implemented and executed

The new assembler pins the accepted initial P35 deposit and range geometry, then
adds one held return source. It reuses PostgreSQL numeric multiranges, the existing
exact-cent allocator, immutable operation receipts, authority locks, finance lock,
audit records, evidence identities and deferred financial verification. There is
no new dependency or replacement accounting engine.

The original financial event's item reference remains its parent association.
Each subsequent return has a separate append-only typed source with a unique
event, movement, evidence identity, operation and item revision. Only P35 permits
multiple events for one original item; the previous uniqueness for other templates
remains. An event without its own valid source still goes through the original
verification. No new columns alter historical receipt or fee-row fingerprints.

An actual mistaken-deposit return debits 2390 and credits actual money. A documented
bank recredit reverses the selected portions of its specific earlier return,
debiting actual money and crediting 2390. It is not an error correction without
bank movement. Both actions retain the original funding root and original deposit.
They cannot create a customer payment, revenue or a fabricated bank transaction.

Review reads authorized live sources and independently replays portion history.
Posting rechecks authority, exact review/selection hashes, channel, root, parent,
revision, effective dates and capacity under the finance lock. The request carries
a selection digest; the database derives and retains exact portions rather than
trusting client-supplied ranges. Historical source digests have an explicit v1
field list. Compact retained review material avoids storing repeated full history.
The native history reader still refuses over-capacity inventories.

The committed source and original-result lookup preserve exact request content
as JSON values. Duplicate saves return the original receipt. Changed submissions
conflict. A lost reply is not automatically retried. Current-epoch absence and
an older attempt requiring review remain distinct.

All 101 focused cases across five unit files pass, as do full TypeScript checking
and lint for the new files. The actual pinned-CLI 172→173 database rehearsal plus
held extension passes 1/1 in 23,307.6715 ms. It exercises initial deposit 1,000,
total actual returns 900, linked bank recredits 200, and exact remaining bank/
2390 balance 300. The root stays 1,000. Checks include original receipts,
duplicates, excessive recredits, stale review, duplicate evidence, explicit late
rollback, balanced unauthorized journal additions, backdated portion reuse,
normal-role execution denials, append-only permissions and simultaneous returns.
The second simultaneous request waits on a real lock and then receives the
unchanged-review rejection; its operation and posting roll back.

## Retained failures and limits

The first verifier schema rehearsal failed on unparenthesized CASE inside an IF;
the corrected schema passed. The first expanded journal attack hit the earlier
unique movement-link constraint. The final attack adds balanced clearing lines
instead and specifically receives UNCLASSIFIED_INFLOW_RETURN_JOURNAL_REQUIRED.
The simultaneous test first exposed capacity evaluation before revision review
(23514 instead of 40001). A locked revision check now runs first; the unchanged
simultaneous assertions pass. Earlier logs are retained separately, not relabeled.
The initial unit launch could not write the shared temporary cache; the authorized
rerun executed the actual tests. A new fixture's missing array bound was corrected
and final type checking passes.

This is not a full release or complete return workflow acceptance. Still required:

- Reviewed absent-return retirement and explicit error correction without actual
  bank movement; actual epoch-rotation and period-lock/reopen acceptance.
- Embedded-fee variants, independent original financial interpretations and
  ordinary receipt/fee compatibility through this complete extension.
- Full current source inventory, restricted backup-reader permissions,
  relationships, CSV/neutral reimport and independent-process restoration for
  the added return source. Complete backup remains false.
- Owner screen, history/error/recovery states, applicable genuine authentication,
  browser/accessibility/mobile acceptance, and ordinary runtime admission.
- Other P35 classifications and descendant rules, remaining P34 debt/tax branches,
  the two known owner-expense posting grant gaps, and all approved V1 scope.

## Release critical path

Fresh GitHub observation: draft PR178 still has head
18460fab3a5fbc1a6f5ec48cf92c25df5b60aa51. Main run47026141489 is terminal
failure; expense47026141338 and commercial47026141350 passed. The known actual
application/worker recovery-capture failure remains unexplained. This new local
return evidence neither fixes nor replaces that gate. The prepared five-file
diagnostic package still needs its separate exact public-publication approval.
The pending fee-source and embedded-fee existing-file approvals also remain
unanswered; no queued continuation supplies those answers.

Next: finish return recovery/export coverage and lifecycle acceptance using
synthetic data, then integrate through specifically authorized existing files.
Keep the public diagnostic and full accounting candidate distinct. Do not launch
or import from this held proposal. Live installation, private hosting/storage,
password recovery, backup/recovery, owner import/reconciliation and physical phone
acceptance remain required. Real customers imported: 0/160; new spend: $0.

V1 coding estimate: roughly 75%, low confidence and not a readiness percentage.
Actual Crest use: NOT READY. Repository and live evidence are sufficient for this
slice; some older summary prose is stale, so exact source and execution records
above take precedence when describing this checkpoint.
