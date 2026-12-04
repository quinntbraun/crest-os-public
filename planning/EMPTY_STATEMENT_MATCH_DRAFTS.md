# Explicit empty statement match reviews

2026-11-25. Source913d696; held after registered143 and the opening approval chain.

The statement importer already permits a real zero-row statement, but match-draft
storage, writer, receipt parser and screen prevented an initial review without an
ordinary money-movement allocation. This also blocked a statement containing only
clearances of actual opening timing sources. Requiring an invented ordinary
transaction would violate ACCOUNTING10's evidence-first reconciliation contract.

`20270326180000_empty_statement_match_drafts.sql` versions this explicitly. It adds
retained draft `schema_version`1/2 with existing rows default1. The exact original
allocation constraint is located and replaced with the versioned equivalent:
version1 retains its initial-nonempty rule; version2 permits an explicit empty
first draft. Array shape, size, byte bounds, actual statement identity, date,
reason, original command/audit, exact row/source/sign/capacity checks and retention
remain. A separate deferred proof requires operation result metadata to equal the
actual retained draft schema version. No draft approves or posts anything.

The receipt helper preserves every version1 wire field/value and emits version2
for version2 rows. A distinct `save_fictional_statement_match_draft_v2` uses the
same authority/finance lock, source/revision conflict, atomic operation/audit and
original replay behavior with a distinct version2 digest and result metadata2.
The old writer remains unchanged and still rejects an initial empty draft.

Strict browser/server input and receipt/read/save parsers require explicit opt-in
for initial empty inputs/version2 receipts. Even with that opt-in, a version1
first-empty receipt remains invalid. The existing held openingPostedReports
capability selects writer2 and matching parser behavior through the private HTTP
and browser client. Legacy runtimes retain their existing path. An unexpected
returned command identity is rejected inside the transaction and reported as an
unconfirmed outcome, rather than an apparent input error or success.

The existing statement workspace now offers an initial empty review only with
that capability. It requires the review note and explicitly says that saving does
not approve the reconciliation. A saved empty draft retains its original search
start on reload. Existing visibility clearing and pending in-memory retry remain;
complete opaque interrupted-save recovery/retirement is still required.

Executed checks on this source: focused15 unit/HTTP cases pass, full typecheck and
affected lint/syntax/diff checks pass. These cover opt-in, exact command/receipt
identity, legacy refusal, unknown versions, required reason and the actual private
parameterized writer selection/result validation. The first focused run caught
an unexpected returned receipt being classified as an input refusal; corrected
the response handling and reran all15 successfully.

Actual native `.local/empty-statement-match-drafts/result.json` passes1/1 full
journey on913d696, source stable with owned cleanup awaited. Prior opening,
refund/vendor/report/invoice/statement/reconciliation approval checks remain.
Additional actual paths include zero-row statements at approved bank stock0 and
-10000, version2 empty first-draft save/replay/read/independent receipt parsing,
original writer refusal and actual first-statement approval with all deferred
constraints checked. The +10000 bank variant retains the actual ordinary100
receipt recorded before same-date P27 and approves the resulting10100 statement
through version2. Each signed variant is rolled back, leaving the primary fixture
unchanged. Another real retained statement has only +300/-100 opening clearances,
an empty ordinary draft, and individually supported ordinary outstanding items;
its actual approval passes deferred COMMIT checks in an isolated rolled-back
transaction, without occupying the main account's first-statement namespace.

Actual Next/Node build `.local/empty-statement-match-build/result.json` passes on
the same source with sourceStable:true. No genuine authenticated rendered/device
acceptance or public CI/source publication is inferred from those checks.

Registered schema143, production feature gating and owner installation remain
unchanged. The new column/receipt version must join the coherent source dictionary,
export/reimport and independent recovery profile adoption before production.
The existing strict version1 source-evidence parser remains closed to version2;
do not widen it without versioned operation-result/schema coverage. The temporary
opening report capability remains test-only; no production enablement occurred.
No real data, provisioning, paid service or provider activation; spend0.

Next: later-statement continuity with exact opening/ordinary outstanding carry,
no repeated allocation across intervals and dependent approval invalidation;
strict opening review/approval/history browser boundary, owner UI and opaque
interrupted-save recovery/retirement; full held-chain source/export/recovery/profile
adoption, final release install and the other WORKING_STATE launch gates.
