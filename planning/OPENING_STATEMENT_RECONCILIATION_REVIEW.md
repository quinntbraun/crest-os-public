# First-statement opening and timing review

2026-11-25. Held after143; final native source365d9f7.

ACCOUNTING10 requires the first dedicated statement to tie to an approved cutover
bridge, retaining each opening timing item separately. The old held initial
review only supports a verified-zero channel opening. Do not extend that old
contract by substituting a generic beginning balance or treating P27 as a money
movement. Its command/approval remain unchanged.

`20270324180000_opening_statement_reconciliation_review.sql` adds a distinct
private version2 first-statement review. Fresh READ COMMITTED authorization and
the existing finance fence precede retained statement/current-draft selection.
The account/channel must resolve to an actual approved primary P27 bank source;
the statement begins on the cutover date. The complete opening report kernel
independently revalidates original opening stock and all existing posted controls.
The bridge uses the retained approval, not today's editable worksheet. Zero bank
stock may have no journal component, so the source is the approved bank evidence.

Opening clearances are explicit nonposting allocations of signed cents to actual
statement rows, keyed by the exact original reference and evidence SHA. Original
ordinary movements still come from the saved match draft. Combined row capacity,
source capacity, exact signs, duplicates, dates and source existence are checked.
Partial clearing retains the remainder of the original source; no fabricated
payment, sale, cost or journal entry is created. Outstanding opening/ordinary
remainders each require their own expected clearing date and reason. Unknown or
already-cleared timing references fail the review. Documented timing cannot act
as an unexplained difference plug.

The review independently checks statement arithmetic, complete combined row
matching, approved opening stock plus actual money movements against the account
ledger, and B = statement closing + individually supported outstanding amounts.
Inputs and actual movement inventory are bounded. The exact plan includes the
source approval IDs/hashes, original bank evidence hash, exact account journal
snapshot hash, draft revision/operation, statement hashes, opening sources,
ordinary/opening allocations and individually typed outstanding items. The PG
plan hash excludes volatile observation times and canonicalizes input ordering.
It rechecks authority before returning.

Executed evidence: affected syntax/lint and diff checks pass. Final isolated
`.local/opening-reconciliation-review-c/result.json` passes1/1 broad native
journey on365d9f7, source stable and owned cleanup awaited. All prior opening,
collection/application/refund/vendor/report/invoice/matching checks remain. New
actual sources: bank book10000 = original statement9800 + deposit300 - withdrawal100.
The first statement clears150 of the deposit and all100 of the withdrawal,
alongside actual ordinary bank rows. The review retains the150 deposit remainder,
ties exactly and independently reproduces its PG plan hash. Reordered input
preserves that hash. Missing evidence, unknown hashes, overcapacity, already
cleared timing, duplicates, invalid expected dates, wrong business/role/isolation
and wrong opening balances refuse or return an explicitly unready review. Read
and refusal paths preserve event/entry/line/operation counts. An actual later
June7 receipt leaves the June6 plan unchanged; a newly recorded June2 receipt
changes its hash and makes fresh matching/timing necessary. No financial guard
was weakened. The first failed run's foreign fixture had no finance controls;
corrected its expected setup refusal. The corrected-b and final-c runs pass.

This is a review, not durable reconciliation approval or account clearance.
No new HTTP/UI capability, production adoption, public source update or owner
installation occurred. The prior app build is not a new release-build claim.
Registered143/export/recovery coverage remains unchanged. Synthetic data only;
no provisioning, provider activation, real customer/financial data or spend.

Next required work:

- Persist exact approved opening clearances, immutable audit/operation proof,
  original lookup/replay and fresh current-plan invalidation. Serialize approval
  and prevent duplicate consumption across overlapping statements/revisions.
- Carry reconciled statement closing and each outstanding source into later
  intervals, with exact continuity and invalidation of dependent approvals.
- Version the first-empty-match-draft path: the current table, writer and browser
  parsers explicitly reject an initial draft with no ordinary allocations. Empty
  statements and statements containing only opening timing clearances therefore
  cannot reach this review yet. Support them coherently with explicit review
  reasons, typed receipts, exports/recovery and UI capability adoption; do not
  invent a dummy ordinary transaction to satisfy that old restriction. Exercise
  zero and negative stock and fully cleared/multiple timing sources as part of
  that genuine path. Existing signed stock posting evidence is narrower.
- Add strict browser boundary, owner review/approval/history and interrupted-save
  recovery; source dictionaries, independent restore and coherent held-chain
  registration; final release/device/owner activation gates remain.
