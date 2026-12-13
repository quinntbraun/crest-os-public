# Consecutive statement approvals and dependent renewal

2026-11-25. Review source1c45148; approval source14d7227; final nativea30322c.
Held after registered143 and the prior opening/statement package.

ACCOUNTING10 requires exact statement continuity, individual outstanding source
carry, no repeated consumption and invalidation of dependent approvals. Removing
the original first-statement refusal would not implement that chain.

`20270327180000_continuing_statement_reconciliation_review.sql` adds private
source-plan builders and an authenticated version3 review. The initial private
builder preserves the existing version2 financial result exactly; fresh chain
verification compares the whole recomputed result against actual retained
version2 root approvals, not a relabeled or approximate projection. Version3 can
represent either the actual primary first interval or an explicitly linked next
interval. First-interval rules and original public version2 commands remain.

A continuing interval selects an actual prior reconciliation in the same business
and account. Its start is exactly the prior statement end plus one day; its opening
must equal the prior closing. Only actual new money movements in that interval and
the exact previous remaining timing sources are available. Fully cleared sources
do not reappear. Carried original movement IDs/event dates and opening reference/
evidence hashes remain; capacity is the prior remaining amount, not the original
gross amount. Partial clearing retains the precise signed remainder. Prior book
balance plus new movements must equal the current ledger; carry is not added to
book stock again. Current closing plus supported outstanding must equal that book.
Existing combined row/source/sign/date/duplicate/evidence controls remain.

The plan binds actual prior ID/generation/hash/closing/end, original opening source
hashes, carried inventory, current draft/statement, typed allocations/remainders
and current selected-date account journal snapshot. Before returning a next plan,
the complete ancestor chain is walked in order. Every ancestor must be the latest
approval for its own statement, use the latest matching draft and exactly reproduce
its retained ready plan from current selected-date sources. This avoids treating
a superseded or backdated ancestor as a valid opening. It uses bounded iterative
validation rather than recursive function calls. Limits:1200 ancestors,1000 active
ordinary movements including carry,40 original opening timing sources and existing
input/statement bounds. Cleared historical movements do not consume the active
movement limit in every later interval.

Private builders require trusted business scope and grant no service-role access.
The public reader retains fresh authorization, READ COMMITTED and the shared
finance fence, and rechecks authority before returning. A review posts nothing.

`20270328180000_continuing_statement_reconciliation_approval.sql` adds version3
approval, original lookup and current read, reusing retained parent/ordinary/
opening children, operation/audit and unchanged receipt1. Fresh locked review,
exact hash and account-generation comparison precede an atomic append. All other
approved statement IDs with overlapping dates in the account refuse, even if an
alternative review is mathematically ready. Reapproval of the same historical
statement is permitted; later descendants then require their own fresh parent
reference and review. No existing history is changed or deleted.

The old initial proof's different-statement refusal dispatches only the exact
version3 scope to the new constraint proof. Its existing hash, generation,
ordinary child, operation/audit/receipt checks remain. The old opening proof also
dispatches only that exact scope; original version2 proof remains. Three new
deferred parent/ordinary/opening-child checks rebuild the full version3 plan from
actual retained clearance children, current source data, actual matching draft
and freshly checked ancestors and compare the whole result, alongside receipt/
operation metadata and overlap controls. This deliberately reuses the source-plan
rules; it is not a claim of a separately implemented arithmetic engine. The
internal integrity role receives only the additional operation schema_version
read column needed for its proof. Service write/read privileges are not widened.

Current read differs from original lookup. It checks readiness and the exact
current plan for the selected statement, including fresh ancestry, while later
account generations alone do not invalidate an unchanged historical interval.
A changed ancestor yields needs_review with an ancestor reason, never current.
Original lookup/replay continues returning the original retained receipt. The
new unified current reader is required when the version3 capability is adopted;
the older version2 reader intentionally has narrower account-head semantics.

Executed evidence: affected syntax/lint/diff checks pass. Read-only review native
run `.local/continuing-statement-review` passes1/1 on1c45148. Final complete journey
`.local/continuing-statement-approval-d/result.json` passes1/1 on a30322c, stable
source and owned cleanup awaited. All prior opening/refund/vendor/report/invoice/
empty-statement/approval assertions remain. Additional actual cases:

- Second contiguous statement clears the last150 of the original300 opening
  deposit,60 of an earlier100 money movement and a new100 receipt, leaving40.
  Exact original IDs, carried inventory, book equation and stable plan are checked.
  Clearing151, an already-cleared withdrawal, a superseded predecessor, a gap,
  unauthorized web approval or direct private-builder access refuses/unreadies.
- Actual second approval generation3, original replay/lookup and current read.
  An owned one-cent opening-child fault makes actual deferred COMMIT refuse;
  every production retention/constraint trigger stays enabled.
- Actual June11 activity preserves the selected June10 plan. A newly recorded
  June2 receipt makes the root and dependent read require review. Original second
  receipt still replays. Fresh first-interval version3 approval generation4 renews
  the root; the second remains stale until renewed against that actual root as
  generation5, with exact outstanding90. Earlier receipts remain retained.
- A real third contiguous statement clears the exact40+50 carried amounts and a
  new50 receipt, has no remaining timing and approves as generation6. All three
  historical/current intervals independently read current after that chain.
- A mathematically ready alternative first statement still refuses under the
  version3 overlap guard; it cannot consume sources a second time.

Earlier approval attempts retained: the first exposed a PL/pgSQL local plan name
colliding with the table's plan column; renamed only the computed local variable.
The next exposed the integrity role's missing command-version read column; added
the single needed SELECT column. No financial rule/constraint was weakened. The
corrected-c run and extended-d run both pass. These are synthetic database results,
not genuine MFA/browser/device/production or forced-concurrency release acceptance.

No runtime app code changed this slice; no new application-build claim. The last
app build remains the empty-draft source913d696. Registered143/export/recovery
coverage, test-only report gate and owner installation remain. No source publication,
provisioning, provider activation, real business data or spending occurred.

Next: strict review/approval/current/history HTTP/browser contracts and owner UI,
typed opaque pending recovery/retirement; coherent source/export/reimport/independent
restore/profile adoption for the complete held chain; period-close integration,
the remaining financial workflows and final release/device/owner gates. Full
project scope in WORKING_STATE remains required.
