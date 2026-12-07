# Remaining opening balance evidence

This is the typed input/preparation boundary for the thirteen P27 source classes
not supplied by the existing bank worksheet, receivable, customer-funds and
supplier-payable schedules. It is implementation toward the full opening
workflow, not an alternative limited opening scope or a usable saved workflow.

Implemented kinds: dedicated wallet, physical cash, held checks, transfer
transit, business-only owner custody, tax liability, debt principal, due-owner
obligation, equipment cost, accumulated depreciation, prepaid, other noncontrol
asset and other noncontrol liability.

The boundary receives a source worksheet cutover and resolved account inventory.
Each nonzero item pins its account/version, retained external identity and
document hash. Type/side/control pins are shared with the journal planner in a
data-only, runtime-frozen module. Nonzero entries require active USD accounts.
No bank, receivable, customer-funds or supplier-payable item is accepted through
this interface, and a noncontrol entry cannot stand in for a control schedule.
The debt control remains proposed until its actual database/mapping registration;
this code does not create, activate or relabel any account.

Each of the thirteen kinds needs an explicit review: unknown, evidenced zero,
not applicable, or source recorded. Unknown stays unknown, including when partial
items have been collected; absence is never verified zero. Source-recorded
classes require items, and zero/not-applicable classes cannot contain nonzero
items. These are retained evidence labels, not financial approval or proof that
the supplied inventory contains every real account.

Amounts use integer cents and exact BigInt arithmetic. Only dedicated wallet
amounts may be signed; negative positions are flagged without inventing loans.
Cash, custody, obligations and the other classes remain positive. One wallet
account/channel cannot appear twice as two whole-book positions.

Transfer transit retains original principal, actual pre-cutover destination
credits, returns and individually evidenced historical fees. The exact remainder
must equal the supplied opening position. A difference is never turned into a
fee. Check receipt/transit departure and fee instants are compared at complete
microsecond precision against the supplied boundary, not rounded milliseconds.
Postdated checks are retained with a review warning.

Asset cost and depreciation are separate items/accounts, linked to one asset
and retained external origin. Depreciation needs that exact cost item, cannot
exceed cost, and cannot be duplicated. Their shared origin is the sole permitted
duplicate-origin pair. No approximate capitalization, depreciation method,
useful life, tax election or remaining prepaid amount is inferred. Missing tax
or capitalization classification and apparently expired prepaid benefits are
explicit warnings. D01/D03 and any real ownership/obligation decisions remain
required; collecting a document does not resolve those decisions.

The result is deeply copied/frozen. It is bounded at1000 items,2048 supplied
accounts and2MiB input. It always reports posted/postingAuthorized/
fullSourceClosureVerified/completeOpening:false. It has no database or network
effects and cannot authorize a journal, payment, expense, contribution or debt.

## Required integration

### Registered143 release integration

The exact nine-part SQL package is now registered as143, with unchanged142
history,202 reviewed instance sources and180 business sources. The adoption
record is `OPENING_BALANCE143_ADOPTION.json`; its exact registry and catalog
match the prior actual observations. Source registration is separate from
installation and acceptance. Production activation remains blocked.

The normal instance CLI has a distinct registered143 capture/CSV brand and
retains candidate/142 brands separately. Production owner exports and opening
document composition admit only the exact reviewed143 registry alongside their
explicit older profiles. Nonposting detail and supplier review HTTP composition
requires the exact143 build plus explicit finance and worksheet prerequisites.
No financial posting vocabulary changes:143 uses the reviewed109 vocabulary;
unknown144 is not inferred compatible.

Typed review, all-kind item editing and original-identity reuse across changed
worksheets have genuine local MFA/browser proofs, including2/2 on the actual
registered143 Next/server build. Registered202-source instance CLI and180-source
owner delivery pass separately. Full coordinated recovery23/23 passes with
actual restricted-reader database/original/configuration/source restoration and
fault refusals; that rehearsal deliberately uses synthetic image bytes. The
actual deployment image, provider, off-host keys, physical phone and owner
installation remain unaccepted. Frozen142 document/export/recovery regression
also passes. Exact evidence/head/build identities are in WORKING_STATE.md.
Full P27 source closure, immutable approvals, atomic posting, typed subledgers
and linked corrections are unfinished.

### Earlier component checkpoints

Latest recovery component checkpoint, 2026-11-25: recovery source matching now
recognizes only the exact observed143 registry/catalog. Its canonical profile
remains registered:false. The normal capture-registry parser intentionally
rejects it; no CLI, activation or complete-run permission is inferred from
component compatibility. Candidate release metadata requires blocked activation
and an exact schema/registry pair. Original inventory checks143's exact final
migration identity and includes the existing private opening-original collector.
The financial posting vocabulary/production financial schema admission is not
extended by this change.

Native20/20 on65ff2bd passes
(.local/opening-balance-details-recovery-components143), stable source/owned
cleanup. A restricted reader captures actual candidate143 with all thirteen
saved balance kinds, real worksheet/source identities and signed wallet cents
beyond JavaScript precision. The202-source operator projection includes the new
records; original inventory retains published and pending opening documents
alongside expense/supplier/photo originals. Real age and SDK loopback vault
paths verify normal/original/quarantine/database components and reject corrupt,
lost-write, changed-retained, missing-store and missing-original cases. The
restricted pg_dump/age path restores every source row into an independent
cluster without administrator capture fallback. Restored financial controls
still reject altered funding ranges, missing consumptions, partition gaps and
corrupted journals. An intentional nonretryable SDK warning belongs to the
lost-write refusal case; the test passes.

The143 parent is explicitly a component rehearsal. It does not run the complete
application/configuration/source run modes: those remain required after coherent
registration and compiled CLI admission; the normal unregistered capture gate
is separately asserted. Existing138-142 full-run selections are unchanged.
Nineteen focused profile/capture-registry units, types and affected lint pass.
No actual143 image, genuine MFA/UI, hosted provider, off-host key custody or
production acceptance is claimed. Next implementation is the private API/client
and setup screens, followed by registered CLI/full coordinated recovery and
current build/image acceptance before any owner installation.

Latest delivery checkpoint, 2026-11-25: the held package now has nine parts,
including20270227180000_opening_balance_details_workspace_jobs.sql; its
assembled candidate file is20270227185000_opening_balance_details_workspace.sql.
The new v9 request writer targets143; v8/142 and older writers/receipts remain.
Shared validators extend only their explicit143 cases. Owner request/read,
collector, worker, browser logical-file readers and original inventories now
understand that exact version. The v5 attachment inventory explicitly retains
opening originals and checks their evidence hashes; it must not omit them when
advancing from the old v4 format. Unknown144 and wrong profile/version pairs
still refuse. Production runtime composition remains pinned to registered142.

The exact candidate catalog is observed through the restricted backup lease:
1357 routines and16244 schema objects, with literal hashes in
opening-balance-details143-catalog.ts and provenance in
OPENING_BALANCE143_CATALOG_OBSERVATION.json. Candidate instance capture requires
that exact catalog, the202-source literal inventory and declared-FK snapshot
checks. It has its own private capture identity;142 formatters and fabricated
handles refuse it. CSV/neutral text reimport retain all required columns and
declared references without creating live application authority. This is not
the registered instance CLI or production recovery pipeline.

Native2/2 on340be3a passes (.local/opening-balance-details-delivery143-b): an actual
candidate143 upgrade with saved all-kind evidence, strict180-source collector,
provider/session/identity components, v9 queue request/replay, actual SDK plus
encrypted loopback custody, verified parts, Ready transition and owner download
catalogue. The old v8 request still produces142 receipts. The initial delivery
fixture used the wrong request-envelope field; it now respects the established
created/recorded result wrapper without changing command semantics.

Native1/1 on95e25b0 passes (.local/opening-balance-details-instance143-b), stable
source/owned cleanup: the above workflow plus pinned202-source capture, exact
new-table CSV/neutral reimport, wrong-handle/142-formatter refusal and a real
temporary execution-grant mismatch rejected by catalog checks. The original
grant is restored before subsequent restore/delivery checks. A fixture initially
reused a client already closed by its backup lease; each capture now receives
its own owned connection. The exact administrator encrypted independent-cluster
restore still passes. Types/affected lint pass. Focused export/client units pass
103 cases across nine files (the corrected attachment-file assertion rerun
passes19/19); no full current suite is claimed. All storage/provider identities
remain synthetic test seams. There is no root143 registration, actual143 CLI,
coordinated full backup acceptance, genuine MFA/browser, off-host custody or
deployed feature acceptance.

Latest held workspace checkpoint, 2026-11-25: frozen142 registry, coverage and
compatibility copies preserve exact prior bytes. The eight-part candidate143
adds a separate v5 owner dictionary/reader with180 business sources and202
instance coverage entries. The original v1-v4 projections are unchanged; old
v4 still captures176 sources. Root registry remains142 and activation blocked.
Current-business CSV, workbook and neutral reimport understand v5/143 only as
an explicit new binding; mismatching a v5 capture to142 refuses. Instance CLI,
production export-job/recovery composition and actual application screens are
still pending. This is not registered143 or a deployed owner download.

Decision: retained opening evidence is separate from the operation receipt.
The real large-record check found that copying the full prepared evidence into
the operation result exceeded the shared64KiB result limit. Increasing that
global limit would also enlarge all replay/history responses and duplicate large
before/after bodies in audits. The held receipt now contains only exact IDs,
revision/provenance/time and evidence SHA256; the immutable schedule retains
the complete body. Audits retain compact before/after receipts and the deferred
guard binds that hash to exact stored evidence and every child. The existing
operation64KiB and audit256KiB limits are unchanged. Latest read returns the
full view; history pagination returns compact receipts, and a separately checked
revision read fetches one complete historical body. No saved body is truncated.
This supersedes the earlier held full-evidence receipt shape before adoption;
registered142 receipts are untouched.

Native3/3 onfb8dc1c passes (.local/opening-balance-details-workspace143-b), stable
source/owned cleanup; types/affected lint pass. The actual saved all-kind fixture
includes100 individually evidenced transit fees and evidence over64KiB. Exact
replay stays below2KiB; old-revision full read, source export,180-source CSV and
neutral reimport pass. Workbook183 sheets retain text precision, frozen headers,
filters and oversized detail links to matching CSV; no formula cell is emitted.
The same test retains restricted reader inventory and exact administrator dump/
encrypted independent-cluster restore checks. A separate empty candidate143
upgrade applies all eight parts atomically/idempotently with exact142 history,
and the earlier controlled cash/audit rollback fixture still passes. The initial
large-record run failed the unchanged operation result limit; this compact
receipt fix addresses that failure rather than shrinking the input fixture.
These observations do not prove registered source/CLI/recovery pipeline, browser,
provider, off-host keys or real-use acceptance.

The held storage part20270219180000_opening_balance_details_storage.sql now
defines four retained tables: origins, typed item identities, schedule revisions
and item revisions. Origins retain unique business/namespace/external identities.
Items pin kind and relevant asset/owner/channel/cost-item identity; owner
references are business-scoped membership references. Schedule revisions retain
the exact worksheet parent, prior-revision chain, operation/audit references and
evidence hash. Item revisions retain sequence, source identity, exact signed
amount and a real historical account-version foreign key.

All four tables force RLS and reject UPDATE/DELETE/TRUNCATE. Only the closed
integrity role receives SELECT. No application writer, finance-owner INSERT
grant, command function, export policy or caller-controlled bypass is supplied.
The evidence envelope itself must retain all nonposting/incomplete flags.
Its4MiB database limit accommodates normalized metadata and PostgreSQL JSON
spacing beyond the2MiB raw-input limit; no value is truncated.

Native storage1/1 onb0aba6e passes
(.local/opening-balance-details-storage), stable source and owned cleanup.
The actual registered142 database accepts the held DDL atomically; all four
tables force RLS, app roles lack writes, even table-owner writes are refused by
RLS, and history-rewrite/truncation attempts fail. All tables remain empty and
the registered142 history and registry bytes stay unchanged. This is not actual
save/history/audit-semantic, stored-row export/restore or source143 acceptance.
Per-kind database resolution, complete item/evidence coverage and semantic
audit/identity guards must be implemented before granting scoped writes.

The held integrity part20270220180000_opening_balance_details_integrity.sql
now checks exact schedule receipts against committed save operations and audit
before/after material. It binds the current worksheet boundary, complete
ordered item representation, recomputed class totals, current active account
versions/type/side/control, duplicate origin/wallet rules, cost/depreciation
identity and amount relationships, and retained identity creation provenance.
New item revisions must match their parent operation/actor, sequence and fixed
asset/owner/channel/cost identities. No writer grant was added.

Native1/1 onf0313c2 passes (.local/opening-balance-details-integrity),
stable source/owned cleanup. A controlled fixture retains two cash revisions
and the exact earlier receipt; missing children, forged audits/commands,
changed totals/boundary, a control-account disguise, orphan origins and stale
account versions roll back. Financial-event counts stay unchanged and the
application role still cannot write. This is a cash/guard fixture, not all-kind
database normalization, command authorization, export/recovery, UI or source143
acceptance. Full authority/context resolution and per-kind database validation
still precede any save grant.

The held validation part20270221180000_opening_balance_details_validation.sql
now validates all thirteen detail shapes in PostgreSQL, exact fields, document
references, bounded integer amounts, complete microsecond instants, dates,
transfer fee reconciliation, cost/depreciation identities and duplicate sources.
It reconstructs totals, warnings and unresolved reviews instead of trusting
caller-provided derived fields. Explicit unknown, evidenced zero and recorded
sources remain distinct. Its insert trigger rejects invalid envelopes before
creating any saved schedule.

The held context part20270222180000_opening_balance_details_context.sql resolves
the exact latest worksheet and active current USD account versions/identities.
Wallet and custody references must resolve to the actual dated channel version,
account, ownership scope and owner. Tax profile references must match the actual
business, jurisdiction, version and effective scope at cutover. Transfer endpoint
accounts must exist in this business and be active USD accounts. Owner references
must be retained business memberships; revoking login access does not erase an
existing owner's historical obligation. This does not grant current permission.
Only the closed integrity role gains membership identity columns and existing
document/note helper access; application writers remain denied.

Native2/2 on75965fb passes (.local/opening-balance-details-context-b), stable
source/owned cleanup. All thirteen preparation shapes and invalid variants run
against actual PostgreSQL. Controlled inserts retain three exact cash revisions;
late cash counts and omitted reviews roll back with unchanged financial events.
Actual configured wallet/custody channels, owner obligations, tax profiles and
transfer endpoint accounts resolve under the closed role; missing references,
incorrect versions, jurisdictions and owner/channel mismatches refuse. The first
context run found missing EXECUTE on existing note/document helpers; the narrow
closed-role dependency grant fixes that failure. No app save command, authority
fence/replay/concurrency acceptance, all-kind saved history, export/restore, UI
or source143 adoption is claimed. These local follow-ups are not in public111.

The held commands part20270223180000_opening_balance_details_commands.sql now
provides restricted save, lookup, absent-operation retirement, latest read and
paginated history. Input is the prepared candidate envelope; database validation
recomputes all derived metadata and authoritative resolution checks its actual
worksheet/accounts/references. It cannot approve or post an opening. Source
origins are retained by business/namespace/external ID; stable items cannot be
reassigned to another origin/kind/asset/owner/channel/cost item. Each save retains
complete ordered item revisions, an exact operation receipt and before/after
audit. New writes take the finance-control lock and recheck fresh session,
capability, provider session and recovery epoch after waiting. Replay retains the
original result. A retired absent attempt cannot later save using that ID.

Only the closed no-login finance-account owner receives scoped table writes;
the application preview role receives the five checked command entry points,
never direct writes or private resolver access. The resolver is now owned by the
closed integrity role and SECURITY DEFINER, so the command can use its existing
private read permissions without granting membership reads to the writer.
All these grants are held proposal SQL, not installed production permissions.

Native2/2 on948c78f passes (.local/opening-balance-details-commands-b): all thirteen
classes save through the actual restricted role; two revisions retain twelve
origins/thirteen items/twenty-six item revisions, with exact replay and paginated
old receipts. Changed payloads, stale revisions, reused item origins, foreign
authority, wrong epoch and channel versions refuse without partial operations;
retirement of an absent attempt works without altering a committed save.
Financial events stay unchanged. The initial run exposed fixture-only timestamp
format/import errors; the corrected fixture respects the existing worksheet's
whole-second input and its stored microsecond boundary. Native1/1 one195ebf
(.local/opening-balance-details-commands-c) adds an observed real finance-row lock
wait, provider-session deletion before release, authorization refusal and exact
rollback with no new schedule or operation. Repeatable-read calls also refuse.
Affected JavaScript lint passes. This is a disposable authority fixture, not
genuine MFA/browser, all-provider acceptance or registered143 recovery.

The held export part20270224180000_opening_balance_details_export.sql now exposes
one repeatable-read/read-only snapshot to the existing export role. It retains
all four tables plus save/retirement operations and original audits. Every
numeric/JSON column is converted to exact PostgreSQL text before JavaScript;
UTC instants retain microseconds. Row and total-byte limits refuse rather than
return a truncated snapshot. Preview/web roles cannot call this function.

opening-balance-details-source.ts validates the complete saved lineage,
per-item sequence/identities/account versions, normalized evidence and totals,
operation receipts, audit before/after values and original audit fingerprint.
It emits six fixed-column CSVs, a dictionary/escape map, original source JSON,
checksummed manifest and all-text neutral SQL reimport. The neutral schema has
retained identity/history foreign keys and cannot create live Crest records or
posting authority. Formula-looking values, literal backslashes, Unicode and
negative integers beyond JavaScript's safe range round-trip exactly.

The held recovery-read part20270225180000_opening_balance_details_recovery_read.sql
grants only SELECT on the four new tables to the existing closed backup reader.
No login, role membership, writes or routine execution is added. The exact
current nine-part held package is listed in opening-balance-details-parts.mjs.

Native1/1 ona673cd5 passes (.local/opening-balance-details-source-recovery-b),
stable source/owned cleanup, after types and affected lint pass. It creates all
thirteen classes/two saved revisions and one retired operation through checked
commands, exports all six record groups, imports the SQL into a fresh neutral
database and independently decodes each CSV. Large signed wallet cents and
spreadsheet-sensitive external IDs are preserved. Missing/tampered rows,
evidence, audit fingerprints/reasons, invalid dates and missing account parents
refuse. A separate restricted backup-reader connection passes preflight and its
lease inventory sees all new tables/rows without write or command privileges.

The same test encrypts an administrator's same-snapshot custom dump with actual
age, rejects wrong-key/tampered ciphertext, restores it into an independent
local database cluster and compares full schema/roles/table inventory plus the
complete snapshot and every export file byte. Restored history guards and web
denials remain intact. This is an administrator rehearsal plus separate reader
inventory, not the complete registered production backup pipeline, off-host
restore, key custody, provider trust or reopen acceptance. No schema143 adoption
or workbook/application download integration is claimed.

The next coherent migration still needs registered CLI/recovery-pipeline adoption
and private routes/usable mobile/desktop screens. Do not trust
browser context or a
normalized JSON result as authority. Existing worksheet receipts retain their
original shape and unknown controls; do not rewrite them or cast these new
source labels into historical zero reviews.

Source registration must include fixed-column CSV/Excel exports, neutral
reimport, complete recovery inventory and independent restore. No schema143 registration
or current export-count change is implied here. The final P27 command still
needs complete authoritative source closure, immutable D02/D12 approval,
one primary opening, full typed subledgers and linked corrections.

Focused details/planner/preview checks78/78 pass, including all class pins,
unknown/zero distinctions, signed wallet precision, duplicate origins/channels,
asset links, transit fees, microsecond boundaries, warnings and unchanged
positive-plan hashes. Types and affected lint are checked separately. No native
database, UI, complete-source or production acceptance is claimed for this
preparation boundary.
