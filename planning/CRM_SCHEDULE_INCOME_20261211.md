# CRM, scheduling and recorded income · December 11, 2026

Local changes against `6ad88238ee513c305205dbbc52063a1bf0eefc8d` on `codex/crest-backup-alert-delivery`. The work covers part of P02, P06, P15–P17 and P19. It uses synthetic data. No grants, migrations, posting rules, external messages, deployments or customer imports changed.

## What the owner can check

1. Open the income statement in the report library. Pick Today, Week to date, Month to date or Year to date, or enter custom dates. The report uses the business time zone. Weeks start on Monday. Posted report shortcuts stop at the current business date, inclusive, because future accounting cutoffs are refused.
2. Read the coverage notice and the date of the check. Net service revenue combines gross sales with signed discounts and returns. Net tips, other income and other revenue reductions remain separate. Revenue and other income less recorded expenses equals recorded-book net income.
3. Open Account details and select a category. Filter and page through the already loaded accounts. Their contribution, debits and credits stay visible together at phone width. Each page has at most 25 accounts.
4. On ledgers with opening-report access, select Check postings to see dated journal entries and their source IDs. Each subsequent journal page requires an explicit action. Matching requires the final page and agreement on **both** debit and credit totals. An equal net amount alone is insufficient.
5. The statement, revenue and expense downloads use the same checked account totals as the screen. The source observation, scope, incomplete coverage and existing download authorization remain in force. The account filter only changes the on-screen detail list.

A posted amount describes the selected books. Unclassified activity, missing costs, incomplete openings or missing reconciliation can limit its usefulness. The report does not establish job profitability or confirm bank reconciliation.

## Implementation decisions

- **Scheduling.** Group non-cancelled intervals by operator. Sort a copy by exact UTC start and retain the visit ending latest. When the current start precedes that end, both jobs overlap. Any other active interval already overlapped the latest-ending interval when the later of those two began. Equal endpoints are separate. This finds the affected IDs in O(n log n) worst-case comparison work without constructing overlap pairs. Booking and travel enforcement stays on the command path.
- **Date handling.** Group the agenda by the business day and display the saved zone on each visit. Reuse formatters within that agenda and validate a zone only once per bounded reader page, including pending changes. An exact midnight end is exclusive. One microsecond after midnight counts on the next day. Derived groups and marks can be recomputed from their inputs. [React memoization](https://react.dev/reference/react/useMemo) is only a render optimization. [Date range formatting](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/formatRange) still uses the saved zone.
- **Leads.** Validate each selected source once, then consume every expected link ID once. Preserve the parent, actor, operation, versions, source and selected target checks. Reject swapped, extra, missing and duplicate links. An existing target may be shared if the recorded mapping allows it. The sorted output remains immutable.
- **Statements.** Group verified account rows once. Use integer cents throughout and refuse inconsistent net totals. The finance context lacks the business clock. A first shortcut uses an authorized trial balance to obtain the zone and server time. A loaded statement supplies the zone for subsequent shortcuts. The returned observation always checks the requested preset dates. If they differ, discard the figures and present the corrected dates for review. Custom dates avoid the clock lookup.
- **Postings.** A fresh account journal read has its own observation time. Pin subsequent pages to its source hash. Verify account, business, dates, zone, cursor, duplicate line IDs and running balances across pages. Omit earlier and opening entries from period totals. A changed source or disagreement invalidates the comparison. Closing or hiding the statement aborts active work and clears results. The existing journal reader starts with historical entries through the selected end date. It can take several pages to reach recent activity. A bounded server-side start date would improve this on large accounts.

## Measured local performance

Windows, Node 24.22.0, synthetic records. Timings vary with local load. The first four rows use medians of 11 timed calls after warm-up, with fixture construction outside the sample. The parser test measures the per-page calls over 1,000 ordered pages. The React case measures [static rendering](https://react.dev/reference/react-dom/server/renderToStaticMarkup), excluding network and browser painting.

| Workload | Before | After |
| --- | ---: | ---: |
| 2,000 overlapping visits, identical operator | 39.443 ms | 2.365 ms |
| 400 selected vehicles in one lead conversion | 133.691 ms | 0.947 ms |
| 1,000 independent conversions and links | 21.586 ms | 8.588 ms |
| Static 50-visit agenda | 35.816 ms | 10.003 ms |
| Parse 50,000 jobs linked to 10,000 customers | 2,323.26 ms | 197.76 ms |
| Parse one 50-job page, p95 | 3.512 ms | 0.302 ms |

The time-zone regression fixture first showed 20 validator constructions for 10 appointments and 10 proposals using two zones. It now requires exactly two. An independent pairwise implementation checks the overlap algorithm on 50 sets of 50 visits. The capacity case verifies five visits per customer, cursor ordering and rejection of a replayed page.

To check sensitivity to load, a second comparison alternated the original reader from the base commit and the working reader with the same fixture while browser tests ran. Median aggregate parsing times across three processes per version were 5,817.05 ms and 603.43 ms respectively. This supports a substantial reduction in parsing work. It is not a latency guarantee.

### Isolated database investigation

After applying the 176 migrations in disposable PostgreSQL 17, a separate local diagnostic copied the indexes and query columns of five relations into temporary tables. The data comprised 10,000 customers, 50,000 jobs, five operators and 1,000 days. The SELECT from `read_confirmed_jobs` targeted those temporary tables. Each sample included the local query, JSON transport and production page parser. This isolates read cost and excludes the authorization wrapper, row policies, full record widths and hosted latency. All synthetic rows and trial indexes were discarded.

For a 31-day window in the middle of the dataset, the plan scanned all 50,000 jobs and 50,000 appointments and found 1,550 appointments. A temporary business/start/job B-tree did not improve that plan. In a separate paired comparison, a temporary GiST range index and overlap predicate reduced the median from 17.86 to 15.96 ms for the month and 7.32 to 3.71 ms for the last day. The empty, first-day, month and last-day result pages matched exactly. The month still scanned the full jobs relation. These measurements do not justify a production migration on their own.

P19 still needs a declared mid-range physical phone, throttled network and measured navigation/save feedback at p95. The full capacity and recovery workload also remains open.

## Verification and handoff

Run in the repository test environment with its pinned tools and **disposable** PostgreSQL clusters only. Set `CREST_ENV=test`. The scale timings are diagnostics, never fixed pass thresholds.

~~~powershell
$env:CREST_MEASURE_OPERATIONS='1'
npm.cmd test -- tests/unit/operations-scale.test.ts --maxWorkers=1 --testTimeout=40000 --silent=false
node --test tests/integration/operations-read-capacity.test.mjs
npm.cmd test -- --maxWorkers=5 --reporter=dot
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
node --conditions=react-server --test --test-concurrency=1 tests/integration/lead-conversion.test.mjs
node --test --test-concurrency=1 tests/integration/confirmed-bookings-product-browser.test.mjs
node --conditions=react-server --test --test-concurrency=1 tests/integration/income-detail-csv-browser.test.mjs
$env:CREST_TEST_RESOLUTION176_HTTP='1'
$env:CREST_TEST_REPORTS176_HTTP='1'
$env:CREST_TEST_COMPLETE_JOURNAL176_HTTP='1'
node --conditions=react-server --test --test-concurrency=1 tests/integration/unclassified174-http-auth.test.mjs
~~~

The full local suite passed 13,253 tests across 920 files. Type checking, lint, the production app/server build and all 23 native lead-conversion cases passed. The migration registry verified 176 migrations. The canonical and dependency checks passed. The dependency audit reported zero known vulnerabilities at check time.

All eight schedule browser journeys passed on the earlier build. Repeated fixture restarts in that process logged Next.js `AwaiterOnce` errors. Rebuilding after the reader change and running the populated planner in a separate process per engine passed in both WebKit and Chromium without those errors. The repeated-server diagnostic remains open.

The extended income workflow reached the ordinary 120-request session limit before the receivables download. The test now waits for real rolling-window capacity. A separate Chromium run lost access to the original ZIP response after saving. The test now captures the original bytes before clicking Save ZIP and compares those bytes and their SHA-256 with the saved download. Neither test adjustment changes application policy, skips a download or retries a save.

The final paired Chromium and WebKit run passed both populated income workflows, including a synthetic $250.00 service amount, $7.89 expense, $242.11 net, the expense source ID and protected CSV/PDF downloads. The final WebKit run took 283 seconds of its 300-second allowance. The test has little timing margin under load.

The browser and HTTP fixture on migration 176 passed with genuine local MFA and HTTPS. One intervening WebKit run timed out before an income request was observed. A fresh run of the same test passed both engines with no horizontal overflow or automated accessibility violations. It checked 110 and 116 journal lines respectively, verified reads did not create postings and recovered a lost committed response without duplicating the withdrawal.

## Remaining work

- The [V1 workflow matrix](V1_WORKFLOW_RELEASE_MATRIX_20261204.md) describes the full release scope. The later [installer acceptance](HOSTED_RELEASE176_ACCEPTANCE_20261211.md) supersedes older installer evidence. These local source changes need their own review and exact-source qualification.
- Separate draft PR 182 at `cfca11c8` does not contain this work. In [its quote-amendment CI job](https://github.com/quinntbraun/crest-os-public/actions/runs/48922204528/job/150463894081), Chromium stopped during synthetic provider migration before exercising the workflow. The logged reason was unclassified. WebKit passed. That release gate remains separate from these local checks.
- A local inventory found 1,635 TypeScript and TSX files in `src`, including 178 with at least one line over 1,000 characters. The finance HTTP handler and client are the largest files. Prioritize separate report readers, posting commands and capability checks behind their existing interfaces. Preserve fail-closed version selection and test the route, database and exported bytes before moving another operation.
- Scheduling-first use still depends on an accepted build, complete retained backups, verified catalog and alerts, independent recovery, hosting and originals, restricted installation, owner access and actual phone acceptance. Import and reconcile approved customer records only after those gates.
- Full V1 also needs the remaining debt and tax settlements, incoming-money lineage, operational metrics and source filters, business-wide exports including mileage and workbooks, cutover facts and complete capacity tests. Google Calendar activation remains opt-in. No financial or calendar activation occurred.
