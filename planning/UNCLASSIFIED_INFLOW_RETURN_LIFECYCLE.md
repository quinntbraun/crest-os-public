# Interrupted return-attempt lifecycle checkpoint

Held implementation from 542ad3a2c0da27e951077954ed9c5317bb696717. This adds
new files only. Existing tracked source, the original nineteen-part 173 proposal,
registered migration bytes and global compatibility remain unchanged. Registered
compatibility is 172 and production activation remains blocked.

## Implemented and executed

Return-attempt review requires only six opaque IDs: original operation/epoch,
return, money movement, unidentified item and original funding root. No amount,
bank reference, evidence text or lost draft needs to be persisted in a pending
reference. The authenticated read derives the current epoch inside the database;
the caller cannot inject one into its reference. It remains available while
accounting writes are paused. Its outcomes preserve absent, review-required,
committed, retired and conflicting attempts as distinct states.

The server validates the complete original request and exact portion digest when
recovering a committed return or bank recredit. Business, actor, operation, epoch,
root, item, return and movement must match. The immutable original is returned;
review cannot substitute another transaction or silently repost it.

Explicit retirement uses existing recent owner/financial authorization, the
atomic operation claim, retained audit and deferred integrity machinery. It
requires a real matching incoming root and one recorded owner reason. It creates
one committed retirement operation and one audit record. It never changes a
posted source, funding root, journal or actual money movement. Reusing its
operation for a delayed save is refused. Duplicates return the original decision
and do not replace its reason or the epoch in which it was first retired.

The retirement receipt's reviewEpoch is its historical retirement epoch, not an
instruction to overwrite it with today's epoch. The read envelope separately
reports the current authorized review epoch. Stale absence remains pending;
paused or stale write authority cannot retire it. There is no automatic retry.

The additive assembler pins the previously accepted deposit/return assembly at
bdd9d275e50ee90a3a4d468dcbfae195f74c04a5356c977248f240d92ed4270a and appends
the new lifecycle fragment. It reuses existing auth, locks, parsers, receipt and
audit contracts; no dependency or normal execution grant was added.

The main-checkout atomic schema test passes 1/1 in 25,158.9398 ms, including late
rollback of the complete installation, eight malformed reference cases, normal
role execution denials and zero created financial events. It is not a populated
workflow or a migration-adoption claim.

The populated lifecycle passes 1/1 in 29,994.6786 ms in the isolated review copy,
reusing every assertion of the existing complete return fixture through its
still-pending reusable callback edit. It verifies:

- All four posted originals, including positive bank recredits, can be reviewed
  from opaque IDs and cannot be retired or changed.
- An absent attempt is retired once; a changed duplicate reason creates no new
  audit or operation; its delayed original save creates no posting.
- Wrong reference components and a wrong funding root are refused.
- A real retirement passes all deferred constraints, then rolls back completely;
  an administrator-injected forged committed decision without its required audit
  is rejected by the deferred retirement proof.
- Both concurrent orders use observed real database locks. If retirement wins,
  saving conflicts. If posting wins, retirement returns the original posting.
- Expired provider authority is refused. Paused accounting preserves read-only
  review of originals and refuses retirement.
- Two controlled authority-epoch changes preserve historical retirement receipts,
  distinguish old absence from current absence, and reject stale review authority.
- All six final financial events revalidate. The original root stays 1,000; actual
  money is 290 after the one extra 10-cent posting that wins the lifecycle race.

The original fixture's printed 300-cent summary describes its pre-callback prefix;
the lifecycle proof's final 290-cent result is authoritative for the expanded
scenario. Controlled authority updates in this synthetic fixture are not a real
operator restore/reopen, provider sign-in or physical-phone acceptance.

All 155 focused units pass, including the 22 new attempt-boundary cases, existing
lineage/commands/inventory and historical schema/runtime-membership cases. Main
type checking and affected lint pass. The exact file hashes, execution logs and
prepared-fixture dependency are recorded in the accompanying acceptance record.

## Remaining work and boundaries

The existing fixture callback and the two previously prepared schema-comparison
edits still require their named-file approvals; this continuation supplied none.
The current checkout's existing files remain unchanged. The isolated copy is a
review artifact, not a canonical Git release or an actual application image.

This lifecycle adds protected routines, policies and triggers beyond the earlier
20,976-object return-recovery candidate. That earlier catalog identity and restore
proof must not be relabeled as coverage for this extension. Group final lifecycle,
financial, export and recovery integration under its own exact verified catalog.
Normal recovery admission, neutral reimport, restricted restoration with recreated
closed roles, independent host/app/worker recovery and complete backup remain open.

Owner HTTP/runtime wiring, pending-reference controls, error/history screens and
mobile/accessibility acceptance remain. Non-bank error corrections, embedded fee
variants, P35 classifications/descendants, remaining P34 debt/tax branches, known
owner-expense grant gaps and all other approved V1 scope remain required.

The earlier initial-deposit retirement parser separately forces a retired receipt
to carry the current review epoch. The new return API deliberately preserves the
recorded epoch. Next, reproduce the initial-deposit issue natively and prepare its
specific existing-file correction without altering historical receipts; then
complete the grouped lifecycle recovery and owner workflow integration.

Fresh public PR178 remains open/draft/unmerged at 18460fab3a5fbc1a6f5ec48cf92c25df5b60aa51.
Main run47026141489 is terminal failure; expense47026141338 and commercial47026141350
passed. The hosted application/worker recovery-capture failure remains unresolved.
Its exact diagnostic publication and the previously pending source edits still
need their separate approvals. No unchanged hosted job was retried here.

V1 coding estimate: roughly 75%, low confidence. Actual Crest use: NOT READY.
Real customers imported: 0/160. New spend: $0. Repository/live evidence is sufficient
for this checkpoint; no complete release or complete-backup claim is made.
