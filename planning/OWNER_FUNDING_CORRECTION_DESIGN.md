# Owner funding correction implementation decisions

Authority: ACCOUNTING26.3a and DATABASE7.6. This implements the adopted correction
rule; it does not introduce an owner loan, a new expense, or automatic funding.

The first posting is an explicit correction of contributed capital to an evidenced
owner payable. It uses typed P21 version3, separate from ordinary contribution and
P21 version2 capital return. P36 is inappropriate because it cannot bypass owner
controls. The source is an immutable owner_funding_corrections record, selected
contribution movements and exactly one new obligation. The general financial-event
source union admits only that exact source/template/version combination.

Debit lines retain each original contribution's account and historical mapping
through its funding split, even if that account is subsequently archived. Lines
with the same historical mapping may aggregate; selected original ranges do not.
The new payable uses the explicitly reviewed approved due-owner mapping valid on
the correction date. Historical verification checks retained pins, not current
active settings. Ordinary source dates, period/recovery/authorization fences and
the business finance lock remain mandatory. An explicit confirmation, reason and
evidence identify the erroneous classification and actual obligation.

Conversion and capital return consume the same contribution-movement ranges. A
conversion also records each range's offset within the new obligation, preserving
the exact inverse mapping required for later restoration. The original contribution,
cost, financial event and audit records remain unchanged. Reimbursement uses the
existing P31 path and consumes the new obligation's still-unpaid ranges only.

## Inverse correction

The restoration proposal adds the second P21v3 direction, with schema2 receipts;
original forward schema1 receipts remain unchanged. Its append-only payable-range
consumptions share capacity with P31 repayments. A converted obligation restores
the exact original contribution offsets through named original movements. A direct
unpaid obligation instead creates one linked contribution for that part only. A
mixed request can perform both, without a duplicate lot for the restored portion.
Already reimbursed or reclassified slices cannot be consumed again.

Contribution availability is derived chronologically using PostgreSQL int8multirange
subtraction/union, preserving the original return-source checks. This replaces the
former unconditional historical-overlap test, which would reject a legitimate return
after restoration. Payable-consumption checks independently prevent a second inverse
even after restored capital has itself been returned. Original-range arithmetic
subtracts the obligation offset before adding the contribution offset, avoiding an
intermediate int64 overflow. The independent supplied-source BigInt model remains.

Debits retain original payable mappings. Restored credits retain original contribution
mappings; a newly classified contribution requires an explicitly reviewed approved
mapping. Restore-only requests require null new-contribution IDs/mappings. Both lot
constructors bind their declared correction/event/owner/account/amount and reject
unrelated extra lots. The resulting contribution can participate in later conversion
and exact restoration using its own retained constructor and mapping.

The existing 65,536-byte operation-receipt limit remains. Derived restorations are
bounded to256 segments, and oversized receipts refuse atomically; no partial financial
action or silent truncation is permitted. Input/output contracts enforce identities,
amount conservation, selected payable containment and nonoverlapping returned slices.

Linked reversal of an actual capital return, legacy adoption and all other remaining
V1 flows still require implementation. Complete export/recovery/audit coverage,
interrupted-save retirement, owner screens, normal schema/profile adoption and release
acceptance remain required before activation. These are held proposals only.

### Interrupted original-save review (held implementation)

Both correction directions now have an explicit retirement command and a shared
original-outcome verifier. A fresh authorized review can claim a genuinely absent
original operation without creating a correction or financial event. The retained
record binds family, business, actor, original operation/correction/origin, original
recovery epoch, review epoch and reason through its payload hash and audit delta.
The inverse origin may be null for restore-only requests. A conflicting origin,
correction or epoch cannot rewrite the record. Repeated reviews retain the first
review's epoch and reason, even when made under later current authority; the caller
must display the retained original evidence rather than claim a newly written review.

The unique original operation claim arbitrates against an in-flight post. Lookup
preserves a committed correction; retirement preserves a committed absent-save record;
a late post returns operation conflict. Ordinary lookup never performs retirement.
Fresh retirement authority is checked before returning either original outcome and
again after a contested claim. Application adapters do not retry, acknowledge COMMIT,
or create authority; the authenticated transaction owner does that.

Focused units, type checking and affected lint passed. Native migration, both real
lock-wait winner orders and audit/source checks are pending at this implementation
checkpoint. The proposal is unregistered. Expanded export/recovery admission, owner
screens, remaining financial workflows and full release gates remain required.

Native acceptance on f60c8a8a: complete actual application journey1/1,exit0,
102758ms (session24713), with observed PostgreSQL lock waits for both winner orders
in both directions. Cross-epoch absent references, repeated retained review, identity
conflicts, opposite-family collisions, late-post refusal and matching audit/no-source
checks pass. Evidence is retained in
.local/owner-custody-expense-f10317b4-74e1-409e-94c4-80d329fe3d1f/owner-funding-retirement-proof.json.
This completes this held interrupted-save implementation; expanded current-schema
export/recovery and normal runtime/owner UI adoption remain unaccepted.

### Expanded funding source vocabulary (held implementation)

The thirteenth proposal 20270509210000_owner_funding_source_vocabulary.sql creates
dictionary/page v12 for208 business sources. It adds all three movement/correction/
obligation-consumption tables and the correction constructors on original contribution,
obligation and financial-event rows. Operation/audit rows already include retirement
evidence. Fixed original custody v11/205 and private227 definitions remain unchanged.

The expanded page retains the repeatable-read/read-only transaction, existing export
context, business scope, snapshot token/cursor, bounded pages and closed static source
dictionary. It grants scoped definer reads and backup-role reads for the added tables,
not raw export/web reads or normal source-format admission. Its six new/expanded full
table projections require exact physical columns, forced RLS and schema ownership.
Existing projections with credential exclusions remain governed by their fixed
reviewed dictionaries; credentials are not added to business exports. The old v11 page
refuses on the expanded cohort instead of silently omitting correction history.

Both fixed candidate versions share the bounded row/CSV/workbook/neutral-SQL renderer.
Separate profiles, dictionary version, neutral namespace and capture WeakMap brands
prevent copied or crossed envelopes from being formatted under an earlier identity.
The new inventory declares230 private tables and preserves explicit old exclusions.
That declaration and grant do not establish a complete backup or offline proof.

22 focused source/correction/restoration/retirement units, full types and affected
lint pass. Actual expanded capture, exact CSV/workbook and independent neutral-import
checks are pending at this implementation checkpoint. Complete independent posting/
authorization/audit verification, current230-source private capture/catalog pinning,
encrypted restore/financial/original-file/session checks, normal admission and owner
screens remain pending. No old source, catalog or release is silently enlarged.

Expanded native acceptance on3de8dda1: complete journey1/1,exit0,105162ms,
session34265. All846 actual rows match208 CSV files/211 workbook sheets and an
independent neutral SQL database. Physical columns match all230 declared private
sources; added backup grants and oldv11 refusal pass. Full earlier205 export/fee
mutation/recovery and correction/restoration/retirement checks also pass. Evidence:
.local/owner-custody-expense-63d746e3-ab65-4668-ad1c-c5f301700d2d/funding-source-proof.json.
This is source transport acceptance. New independent financial/auth/audit proof and
full private encrypted recovery remain pending; source projection is not adoption.

### Expanded private financial observation (implementation, not acceptance)

The current held funding cohort now has an explicit private230-source observation
mode under the existing limited backup login and read-only repeatable-read lease.
The original227 inventory/catalog and ordinary recovery admissions are unchanged.
New financial-event source closure includes correction roots. Existing transfer and
fee source proofs select the full208 dictionary, retaining historical fee hashes by
excluding only the added null event fields from their original fixed row vocabulary.

Independent BigInt funding replay excludes correction-derived origins from initial
roots and constructs them from the actual forward/inverse commands instead. Actual
stored origins must match the replay's owner/account/amount/source constructors.
The replay consumes the shared unpaid ranges and restores original contribution
ranges chronologically, without adding new capital for converted obligations.
A separate read-only SQL derivation compares every stored contribution movement and
inverse payable consumption with the exact expected source rows using EXCEPT ALL.
It validates inverse intersection offsets, source links, original-return derivation,
amount/event/operation identity and absence of invented cash/custody movements.

Control totals now explicitly subtract both reimbursements and inverse corrections
from owner payables, and subtract capital returns/conversions while adding exact
restorations for contributed capital. Original mode equations remain unchanged.
Original-file inventory uses the same unchanged file domains; corrections add no
new private-file source. Current FK metadata/absence checks select the230 inventory.

39 focused units/5files, full types and affected lint pass. The actual limited-login
observation and full source/financial replay are pending at this checkpoint. New
catalog values are observed only and not pinned/admitted. Complete independent
authorization/audit/posting proof, current encrypted restore/file/session application
and release adoption remain open. No privileged posting verifier substitutes for the
new read-only checks, and no guard/claim is relaxed to obtain acceptance.

Initial private230 native run on287025b0 failed at funding-private-observation /
source_events (session46118,109114ms). The period-close proof's explicit profile
whitelist still excluded the new expanded candidate although its enclosing transfer/
fee composition selected208 sources. Added the explicit candidate identity to that
fixed proof entry point; its unchanged count/source rules still run. A regression
constructs the complete empty208-source candidate and requires the full transfer/
period/fee/work-review composition, unknown-profile refusal and continued normal
format refusal. It passes; no financial assertion is disabled. Earlier failed run
remains .local/owner-custody-expense-39299518-4733-4b44-8f1d-04543ab5eadf/.

The new native continuation now additionally encrypts the complete current database,
rejects wrong-key/corrupt ciphertext, restores into an independent cluster with the
full13 held proposals, captures through another limited backup login and compares
all230 private sources, foreign keys, routines/schema and financial controls. Current
encrypted restore acceptance remains pending until that actual run completes.

Actual current230-source acceptance on b6777e0c: native complete journey1/1,exit0,
141651ms,session70051. Independent encrypted full258-table/72-role restore and
separate limited-reader captures preserve all867 declared private rows, column/type/
PK metadata, FK/routine/schema identities and every financial control. Derived
movement geometry and chronological correction capacity replay pass before and after;
wrong keys/corrupt ciphertext refuse. Evidence is retained in
.local/owner-custody-expense-802b9a53-23e9-4033-a9b2-474df12cfa01/funding-private-observation.json.
This is actual current database restoration, not only older227-source evidence.
Catalog pinning, new-point file/session fencing, independent full financial source
authorization/audit/posting proof and normal recovery admission remain pending.

### Pinned current funding comparison and write fence (implementation)

The separately frozen owner-funding catalog binds230 sources,1609 routines and18664
schema objects to the exact identities observed equal before/after the independent
encrypted restore onb6777e0c. Its13 proposal file hashes are retained separately from
the unchanged original8-proposal custody catalog. New definition version1 hashes
JSON.stringify({baseMigrationRegistrySha256,baseMigrationSha256,proposals}) in that
property order, with each ordered proposal containing file and sha256. No earlier
definition or release register is changed.

A separate private-capture WeakMap brand requires the exact registry/catalog plus
expanded financial replay. A separately branded comparison requires independent
endpoints and exact declared rows, full database inventory (including excluded
private/auth values as hashes), routine/schema/FK identities, financial controls
and original-file metadata. Copied observations cannot create either brand.

The existing write-disabling recovery primitive now has an explicit ownerFunding
candidate entry point. It accepts only that new comparison; old custody, copied
and normal recovery proof paths remain separate. It retains schema/table locks,
independent limited-reader revalidation, external journal intent before writes,
session revocation/provider-material clearing, owner security-epoch rotation,
business recovery-epoch rotation and writes disabled. It never reopens the runtime.
Provider-side revocation, old runtime credential fencing and external durable custody
are still distinct requirements and remain false in evidence.

25 focused catalog/fence/replay/composition units, full types and affected lint pass.
Actual pinned capture/current restored fencing and failed-intent/cross-family refusal
checks are pending at this implementation checkpoint. Current-point private original
bytes/object application and complete source authorization/audit/posting proof still
need integration; older227-source/file/fence proof is not transferred to230.

Pinned current comparison/fence acceptance on75cde39c: complete native1/1,exit0,
148482ms,session97609. Pinned230-source captures and independent encrypted restore
match every declared private row/control/catalog. Current restored fencing rejects
copied/cross-family/normal proofs, leaves DB unchanged after failed intent, revokes
the original session, clears local provider material, rotates epochs and disables
writes with retained events. Evidence:
.local/owner-custody-expense-6e854b49-39a2-47bf-8dca-2a0f99f8985e/funding-restored-fence-proof.json.
Current original bytes/object application, production external custody/credentials
and full financial authorization/audit/posting proof remain pending.

### Current-point original/file recovery (implementation)

Original inventory now explicitly labels the funding candidate, preserving the old
custody label and ordinary recovery gates. A shared verifier accepts only a pinned
capture's exact original-inventory object, business and base registry. Both published
and retained archive paths call it before storage dispatch; copied/mislabeled capture
evidence cannot authorize reads. Retained archive WeakMap brands now distinguish
custody from funding, as do prepared-object brands and application entry points.

The funding object restorer requires three retained domain archives from the exact
same pinned capture/snapshot/point, complete published-object closure and retained
quarantine classification. It authenticates age plaintext and preserves byte hashes
before returning the new preparation brand. Object application retains the existing
four fresh private destinations, pre-PUT reservation, conditional creation/version
readback, source-byte recheck, no overwrite and uncertain-dispatch review semantics.
It does not render quarantine, auto-retry, start the runtime or admit normal recovery.

The current native journey now uses the same point UUID for actual current-snapshot
file capture/application, restored DB comparison and write/session fence. Earlier
normal/corruption observations use separate attempt points; only retained application
is tied to the shared current recovery point. The shared fixture verifies cross-family
archive/preparation refusal as well as complete14-object byte recovery and SDK writes.
Original old227-source journey remains intact; current230 evidence is generated
separately with funding-prefixed files. No DB schema or pinned SQL/catalog is changed.

21 focused archive/preparation/catalog/fence units, full types and affected lint pass.
Actual current-point SDK/age application and same-point DB/fence acceptance are pending.
Production storage/independent vault/journal custody, Linux durability/provider/old
credential fencing, full source authorization/audit/posting proof and remaining V1
workflows/UI/release/install acceptance remain open.

Initial current-point run c5fca3d2 failed at funding-original-file-recovery / prepare
(session66864,109100ms). The copied-archive negative assertion retained the old
CUSTODY error name while the new funding restorer correctly rejects it with FUNDING.
The preceding incomplete-archive refusal already used the selected boundary. Both
now require the selected format's exact error category. No application safety rule
or positive assertion changes. Evidence remains
.local/owner-custody-expense-454a5999-04b7-4e2d-96b9-9028a449d663/.
The focused new preparation unit already verifies the funding rejection category;
actual complete current-point file/database/fence acceptance remains pending rerun.

Current-point acceptance on de4c6b34: full native1/1,exit0,147172ms,session68099.
Current230 source/database restore, original inventory/archive, exact14-object SDK
application and local fence share one point. Eight published objects and6 quarantine
objects (3empty) are exact; corrupt/cross-family/copied/incomplete/changed/occupied/
lost-ack cases preserve the original safety rules. Point/snapshot IDs and evidence
are in .local/owner-custody-expense-54496964-3494-4af3-8096-2da4172fb311/.
Production storage/durability/provider credentials and complete independent financial
posting/auth/audit proof remain required; normal recovery/reopen is not admitted.

### Independent offline correction posting and retained audit reconstruction

New owner-funding-source-integrity reconstructs both P21v3 correction directions and
retired original requests from the full fixed208-source capture, without database
callbacks or invoking a posting verifier. It checks original source constructors /
recorded mappings, source bounds and chronological precedence, exact forward movement
offsets and inverse source intersections, all expected journal mapping/side/amount
tuples, sole entry/event/group identities, period-generation evidence, original
receipts, command payload hashes and complete retained audit payload/hash/delta.
Retired requests require the original epoch/leaf/review receipt/hash/audit and no
financial group/source under that operation. No current mapping selector, active
setting or latest eligibility is reapplied to historical recorded choices.

The proof is explicitly internal consistency for this correction family. It does
not establish historical permission/authority, all owner financial workflow posting,
external evidence coverage or complete business reconciliation. Existing shared
chronological capacity replay remains a separate mandatory recovery check. General
postingIntegrityVerified/completeBackup/normal admission flags stay false.

New family proof is composed into the expanded fee/transfer/period capture path and
retained in financial recovery evidence for before/after comparison. Native source
capture adds11 independent correction/restoration/retirement mutation refusals and
keeps the6 old fee mutations. Unit synthetic forward reconstruction plus10 changed
evidence cases pass; complete empty208-source composition regression passes (12cases/
2files total). Full types and affected lint pass. The new verifier also actually
replayed the retained prior current-point CSV archive with6 forward corrections,
6 inverse corrections and4 retired originals, all receipts/journals/audit hashes
matching, without DB access. Archive:
.local/owner-custody-expense-54496964-3494-4af3-8096-2da4172fb311/funding-source-candidate.zip.
Current full live/read-only/independent restore integration is pending at this
implementation checkpoint. No SQL, migration, source inventory or catalog pin changes.

Actual integration acceptance on89601419: complete native1/1,exit0,154645ms,
session83718. Both capture/export and restricted recovery capture reconstruct6
forward/6 inverse/4 retired original requests; independent encrypted restore retains
the exact new financial source proof.11 altered funding cases and6 old fee cases
refuse. Existing current-point file/SDK/session and older227-source checks pass.
Evidence .local/owner-custody-expense-019a4691-75fb-4076-8d7f-52fb13768eb6/.
This establishes correction-family internal posting/receipt/retained-audit consistency,
not historical authorization, every other financial source family or normal adoption.

### Permission evidence review and settlement-family source reconstruction

The existing SECURITY live fence checks and locks the session, actor, business,
membership/capability, provider session and active recovery epoch before financial
posting, then repeats freshness checks after waits. Financial operation/source rows
retain actor/epoch and audit evidence, but not the full provider/session assertion
returned by that live check. Current roles/session rows cannot be treated as a
historical authorization snapshot. Keep sourceAuthorizationVerified false; do not
invent historical facts or introduce a speculative permission-snapshot architecture
to turn that flag green. This does not establish a live authorization bypass.
Any stronger offline authorization claim needs a separately scoped design; current
work proceeds on other required V1 source/workflow gaps.

New owner-settlement-source-integrity reconstructs the implemented P31v1 owner
reimbursement and P21v2 capital-return contracts from the fixed208-source capture.
It validates pinned channel/owner/accounts/mapping, dated source precedence/bounds,
custody and contribution/obligation children, return movement mirrors, external
negative-money identity versus noncash designation, exact two-line journal, original
receipt/request digest and retained audit. Retired originals need matching old/review
epochs, source-free operation and audit. It selects recorded versions without
reapplying current channel/mapping eligibility. Whole-ledger capacity remains the
existing separate mandatory replay; this proof does not claim a real capital-return
reversal, provider authorization or full financial completion.

Shared retained-financial-source-audit now enforces chronological operation/audit
timestamps and the exact PG17 JSONB payload format as well as matching semantic
header/delta and SHA256. Existing correction proof uses that same audit check.
An actual offline replay of the prior accepted208-source CSV archive passes5
reimbursements/5 capital returns/2 retired settlements and the unchanged6/6/4 funding
correction family. The canonical reimbursement unused contribution field is SQL NULL,
whereas capital-return unused obligation slices are []; the verifier preserves that
distinction rather than relabeling old sources.

14 focused verifier/composition unit cases/2files, full types and affected lint pass.
Native adds11 settlement evidence mutation cases and carries the new family proof
through the existing restricted source/restored financial comparison. Actual full
native integration is pending at this checkpoint. No SQL, inventory, original hash,
catalog pin or normal recovery/adoption changes.

Settlement-family acceptance on30be1b23: actual full native1/1,exit0,153962ms,
session97519. Five reimbursements/5 capital returns/2 retired requests reconstruct
before/after independent encrypted restore;11 settlement mutations refuse, alongside
11 correction and6 fee cases. Current export/file/session and old baseline checks
pass. Evidence .local/owner-custody-expense-c52cb97c-9e83-4929-8b08-c7534e874d3e/.
This verifies these existing settlement contracts, not actual capital-return reversal,
full historical authorization or all-owner/production readiness. Those remain open.

### Linked capital-return reversal foundation (held, writer still pending)

ACCOUNTING26.3/26.3a distinguish correction of an erroneous no-movement posting from
an actual later return of funds. The former must restore the exact original custody
and contribution ranges once; the latter is a new dated event and does not silently
unwind the original funding election. This work implements that required distinction,
not an owner-distribution shortcut or an arbitrary capital balance adjustment.

New separate verifyOwnerFundingReturnReversalCapacity entry point accepts only
explicit erroneous_no_movement linked capital_return_reversal records with named
original settlement, exact contribution slices, evidence and reason. It tracks each
original return's remaining reversible ranges independently from net returned totals,
so reversing an already-reversed old return still refuses after those cents are
returned again under another settlement. Partial/multi-origin/adjacent selections
and int64-end offsets are supported. Net available+returned+converted remains original
capital. Original return/reversal evidence stays retained; no new contribution lot.
The old supplied-source entry point remains closed to the new record kind. This is
a contribution projection only: custody restoration/journal/authority stay false.

Fourteenth held proposal20270509220000_owner_custody_range_movements.sql creates an
immutable forced-RLS derived custody range ledger, mirroring original consumption
sources with their original lot/movement/event/channel/owner/account/offset/amount.
An internal definer trigger records future consumption; independent deferred checks
on both source and derived rows require exact source closure, bounds, chronology
and no overlap. Temporary migration-only seed/policy backfills existing sources then
is removed. New rows truthfully use current derived creation time; original source
timestamps remain on original immutable consumptions. No financial history is edited.
This first ledger permits consumption only; restoration is deliberately closed until
the paired linked correction source/journal writer is implemented.

26 focused capacity/catalog units/3files, full types and affected lint pass. Native
backfill/provenance/security/refusal/later real capital-return posting checks are
pending. New table expands current private source count230->231; original13-proposal
230-source and older227 catalogs are unchanged and must refuse the expanded cohort,
even if given the extra table permission. The full230 encrypted file/session proof
runs BEFORE this new14th proposal and is not expanded231 recovery acceptance.

Next finish paired custody/contribution restoration sources, exact original-account
contra journal and evidence disposition for a genuinely erroneous no-movement capital
return, original-outcome recovery/retirement and owner application path. Then explicitly
extend export/offline/source/recovery coverage before adoption. Existing actual-return,
legacy/reconciliation/close/UI/remaining V1 gates stay intact; no normal runtime grant.

First custody range migration run8d283a49 failed42P01 at migration (session9125,
153243ms). This repository stores logical channels in money_channel_versions, not
a separate money_channels table. Removed the invalid extra reference. The existing
business/movement FK and deferred exact tuple check retain channel identity through
the original custody movement's pinned channel version; no unversioned channel
entity is introduced. This is a failed transactional migration, not accepted231
storage. Evidence remains
.local/owner-custody-expense-32664213-84d8-4cf1-ac96-43ad9b29cd40/.

Custody range foundation acceptance on2478a30b: native full1/1,exit0,146822ms,
session89953.17 original ranges are derived with unchanged financial rows; actual
later capital return appends one more through the protected constructor. Duplicate/
unsupported/raw-access/history and stale230-profile cases refuse. Evidence:
.local/owner-custody-expense-814c0f06-4960-46c3-a692-c53c18a7d9e6/owner-custody-range-storage-proof.json.
This does not implement the paired reversal writer or accept231-source export/
recovery. Those remain the next necessary work; ordinary runtime is unchanged.

### Historical period pin correction and fresh insert guards (implementation)

Investigation confirms retained financial-source verifiers compare each old event's
saved period_generation to the latest lock generation. That is inappropriate for
history: generation0/2 originals must remain valid after later lock/reopen changes.
The generic post-time require_open_accounting_period selector is a separate live gate
and remains unchanged. This is a required correction before paired return reversals.

Fifteenth held20270509230000_recorded_financial_periods.sql introduces a read-only
recorded-period predicate: exact business/period/timezone/date, nonnegative even
generation, exact generated reopen link and an existing immutable matching reopened
row for positive generations. Zero means initial open; no current state is applied
retroactively. It does not infer chronology from wall-clock timestamps or fabricate
historical provider/session assertions. The immutable event pins were checked live
at creation; this predicate validates their retained historical reference.

Guarded exact substitutions update only reviewed finance-integrity-owned, two-UUID,
void retained-source verifiers with the known latest-generation equality/inequality.
Unknown names/owners/signatures/multiple predicates fail the migration. Every other
source/journal/audit condition and ACL/definer setting remains from pg_get_functiondef.
All original migrations/pins are preserved.

Separate BEFORE INSERT guards serialize period-state changes and financial-event
inserts through the business finance-control row. New events must cite the latest
open generation and matching period scope; stale generation0 cannot borrow the
historical predicate. Generated reopened_generation is checked by its existing
generated/FK/even constraint after BEFORE triggers. Helpers are private, no app
execution grants. This makes new-row eligibility explicit at the DB boundary as well
as preserving the existing live posting selector. Controlled period changes require
the established business context and finance lock. No new close-approval capability.

The native continuation first creates explicit synthetic immutable lock-state rows
(not owner close approval), reproduces the old capital-return source failure, then
applies the correction. It will verify every original financial source while locked/
reopened/relocked, reject stale direct inserts and locked application posts, record
an actual generation2 capital return and confirm all original row hashes are intact.
Those actual checks are pending; only affected lint has passed at this checkpoint.
Expanded231/15-proposal export/recovery and authoritative close/reopen remain open.

Acceptance update,2026-11-27: source593125fe actual native journey passes1/1,
151744.927ms,session33195. Its retained-period proof covers36 original events across
P03/P12/P21/P27/P31 through synthetic locked/reopened/relocked states, a real
generation2 capital-return posting, locked/stale/mismatched reference refusals,
unchanged historical financial/source/audit rows and private app execution denial.
The live period selector remains byte-identical. Evidence:
.local/owner-custody-expense-1bd1664b-5ea6-4c77-b119-bffcc14b8a4e/recorded-financial-period-proof.json.
Nine exact predicate literals cover the reviewed source forms, including the
refund/failure indentation variant. Regex is detection only; unknown or multiple
literal matches and unapproved routine identity fail before replacement. Earlier
failed runs and the corrected permission-inspection fixture are recorded in
WORKING_STATE. Synthetic lock-state acceptance does not prove the full close/
reconciliation workflow. Expanded231 recovery, paired reversal writer, owner UI,
adoption and normal runtime remain unfinished.

### Paired capital-return correction writer (held implementation)

Sixteenth proposal20270510000000_owner_capital_return_reversals.sql implements the
existing ACCOUNTING26.3/26.3a erroneous-no-movement rule as a separate immutable
owner_capital_return_reversals source. P21v4 is the typed exact contra of the P21v2
capital return; it neither means a new contribution nor a real incoming transaction.
The original settlement, journal and external evidence are retained. The correction
pins original_external_evidence_id, selected corrected amount and explicit evidence
disposition, so partial corrections do not silently invalidate the entire original.
Real later money returns are separate events and are not admitted by this command.

Both explicit selection arrays name original custody/contribution movement IDs and
absolute original-lot ranges. Their totals must match. Restorations are linked to
the exact original return, bounded by its original ranges and chronological event
order. Reversals of the same original slices cannot overlap even after restored
money is spent again. Custody/contribution shared chronological replay permits
legitimate later reuse and refuses backdated use before restoration. No new lots
or external envelopes are constructed. Two contra lines retain the original
settlement mapping/account and custody channel version/account without selecting
current mappings or requiring old accounts to remain active.

The command claims its operation, repeats recent financial mutation authorization
after the business finance lock, uses the current open period and commits source,
paired movements, event, contra, audit and receipt together. Original replay,
read-only original lookup and explicit absent-original retirement are included;
retirement claims the original operation and makes a later post conflict. No retry
or COMMIT acknowledgement is invented by the SQL function. Private application
grants remain absent. Deferred source/range/journal checks require complete closure.
Original fee-v1 event hashing excludes only the new nullable event pointer; old
source rows and frozen profiles are not rewritten. Held private source count is
now232. Old230/231 export/recovery cannot accept this cohort without new explicit
inventory/catalog/source/financial/object coverage. Native implementation checks
are written but unexecuted at this checkpoint; owner bridge/UI and expanded source
reconstruction/recovery/adoption remain unfinished.

Paired posting acceptance,2026-11-27: sourceac5154db complete isolated native journey
passes1/1,exit0,160690.724ms,session84120. Evidence:
.local/owner-custody-expense-e9b184df-44ef-4fd3-80d7-ddc080496e77/capital-return-reversal-proof.json.
Actual application adapter transactions verify partial paired restoration, original
contra/no extra money evidence or lots, exact original replay/changed-request
conflict, later reuse/new linked reversal, double-old reversal refusal after reuse,
backdated refusal, concurrent single winner, explicit absent-original retirement and
late-post conflict. Original rows/fee proofs remain unchanged and all financial
sources pass after synthetic relock.11 focused cases/2files, full types and affected
lint pass. The operation family is finance.owner.capital_return_reversal[.retire]
to fit the unchanged four-segment command namespace. Prior failed raw-array fixture
and overlong retirement name are recorded in WORKING_STATE; no constraint was relaxed.
The strict server adapter/receipt boundary is implemented. Owner screens/history,
expanded232 independent source/export/recovery, adoption and normal runtime remain
unfinished. Old230 acceptance is not transferred to this new cohort; no real-use
readiness or authoritative close/reconciliation acceptance is claimed.

### Current return-correction portability (held implementation)

Seventeenth proposal20270510010000_owner_return_source_vocabulary.sql defines
dictionary/page v13 with210 business tables, including custody range movements and
capital-return reversal sources plus the new fields on events/contribution ranges.
Separate232-private-source inventory preserves every prior credential exclusion.
The two old inventories and pinned catalogs remain fixed. The oldv12 page refuses
this expanded cohort explicitly. The new page retains business authorization,
repeatable-read/read-only capture, exact physical projection/RLS/ownership guards
on all eight owner/funding tables, bounded pagination and snapshot token checks.
No direct export-role table access is granted. Backup read privileges alone are
not recovery-profile admission.

Distinct candidate profile/WeakMap identity, neutral import namespace and v13
manifest keep the210-source output separate from the old208/205 formats. CSV,
workbook and neutral SQL include original exact text with existing escaping and
limits. No normal format/profile binding is added. New independent offline return
source proof reconstructs paired ranges, original-account contra, original evidence
disposition, original receipts/request hashes and retained audits/retirements. It
also reruns settlement and funding-correction families through explicit new-profile
entries; the old208-source verifier entries remain closed. This proves source
consistency, not whole-ledger chronological capacity, historical authorization,
external coverage or encrypted recovery. Native actual-source/format/reimport and
mutation checks are pending at this checkpoint. Expanded catalog/backup/recovery,
owner screens and adoption remain unfinished.

Portability/source acceptance,2026-11-27: source5cb5fcfb actual full native journey
passes1/1,exit0,168015.709ms,session60716.945 synthetic rows/210 tables match every
CSV/workbook cell and independent neutral reimport; occupied import refuses. All
232 private physical table/column declarations match, credential exclusions stay
fixed and the old208 source page/verifier entries refuse the expanded cohort.
New offline source proof reconstructs3 corrections/1 retirement together with
5 reimbursements/8 capital returns/2 retired settlements and6 forward/6 inverse/4
retired funding corrections. All13 altered-source cases refuse.19 focused cases/
3files, full types and affected lint pass. Evidence:
.local/owner-custody-expense-656e593f-8edb-463f-be5f-d4ca48421fef/return-source-proof.json.
Private synthetic capture is retained there for fast offline capacity development.
No normal profile, whole-ledger capacity, current232 encrypted DB/file/session
recovery, authoritative close, owner screen or real-use acceptance is implied.

### Full capacity replay and opening-control finding

ddd2153f adds independent original-source BigInt funding/custody replay and exact
derived-range/movement/journal-control comparison. The source/audit verifier is a
separate required composition; capacity does not infer posting authorization.12
focused cases/2files, full types and affected lint pass. Actual retained945-row
capture refuses the new full2350 control check: typed remaining obligations7c plus
an unadopted approved opening due_owner100c explain journal107c exactly.3100 replay
and journal both7c. Retained refusal proof is beside return-source-proof.json.

The older qualified recovery control explicitly included opening components outside
the spendable obligation replay; it does not establish named opening-origin adoption.
The approved opening source retains owner UUID/reference/evidence/account version,
but no fixed mapping. Required next work is explicit source-derived opening origin
adoption, exact linkage and future posting capture, shared unpaid capacity and
preserved original-account provenance. No inferred balance plug, current-as-historical
mapping or ad hoc test seed is authorized. Current232 full recovery remains unaccepted;
the full-control refusal is retained rather than reduced to the newer workflow subset.

### Named opening-obligation adoption (held implementation)

Eighteenth proposal20270510020000_opening_owner_obligation_adoption.sql adds the
third owner_obligations source constructor: source_opening_component_id. Each
approved due_owner opening component derives exactly one immutable root with the
same ID, owner UUID from its retained source, original account, credited amount and
opening event. Only an exact typed P27/component/account/source tuple can insert.
Existing rows use the same constrained constructor as a future component hook;
there is no arbitrary seed or generic surviving backfill function. Full original
opening approval/source/journal/operation/audit verification remains mandatory.
No journal, approval, payment or new business liability is created by adoption.

The source-derived basis helper is read-only VOLATILE so the AFTER INSERT hook can
observe the current opening component. Its execution is private. Deferred checks
cover adopted roots and original opening completion, and the normal owner-funding
trigger dispatches the new source explicitly. Shared unpaid-obligation chronology
puts a P27 opening before ordinary same-date uses, while range overlap, dated
capacity, current posting/recovery/authorization and accounting-period gates remain.
Ordinary reimbursements can select these exact roots through the existing path.

Original opening components have no fixed mapping; original account provenance is
retained without manufacturing one. Funding reclassification of opening roots
still requires a separately implemented original-account debit provenance contract;
existing mapped-only correction checks remain closed to unsupported opening input.
The new nullable source column deliberately makes oldv13 export projection refuse.
Explicit expanded vocabulary/offline constructor/recovery adoption remains required.
Native checks are written for unchanged history/full2350 control, actual repayment,
replay/overlap/concurrency/locked-period behavior, forged roots and an actual new
approved opening exercising the future hook. They are pending at this checkpoint.

Opening-origin adoption acceptance,2026-11-27: source3684e2f9 full native journey
passes1/1,exit0,170318.9158ms,session11929. Existing component becomes the exact
named root with unchanged original financial/source/audit hashes and full2350
control. Actual application-adapter repayment/replay, overlap/concurrency/locked
refusals and relocked history pass. A separate synthetic business actually posts
a newly approved opening and receives its source-derived root through the hook.
Forged root identity/amount and oldv13 export refuse. Evidence:
.local/owner-custody-expense-a707e83f-dce6-4b8b-99a3-cd1ce9f81b0d/opening-owner-obligation-proof.json.
Initial failed future-fixture invocation and correction are retained in WORKING_STATE;
the migration/posting rules were unchanged. Opening funding correction still needs
original-account provenance: the existing opening_component_id on journal_lines
is unique per original opening, so it cannot simply be reused on contra lines.
Current expanded source/capacity/catalog/recovery and owner UI remain unaccepted.

### Opening funding correction account provenance (held implementation)

Nineteenth proposal20270510030000_opening_owner_funding_correction.sql admits an
explicit debit of selected still-unpaid adopted opening obligations. New journal
owner_opening_obligation_id references the exact immutable root; purpose
owner_correction_payable_opening uses its original account with fixed_mapping_id
NULL. The original unique opening_component_id line remains untouched. Every old
journal source branch requires the new pointer NULL. No current mapping is treated
as the historical opening source. Ordinary mapped obligations retain their original
mapping branch; mixed requests can contain both provenance types.

An internal grouped debit-source helper constructs expected lines per mapping or
opening root. Opening ranges are direct obligation reclassification: only selected
still-unpaid amounts create new contributed capital. Converted ranges restore their
same original contribution instead. Shared repayment/correction range capacity
remains enforced under the finance lock, with current period/recovery/auth checks
and complete source/journal/audit/original-outcome receipt in one transaction.
Source verification checks the opening constructor and original complete approval,
then exact child ranges, debit provenance, credit constructors, totals and retained
period/operation/audit. Exact guarded substitutions preserve all unrelated checks.
Frozen fee-v1 line fingerprints exclude only the newly nullable pointer; original
source hashes/rows are not rewritten. Old exports remain closed to the expanded
schema pending explicit new vocabulary and recovery adoption.

Native checks are written for actual application correction/replay/lookup, original
account pins/unique opening line, unchanged old financial/fee history, no extra money,
mixed opening+converted correction without duplicated capital, original-range reuse
refusal, real repayment/correction race, full2350/3100 controls and relocked sources.
Those native checks are pending at this implementation checkpoint.

Original-account opening correction acceptance,2026-11-27: c0da1e5c complete actual
native journey passes1/1,exit0,182534.6712ms,session84302. Application post/replay/
lookup and changed-original conflict, exact opening account/root pin, original
opening-line uniqueness, no new money, selected-only new contribution, subsequent
conversion and mixed opening+converted restoration, duplicate-old refusal and real
repayment/correction single-winner race all pass. Full2350/3100 control balances
match at every stage. Locked posting refuses; all sources and old row/fee proofs
remain valid after synthetic relock. Affected lint/diff checks pass. Evidence:
.local/owner-custody-expense-78cc7311-3667-4d32-9265-72cfd0c8136a/opening-owner-correction-proof.json.
Current source/export/offline opening constructors, full independent capacity,
catalog/232 encrypted recovery and owner screens remain unaccepted. The v13 source
capture in this journey occurs before18/19 and is not evidence for the new columns.

### Opening-owner source vocabulary and independent replay (implementation)

Twentieth held20270510040000_opening_owner_source_vocabulary.sql defines v14 with
the new obligation-source and journal-provenance columns. Separate opening-owner
candidate profile/brand/neutral import namespace preserve the earlier versions;
table counts stay210 business/232 private. All credential exclusions remain fixed.
The older v13 page refuses the expanded cohort explicitly. Exact physical column/
RLS/ownership guards cover the eight owner tables plus journal_lines; snapshots,
business scope, pagination/size limits and direct-table denial remain unchanged.

New offline opening-origin proof binds each root to its original named source,
approved schedule evidence/hash, deterministic plan, component/account/owner/amount,
original journal, approval/post operation receipts/request hashes and retained
audits. No historical mapping is manufactured. Explicit new-profile entries extend
funding/settlement/return proofs to opening-account debits and mixed mapped/opening
corrections; old verifier entries remain closed. A separate opening capacity entry
admits approved_opening root provenance and multiple named roots sharing one P27
event without allowing ordinary event identity collisions. The expanded source
adapter reconstructs these exact stored roots, then replays all owner funding and
custody and requires full2350/3100/custody journal equality. Source/audit consistency,
supplied capacity and actual recovery/authenticity remain separate assurances.

34 focused cases/6files, full types and affected lint pass. Native current v14
capture, altered-source/capacity refusals, complete CSV/workbook/neutral reimport
and full controls are written but pending at this checkpoint. Expanded catalog/
encrypted DB/file/session recovery, owner screens and normal adoption stay closed.

V14 portability/source/capacity acceptance,2026-11-27: source34572a80 actual complete
native journey passes1/1,exit0,187889.8958ms,session55330. Current1019-row capture
AFTER18/19/20 matches all210 CSVs,213 workbook sheets and independent neutral import;
232 private table/column declarations match and older profile/brands refuse it.
Opening provenance/approval plan/receipt/request/audit reconstruction and all21
altered-source refusals pass. Full independent opening-aware funding/custody replay
matches2350/3100/custody journal controls, including the previously missing opening
amount, and3 altered-capacity cases refuse. Actual synthetic primary totals are
C12c/O100c/custody132c.34 focused cases/6files, types and affected lint pass.
Evidence .local/owner-custody-expense-7962f107-391d-44db-8604-ab7c988d5703/opening-source-proof.json.
The retained current capture supports fast offline recovery development. No current
232 encrypted DB/file/session recovery, normal profile/adoption, historical source
authorization, external coverage, owner screens or real-use readiness is implied.
