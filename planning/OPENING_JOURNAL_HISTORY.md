# Opening-aware transaction history

2026-11-25. Localf065a69. Held source after registered143; not installed.

`20270318180000_opening_journal_history.sql` adds journal17 without changing
legacy journal wire versions. Its rows have shared ledger positions/amounts plus
an explicit typed event source and scoped UUID references. This versioned shape
supports opening components and nullable historical invoice/payment origins
without representing them as another template. Opening rows retain actual
cutover/component/source/item/version/hash. Ordinary rows retain actual primary
sources and available related records, including receivable application targets,
fund lots/roots, refund history and vendor bills. No invented invoice, payment,
posting sequence or economic event is introduced.

Order and account running totals use effective date, opening-before-ordinary,
actual finance commit sequence, event sequence and entry sequence, with line UUID
only as the final display tie-break inside an entry. This follows ACCOUNTING's
daily-book order; it does not use UUIDs to allocate capacity or infer intraday
economic occurrence. In particular, a primary opening entered after an ordinary
same-day event still appears first without renumbering either recorded group.

Each continuation requires its last line ID and a hash of the full selected
business/date/account scope and ordered source snapshot. A missing cursor,
unpaired cursor/hash or changed scope/snapshot is refused. Latest account display
names and source/reference data participate in that snapshot. No mixed pages,
automatic retry or implicit financial write. Account running totals are computed
before pagination, and the strict parser checks ordering, source/ref identities,
amounts and available page-local running totals. The server uses the already
accepted opening report kernel and all its financial/source controls.

Private `opening-report-trial-balance` and `opening-report-journal` HTTP/client
readers require the existing trial-balance, supplier-posting and opening-funds
capabilities. They use fresh authenticated business/session binding, strict
request shapes and parameterized reads. Journal responses are bounded to1MiB;
the app page size is40. A changed snapshot has an explicit409 response. Trial12
is validated but returned in its original wire shape, so the client can safely
parse it again; browser-only refund-due display metadata is not leaked into the
wire contract. Existing report routes remain.

Executed evidence:

- Twelve focused journal/private-HTTP cases pass, including existing return HTTP
  regressions. New cases cover reversed same-day recorded sequence, source/ref/
  running-balance refusals, exact cursor/hash, capability closure, private readonly
  parameter binding, snapshot refusal, and trial12 wire/client parsing. Full types
  and affected lint pass.
- Native `.local/opening-journal-history-c/result.json` onf065a69 passes1/1,
  stable source/owned cleanup. Includes the prior complete journey plus an actual
  P03 receipt recorded before P27 on the same date in a rollback-isolated official
  command scenario: bank journal order P27 then P03 despite commit2 then1, running
  amounts10000 then10100. No empty-history restriction or fake fixture journal.
- The main scenario reads every journal line across7-line pages, checks exact
  total/unique line count, every P27 component, real opening refund/vendor links,
  all per-account running totals, stale hash, changed report date, missing/unpaired
  cursor and web-role refusal. Earlier a/b evidence also passed. The full native
  scenario covers its actual P03/P04/P05/P09/P15/P27 events; other ordinary journal
  branches still need their broader release regressions.
- Actual Next/Node build passes on53fdac9 in
  `.local/opening-journal-api-build/result.json`, stable source. Subsequent fixes
  preserve trial wire shape, add actual source references and scope-pin the SQL
  snapshot; current types/units and final native evidence are above. Exact final
  release build remains a release gate, not inferred from the earlier artifact.

Next: wire the visible ledger workspace to trial12/journal17, source drill-through
and report downloads, with explicit reload after snapshot changes. Add genuine
MFA/rendered phone/desktop evidence and broader ordinary-template regressions.
Then finish customer-funds/other affected readers, dated control bridges,
descendant/corrective refunds, opening approval/posting/history UI, intraday and
supplier disposition, coherent source/export/recovery adoption and exact release.
Actual install/provider/off-host/key/physical-phone/owner gates remain. No spend,
real data, publication, installation or production activation; no owned runner lives.
