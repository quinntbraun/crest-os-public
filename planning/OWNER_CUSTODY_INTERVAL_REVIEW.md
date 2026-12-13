# Business-only custody interval review

Current source now calculates owner timing, attestation and exception decisions from
the same checked wire5 alias view as documented coverage. It preserves the complete
original source hash plus alias watermark; released or revised links stay unresolved
even when the arithmetic ties. Actual registered164 acceptance is recorded in
OWNER_CUSTODY_INTERVAL_DECISION_ACCEPTANCE.json. These calculations do not persist
an owner decision or approve source completeness, reconciliation or period close.
Immutable decision storage, original recovery, exports/restore and affected-successor
invalidation remain required before authoritative close/reopen admission.


The separate held alias action ledger and wire5 coverage now implement explicit
owner-reviewed alternate provider references. This supersedes the earlier wire4
note below that cross-identity alias review is unimplemented. Original links,
releases and evidence remain immutable; current original revisions are required
before a duplicate observation can be kept outside canonical amount totals.
Alias/release sequence and all retained actions enter the complete source hash.
Revision or release requires review again, with no automatic reuse and no second
financial match. See OWNER_EXTERNAL_ALIAS163.md and its native acceptance. Normal
HTTP/UI, absent retirement, registered export/recovery and retained interval
attestation/close admission remain separate required work.

The current documented-allocation coverage audit also rechecks exact retained
canonical identities and current original match totals, reporting disjoint missing
business ranges and preserving personal/unknown evidence separately. It covers
the complete retained channel evidence supplied by wire4; it does not silently
filter away future or older unresolved observations. Same amounts and dates do not
establish duplicate identity. Exact same canonical IDs must not appear twice.
Explicit links between different provider IDs still need a retained owner review
and invalidation rules; crossIdentityAliasReviewImplemented stays false. The
documentedAllocationCoverageVerified field describes only the supplied documented
allocations, and never supplies complete-source or closing authority. Acceptance
is a focused pure check plus replay of the exact actual native capture, not a new
native execution. See OWNER_CUSTODY_INTERVAL_COVERAGE_ACCEPTANCE.json.

Current construction adds a separate wire4 approved-opening reader and an actual
source-to-arithmetic graph. The earlier wire1/2/3 protocols remain exact. See
OWNER_CUSTODY_INTERVAL_GRAPH_ACCEPTANCE.json for executed scope. The reader binds
the actual posted opening, approved source/plan, selected account/channel and
registered custody verifiers. Each funding split is tied to its actual expense
or fee amount and original custody movement, including wholly personal debits
which have no custody movement. The graph consumes current confirmed matching
and original source ranges, with explicit owner timing evidence for gaps; stale
matches remain unresolved. Personal funding is explained separately and never
deducted twice. Arithmetic can now be calculated directly from a real inventory.
Partial future-book components retain full cent partitions while irrelevant
future cents have neither clearing claims nor timing effects. Earlier per-slice
future-date rejection was too strict for a partially cleared future component.

This is still a qualified read/calculation dependency: no retained attestation,
complete source/alias or external-coverage authority, close/reopen, normal route,
registered migration, recovery admission or installation. The older construction
description below records the earlier supplied-source boundary; current executed
composition and remaining requirements are in WORKING_STATE.md.

This implements the supplied-source arithmetic required by ACCOUNTING26.4, after
the registered162 release. It is a calculation dependency for retained interval
review, not an approval, complete reconciliation, migration or production feature.

For the exclusive-start/inclusive-end interval, compute custody book change,
confirmed matched external custody change E, explicit noncash change N and signed
outstanding timing O at both boundaries. Require C1-C0 = E+N+O1-O0, and require each
boundary custody balance to equal both its remaining lots and pinned control.
The separate sum of book-dated movements must also equal C1-C0. Integer cents use
BigInt throughout; no floating-point totals or adjustment plug is accepted.

Each supplied external custody movement must be completely partitioned into
disjoint original cent ranges. A matched range retains its canonical envelope,
revision, allocation, allocation offset and actual external date. Unmatched ranges
have no external date and require evidence plus an expected future clearing date.
For each range at a boundary, outstanding = signed cents times (book recorded minus
external recorded). This supports both book-before-external and
external-before-book timing, including actual carry clearance. External allocation
ranges cannot overlap across movements or mix revisions/directions/dates. Noncash
movements cannot claim an external allocation. Corrections and personally funded
expenses cannot be inserted as custody movement kinds to force the bridge to tie.

The explicit owner attestation covers Crest business activity only, preserving
the supporting excerpt fingerprint and reason. An unreviewed interval, known
exception, arithmetic mismatch or lot/control mismatch remains unresolved. The
attestation cannot prove an owner disclosed everything or certify personal wealth.

The caller currently supplies the source graph. The calculation therefore always
reports sourceCompletenessVerified=false, externalCoverageVerified=false and
closeAuthorized=false, even when suppliedArithmeticVerified=true. It neither trusts
a browser to certify sources nor exposes a production route. The next dependency
is an authoritative database inventory: reconstruct every relevant custody event,
active external matching range, noncash source, opening and boundary timing item
under the existing finance fence. Verify complete source/alias/fee coverage and
current generations before retaining immutable owner interval decisions. Add the
new tables through a migration with original-save recovery, source exports,
independent restore and source-change/successor invalidation. Only that accepted
composition can feed the eventual authoritative close/reopen workflow. Existing
registered migrations, historical approvals and business data stay unchanged.

## Correction-aware retained matching

The separate held owner_custody_interval163_matching.sql fragment adds a version3
inventory, preserving both earlier fragments and their readers. For each active
matching receipt, it reconstructs each original component with the registered
reader, checks the owner/channel/account scope and intersects the original selected
cent range with the registered correction ranges. It retains exact affected
subranges and a current source fingerprint; it does not relabel a whole original
amount when only a selected part changed. Personally funded portions and gross/fee
components keep their existing component semantics and are not invented custody.

An affected selected custody range produces source_changed even when the evidence
revision is still current. A newer evidence revision separately produces stale;
an absent active match produces unmatched. Original receipts are retained. These
statuses report the implemented correction-range contract, not complete source-
flow/alias/fee coverage or a clean reconciliation. The full inventory fingerprint
includes these statuses, source fingerprints, affected ranges and boundary controls.

The typed version3 consumer reuses the explicitly identical version2 boundary
wire, then validates evidence snapshots/original receipts and one claim per saved
slice. It independently derives statuses, disjoint selected-range intersections,
affected totals and retained-envelope review counts. Earlier/future matching
protocols, claim replacement, false clean flags and forged close authority refuse.
The unresolved count describes all retained channel envelopes; it is not an
assertion that every historical/future envelope belongs to the selected interval.

Native78640 passes in82134.633ms. The fixture makes an actual one-cent capital
return, saves its matching receipt, then makes an explicit typed no-movement
correction. The unchanged evidence revision becomes source_changed for exactly
one original cent; original lookup remains exact. The restored range is genuinely
populated, and end stock/remaining lots/journal still tie at98 cents with six range
records. The separate stale and unmatched evidence cases, hash invalidation,
paused reads and refused foreign/expired/window inputs remain accepted. Read-only
stages add no financial event; the fixture's explicit correction adds its one
intended event and is not described as read-only work.

Actual captured output passes the new typed consumer; five altered captures refuse.
Twenty-four focused cases, full types and changed-file lint pass. Evidence:
OWNER_CUSTODY_INTERVAL_MATCHING_ACCEPTANCE.json. No new full-suite/build/adoption/
production/owner-installation acceptance. Embedded-receipt positive SQL coverage,
complete source/alias/fee inventory, opening completeness, retained interval
decisions, successor invalidation and actual close/reopen remain required.

## Embedded receipts and current-source admission gap

The typed receipt projection now validates gross = net + fee, the exact original
fee-attribution ranges and the actual P03 custody movement. A positive net requires
one matching net custody increase; a zero net requires none. Gross/fee projection
never also emits the net custody component. A recorded net matching basis is kept
separate from gross/fee basis, and mixed bases refuse. Missing fee attribution is
visible as an exact gap; it does not manufacture components. Missing zero-net
provider evidence remains review-required. No projection reserves capacity.

The populated run exposed two actual delivery gaps. First, registered162 denies
the custody receipt-with-fee command to the normal finance executor. The separate
owner_custody_receipt163_runtime.sql proposal grants only that executor after
checking the exact registered151 normalized body SHA256, owner, security-definer
configuration and expected162 head. Public/web/export/backup execution stays denied.
This is held permission construction, not normal application entry or production
activation. Second, receipt-fee-source-integrity omitted ownerMixedFee when deciding
whether a receipt uses custody. Its existing journal/audit/hash checks now dispatch
that explicitly admitted mode correctly. Previous accepted proof shapes without
custody receipts remain unchanged; custody-reference counts are added when the newly
supported receipt kind is present. No check is deleted or migration rewritten.

Native91921 passes in78991.7924ms with genuine owner auth, proposed restricted
permission and actual typed receipt commands. One100-cent receipt has5-cent fee /
95-cent custody; another100-cent receipt is fully withheld, with no custody movement.
Both retain actual gross/fee attribution and recorded gross-plus-fee matching.
Current214-source capture and complete owner consistency reconstruction pass,
including exact financial source/audit/lineage checks. Boundary book/lots/journal
end at193 cents. Earlier correction/restoration/revision/hash/paused/scope cases
remain accepted. Intervals' fixture read grant is revoked; the proposed receipt
grant exists only in the disposable candidate database.

Initial82228 refused the missing normal permission;45080 then exposed the current
mixed-fee source classification omission. Final91921 resolves both without granting
web access or weakening posted-source verification. Actual native output passes the
new typed consumer and four altered captures refuse. Thirty focused cases, full
types and changed-file lint pass; the prior accepted162 financial receipt proof
is exactly unchanged on its original financial source inventory. Evidence:
OWNER_CUSTODY_INTERVAL_RECEIPT_ACCEPTANCE.json.

Still required: normal receipt entry/original-save UI and HTTP composition,
registered full-format/recovery admission, complete remaining source-flow/alias
coverage, opening completeness, retained interval decisions/invalidation and actual
close/reopen. No full current release/build/install/production readiness is claimed.

## Custody receipt HTTP save and original recovery

Held custody-receipt-fee-record, custody-receipt-lookup and custody-receipt-retire
routes now use the existing authenticated finance boundary. They require ownerMoney
and embeddedReceiptFees configuration plus the explicit test environment; production
stays404 until registered source admission. A separate capability probe requires
all custody save/attribution/source/lookup/retirement routines to have the intended
owner/security-definer/current executor permissions, with no web/export/backup
execution. Ordinary dedicated-bank receipt routing/parsers remain separate.

Recording and attribution share one acknowledged transaction. Save and retirement
recheck current ready write authority; database commands retain their own finance
fence and epoch/MFA validation. The new explicit read-only custody lookup passes
only the immutable original reference, without inventing a write-review epoch or
requiring writable settings. Original schema6/7 custody receipts are validated by
their existing dedicated parser.

Native34000 passes in91125.7647ms: actual MFA/HTTPS save, exact replay with one new
financial event, original lookup, explicit absent retirement followed by delayed-
save refusal, CSRF/Origin/edit-binding/stale-epoch refusals, and original lookup
after a genuine epoch rotation while writes stay paused. Paused save/retirement
refuse. Full current162 owner source consistency passes after the HTTP receipt.
This is not a browser UI or real transport-response-loss test. The account picker,
entry/review/pending UI, actual response-loss journey, production profile, registered
formats/recovery and owner delivery remain required. Types and affected lint pass;
no new full-suite/build claim. Evidence OWNER_CUSTODY_RECEIPT_HTTP_ACCEPTANCE.json.

## Authoritative fee-bearing receipt options

The held options fragment composes the existing customer receivable/funds-mapping
reader and fee/date/period reader under the same shared finance fence. Custody
destinations use the exact registered receipt-posting eligibility predicate and
latest effective channel version, approved opening and active pinned control.
Only mixed-personal bank/wallet channels eligible for provider-fee receipts are
offered. Dedicated destinations are not a fallback; cash/no-fee custody entry is
separate remaining scope. A bounded overflow refuses instead of omitting choices.

The response retains owner/provider/masked/account metadata separately from the
unchanged common receivable wire. The typed parser binds both representations to
the same customer/date/channel versions, refuses unsupported fee kinds and preserves
missing mappings/periods explicitly. It does not default missing setup to zero or
invent an account. HTTP returns the checked wire for independent client validation.
Capability admission now requires the intended options routine as well as the
save/attribution/original routines; all custody routes remain production-disabled.

Native17231 passes in90597.3797ms: genuine authenticated options/customer/date/fee
mapping, eligibility comparison against actual channel ownership/kinds, absent
customer and identical read-only options during paused rotated authority. Existing
new save/replay/lookup/retirement/stale/CSRF/Origin/binding and complete normal162
source proof pass. Five focused options cases, full types and affected lint pass.
No visual account picker/browser/UI/transport-loss/current build/registered backup
claim. Evidence OWNER_CUSTODY_RECEIPT_OPTIONS_ACCEPTANCE.json. Next connect the
client capability, opaque pending-reference workflow and actual entry/review screen.

## Receipt decomposition and source binding

The calculation now discriminates custody_movement, receipt_gross, receipt_fee and
noncash components. An embedded-fee event must contain exactly one positive gross
component and its negative fee components, all on the original book date, with a
nonnegative net. The same event cannot also include its net custody movement.
This preserves gross/fee evidence, including fully withheld zero-net receipts,
without inventing or double-counting cash. Each component retains its own original
range partitions. Personally funded portions remain outside custody stock.

The input requires a sourceInventorySha256 binding. A highest revision number is
not a complete evidence-generation token: adding another envelope at revision1
can leave that maximum unchanged. Future retained decisions must bind the entire
verified source inventory and recheck it, not trust that maximum alone.

## Held authenticated database inventory

owner_custody_interval163_inventory.sql is a separate unregistered read-only
proposal on162. It enumerates the complete retained channel movement history,
including dates outside the interval needed for timing, embedded receipt/fee
attributions, personally funded expense/fee splits and latest evidence snapshots
with original active matching receipts. It does not silently omit an overflow.
Unsupported ownership/account changes require review rather than an arbitrary
version choice. Book boundary sums are explicitly movement sums, not proof of
remaining-lot or journal-control equality.

The public command uses actual owner-session/provider/business authorization,
the existing shared finance fence, trusted tenant scope and a final authorization
check. Its private builder uses the existing restricted integrity owner. Neither
function grants mutation/close authority. General runtime EXECUTE stays revoked;
the native fixture grants only its read command temporarily and revokes it.
Paused writes do not prevent authorized inspection. A canonical SHA256 covers
the returned inventory. revisionMatchState means only whether the active match
references the latest evidence revision; correction/source validity still needs
the existing full reconstruction and is not asserted by that label.

Native63485 passes on genuine162 data in71368.1338ms: five actual channel movements,
three funding splits and two evidence envelopes; current/original/revised matching
receipts, new-envelope hash change with unchanged revision maximum, independent
date sums, paused reads, foreign/expired/invalid-window refusals, unchanged financial
events and closed permissions afterward. The selected channel has no embedded
receipt: that populated SQL branch is not established by this run. Thirteen focused
arithmetic cases, full type checking and changed-file lint pass. Evidence is
OWNER_CUSTODY_INTERVAL_INVENTORY_ACCEPTANCE.json.

Still required: complete source-flow/alias/fee coverage; authoritative lot/range,
opening and journal boundary controls; correction-aware active matching validity;
typed consumer/composition; immutable retained completeness/timing/bridge decisions
and successor invalidation; registered migration/export/recovery admission; normal
owner UI and authoritative close/reopen. No production, installation or complete
reconciliation claim follows from this inventory.

## Selected-date lot and journal boundary controls

The separate held owner_custody_interval163_boundaries.sql fragment preserves the
first inventory proposal unchanged. A new version2 read command adds both actual
boundary controls under the same owner authorization and shared finance fence.
It invokes the registered chronological custody range verifier before summing
dated lot origins minus consumptions plus restorations. Later-date ranges do not
reduce an earlier boundary. All posted account debit/credit lines through the
boundary participate, including original and correcting events on their own dates.
An account shared by another channel refuses instead of conflating custody stock.
Both boundary source fingerprints enter the full inventory fingerprint.

The version2 typed read adapter extracts only checked boundary controls. It binds
the business, channel and exact dates, independently recomputes the tie flag and
refuses legacy/unknown protocols or invented completeness/close authority. Raw
movement/evidence arrays are discarded rather than treated as validated source
records. Aggregate stock uses exact integer strings beyond an individual source
bigint; individual financial source amounts keep their existing bounds.

Native89590 passes in72477.4325ms with genuine owner162 activity: start book/lots/
journal100 cents, end98 cents; one lot and four end-date consumption ranges. It
retains the full new-evidence/revised-match/paused/foreign/expiry/window/no-posting
checks. Actual captured response also passes the typed consumer independently.
Twenty focused contract/arithmetic cases, full types and changed-file lint pass.
The shared native scenario retains the prior version1 case as a separate entry;
that historical entry was not rerun after extraction and is not a new pass claim.
The populated restore-range and embedded-receipt branches remain explicitly
unverified by this dataset. Evidence OWNER_CUSTODY_INTERVAL_BOUNDARY_ACCEPTANCE.json.

Boundary stock ties alone cannot certify external completeness or approve a close.
Opening completeness, correction-aware matching/source/alias coverage, retained
owner interval attestations and timing decisions, successor invalidation, source
registration/export/recovery, normal owner UI and authoritative close/reopen remain
required. All existing migration bytes and production permissions are unchanged.
