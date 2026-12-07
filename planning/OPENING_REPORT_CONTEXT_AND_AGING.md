# Opening report kernel and customer aging

2026-11-25. Local9990a46. Held post143 source; not installed or registered.
Does not establish complete journal/history, source exports/recovery or readiness.

`20270316180000_opening_report_context.sql` adds a separate opening-aware report
kernel and private trial-balance12 command. Original report versions and their
template gates remain. Admitted events are existing P01-P12/P14/P15 and P27 with
their explicit versions. The kernel preserves ledger-balance, actual-money,
recording-error, refund-due and ordinary source checks. AR control uses the typed
invoice/opening origin; lot control includes actual opening lots and subsequent
dated consumptions; tax control includes the original typed opening liability;
supplier control uses the prior exact per-payable verifier. Each effective opening
is independently rechecked against its complete retained approval/material,
components, journals and shared-source identities through a scoped integrity
reader. No new table writes, generic account plugs or skipped control checks.

Historical validation has a separate retained-source verifier. Its body preserves
the posting verifier except the period-generation comparison: a report accepts
the original implicit0 or retained even `reopened` generation rather than requiring
today's latest lock generation. Closing/reopening a period must not invalidate
an immutable past posting. The live command/deferred posting verifier is unchanged
and still requires the current open generation. The integrity report wrapper
requires its business to match the caller's already-authorized transaction scope;
only the finance owner can invoke it. It is not a new public posting authority.

Trial-balance12 retains exact account rows/totals, reports actual opening inclusion
and `openingSourcesTie`, and keeps complete/reconciliation flags false. Its strict
client parser validates the complete prior report shape/controls while separately
checking and retaining the new template and coverage. General workspace wiring
for this trial-balance version remains pending; no existing report is silently
relabeled as an opening-aware version.

`20270317180000_opening_receivable_aging.sql` upgrades the existing aging reader
through that controlled kernel. Ordinary row/format1 remain. Format2 explicitly
includes original opening charges with null invoice/number/issue-date and retained
origin/cutover/reference/opened-on fields. Original due date determines aging even
when it precedes cutover. Current customer name supplies the opening display;
ordinary invoice snapshot names remain. Only sources effective by the selected
date are included. Totals cover all open items; detail remains first100 by due
date and ID. Future/absent sources are not fabricated.

The aging UI identifies opening references separately from invoices and labels
actual coverage. Listed CSV adds real opening identity and leaves invoice/issued
cells empty; it retains exact cents and bounded-detail/all-total distinction.
Legacy invoice CSV remains unchanged. Complete source export is separate work.

Executed evidence:

- Seven focused aging/CSV cases pass, including all previous legacy checks and
  opening dates before cutover, exact source metadata and blank invoice cells.
  Full types and affected lint pass.
- Actual Next/Node build onf4a8db9 passes, stable source
  (.local/opening-aging-build/result.json). Later9990a46 changes only explicit
  `.ts` import resolution for direct-Node execution.
- First native `.local/opening-report-context/result.json` onf4a8db9 failed at
  module loading before DB acceptance: aging export imported an extensionless
  runtime contract.9990a46 fixes the real import, without weakening the case.
- Complete native1/1 passes on9990a46
  (.local/opening-report-context-b/result.json), stable source/owned cleanup.
  Includes prior full customer/refund/vendor journey, actual trial12/client parser
  and all controls, oldtrial11 still refuses P27, pre-cutover empty report,
  opening AR18000 then10000 after collection/application, real references/no fake
  invoice, listed CSV, and identical historical balances after a synthetic later
  period lock. That temporary lock is rolled back with all production triggers
  retained; this is not proof of a real owner close workflow.

Remaining: general report workspace admission/versioning, opening-aware journal
and same-date primary ordering/drill-through; customer-funds and other affected
report readers; dated account-control bridges and the rest of required workflows;
descendant/corrective refunds, opening approval/posting/history UI, intraday and
supplier disposition, coherent source/export/recovery adoption and exact release.
Genuine-MFA/rendered phone/desktop/export interactions remain unexecuted. Actual
image/install/provider/off-host/key/phone/owner activation gates remain. No spend,
real data, publication, owner install or production activation occurred.
