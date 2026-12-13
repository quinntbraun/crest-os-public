# Opening ledger workspace and retained source inspector

2026-11-25. Functional sourcef054efe, signed/render fixes7e9789e. Not installed.

The accounting report library now selects `OpeningLedger` when the explicit
`openingPostedReports` capability is present; the existing ledger remains for
other runtimes. The server defaults this capability off and currently permits
explicit enablement only in test with existing trial/supplier/opening permissions.
Production143 cannot advertise it. Coherent SQL/source/export/recovery adoption
must replace this temporary gate with an exact registered runtime/profile check
and enable the actual production configuration. This is remaining launch work,
not a permanent reduction of V1 or a claim that source is installed.

The connected view loads trial12, opens an account or all-account journal17,
requests exact snapshot-bound next pages, clears stale report state on snapshot
change, and requires explicit reloading. Original recorded sequences and typed
source references remain. The UI uses actual report dates/time zone and labels
reconciliation/coverage honestly. Account/journal layouts stack on narrow screens;
newly loaded journal/source sections receive keyboard focus. Hiding/closing the
view or leaving/restoring the page clears private snapshots and aborts reads.
Fresh context/capability/business checks apply to each request; sign-in recovery
uses the existing accounting route. There are no financial writes or auto-retries.

`20270319180000_opening_ledger_source_read.sql` adds a scoped immutable opening
source inspector. It matches the actual component/source hash, revalidates the
retained original posting, and returns cutover/category/source version, original
reference/description, original debit/credit, and selected retained primary
document references/hashes. It never substitutes mutable current drafts or a
fake payment/invoice. The UI independently matches the returned component source,
account and amounts to the journal row before showing it. Wrong business/hash
is absent; ordinary web role cannot call it. It is an evidence-reference inspector,
not complete original-document retrieval or every ordinary-source drill-through.

Downloads preserve complete checked account rows/totals, explicitly listed-only
journal-page scope and snapshot, and original opening-record/evidence references.
Existing formula-safe download handling applies. They do not claim complete
source exports or recoverable backups. Source document files and full original
economic histories remain separate export/recovery requirements.

Executed evidence:

-16 focused journal/source/private-HTTP cases pass; current full types/affected
 lint pass. Includes capability advertisement/closure, source identity/hashes,
 evidence-reference exports and exact signed-money rendering beyond Number's
 safe integer range.
- Complete native1/1 passes onf054efe in
 `.local/opening-ledger-workspace/result.json`, stable source/owned cleanup.
 All prior lifecycle/report/journal proofs plus every actual P27 component's
 inspector/posted amount match, wrong hash/business/web-role refusals and all3
 account/journal/source CSV formatters execute. Subsequent7e9789e changes only
 display/export money formatting and report-header layout, not SQL/source rules.
- Actual Next/Node build passes on7e9789e, stable source,
 `.local/opening-ledger-final-build/result.json`. Earlierf054efe build also passed.
- Actual component/CSS browser rendering at1280x900 and390x844 passes on7e9789e
 in `.local/opening-ledger-visual-e/result.json`; both screenshots inspected.
 It opens balances, an account journal and retained source, handles two download
 actions, verifies no horizontal overflow/static report header and clears private
 figures when hidden. This uses a synthetic mocked finance boundary. It is NOT
 genuine MFA/actual database HTTP, physical iPhone or browser file-output proof.
- The rendering exercise caught a real negative-balance crash: the original
 expense formatter admitted nonnegative cents only. The shared signed ledger
 formatter now retains exact cents and has a regression for credit balances and
 -9007199254740993. It also caught the sticky report header overlapping journal
 rows. Only this view opts out of stickiness; existing report defaults remain.

Remaining: genuine authenticated full-stack/device/source/download acceptance;
ordinary-source navigation beyond the retained opening inspector; customer-funds
and other opening-aware readers/detailed dated control bridges; descendant and
corrective refunds, remaining opening approval/posting/history UI, intraday and
supplier disposition. Then coherent source/export/recovery/profile adoption,
production capability activation and exact release/install plus owner/provider/
off-host/key/physical-phone gates. Registered143 and owner installation unchanged.
No real data, spend, publication or financial activation; no owned runner lives.
