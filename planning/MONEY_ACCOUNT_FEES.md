# Money-account fees and economic fee exclusivity

2026-11-26. Implements existing ACCOUNTING4 P20 and section6, DATABASE7.3
fee_components, and the still-required transfer fee rule. This is approved V1
work; no speculative fee automation or owner tax policy is added.

## Identity and posting contract

An economic fee is identified by business, documented provider namespace, actual
account identity, provider-documented fee-ID namespace, original fee ID and exact-case
normalization rule. This is separate from the actual bank/provider debit transaction
identity. Never derive fee identity from an amount, date, memo similarity, transfer
expectation, net-versus-gross difference or a user-selectable posting mode.

The identity must be retained once across embedded and standalone components. The
source preparer uses an ordered JSON tuple rather than concatenated identifiers,
preserving delimiter boundaries and case. The database must enforce the corresponding
unique composite tuple and retain its original evidence. Amount changes do not make a
new identity. Duplicate external money evidence must separately remain unique across
event types; a new fee ID cannot authorize reusing an existing debit transaction.

P20 requires an actual separately evidenced debit: debit the pinned5300 fee account,
credit the actual selected money account, and retain exactly one negative money movement.
It does not consume transfer principal, create revenue, fabricate a transfer arrival or
post an expected fee. Embedded fees remain part of their original financial events and
create no additional money movement. Multiple distinct evidenced fees can belong to one
source event/operation; operation uniqueness must not falsely prohibit that allocation.

Existing posted embedded fees have no provider fee identity field. Do not silently
assign an identity from their free-text evidence or rewrite historical events. The
retained implementation must support explicitly reviewed append-only attribution to
existing verified fee sources, preserve old receipts and deny claimed completeness
while any applicable fee identity is unresolved. This is a construction requirement,
not permission to infer provider facts or activate standalone fees prematurely.

## Implemented source preparation

src/bookkeeping/money-account-fee.ts validates exact typed input and trusted source
context, dedicated active bank/wallet channel and dated channel version, pinned fee
mapping, business/recovery/source binding, open even-generation period, actual date,
provider fee identity, independent confirmed debit identity/sign/date and fee evidence.
It refuses any economic identity already retained in either mode, corrupted/foreign
component inventories and reused fee/operation identities. Output and journal lines
are immutable; bigint cents preserve the full signed64-bit positive range. Prepared
output explicitly has postingAuthorized:false and completeBooks:false.

This preparer is not an authenticated command, a posted fee, a migration or a complete
fee-exclusivity implementation. It cannot authenticate a caller-provided context and
must never be treated as a posting authority. The retained command must re-read and
verify sources under finance/recovery/period locks. Cash/check and mixed-personal fees
remain approved V1 work under their own custody/funding contract; they are not coerced
into dedicated bank accounts by this dependency.

Seven focused cases pass, including embedded/standalone duplicate refusal, distinct
same-source fees, case/account/namespace boundaries, exact separate debit arithmetic,
malformed/stale/cross-business sources, large cents and reopened generation2. The first
run correctly refused a fixture's uppercase provider namespace; the synthetic fixture
was corrected to the existing channel identity rule. Full types and affected lint pass.
These checks do not establish database concurrency, saved posting, genuine HTTP,
export/recovery or installed acceptance.

## Retained embedded attribution candidate

The held150 proposal20270503170000 adds immutable fee_components with a case-sensitive
business/provider/account/namespace/provider-fee-ID unique key. An explicitly reviewed
component references its original posted event and fee journal line. The trusted command
re-reads that line and its pinned5300 mapping, derives a source hash, checks the separately
confirmed economic account/provider identity and serializes allocations under the existing
finance-control lock. Multiple distinct identities can split one fee line across separate
attribution operations, without changing its original event or ledger. Attribution creates
no journal or bank movement and does not require reopening the old accounting period.
It still requires current finance authority, recovery epoch and operation/audit controls.

A deferred source trigger requires the component's exact source hash, aggregate allocation
within the original fee, committed original-operation receipt and one matching audit record.
Update/delete/truncate are refused. Only the internal finance owner can insert, through its
pending typed operation policy. Preview/web roles get no normal candidate command grant.
The second held proposal20270503173000 adds original lookup and explicit absent-attempt
retirement, with deferred operation/audit proof. Retirement never changes a saved component.
The strict application adapter seals input before SQL and compares the returned receipt;
its caller must acknowledge the surrounding transaction before reporting success.

Onb252945, actual PostgreSQL/coordinator/trusted-adapter journey passes1/1, exit0,
16696ms, owned cleanup awaited (session40827). Evidence:
.local/fee150-attribution-4f64654e-bd81-449a-81b3-c3f701d37df1/result.json.
Checks include save/replay, changed-original conflict, committed lookup/retirement refusal,
absent lookup/retirement and delayed save conflict, wrong original identity, changed-epoch
review, duplicate economic fee, stale/overclaim, foreign/web denial, two forced concurrent
claims, immutability and identical financial events/journal/money before and after.
The existing21 ordinary transfer fixture checks coexist. This uses synthetic SQL authority,
not genuine MFA/HTTP. First installation failed; the trigger execution grant was made
explicit. A second fixture overwrote its candidate registry by recreating the same149
prefix; installation now precedes candidate assembly. Recovery then exposed an obsolete
extra lookup argument, corrected to the new12-argument identity. Failed runs remain retained.
No root registration, normal runtime grant, production migration, P20 posting, full fee
coverage, export/recovery cohort or live-use acceptance is claimed.

## Standalone P20 candidate posting

Added three more held150 parts:20270503180000_money_account_fee_storage,
20270503181000_money_account_fee_posting and20270503182000_money_account_fee_command.
The storage adds money_account_fees and typed financial-event/journal/money ownership,
while retaining both exact149 constraint expressions behind observed hash guards.
The existing event dispatcher is extended only with its exact observed149 definition.
fee_components now admits standalone mode and delegates its deferred proof to the P20
source verifier. Its economic identity unique key is shared with embedded attribution.

The command requires the documented economic identity and actual separate debit evidence,
current dedicated bank/wallet channel/version, dated pinned5300 mapping, open period and
normal finance/recovery authority. Existing embedded fee journal lines must be fully
attributed before a new standalone fee can post; no historic provider identity is inferred.
It derives one negative movement and Dr5300/Cractual-money, retains its typed source and
one audit receipt, supports exact save replay and refuses changed original bodies.
Deferred verification independently compares the complete source-derived journal/movement
sets, pinned source hash, original operation payload hash, receipt, audit, period and source
ownership. The operation verifier reads only existing approved columns, preserving private
column restrictions. The existing mode/identity key and external money evidence key refuse
separate duplicates independently.

On52eef63, the coherent five-part PostgreSQL/coordinator journey passes1/1, exit0,
17363ms (session87438), owned cleanup awaited. Evidence:
.local/fee150-attribution-b6e116cc-3c7e-445c-8745-fc2249a35b7a/result.json.
Earlier attribution/replay/retirement/concurrent capacity and21 legacy transfer checks
remain in this same journey. After explicit legacy attribution, an actual P20 fee25 posts
exactly one money movement-25 and debit/credit25 each. Existing embedded or standalone fee
identity reuse and independent actual debit reuse refuse; unreviewed legacy embedded fees
block posting, web access refuses and changed save bodies conflict. The result's
postedMoneyAndJournalUnchanged flag describes the attribution portion before the explicitly
asserted new P20 posting. These are synthetic SQL-authority checks, not a genuine provider
or owner evidence acceptance. Full types and affected lint pass.

The first SQL assembly expanded JavaScript replacement tokens inside regex anchors;
reconstructed literal SQL. Next disambiguated SQL helper parameters, changed the retention
check to reach its trigger through dependent foreign keys, and replaced a SELECT-star on
private operations with the already approved columns. Failed runs remain retained. No
financial/source check, column restriction or runtime activation gate was removed.

This is not yet complete mutual exclusion for future embedded postings: existing commands
still do not atomically register provider fee identities when creating new embedded fees.
The candidate stays unregistered and without normal runtime grants until that path, P20
original-operation recovery, full source/report/export/recovery and UI work are delivered.
Do not mistake a unique registry or the legacy-review gate for complete bidirectional
protection across every financial command.

## Standalone recovery and atomic new-fee gate

The sixth held150 part20270503183000 adds P20 original lookup/retirement with the
original fee ID and component ID, exact saved receipt, recovery epochs and deferred
operation/audit proof. It never removes a posted fee. The strict standalone adapter
seals request values, checks returned business/source identities and body fields, and
requires the surrounding acknowledged transaction. Missing-original review after a
changed epoch stays review_required; a retired absent save cannot post late.

The seventh part20270503184000 enforces complete identity allocation at COMMIT on every
new positive fee-mapped journal line, selecting standalone for P20 and embedded otherwise.
Unwrapped legacy-style positive-fee writes now roll back in the candidate, rather than
posting an unidentified fee that could later duplicate a standalone one. Historical rows
remain unchanged. The new authorized bounded source reader exposes only the selected
event's verified fee lines. business-transfer-fee-command.ts composes the existing transfer
save and explicit fee attribution in one transaction. Separate opaque attribution operation
and component identities make compound replay exact; the original transfer receipt remains
unchanged. Failure of the companion attribution aborts the entire new transfer.

Ond12150f the coherent seven-part candidate passes1/1, exit0,18326ms, owned cleanup
awaited (session54593). Evidence:
.local/fee150-attribution-f2ac56a6-0b13-4a4f-9d54-8ee1bb8eb44c/result.json.
The21 existing transfer checks first create posted149 legacy data, then the candidate is
actually migrated onto that populated database. The same journey includes attribution,
standalone P20 and its trusted save/recovery adapters, absent retirement and late-save
refusal, foreign original identifiers, duplicate fee/debit identity and exact P20 money/
journal totals. New tests prove an unidentified embedded transfer fails COMMIT without
retaining a new event; standalone-first duplicate attribution rolls back the entire new
transfer; a unique transfer+fee identity commits, replays without duplicate money and
then cannot be posted separately as P20. Full types and affected lint pass. This is
SQL-authority synthetic acceptance, not genuine MFA/HTTP, full source recovery or release.

The database gate is generic to new typed fee journal lines; the complete owner-facing
workflow is not yet connected across all fee-bearing domains. Only ordinary transfers
have the new atomic composition so far. Do not install this candidate over an application
still submitting old positive-fee workflows: those requests will safely refuse at COMMIT.
Add the remaining receipt/return/recredit/opening-transfer compositions and explicit fee
identity inputs before normal runtime activation. Portable sources, historical proofs,
reports/period controls, independent restore, fee review/entry/history UI and full coherent
registration/build remain necessary. Root149 and owner installation are unchanged.

## Opening-transfer and failed-refund compositions

The shared embedded-fee-command helper seals explicit identity/evidence before any write,
reads the actual source event's bounded fee inventory and records its companion attribution
in the same acknowledged transaction. Ordinary transfers now use that shared helper.
opening-transfer-fee-command adds partial-arrival and fee-only opening settlements;
refund-transfer-fee-command adds the existing failed-outgoing-refund recredit with retained
fee. It preserves the full restored customer obligation while recording only the actual
net bank return and one fee expense. No automatic fee or provider identity is inferred.

The attribution's economic account/provider must now match retained transaction provenance:
an actual money-evidence account, an ordinary transfer's captured origin/destination channel,
or an opening settlement's captured target channel. Merely owning another bank account is
insufficient. Both the command and deferred source proof enforce this rule. The captured
versions/evidence remain usable for historical annotation after retirement; this is not a
new live-account eligibility test. Fee-only settlements use their captured target version
rather than requiring a nonexistent zero-dollar money movement.

One718a0e the complete seven-part synthetic PostgreSQL/coordinator journey passes1/1,
exit0,24716ms (session97093), owned cleanup awaited. Evidence:
.local/fee150-attribution-f4c42140-05b1-4da7-92d5-ab1c130d4be2/result.json.
The ordinary-transfer/P20/attribution/original-operation checks remain. A separate posted
opening business proves atomic partial arrival300/net290/fee10, exact replay, failed
unwrapped/duplicate attempts leaving700 principal unchanged, and fee-only consumption400
with no bank movement. A separate refund business proves standalone-first duplication
rolls back restoration; a valid gross100 recredit restores100 customer funds, returns95
actual money and records5 fee, and replays without another event. A valid but unrelated
owned bank account refuses attribution to the old transfer. Full types and affected lint
pass. This is synthetic SQL-authority and trusted adapters, not genuine MFA/HTTP/screens,
whole-source exports, independent recovery, registered migration or installed acceptance.

Inspection confirms the current receipt request contract has grossCents and no embedded
fee input. P03 net-receipt fee support therefore needs actual posting/source implementation,
not merely an attribution wrapper. Other required fee-producing paths must be checked and
connected with explicit identity inputs as well. Do not silently count those flows as done
because the generic journal gate exists. Root149/installed app are unchanged and the
candidate remains closed to normal runtime until the complete cohort is deliverable.

## Positive-net customer receipt fees

Added three held150 parts20270504170000_receipt_fee_storage,
20270504171000_receipt_fee_posting and20270504172000_receipt_fee_command.
receipt_embedded_fees retains the actual fee, net, pinned fee mapping, confirmation and
original operation. The new P03 command preserves the exact149 receipt implementation's
customer allocations, held funds, tip/tax basis and funding provenance; only the evidenced
money increase and money journal debit become net, with a separately typed5300 debit.
Gross payment and funding root remain unchanged. The fee-aware receipt is explicitv4,
retaining its original base receipt variant1/2/3. Its request digest binds the fee facts;
normal old receipts keep their original proof and shape.

Both the command and verifier guard the actually observed registered149 routine hashes.
The independent verifier retains all original receipt/funding/application/tip checks,
checks the actual net movement and exact fee line, reconstructs the original request and
fee payload hash, and compares the complete stored receipt/audit context. The old receipt
verifier dispatches to the preserved original proof or the explicit fee-aware proof.
No posted history is rewritten. A missing/mismatched fee identity still aborts COMMIT.
New strict application save/result/recovery adapters support original lookup, committed
retirement refusal, explicit absent retirement and late-save conflict without another
payment. This does not connect the current normal receipt HTTP/UI to the candidate yet.

Onfad2106 the complete ten-part PG/coordinator/trusted-adapter journey passes1/1,
exit0,26091ms (session97154), owned cleanup awaited. Evidence:
.local/fee150-attribution-6e95a579-9c47-46f5-b3fb-fd57c852dcb3/result.json.
All earlier transfer/opening/refund/P20/identity checks remain. New gross100/net95/fee5
receipt retains full100 held funds and funding root, duplicate mode rolls back the whole
payment, exact replay and original lookup/retirement work, and full gross100 remains
returnable despite net95 in bank. A full100 opening-AR application preserves gross credit
with net95 money. Taxable tip22 preserves20 net/2 tax and78 held funds; an all-tip100
receipt preserves91 net/9 tax with no held funds. Both tip variants replay exactly.
These are explicit synthetic tax settings, not owner tax approval. Full types and affected
lint pass. The first copied PostgreSQL routine definitions lacked terminating semicolons;
added migration statement terminators without changing source business checks. The
failure remains retained. No full-build/export/restore/HTTP/installed acceptance is claimed.

This is partial P03 delivery, not a permanent scope restriction: zero-net/full-fee receipts,
receipts without verified provider transaction IDs (including the existing reviewed
possible-duplicate path), and cash/check/mixed-custody fee descendants remain required
implementation. The current candidate branch refuses zero net and requires a verified
provider envelope. Do not infer that those unsupported cases are invalid business events
or activate this cohort as complete. Unknown provider IDs must not be fabricated; a
zero-net case must not invent a zero-dollar money movement. Complete those evidence/source
contracts, current report/period/export/recovery vocabulary, owner review/entry/history,
normal HTTP composition and coherent registration/release before actual use.

## Missing bank IDs and zero-net receipt support

Positive-net fee receipts now preserve a missing bank transaction identifier as SQL NULL.
They keep the existing possible-duplicate review in both directions; a known ID on only
one side does not prove two receipts differ. An independently evidenced fee identity can
still be attributed through the payment's captured channel/provider. Neither the bank
transaction ID nor a money-evidence row is fabricated. The verifier reconstructs the
NULL input correctly, including its original payload hash and explicit distinct reason.

The eleventh part20270504173000 adds typed zero-net provider evidence. An external envelope
may have signed0 only with a retained zero_net_receipt_payment_id; a deferred source proof
requires its corresponding full-fee P03 payment and fee facts, correct provider/account/date
and no money movements. It uses the shared external identity unique key, so the provider
reference cannot be recorded again through another source type. Unknown references remain
NULL and create no envelope. money_movements still forbids0; a full-fee receipt omits the
bank movement and money journal line entirely. Its full gross funding/application/tip
and expense facts remain posted. Receiptv5 explicitly represents this no-money case;
v1-v3 continue to require actual movement IDs and v4 remains positive-net.

The shared source-row dispatcher now resolves a typed zero envelope to its receipt and
runs the full financial source proof. It does not bypass orphan checks. Both old normal
receipt and fee-aware duplicate checks inspect earlier zero-net receipts, including
unknown references. The old normal command extension and source-row dispatcher are
protected by the exact149 function/source-body guards. Provider evidence is separate
from a bank movement; no source ID or zero-dollar transaction is invented.

On951d428 the complete eleven-part PG/coordinator/trusted-adapter journey passes1/1,
exit0,26752ms (session26188), owned cleanup awaited. Evidence:
.local/fee150-attribution-e0ab000e-d643-499f-985f-e576b9633e97/result.json.
All earlier gross/net, AR, held funds, tip/tax, transfer/opening/refund/P20 and original
operation checks coexist. Missing-ID positive receipts require explicit duplicate review,
retain NULL IDs, replay and look up exactly and add no fabricated envelope. Known full-fee
100/net0 retains100 customer funds and full refundability, no bank movement, its actual
provider reference and exact replay/recovery. Unknown full-fee137/net0 creates neither
envelope nor movement. A later normal known-ID receipt of137 still requires review.
An unlinked zero envelope and a forced zero-dollar money movement are refused. The first
zero-net run was correctly refused by the old movement-only source-row dispatcher; the
explicit typed receipt resolution fixes it while retaining full verification. The failure
remains retained. Full types/affected lint and16 focused receipt/fee cases pass; the old
receipt parser still refuses missing movements, and mismatchedv4/v5/full-fee shapes refuse.

This closes those bank/wallet receipt construction cases, not the whole V1 fee workflow.
The fee's own economic identity is still explicitly evidenced; unknown bank transaction
IDs are not silently promoted into guessed fee IDs. Remaining cash/check/mixed custody,
all applicable fee paths and corrections, source/report/period/export/independent recovery,
normal HTTP/owner screens and coherent adoption/release remain required. No current full
build, genuine-MFA/HTTP, source export/restore, installed or real-use acceptance is claimed.
Root149 and the installed app remain unchanged;150 stays an unregistered candidate.

## Remaining implementation

Implement the remaining receipt/fee paths and connect their explicit inputs to atomic
identity attribution; complete the remaining source/report/period and concurrency rules. Cover all existing
fee-bearing receipt, transfer, return and failed-outgoing recovery sources; do not build
a separate namespace that allows a net-settlement fee to post twice. Then complete the
normal source/finance/private/export/recovery vocabulary, authenticated entry/history,
report/period controls and release adoption as one coherent observed cohort. Root149,
installed software, owner balances and production activation remain unchanged.

Construction decision, 2026-11-26: enforce identity coverage with a deferred constraint
on every newly inserted positive typed fee journal line. Existing financial commands
keep their source contracts; a trusted composition records the source and its explicit
fee attribution together in one acknowledged transaction. An unwrapped positive-fee
write must roll back at commit. This prevents the reverse-order duplicate, without
automatically inventing fee IDs or rewriting old receipts. Legacy lines remain reviewable
by the append-only attribution command; their completeness gate precedes standalone fees.
The ordinary-transfer adapter is the first composition; all other fee-bearing workflows
still need their corresponding inputs/compositions before release.

## Candidate source transport and offline fingerprints, 2026-11-26

The twelfth held150 part,20270504180000_fee_source_vocabulary.sql, adds the closed
business dictionary/page v10 with196 sources (three tables and four extensions).
Scoped bounded snapshot/column grants and exporter-only execution follow the existing
source reader. v9 and registered149 are unchanged. Source hash helpers pin UTC/ISO;
whole-row fingerprints remain tied to this exact candidate vocabulary. A future column
change requires explicit source-hash compatibility handling, never silent reinterpretation.

fee-source-hashes.ts independently reconstructs the embedded event/entry/line/mapping
and P20 fee/channel/mapping/evidence JSONB fingerprints from exported text/types. Integers
remain BigInt, timestamps retain microseconds; JSONB ordering matches PostgreSQL. Exact
identity uniqueness, embedded capacity and basic standalone source ownership are checked.
This deliberately reports fullPostingProof:false: receipt/operation/audit/complete journal
and new receipt-source proof still precede format admission. v10 has no normal runtime
capture or CSV/Excel/finance/private/recovery admission yet.

On8fe5d96 the full twelve-part populated native journey passes1/1,exit0,30372ms,
session70723; owned cleanup awaited. Evidence:
.local/fee150-attribution-2836b4fe-5e76-465b-a8a4-8120a44f15bf/result.json.
Across three synthetic businesses,196 sources each,918 bounded pages and29 fee rows,
transport scope and offline fingerprints pass. Digest/type/timestamp/capacity changes
refuse. JSONB scalar proof covers max bigint, Unicode and microseconds; overflow refuses.
Cross-time-zone retained hashes match. Full type check and affected lint pass.
Root149 and installed software remain unchanged;150 is not registered or ready to install.

## Retained allocation requests and offline ledger proof, 2026-11-26

Decision: retain the embedded attribution request's expected_remaining_cents as an
immutable column, rather than infer serialization from timestamps. Candidate150 has not
been registered or installed, so its existing source parts are updated coherently. The
column is required and at least cents for embedded mode, NULL for standalone mode. The
component table and held v10 dictionary/descriptor now have19 columns. Receipt shapes
remain unchanged. The deferred proof validates the reconstructed original request hash
and descending continuous remaining-balance chain; historical allocation may stay partial.

fee-ledger-source-integrity.ts independently checks source fingerprints plus attribution
and P20 saved receipts/request hashes, transaction-linked economic account provenance,
audit delta/payload/hash, actor/operation binding, exact standalone bank movement and two
journal lines, dated channel/mapping/period facts, orphan references and both original
retirement commands. Retired originals have no component, standalone fee or finance group.
The proof explicitly excludes the still-required receipt-fee reconstruction and does not
admit business v10 or finance/private export/recovery formats.

Ond86ac84 the complete twelve-part populated native journey passes1/1,exit0,29829ms,
session73032; terminal with owned cleanup awaited. Evidence:
.local/fee150-attribution-82ccf48a-504a-4c58-8294-3987b1e3bda0/result.json.
Across three synthetic businesses,16 attributions,3 standalone fees and2 retired originals
verify offline. Altered original hashes/receipts/audits/remaining amounts, incorrect bank
journal/movement, missing operations/components and retirement audits refuse. Earlier
focused receipt/transfer/refund/zero-net and transport/hash checks remain in this journey.
Types and affected lint pass. First two native attempts stopped on corruption assertion
message expectations, corrected with explicit allowed error.message boundaries; retained
as failed evidence, not acceptance. Root149 and installed app unchanged, no normal runtime
grants or adoption. Whole V1 launch requirements remain active.

## Independent receipt proof and portable business formats, 2026-11-26

receipt-fee-source-integrity.ts independently reconstructs actual P03 fee receipt source
facts: full customer gross/funding, contiguous AR/held/tip partitions, original tip/tax
basis, net bank movement or explicit zero absence,5300 fee, exact journal source ownership,
saved request/receipt/audit and scoped zero envelopes. AR history is checked chronologically
from posted receivable journal changes after the original invoice/opening event. Unknown
IDs remain NULL; possible duplicates require retained review where either side lacks ID.

Fixed a source verifier defect: its duplicate condition used the nonexistent movement
ID for zero-net receipts, falsely treating known full-fee settlements as unknown. It now
uses receipt_evidence and the prior typed envelope consistently with the command. Two
distinct known full-fee211 settlements save/replay with no fabricated review reason.

fee-source-integrity.ts composes inherited opening/transfer/period source checks and both
new ledger/receipt kernels. Explicit candidate v10/150 capture, CSV, Excel and neutral SQL
import call that proof; no future profile range or legacy v9 relabeling. These business
formats are candidate-compatible only: finance27, private coverage, encrypted recovery,
normal HTTP/owner entry/history and release adoption remain unfinished.

Ona46286b the whole twelve-part populated native journey passes1/1,exit0,35688ms,
session38587; terminal and cleanup awaited. Evidence:
.local/fee150-attribution-07f172d0-c4ba-4501-9cf6-b301c2d702be/result.json.
Three businesses have196 sources each and322/349/208 rows. CSV198 files exact round-trip;
Excel199 sheets every cell/sidecar verified; neutral database import every row exact.
Bad original hashes refuse in all formatters and wrong149 workbook binding refuses.
Offline receipt proof covers9 payments:5 net-positive,4 zero,2 unknown-bank references,
2 tips;15 specific corruptions refuse. Earlier18 attributions/3 P20/2 retirements and
all prior candidate financial checks coexist. Types and affected lint pass. Two earlier
runs failed in corruption-case fixture selection, fixed to require all15 cases across
appropriate source types, retained as failures. No installed, full build, genuine HTTP
or independent private restore acceptance. Root149 and installed app remain unchanged.

## Finance27 and provisional private inventory/catalog, 2026-11-26

The explicit finance27/source150 package uses all196 business sources and the composed
fee/receipt/inherited source proof. The generic finance verifier dispatches exact version27
to this new vocabulary, preserving legacy24/25/26 bindings. Every journal balances and
opening source linkage remains checked. Rehashed original corruption, omitted fee source,
wrong/future bindings and a false completeBackup claim refuse. New format compatibility
is not production registration or normal owner export activation.

Candidate private inventory/coverage218 tables,2816 required columns,26 unchanged secret
exclusions and9 partial-evidence groups match actual PostgreSQL columns. A dedicated
restricted backup login observes routines/schema through a real read-only leased snapshot
before any fixture-only finance execution grants. fee150-catalog.ts retains that exact
provisional twelve-part cohort with registered:false. No normal source/recovery admission
is added. Report/period integration remains necessary and may change this preliminary
catalog; any later SQL/ACL change needs an updated actual observation.

On0657553 the populated native journey passes1/1,exit0,36896ms,session66336, cleanup
awaited. Evidence .local/fee150-attribution-54431579-ae7c-4dd5-a869-f9b4e2d7a2fb/.
Three199-file finance packages check8/5/14 balanced entries, including exact cents above
JS safe integer limits; prior portable formats and fee source/command checks coexist.
Routine count1514/hashcfb12ed1e0bb6fb2dff4a0d1699bebbeb11a692b67ba100394310b3abfc15478;
schema17764/hash2a70052b986c467b376240de132587e1c326400ab8bd179dde4c6a55a7c0174d.
Registry9a16a4da8aefa9677541d65957cd1d239a1fc0c836627e3a14e557ee40a138ba,
migrationdf1b9491695949bbbe0c8704d682355e32a8b2ae40e5f4ddb3caf36c40201985.
Types and affected lint pass. Private source rows have NOT yet been captured; encrypted
independent restore/normal HTTP and owner screens, full candidate adoption and all whole
V1 launch gates remain. Root149 and installed software unchanged; $0 new spending.

## Historical fee report source bridge, 2026-11-26

Thirteenth candidate part20270505170000_fee_report_history.sql introduces explicit
historical source checks rather than letting report reads call posting-time selectors.
Guarded clones of complete P20/fee-receipt proofs use retained even generation/reopened
lock facts, immutable dated channel/mapping accounts and historical tip profile/tax
basis. They retain original receipt/request/AR/funding/journal/money checks. A scoped
definer bridge verifies those events plus embedded identity/allocation/request/audit
records and full receipt-fee coverage. No financial row changes or new runtime grant.

New fee context/trial13/income4 include17/18/19/20 templates and feeSourcesTie; strict
contracts validate their coverage then reuse existing row/amount verification. New
period balance command_v3 uses fee context and retains balance inventory v2 with all
physical/classification/complete-exception/lock approvals false. Old RPC contracts and
normal owner HTTP remain unchanged. Fee journal/reference drilldown and report HTTP
delivery are still required; this is not all report work or V1 completion.

On0888099 the whole thirteen-part populated native journey passes1/1,exit0,45755ms,
session90863; terminal and cleanup awaited. Evidence:
.local/fee150-attribution-187fbce0-a4ed-4a27-a22f-eb7542fb515b/result.json.
Three source fee totals2550/425/689 cents tie to expense exactly once. Trial, income and
period-bank checks pass open0/locked1/reopened2, with unchanged trial/income rows. Locks
are raw synthetic state fixtures, not approved owner closes. All earlier portable and
finance27/fee command/source checks coexist. Types and affected lint pass. Provisional
fee150-catalog.ts is updated to the actual pre-fixture-grant observation: registry
5491b99623dba251210e6c06cd48460be59273a1e543e27dc5a6a6f9b03ab66b, migration
f4e450a2d20e602d8dc99eb9e957369fa2f9de75f906961328c2f6295f961c23,1523 routines
91c247f969a3463a071ef3eefd07d237b0bad30204b4b1c144077060c784fc19. Schema objects
17764/hash2a70052b986c467b376240de132587e1c326400ab8bd179dde4c6a55a7c0174d unchanged.
No normal recovery/registration, private row capture/encrypted restore, installed or
owner-use acceptance. Root149 unchanged, whole launch objective remains active.

## Private source capture and encrypted independent restore, 2026-11-26

Candidate150 private capture/formatter is separately branded and pinned to the observed
catalog218-source inventory. Full declared FK source-snapshot verification includes
new fee roots/links. Normal149 capture/format and normal recovery admission stay fixed.
Read-only semantic recovery recognizes exactly150 and the expected last migration,
includes P20 in source-root closure and runs the composed fee/opening/transfer offline
proof for each business. Full customer gross/root/ranges remain separate from bank net.

The populated fixture records/removes all11 temporary execution grants before copying
private data, preserving the real candidate ACL catalog. Native proof:218 sources,222
files,920 projected rows copied/imported exactly;21 components,3 P20 sources,9 receipt
fee rows,19 fee-related FKs. Older/forged capture formatters and overwrite refuse.

Onb1526c5 the complete13-part populated native journey passes1/1,exit0,78187ms,
session79844; terminal, owned cleanup awaited. Evidence:
.local/fee150-attribution-5fc09337-2d13-4369-b070-ac1b3b2ec9b4/private-source-proof.json.
Encrypted dump12294599 bytes restores246 tables and72 roles to a separate local cluster.
All row inventories/roles, dump schema, routine/schema catalogs, exact cents/journal/trial
balance controls match; independently interpreted fee sources verify after restore.
Wrong-key/corrupt ciphertext refuses before SQL. This is synthetic local acceptance,
not the actual off-laptop owner drill, normal recovery adoption or reopened application.

Firstea77e10 restore preserved rows/roles but strict schema comparison found equivalent
Boolean parse-tree changes in three CHECK/table blocks and two row-policy predicates.
Source definitions now spell flat bounds and equalities; no weakening of controls or
normalization rules. A whitespace mistake in the first calibration migration was fixed
6449cb2; new catalog-only test passes1/1,14482ms,session15442. Shared exact candidate
assembly prevents part drift. Those earlier failures remain recorded. The current stable
cohort registry3c15d47297f97fc84ed191ebc7d1cef21d3b6d99ab467e8260e499f39b211f43,
migration01b80b2972895e6eff5da261607f7cb9a898fadbd5fce0285c2adb861cc13e77,
schema17764/ad66fda35076c76f97a02a9c79c77c197b191828f03ed38887621788f6026174,
routines1523/91c247f969a3463a071ef3eefd07d237b0bad30204b4b1c144077060c784fc19.
Types/affected lint pass. No normal activation, full build or genuine owner HTTP/installed
acceptance. Remaining fee/report/history input, cash/check/corrections and whole V1
launch gates remain. Root149/installed app unchanged; $0 new spending.

## Typed fee journal and report-library routing, 2026-11-26

Fourteenth part20270506170000_fee_journal_history.sql adds explicit journal18 with
receipt_fee and source kinds for ordinary/opening transfers and P20. References retain
parent transfer, settlement and standalone fee component IDs. Running cents/order/source
snapshot cursor binding remain strict. Guarded new aging/funds readers use the fee
context while retaining original liability/AR wire semantics. Old report APIs unchanged.

Optional feeReports mode connects the existing report library's ledger/income/funds/
receivables routes and client parsers to trial13/income4/journal18 plus the two new readers.
A capability query checks all5 routines' owner/definer/effective grants and web/export
denials. Production flag requires registered150/exact build and remains blocked. Client
context header, ledger CSV types/source labels and income coverage recognize new wires.
Actual fee entry/review, period-close owner/count routing and remaining fee-bearing paths
are still required. No new visual redesign or complete owner workflow is claimed.

On63115d7 full14-part populated native journey passes1/1,exit0,80780ms,session29829.
Evidence .local/fee150-attribution-003abe37-1731-4a33-97a0-26263df5dff0/.
Journal pages of7 match all rows from a100-row page for three businesses, including
typed P20/transfer/receipt fee rows. Aging/funds and open/locked/reopened reads pass.
All previous financial/source/portable/private and encrypted independent restore checks
coexist;14 temporary execution grants removed before private capture.30 mocked route/
legacy and155 server/runtime unit checks pass, full types/affected lint pass. Structural
observation on2c76a3e passes1/1,22214ms,session42727. No genuine MFA/HTTPS/browser or
full production build/install acceptance is inferred from mocked HTTP or direct SQL.

Updated provisional registry177cb7cacb1470a586e46bdbefc8aab60c30110018228a9efb0ca5622d91c263,
migrationee735aeed03be648d08053123fb41f5f2abcab7bcc7a30287286d9b2fe23c89f, routines
1527/3fcba224acffc6c71479c15ccd01f1cd655b8f639819b2758202d210ca6f4567, schema
17764/ad66fda35076c76f97a02a9c79c77c197b191828f03ed38887621788f6026174.
registered:false. Root149 and installed software unchanged; whole V1 objective active.

## Held150 fee-aware period count and owner workspace accepted, 2026-11-26

Fifteenth part20270506180000_fee_period_counts.sql guarded clones the registered
physical-count save, current-count read and count-history read onto balance_v3.
Original operation kind/body hashing, receipts, authority, generation/source fences,
immutable history and deferred proofs remain unchanged. No normal execution grants.
Explicit feeReports mode now selects these routines in owner workspace/history/count
save, checks their capabilities and trial13, and retains strict trial13 parsing through
close review and the client view. Default legacy mode stays fixed; production150 remains
unregistered. Count lookup/retirement use unchanged original-operation routines.

On16f7af8 structural catalog observation passes1/1,exit0,21977ms,session94766.
On79c0413 the coherent15-part populated financial/closing/export/private recovery
journey passes1/1,exit0,82844ms,session60462. Terminal; owned cleanup awaited.
Evidence .local/fee150-attribution-f88e74e7-a520-4688-94f7-72dc3c1efc68/.
The primary synthetic business exercises cash discrepancy then matched revision, checks,
exact save replay, original lookup, stale-source refusal, bounded history, owner close
workspace with strict fee trial13, closed reads and reopened-count source invalidation.
Journal/trial/income rows remain unchanged by counts. Existing full portable and private
encrypted independent restore proofs coexist across all3 businesses (982 private rows);
all17 fixture-only grants removed before capture. This remains a synthetic local restore, not the owner off-laptop drill.
22 focused cases/3files, full types and affected lint pass; no new browser/MFA/build/
installation acceptance claimed. Initial fixture failures retained: transfer fixture
lacked physical accounts, then used wrong custody classification; explicit dated zero
cash/check channels corrected without weakening business rules.

Provisional15-part registry1eb8d02d7e865450f1c9e3482e8bd0c49c1d3cd6aabdac76d541b76e0b92a485;
migration5bd2ce23b00c9af0aeafa6ac04091c882de9edcb0ffd1f75635a1fed2f9f2196;
1530routines/b001d8f2af0a9f172cc97a7bbd36ed4176b0ce51816d1fddd539bf6978508022;
17764objects/ad66fda35076c76f97a02a9c79c77c197b191828f03ed38887621788f6026174.
Structural evidence .local/fee150-catalog-ab17da39-7481-4115-b949-096891b08dc4/.
Root149 and installed application unchanged. Full period-close exception completeness,
classification, lock/reopen owner commands and remaining fee entry/review/save flows
remain unfinished, followed by coherent activation/release and other full V1 launch gates.
Actual use NOT READY; rough coding75-85percent low confidence, not measured readiness.
Repository evidence is sufficient to continue. No new spending.


## Held150 owner bank/provider fee entry and verified history accepted, 2026-11-26

Sixteenth part20270506190000_money_account_fee_workspace.sql adds dated eligible
bank/wallet options with provider identity, period/mapping readiness and legacy embedded
identity blocker, plus bounded verified P20 history with original receipt and statement
references. History verifies all fee sources before returning; no operation recovery epoch
is exposed or invented. A command-scoped operations join initially hid rows under RLS;
removed it instead of broadening permissions. Strict receipt parsing now validates its
three original source UUIDs directly. All19 fixture-only execution grants are removed
before private capture. Normal grants/root149 remain unchanged.

New explicit moneyAccountFees feature depends on feeReports; production admission still
requires exact registered150, currentlyfalse. Owner routes reuse scoped session/CSRF/
origin/binding and acknowledged transactions. Unknown saves stay unknown. Client and
new phone/desktop entry screen under Transfers & fees provide dated account/amount,
provider-documented fee identity, statement reference, local document fingerprint, note,
separate immutable review/confirmation, original-save lookup/absent retirement and
original history. No guessed fee namespace, net-difference inference or automatic new
operation. Per-tab storage retains opaque references only; private display clears on
hide/navigation. Document stays on the device and UI explicitly asks to retain it.
The shared form CSS had overridden hidden review steps; scoped hidden-form rule fixes
this, with regression asserting entry form is hidden and its values survive Edit.

On8dba8c5 actual structural catalog observation passes1/1,exit0,14754ms,session87845.
On4a24e2c the complete16-part populated financial/closing/export/private encrypted
restore journey passes1/1,exit0,84029ms,session67960; terminal cleanup awaited. Evidence
.local/fee150-attribution-58d2d635-b2e2-4d31-9193-70327c9eb8b3/.
All3 businesses verify options, history amounts/fee and statement identities against
independent retained source joins, cursor exclusion, open/closed/reopened reports and
count save/history/recovery. Earlier constant fixture expectations corrected to compare
each business's own fee amounts/references. Full composed portable/private restoration
proofs coexist;982 private rows retained exactly. Not the owner's off-laptop drill.

17 focused unit/route cases pass in3files; full types and affected lint pass. Actual
React/client browser journey passes1/1,3100ms at360/1440 with zero Axe violations and
no horizontal overflow, review/edit value retention, opaque pending reload, original
lookup and readable history. This browser uses MOCK transport, not genuine MFA or actual
DB posting. Browser retries after a destroyed socket preserve the same operation; mock
now models original idempotent receipt rather than treating transport attempts as new
saves. Final evidence .local/fee-entry-browser-5d230a69-66c4-4a43-868a-8a98fcd5bfdc/. No genuine owner HTTP/browser150,
full production build, migration adoption or installation acceptance claimed.

Provisional16-part registry7334c857d6473558fdcdff95824a9ee79084409d45e8c24f2caea75058851d85;
migrationae0dedf6b1d45fab19582ee4f41c96a423c814918b8b4432a109f4ca407d9f32;
1532routines/44812744746d2aa7a6cd7157b51a1f047ed994bec24ec4768476fa6c53e8dadb;
17764objects/ad66fda35076c76f97a02a9c79c77c197b191828f03ed38887621788f6026174.
Catalog evidence .local/fee150-catalog-41a7d544-b4ed-4270-b056-242b4d112ddc/.
Next essential embedded identity attribution/entry companions and remaining fee-bearing
owner flows, complete period-close exception/classification/lock/reopen workflows,
authenticated release/activation and the rest of original V1 launch requirements.
Installed application unchanged; actual use NOT READY. Rough coding75-85percent,
low confidence and separate from readiness. Repository context sufficient. No spending.


## Held150 embedded transfer entry and coherent finance download accepted, 2026-11-26

Part17 20270506200000_transfer_fee_options.sql adds explicit v2 transfer options with
retained dated dedicated bank/wallet provider accounts, including inactive channels
needed to identify a provider on a historical transfer. Eligible movement channels
retain their existing active/date rules; personal and physical accounts are excluded
from fee identity choices. New embeddedTransferFees mode supplies provider account,
provider-documented fee reference/type and explicit document confirmation in current
business-transfer and opening-settlement forms. Shared pure sealing plus strict combined
receipt parsing bind the fee to its operation/component/event/amount/economic identity,
evidence and reason. Missing or foreign fee receipts refuse; confirmed zero fees require
null attribution. Transfer plus fee identity commit atomically through existing adapters.
Only the original primary opaque operation is retained for interrupted-save review;
its committed posting is protected by the deferred complete-fee identity proof.

Actual browser work exposed a missing release connection: normal Node finance requires
its matching exporter. Part18 20270506210000_fee_finance_export_handoff.sql therefore
adds a separately named source150-only finance27 audited download handoff, guarded
against the actual149 source routine. Old routines/receipts remain unchanged; new RPC
has no normal web execution grant. Added actual restricted source150 finance collector,
profile27 owner ZIP delivery and independent verification, with current migration
identity and per-download retained authority/audit. Future151 refuses. Node requires
source150 and feeReports together; production still needs the exact registered build
and source profile, currentlyunregistered. Root149 and normal installation unchanged.

The genuine browser also caught a client capability bug: fee entry headers were read
but moneyAccountFees/embeddedTransferFees were omitted from the returned context. Fixed
both, with explicit complete report/money/invoice prerequisites and regression checks
for missing dependency/entry headers. No fabricated client context now substitutes for
this negotiation in the genuine journey. Earlier mocked standalone UI evidence did not
cover this context construction; it must not be treated as genuine standalone HTTP proof.

Onb8be8eb structural18-part observation passes1/1,exit0,21229ms,session91473.
Catalog evidence .local/fee150-catalog-3767e8aa-861c-474e-aa19-d9af2ddaded1/.
On614b7c5 the full18-part populated financial/source/export/private encrypted independent
restore journey passes1/1,exit0,86414ms,session11606, cleanup terminal. Evidence
.local/fee150-attribution-efa9c522-8f3f-456e-a312-81c4fb57ba1a/.
All3 synthetic businesses read typed fee provider options alongside prior complete fee,
report, physical-count, portable and recovery proofs.982 private rows retained exactly;
all20 fixture-only finance grants removed before capture. Normal recovery/production
admission remains closed; this is still a local synthetic restore, not an off-laptop drill.

Also on614b7c5 genuine local provider password/TOTP, ordinary bounded HTTPS server,
actual React/client, restricted PostgreSQL and source150 finance export pass1/1,exit0,
35402ms,session28863. Evidence .local/opening-transfer-live/case-8cWZuA/ including
embedded-fee-http-result.json and phone/desktop captures. Actual opening transfer290net
plus10fee consumes300 of700 original cents, leaving400. Saved response is deliberately
lost after real commit; opaque pending reference survives reload; original lookup clears
it without another money event. Compound replay is exact, source attribution retained,
foreign origin and revoked provider session refuse. Actual finance27 ZIP independently
verifies the new fee source and retained source150/profile27 handoff.390/1440 browser
checks/Axe WCAG tags/overflow pass. This proves opening fee entry, not a full Next build,
physical iPhone, production vault or every new fee-bearing owner screen.

Initial TLS run lacked the required explicit test PowerShell executable; fixed invocation.
Initial Node run lacked the matching150 exporter; implemented the real collector and
handoff rather than labeling source150 as149. Initial signed-in browser load then found
the omitted client flags above. All failures retained; no authority or integrity guard
was weakened. Final175 focused cases/6files, full types and affected lint pass. No full
production build, complete business-export150 request delivery, migration adoption or
installation acceptance claimed. Actual standalone bank fee HTTP entry remains a
separate acceptance gap beyond its earlier mock-screen and actual command proofs.

Provisional18-part registrydafaa6d65dcf597154a064b157e7db728360a607ca38f99e7c7a25a5af12e40d;
migrationa6c6223cb430a5a62cdf4b34cb9136e1fb139b0638b5d9ec00e06c7e33f1fd23;
1534routines/18144bbea33d4e07553fc39ee33f9714849d5c21f749789b6da8105124845330;
17764objects/ad66fda35076c76f97a02a9c79c77c197b191828f03ed38887621788f6026174.
Next essential legacy embedded attribution/review, receipt/refund fee entry companions,
remaining fee-bearing owner flows and complete period-close exception/classification/
lock/reopen workflows, then coherent full export/release/activation and remaining V1
operational/Calendar/recovery/access/owner setup/phone launch gates. Installed application
unchanged; actual use NOT READY. Fresh rough coding75-85percent low confidence, separate
from readiness. Repository/live evidence sufficient to continue. No spending.


## Held150 payment fee owner entry and recovery accepted, 2026-11-26

Explicit embeddedReceiptFees mode depends on feeReports and directReceiptTips and
requires actual restricted command/read capabilities. New fee-options and atomic fee
record routes retain normal session/CSRF/origin/binding/epoch/write checks. The existing
receipt lookup/retirement wire admits typed fee v4/v5 only in explicit fee mode, retaining
old v1-v3 behavior and its mandatory real movement UUID. No new SQL/migration/registered
source bytes changed; the18-part candidate inventory, registry and catalogs stay fixed.

Shared pure save sealing deep-clones/freezes the original receipt, fee amounts and
identity before I/O. Combined receipt parsing verifies original gross/customer/applications,
exact fee/net/mapping/confirmation and companion operation/component/event/economic fee,
source evidence and reason. Missing/foreign companion refuses. The trusted adapter uses
this same sealing and the existing acknowledged atomic receipt/identity transaction.
Known-null external identity remains SQL NULL; no guessed external ID or zero movement.

The shared customer/invoice payment screen now offers a withheld provider fee, original
fee reference/type, confirmation and local document fingerprint. It preserves gross
invoice/customer-funds/tip allocations, shows gross/fee/actual net separately and permits
a fully withheld payment with explicit zero received. Dated channel version/account and
fee mapping must match both option reads; the command rechecks authoritative sources.
Fee proof and draft values clear on channel/date/context/private-page changes. Existing
opaque pending payment references retain no amounts/documents/fee details, and original
lookup/retirement resolves the original save without resubmitting either command. Saved
receipt and CSV show customer gross, actual net, fee expense and original component/event
references. Normal fee-free CSV layouts remain unchanged. Optional held/tip display types
reuse the same validated core; no extra null fields were added to stored/wire receipts.
Scoped payment fields/cards, accurate account labels and net callout preserve readable
phone/desktop forms and44px controls. Evidence file stays on-device, explicitly stated.

On3bfb360 the full populated18-part financial/source/portable/private encrypted restore
journey passes1/1,exit0,93483ms,session2493; terminal owned cleanup awaited. Evidence
.local/fee150-attribution-0e718946-9137-4f97-b4cc-e140ec49f585/.
This covers the shared adapter with existing9 receipt-fee scenarios, including positive
and full fees, known/unknown zero references, gross AR/held/tip/tax and prior complete
source/private recovery controls.982 private rows reproduce exactly; still a local
synthetic rehearsal, not the owner off-laptop disaster drill.

On30da7e2 the actual React/client + genuine local password/TOTP + bounded HTTPS + real
restricted PG payment journey passes1/1,exit0,30718ms,session41051. Evidence
.local/receipt-fee-live/case-g2PcMr/ including http-result.json, two downloaded CSVs and
phone/desktop captures. Customer pays100 and200 cents; only95 cents/one actual movement
reaches the account; fee expense205 cents and AR reduction300 cents independently tie.
The full200-cent fee receipt has no movement and a typed zero provider-evidence envelope.
Its response is dropped after real COMMIT; opaque pending reference survives reload;
original lookup clears it without a new payment. Compound replay is exact. Actual150/
finance27 download independently verifies both fee sources; revoked provider refuses.
390/1440 layouts have no horizontal overflow and WCAG Axe tags report zero violations.
This does not claim full Next, physical iPhone or production installation acceptance.

Initial genuine check found an account selector label including option text; explicit
account aria-label fixed it. Subsequent UI/recovery passed but a fixture expected
unquoted CSV cells; corrected to the actual escaped quoted format. Failures retained.
Final187 focused cases/7files, full types and affected lint pass. SQL18 profile stays:
registrydafaa6d65dcf597154a064b157e7db728360a607ca38f99e7c7a25a5af12e40d;
migrationa6c6223cb430a5a62cdf4b34cb9136e1fb139b0638b5d9ec00e06c7e33f1fd23;
1534routines/18144bbea33d4e07553fc39ee33f9714849d5c21f749789b6da8105124845330;
17764objects/ad66fda35076c76f97a02a9c79c77c197b191828f03ed38887621788f6026174.
Root149 and installed app unchanged, source150 remains unregistered and actual use NOT
READY. Next legacy fee identity review/history, remaining refund/other fee-bearing owner
flows, complete closing controls and coherent full export/release/activation, followed
by the rest of original operational/Calendar/recovery/access/owner setup/phone V1 gates.
Fresh rough coding75-85percent low confidence, separate from readiness; repository/live
evidence sufficient to continue. No spending.


## Held150 earlier fee reference review accepted, 2026-11-26

Part19 20270506220000_fee_reference_review.sql adds scoped owner directory and
reference-history readers plus the allocation-order index. Reads retain normal business,
authority and recovery fences, verify recorded fee sources and use bounded keyset pages.
Dated provider accounts are source-backed, including valid historical/mixed accounts;
no personal balances or guessed provider identity are exposed. History orders original
expected remaining amounts rather than wall-clock timestamps and retains exact original
component receipts without inventing operation recovery epochs. No financial posting is
performed by these readers or by matching an already recorded fee.

Explicit feeAttribution mode requires feeReports and actual restricted capabilities for
both readers and save/lookup/retirement routines. Ordinary web/export execution remains
closed. Client context negotiates the actual header; API reads and saves retain session,
CSRF, origin, edit binding and recovery checks. The accounts screen now loads unmatched
or all earlier embedded fees, supports partial matching, reviews original source/account/
amount/document/reference before save, and provides paged reference history and loaded
CSV. Evidence stays on-device. Only opaque operation/component/recovery references enter
session storage. Private-page transitions clear drafts and loaded records; interrupted
saves use original lookup or reviewed retirement rather than another submission.

Once980e51 full populated19-part accounting/source/portable/private encrypted independent
restore passes1/1,exit0,85842ms,session99744; owned cleanup terminal. Evidence
.local/fee150-attribution-1b015c5d-6ca2-4687-b92a-b8b677103fd8/.
New readers cover unmatched, partially matched and completed original fees; existing
three-business open/locked/reopened report journeys read the directory and history.
All22 fixture grants removed before private capture.982 private rows/218 sources retain
exactly, with identical routine/schema catalogs and financial controls on independent
restore. This remains synthetic local recovery, not an owner off-laptop disaster drill.

On1b1c641 genuine local MFA + bounded HTTPS + actual React/client + restricted PG passes
1/1,exit0,34294ms,session86221. Evidence .local/fee-reference-live/case-L2YHGa/ including
fee-reference-http-result.json, references.csv and390/1440 captures. The original175-cent
fee is matched75+100 cents. Second response is dropped after real COMMIT; opaque pending
reference survives reload and original lookup resolves it without another save. Exact
reference replay, foreign-origin refusal, revoked-session refusal and genuine finance27
ZIP verification pass. Legacy source columns are unchanged across upgrade, and complete
post-upgrade events/journal/movements are unchanged across reference saves/replay.
Phone/desktop overflow and tagged WCAG Axe checks pass; no physical iPhone acceptance.

Initial fixture failed an incorrect money_channels table lookup; fixed to retained
money_channel_versions. Subsequent UI/recovery passed, but comparing whole legacy row
JSON across a newly added nullable schema field failed. Comparisons now separately
verify every original column across upgrade and every full candidate column across
reference saves. Failures retained; no financial integrity assertion was weakened.
171 focused cases/5files and full type check passed before native checks; final types
and affected lint pass, session7461,exit0. No full production build/install acceptance.

Structural observation session49572 passes1/1,exit0,22138ms; evidence
.local/fee150-catalog-6b94a191-8158-4e72-b4ea-2fcd4eb98359/.
Current19-part profile remains registered:false:
registry9c674c884f66147b3cf561e5d0ff40d71be95d479ee7882a89d8561c7c32e223;
migration3ecbfa1e163c5f311bef461c906f32768a8c0bdecefac4c8e2885fe71d4012ba;
1536routines/3e9c829128c4058488578a55503a32cbf4738225ddbc94412a037adcdf51c14f;
17769objects/e6e2ff6979ca42b6cf848b72e58dfaa6d5d43e2e180e0bbbf1665700dde6fa43.
Root registered149 and installed app unchanged; actual Crest use NOT READY. Remaining
necessary work includes genuine standalone fee entry, remaining refund/other fee-bearing
owner flows, complete closing controls, coherent full business export/release/adoption,
and original operational/Calendar/document worker/recovery/access/owner setup/phone gates.
No speculative visual work or scope reduction. Rough V1 coding75-85percent low confidence,
not a readiness measurement. Context sufficient to continue. No spending.


## Held150 standalone and returned-refund fee owner journeys accepted, 2026-11-26

Final populated19-part accounting/source/portable/private encrypted independent restore
also passes oncc27691,1/1,exit0,85786ms,session92293; owned cleanup terminal. Evidence
.local/fee150-attribution-1751b1bb-984a-487b-bab0-294e66d94a1b/.
All prior refund/receipt/opening/transfer/standalone controls, report generations,
982 exact private rows,22 removed fixture grants and identical catalogs/financial
controls survive the shared refund contract change. Still synthetic local recovery;
normal production/recovery admission and real-use activation remain closed.

Standalone screen now has genuine delivery evidence, closing its earlier mock-only
connection gap. Onc8b5b90, actual React/client + local provider password/TOTP + ordinary
bounded HTTPS + restricted PostgreSQL passes1/1,exit0,31229ms,session42752. Evidence
.local/standalone-fee-live/case-9Bv6cp/ including standalone-fee-http-result.json and
390/1440 captures. A75-cent charge posts exactly Dr5300/Cr1000 and one actual75-cent
withdrawal. Response lost after COMMIT, opaque pending reload/original lookup, exact
replay, source150 finance27 ZIP verification, foreign origin and revoked session checks
pass without another financial posting. No screen/backend/schema change was needed
for this gap; its actual connection is now proved.

Added explicit embeddedRefundFees mode, dependent on feeReports, refundTransferFees
and embeddedTransferFees, with actual restricted source/save capabilities. Runtime and
client context carry the real advertised header. New refund-transfer-identity-save
route seals the original transfer/ranges/fee identity, enforces current edit/recovery/
write authority and saves returned refund plus identity in one acknowledged transaction.
The shared command uses the same pure deep clone/freeze and strict compound outcome
contract as the browser. Original source event, full gross/net/mapping/confirmation,
companion event/component/operation/amount/economic identity/evidence/reason must agree.
A committed result missing its companion refuses. Legacy fee-free routing is retained;
new mode never silently falls back to an unattributed embedded fee.

Returned-refund UI now collects dated provider account, exact original fee reference/type,
on-device document fingerprint and explicit confirmation alongside existing settlement
proof. Changes invalidate confirmation; private-page/source resets invalidate proof.
Only original opaque refund references persist, using existing lookup/retirement and
CSV. The optional provider transaction reference remains distinct from economic fee
identity. The accounts list is dated; authoritative provenance/duplicate checks remain
in the atomic command. No guessed identity, extra withdrawal or reduced customer liability.
Precise accessible names added to the existing transfer-type/prior/account selectors.

Onb10a36e genuine returned-refund browser passes1/1,exit0,30566ms,session92379. Evidence
.local/refund-fee-live/case-m4bi3X/ including refund-fee-http-result.json, recovered CSV
and390/1440 captures.100 cents restored to customer funds,95 cents deposited and5 cents
fee expense independently tie. The saved response is deliberately lost after COMMIT;
original lookup after reload resolves without resubmission. Compound replay is exact;
finance27 download independently verifies original fee attribution. Foreign origin and
revoked provider session refuse. Overflow/tagged WCAG Axe checks report zero violations.
Initial genuine check failed the old implicit select label including option text;
explicit labels fix the actual accessible controls. Failure evidence retained.

172 focused cases/4files plus170 cases/4files including new sealed compound-contract
regressions pass; full types and affected lint pass after final labels. No SQL or19-part
profile bytes changed: registered root149 and held150 registered:false remain as before.
Installed app unchanged. This is not full Next build, physical iPhone, installation or
production acceptance. Next complete fee-aware period-closing exception/classification/
lock/reopen owner flows and assess remaining necessary cash/check/mixed/correction gates,
then coherent complete export/release/adoption and original operational/Calendar/document
worker/recovery/access/owner setup/phone V1 gates. Actual Crest use NOT READY. Rough coding
75-85percent low confidence, separate from readiness; context sufficient; no spending.

