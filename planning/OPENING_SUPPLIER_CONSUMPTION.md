# Opening vendor balances and payments

2026-11-25. Local82f70ba implements the shared register/payment path;
093bc16 adds exact per-payable report control. This is held post143 source, not
an installed release or proof of full P27 report/export/recovery coverage.

## Implemented behavior

`20270313180000_opening_supplier_consumption.sql` adds a private typed
`supplier_payable_origin` resolver. Existing P14 records retain their actual
bill/review source. Opening records resolve their actual retained P27 component,
cutover and bill evidence. They have no fabricated current supplier draft,
original-upload ID, current cost or purchase-tax entry.

The existing P15 settlement command resolves this source before accepting an
actual payment date. An opening payment must occur on/after cutover, not merely
after the historical bill date. Existing authority/finance fencing, amount and
remaining-balance recheck, eligible channel, period, external identity, opaque
operation replay, actual money movement, journal and audit remain. The deferred
settlement verifier resolves the same origin and checks that its committed source
group precedes settlement. Receipts and original lookup retain their existing
settlement identity/format; no second payment implementation or second expense.

The shared supplier register includes original opening liabilities and later
settlements by date. Report2 is used when opening source rows are present; pages
containing ordinary rows retain those exact row shapes. Report1/ordinary data
remain supported. Opening rows retain historical incurred date, nullable original
due date, reason for unknown due date, original external reference, actual cutover
and original bill IDs. They have `billId:null` for the current-draft field. An
outstanding unknown due date has `overdueDays:null`; it is not presented as known
zero overdue. A paid row has zero overdue while its due date remains unknown.

The UI displays opening references, starting liability, unknown due reason and
payments since cutover. Its minimum payment date is the cutover. Opening
settlement account review uses `20270314180000_opening_supplier_settlement_options.sql`
through an exact private HTTP/client boundary under existing supplier-posting
capability. The server resolves actual eligible accounts with the existing
approved-channel resolver, including nonzero cutover-approved accounts. It
returns current remaining balance and open-period status. The form requires a
fresh matching balance and open period before selecting an account. Ordinary
bill forms retain their existing account-history path and saved-operation flow.

Complete supplier-register CSV/metadata2 include explicit opening identity,
reference, cutover date and unknown due reason. Null fields are empty cells;
formula-like references/reasons are escaped with recorded metadata, as vendor
names already were. Pages must agree on report version and source snapshot.
This is a report export, not complete source-data recovery coverage.

`20270315180000_opening_supplier_control.sql` extends the original report
verifier with typed origin dates and the opening journal's actual payable IDs.
Every bill/settlement source must match its ledger account/date/amount once and
have a nonnegative remaining balance. Aggregate agreement alone is insufficient.
General report/template admission is still separate remaining work.

## Executed evidence and limits

- Four focused unit cases pass: ordinary/report2 compatibility; missing/mixed/
  future/unknown-date and false amount refusals; complete opening CSV with formula
  escaping; exact payable/date/channel options and duplicates/refusals.
- Full TypeScript check and affected lint pass. Initial optional opening-property
  typing was corrected without adding an opening field to ordinary wire rows.
- Actual Next/Node build passes on82f70ba in
  `.local/opening-supplier-workspace-build/result.json`, stable source. Subsequent
  093bc16 changes only held control SQL and its native acceptance, not app code.
- Native `.local/opening-supplier-consumption/result.json` on82f70ba passes1/1,
  stable source/owned cleanup: prior full opening/customer/refund lifecycle plus
  two vendor liabilities5000 total, unknown due evidence, opening-approved money
  account, pre-cutover zero register, wrong-business absence/web role denial,
  pre-cutover payment/stale-balance refusals,500 partial and1500 final payment of
  a2000 original liability, original replay/lookup and client receipt parsing.
  Remaining overall liability3000 ties to ledger; no supplier draft or additional
  revenue/expense journal lines. Report CSV/metadata2 also execute.
- Native `.local/opening-supplier-control/result.json` on093bc16 passes1/1,
  stable source/owned cleanup: the complete preceding journey plus direct actual
  report-owner invocation of the per-payable verifier before cutover, at cutover,
  after partial payment and after final payment.
- Genuine-MFA/rendered phone/desktop settlement and interrupted-response acceptance
  remain unexecuted. Existing saved-operation recovery is reused, not newly proven
  here. Broader ordinary supplier regression/full release checks remain required.

Next: P27 general report admission and all affected AR/funds/money/tax/asset/custody
controls, same-date opening order and history drill-through; supported descendant
refund/correction lineage and remaining opening approval/posting UI; intraday and
supplier-disposition requirements; coherent source/export/recovery adoption, exact
release, provider/private access/off-host key/restore/physical phone/owner gates.
Registered143, public source publication and owner installation are unchanged.
No real data, spend or financial activation. No owned runner remains live.
