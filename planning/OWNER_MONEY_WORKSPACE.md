# Owner-money workspace

The held twenty-first proposal,20270510170000_owner_money_workspace.sql, adds three
read routines and no tables, columns or financial writes. An authenticated directory
shows contributions, unpaid owner obligations and business custody origins separately.
It includes each original account/source/date/amount and current available slices,
including approved opening obligations and amounts restored and reused through linked
corrections. Original and exhausted records remain visible. Pages contain at most50
origins; exact ranges and response size have explicit bounds rather than truncation.

The command authenticates before and after reading, holds the shared finance lock,
sets the authenticated business context and calls private integrity-owned projections.
Direct private/table access and public execution remain unavailable. The projection
checks existing custody/contribution/obligation rules and each included original posting.
It replays dated consumption/restoration chronologically; a simple union of previously
consumed ranges would incorrectly make reused money available again.

Balances are the dated recorded journal controls for3100,2350 and owner custody. These
are Crest's financial records, not personal account balances or complete reconciliation.
The explicit completeBooks:false boundary remains. A null requested date selects the
server business date in the business time zone. Future dates refuse. A finance commit
sequence accompanies each page; the client refuses to append a page after another
financial entry changes that sequence, requiring a fresh read instead of mixing values.

The Reports section's Owner money component provides three filters, a date control,
expandable origin details, exact-cent USD amounts and an export of loaded records only.
It clears records on hidden-page, pagehide, restored-page and denied/failed-read paths,
aborts old requests and keeps the error/reload state accessible. Responsive controls,
visible disclosure affordance and reduced-motion support follow the current workspace.

HTTP/client/capability wiring is implemented. The ownerMoney flag defaults off and
cannot activate this held feature in production; normal schema/profile/permission
adoption and exact-source release acceptance remain required. The current20-proposal
catalog and all previous pins remain unchanged. Their successful encrypted rehearsal
in the same native run occurs BEFORE proposal21 and must not be relabeled as complete
21-proposal encrypted recovery. Business/private source counts remain210/232.

a50de8f6 native1/1,exit0,239850.9321ms,session6927. Evidence:
.local/owner-custody-expense-10153432-8ed8-452a-bd28-a96d4abeb4eb/owner-money-workspace-proof.json.
The actual authenticated SQL/application adapter matches all supplied current funding
origins and custody totals against the independent opening-aware source-capacity proof.
Before-opening reads are empty; cursor filtering, wrong-business/future-date refusal
and lack of direct table/private execution pass. Five focused parser cases, full types
and affected lint pass. The first a55d03d2 native run failed42703 at the new directory:
account names belong to account_versions, not immutable accounts. The corrected reader
uses the latest named version without excluding archived accounts. Earlier failure is
retained at .local/owner-custody-expense-fa4cb794-20b9-4b08-9e5c-6a9c67230f4b/.

UI-only actual React/client presentation checks use explicitly mocked responses at390
and1440px in .local/owner-money-visual-refined/. Both widths pass overflow/serious-Axe/
page-error checks, load/filter/expand behavior and private clearing after failed reads.
Both screenshots were inspected. Initial global button-width inheritance was corrected;
an initial contrast observation sampled the opening animation before it settled. The
final check awaits actual animation completion and fonts. These presentation checks do
not prove genuine HTTP/provider authorization, physical iPhone use or production access.

Remaining: authenticated detailed activity history, repayment/capital-return/correction
forms and original-outcome review, any required channel/mapping options, explicit normal
adoption and current expanded recovery/release/install acceptance. All original broader
V1 scope remains; real-use activation is not authorized by this development evidence.
