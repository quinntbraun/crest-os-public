# Owner-money activity and action choices

The twenty-second held proposal20270510180000_owner_money_history_options.sql adds
four read routines and no tables, columns or financial writes. Proposal21 and all
frozen20-proposal/older catalog and migration bytes remain unchanged. Counts remain
210 business/232 private tables; the enlarged22-proposal routine/permission cohort
still needs explicit normal adoption and expanded recovery/release acceptance.

An authenticated, business-scoped history binds one contribution, obligation or
custody origin to its original posting and subsequent selected-range movements.
It aggregates only that origin's amount within each event, retains actors, recording
times, reasons and evidence, and verifies original postings. Commit/event sequences
provide strict descending pagination independent of regressing wall clocks. Business
dates are displayed separately from recording times. Original, consumed/repaid,
converted and restored records are retained. This is origin activity, not complete
business reconciliation or external authorization.

The command authenticates before and after reading and holds the shared finance
lock. Private integrity-owned helpers require the authenticated business context;
ordinary clients cannot call them or read the underlying tables directly. History
is bounded to50 events per page/1MiB. The client refuses duplicate/unordered events,
incorrect origin amounts, wrong source families, malformed evidence and cursors.
It clears a history whose finance commit sequence differs from the loaded origin,
requiring a fresh directory read rather than mixing financial states.

Dated action options expose only currently eligible, reviewed owner-custody channel
versions, their owner/account references, existing due-owner/contribution mappings
and actual dated accounting-period state. Missing mappings/periods remain missing;
locked periods remain locked. A null date selects the server business date in the
business time zone. These choices do not authorize a payment or financial posting.
The owner-money capability now requires all three public read routines with exact
owners, definer protections and restricted execution; a flag cannot manufacture a
missing or publicly callable routine. Production activation remains prohibited.

The responsive activity view opens from an origin's details, returns focus to its
trigger when closed, and preserves explicit private reload/error states. It displays
partial use and restoration separately, keeps technical references in an optional
disclosure and exports loaded activity with original cents, source/actor references,
commit/event order, evidence fingerprint and exact UTC microsecond timestamps. Local
recording times use a readable time-zone abbreviation. No private drafts or history
are stored in browser storage.

4ecfbb06 full isolated native1/1,exit0,253575.5368ms,session66503. Evidence:
.local/owner-custody-expense-94bc8739-4638-40e9-b417-21d33f1bf8d3/owner-money-activity-proof.json,
owner-money-{contribution,obligation,custody}-history-comparison.json and
owner-money-options-capture.json. Selected synthetic origins have9 contribution,
6 approved-opening obligation and24 custody events. Every projected original/movement
amount, business date, commit/event sequence, actor and recording time matches the
retained source snapshot independently. Restoration/reuse, composite cursor exclusion,
dated eligible channels, default business date, capability closure and wrong-business/
future-date/direct-private-access refusal pass. A separate retained-source comparison
owner-money-options-period-check.json confirms the current-date missing-period result.
The previous full encrypted rehearsal in this journey occurs BEFORE21/22 and must
not be relabeled as expanded22-proposal recovery.

Ten focused cases/two files, types and affected lint pass. UI-only React/client
checks with explicitly mocked responses at390/1440px are retained in
.local/owner-money-activity-visual/ and .local/owner-money-activity-visual.mjs.
Both screenshots were inspected; no overflow, serious-Axe or page errors. Genuine
component/client checks cover repayment/restoration display, source disclosure,
focus return, stale-history clearing, failed-read privacy and downloaded CSV cents/
audit-order headers/exact UTC timestamps. These are presentation proofs, not genuine
HTTP/provider authorization, physical-device or installed-release acceptance.
5be96ca8 adjusts only readable recording-time/actor presentation and CSV audit columns;
the SQL verified by4ecfbb06 is unchanged. Its final UI/types/affected lint pass.

NEXT wire owner repayment/capital-return/funding-correction posting and original-
outcome review, including opaque pending references and verified source selections.
Then complete normal adoption and expanded recovery/release/install gates. All
original broader financial/operational/Calendar/worker/owner-facts/access/recovery
scope remains. completeBooks/completeBackup/realUseReady remain false.
