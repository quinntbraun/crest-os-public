# Ordinary business-money transfer workflow

Release composition decision, 2026-11-26: use the existing restricted
crest_finance_preview database role for the six typed transfer commands/readers.
Grant that reviewed surface in the migration, not in fixtures or at application
startup. Web/export roles retain no execution on it. Production transfer/count
workspace flags require the exact registered147 build in addition to existing
finance activation and live command authority. Held147 remains unregistered;
configuration alone cannot expose it. This is source preparation, not permission
to install or activate live balances. Normal recovery original inventory admits
147 only with its exact retained head/name and the existing live backup lease.

2026-11-26. ACCOUNTING4 P17-P19/6/10.2 requires this operational workflow before
ordinary transit balances can support a complete period close. Root146 has
refund-transfer corrections, but no ordinary transfer source/lot/leg posting
workflow was found. This is approved V1 implementation, not additional scope.

## Implemented source preparation

`business-money-transfer.ts` prepares dispatch, arrival, failed-transfer return
and same-day confirmed transfers for verified dedicated bank/wallet channels.
It reuses existing money-channel, mapping and period parsers, exact USD bigint
cents, case-preserving external identities and current recovery/source/version
bindings. It accepts no arbitrary journal or caller-provided readiness flag.
The prepared lines are derived exclusively from the typed source and explicitly
have `postingAuthorized:false` and `completeBooks:false`.

- Dispatch P17 debits pinned1060 and credits actual origin money. Intended
  destination and a nullable fee expectation are retained; neither creates an
  arrival or an estimated fee expense.
- Arrival P18 consumes explicitly selected principal from the original transfer
  lot, debits actual destination net and only independently confirmed5300 fees,
  and credits1060. Partial settlements retain the exact unconsumed principal.
- A documented failed-transfer return uses that settlement algebra with the
  actual origin as money target. It appends a new leg and never erases/reverses
  the original dispatch merely because matching or arrival failed.
- Same-day P19 requires both actual movements on the same business date, credits
  origin gross and debits destination net plus confirmed embedded fee. No transit
  or revenue line is fabricated. Embedded fee creates no second money movement.

Gross must equal net plus confirmed embedded fee. An unconfirmed difference
stays in transit; no fee is calculated by subtracting a guessed net from gross.
Later explicitly evidenced fee-only settlement can consume that remainder without
a zero-dollar bank movement or external-evidence row. Source history retains
the earlier unconfirmed state. Once every principal cent is explained by actual
arrivals/returns and confirmed fees, an old expectation alone does not invent
another outflow or perpetual unexplained balance. Separate actual fee debits
still require the independent P20 source and exclusive embedded/separate identity
checks; that saved workflow is not implemented by this preparer.

Historical legs must have unique leg/operation/event IDs, valid original dates,
source fingerprints, exact component equations and total consumption no greater
than dispatch. New operations cannot reuse those IDs. Mapping/account collisions,
stale epochs/versions/windows, future dates, locked periods and malformed evidence
refuse preparation. Confirmed zero is distinct from an unconfirmed fee. Dedicated
electronic-account overdrafts are not hidden by an invented nonnegative-balance
constraint. Physical cash/check custody and mixed-personal section26 sources are
explicitly unsupported here; they remain required V1 workflow, not excluded scope.

## Saved database candidate, 2026-11-26

### Current export and recovery acceptance

The revised workspace cohort on e428097 passes the complete native journey in
`.local/business-transfer147-cb6fe447-addc-4e4f-8af3-6f6720c40269/`.
Options, chronological directory/status filters, retired-original outcomes and
inactive nonmoving channels are now part of that journey. Retirement's source
proof is included in all business formats and the recovery financial kernel.
Eight focused adapter/pending-reference cases, types and affected lint pass.
The10000-leg write guard is implemented, but a populated boundary case is not
executed. No normal production capability or source registration is activated.

Added actual responsive transfer component and capability-checked test-only HTTP
and client routing. Desktop1440/phone390 component screenshots and a synthetic
lost-response/recovery interaction pass in `.local/transfer-workspace-visual-b/`;
this uses mocked APIs and is not genuine Auth/HTTP/posting or physical-device
acceptance. User-selected settlement files are identified locally; only their
reference/hash is saved, with an explicit original-file custody disclosure.

New SQL changes have explicit revised identities: registry
`b163ee98deb3759223f3b3410f2d60d0789f2a5bc8b66e6881d08b0ae770aaa7`,
migration `4ccb12a2cc19126d642026df457021df87df79d56b53a4c40a7d3f7438faa9a2`,
1462 routines `f8c034c97d8b4baa276e5f6a3b056ae445e0710edaed5c5d7c228393fdcaf0ae`,
17302 schema objects
`256122c56c6af98e9e0eecdd3cdb12e0ca627014cd5aa649966ad74360a0b6d6`.
An overbroad SELECT in the new retirement proof was corrected to its existing
column grant; two new tuple-based RLS predicates were rewritten as explicit
column comparisons so the exact schema survives restore. Neither permissions nor
recovery comparison was loosened. Old147 observations below remain historical.

Next genuine provider/MFA HTTP plus real committed-response-loss browser journey,
history/retirement/access refusal and populated opening/count integration, then
coherent adoption/runtime/export/recovery/release. Fee-mode exclusivity,
corrections, cash/check/mixed custody and the whole remaining V1 stay required.

Follow-up8929e7ce also passes the complete private instance projection and the
trusted TypeScript adapter in the same native journey. Evidence directory:
`.local/business-transfer147-b02124dd-b772-4fc2-aeef-87c7b784477a/`.
214 noncredential sources/218 files have complete declared column coverage and
15 verified transfer foreign keys. Every private value survives neutral import;
existing target schemas refuse overwrite. Source catalogs are pinned to the
preceding actually restored147 cohort. Old146/copy-capture formatters refuse it.
The adapter seals request source/reference before I/O, checks returned amounts
and original identity, and propagates unknown responses without automatic retry.
Six focused adapter/contract cases, types and affected lint pass; actual first
save, original lookup and history now use the adapter inside acknowledged native
transactions. HTTP routes, eligible channel/directory reads, original retirement,
client pending handling and owner screens remain unfinished.

Before that usable delivery, fix two source-reviewed gaps: nonmoving origin on
arrival/nonmoving destination on return must remain the original immutable
channel version even if that channel is subsequently inactive; the command must
refuse insertion beyond the retained10000-leg history/export bound. These cases
are not yet exercised natively. They remain required fixes, not accepted behavior
or reasons to waive the guards. Future SQL changes need a freshly observed whole
cohort; the current held147 pins cannot silently authorize different routines.

On9e5bb6d the expanded native journey passes1/1 through actual coordinator
installation, posting, restricted business export, complete192-source CSV
decoding, all195 workbook-sheet data cells, all neutral imported source rows,
independent finance v25 verification, and encrypted restoration into a separate
PostgreSQL cluster. Evidence:
`.local/business-transfer147-5212c6a8-dae6-4844-8cb1-291968ba0f37/`.
242 database-table fingerprints,72 recreated closed roles, exact routine/schema
catalogs and financial controls match after restoration. Actual restricted
backup login is verified before capture. CompleteBackup and application reopen
remain false; this fixture has ordinary transfers, not every financial source
family populated, live provider revocation or independent owner custody.

Added explicit business rows v8 (192 sources/194 CSV files) and posted finance
v25 for candidate147. These formats include both new tables and the transfer-leg
column on events, movements and journal lines. Original v7/146 vocabulary and
v24 output remain separate. Each formatter and the independent whole-CSV reader
invokes an offline transfer-source proof. It reconstructs original command
payload hashes and receipts, immutable audit envelopes, effective channel/mapping
references, principal consumption and exact bank/journal sets; it does not call
database posting triggers. Missing legs, altered movements and forged original
receipts refuse CSV/workbook/neutral/financial formatting. The recovery financial
kernel also reads and checks these sources in its actual read-only snapshot.

The first expanded native export run failed because the fixture passed neutral
SQL bytes rather than decoded text to PostgreSQL; corrected without changing
the formatter. Restore then exposed PostgreSQL's flattening of BETWEEN-derived
AND nodes in two new text CHECK definitions. Explicit lower/upper predicates
make the new schema restore exactly; no schema normalization or comparison was
weakened. Failed runs and bounded private diagnostics remain retained. Final
runner reaped exit0 with owned cleanup awaited. Type checking, affected lint and
11 existing source/CSV/workbook/reimport unit cases pass. No full release run.

Observed candidate147 migration SHA
`7243ce4d2145e7d1fb4a82477f3e7b0303846d0dc00a7c4968b6dbc7345748f8`,
registry SHA `99cd6c3cf095104a2fda7fbbcff17995bd6c8355c40d8549ae9167782eef5482`,
1458 routines SHA `396dd755070c6fa74812585f1a4316601966e8d5e824abe00f9f432be4f9a8f9`,
17292 schema objects SHA
`dc972f80d4389b2ac43fecb24b50854edfa79bc1c98aefd70469e80e97e78cf3`.
These are observed held identities, not registration or installation approval.

Next wire the214-source noncredential private instance projection with exact
catalog/column/FK coverage, coherent source registration and full compatible
recovery/export composition. Then trusted server adapter, original retirement,
directory and usable transfer entry/history. Separate-fee exclusivity,
corrections, cash/check/mixed custody and the full remaining V1 are retained.

Five held proposals (`20270414` through `20270418`) now implement immutable
`business_money_transfers` and `business_transfer_legs`, actual P17/P18/P19
events, source-owned money movements and exact derived journals. The trusted
record command resolves channels, effective mappings and the open period again
under the existing finance/recovery authority and serialization lock. It binds
operation payload/epoch, preserves original receipts on replay, and appends
arrivals/returns against the original remaining principal. Confirmed fee-only
settlement has no fabricated zero-dollar money movement. Authenticated original
lookup and bounded immutable history are included. No editor/API route is wired.

Storage decision: the immutable transfer header and its initial dispatch leg
identify the transit lot. Arrival/return legs are its immutable consumption
movements; remaining principal is calculated from those sources, never a mutable
balance column. Dedicated channel IDs are tied to actual version rows on each
leg and independently checked against the header; there is no fictitious
`money_channels` parent table. Every source row has business-scoped FKs and
operation provenance, and posting completion is enforced by deferred triggers.

Compatibility decision: retain the old one-money-movement-per-event uniqueness
for legacy rows using a partial unique index. New transfer-owned events allow
one movement per account, with a trigger requiring exact event/leg ownership.
The independent verifier checks the complete movement and journal sets in both
directions. Exact hash-pinned old typed-source predicates are retained inside
the legacy branch; new branches exclude every old source dimension. The central
dispatcher extends only its exact146 predecessor and preserves all old branches.
These new columns/tables are not declared compatible with old export/recovery
formats. Root146 remains registered; candidate147 is not adopted or activated.

Executed on bd71b0a: real migration-coordinator installation of candidate147
followed by the retained native posting journey passes1/1, with17 business
assertions in `.local/business-transfer147-49208a5d-2068-4a0d-a634-a8b3de4f8133/result.json`.
It covers dispatch/same-day/partial arrival/return, independent account totals,
original replay and lookup after subsequent settlements, fee-only settlement,
duplicate external identity, stale remaining principal/recovery epoch, changed
payload, ordinary-web posting refusal, immutable posted source and scoped
history. Owned cleanup was awaited and the runner reaped exit0. Earlier syntax,
trigger installation and object-expression failures were corrected; failed
fixtures remain retained. Focused JavaScript lint passes after a deliberate
sanitized-error rule annotation; no new full build or genuine-MFA claim.

Next deliver the complete business/private source and independent recovery
vocabulary for these actual records, then the authenticated server adapter,
typed original-operation retirement, directory and owner entry/history screens.
Economic fee exclusivity with separate P20, transfer corrections, cash/check
and mixed-personal custody descendants remain required V1 work. The dedicated
electronic candidate is a dependency toward the full scope, not its replacement.
No installation, deployment, real financial activation or spending occurred.

## Historical next-step checkpoint before the saved candidate

This is an internal accounting dependency, not a delivered transfer screen or a
saved/posting command. Do not expose a fake Save button or classify these prepared
lines as posted records. Next implement a migration for immutable transfer header/
legs with original operation/audit relationships, source-specific P17/P18/P19
event and money-movement ownership, external identity uniqueness, authoritative
remaining-lot calculation and ordinary finance/recovery/period/mapping fences.
Resolve every source again inside the trusted transaction; hashes supplied by a
caller cannot authorize postings or original-operation replay.

Then connect genuine authenticated commands, lost-response lookup/retirement,
history and usable phone/desktop entry; complete corrections, fee exclusivity,
cash/check/mixed-custody descendants, all declared exports/workbook/private-source
coverage and independently restored posting controls. New financial vocabulary
must get explicit versioned formatter/kernel/recovery support, not be relabeled
as compatible with109 or silently added to old146 baselines. Adopt only the
actually observed complete migration/catalog/source cohort. Root146 SQL/registry,
production capabilities and owner installation stay unchanged during preparation.

Focused arithmetic/source cases cover exact500/490/10, unexplained differences,
partial settlement/return, fee-only settlement, prior overconsumption/duplicates,
stale authority, source/account scoping, exact-case identity, bigint maximum and
immutable unposted output. Execution results are recorded after checking; these
cases cannot prove the still-missing database/HTTP/export/recovery workflow.

Executed on0466d34:13 focused cases pass, type checking and affected lint pass.
No schema, database writes, native posting acceptance, runtime feature, UI,
export vocabulary or release activation was added. This source preparation is
not counted as a completed user transfer workflow. The next implementation step
is the actual retained migration/commands and independent posting verification,
followed by the owner entry/history and complete source/export/recovery cohort.
