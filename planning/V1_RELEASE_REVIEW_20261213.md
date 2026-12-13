# V1 engineering review, 13 December 2026

[Owner guide](OWNER_GUIDE.md) · [Product scope](../docs/PRODUCT.md) · [Accounting](../docs/ACCOUNTING.md) · [Tests and release gates](../docs/TESTING.md) · [December 7 baseline](V1_WORKFLOW_RELEASE_MATRIX_20261204.md)

## Decision

The engineering estimate for V1 coding is 100% of the documented P01–P20 scope in the canonical development checkout through registered schema 184. This estimate covers implemented workflows and local test evidence. It is separate from release approval, real-device acceptance and the owner's cutover decision.

**Keep production activation blocked.** These exercises use synthetic records. [Pull request 183](https://github.com/quinntbraun/crest-os-public/pull/183) contains public source for review. No deployment, mailbox or Google consent, paid service, real import, posted Crest opening or migration of a live business is part of these checks.

This records implementation and local checks. It does not replace the approved rules, make business elections, certify live infrastructure or change historical evidence. Preserve the old books and operating system through acceptance. A local installation rehearsal cannot qualify a different image or the open pull request.

## Coverage

The last column points to repeatable examples under `tests/integration` unless otherwise marked. These are entry points for review. The results below specify which checks actually ran.

| Product area | What the owner can do | Representative checks |
|---|---|---|
| P01 Access | Use MFA, check sessions, revoke a device or sign out everywhere. The operator has a controlled setup and account recovery path. | `owner-access180`, `owner-devices180`, `owner-preferences180`, `hosted-install176-execution` |
| P02 Leads | Capture an inquiry, review likely matches, record next contact, respect exclusions, convert once and keep the source relationship. | `lead-match-review-browser`, `lead-conversion-http-browser`, `outreach180` |
| P03 Customers | Search, maintain addresses, reassign vehicles without rewriting old jobs and retrieve original billed vehicles and account activity. | `current-customer-import176-browser`, `relationship180`, `owner-statement180` |
| P04–P05 Commercial work | Price multi-vehicle scope, record travel choices, preserve versions, accept a specific offer and amend an agreement. | `owner-travel180`, `quote-amendment-acceptance-product-browser` |
| P06 Schedule | Start from the accepted scope, review overlapping reservations, use day, week, month and custom views, and preserve the prior commitment until a change is confirmed. | `confirmed-bookings-product-browser`, `booking-conflict-review-product-browser`, `mobile-workspace178` |
| P07–P10 Field work | Handle travel, interruptions, custody, service photos, completion, follow-up outcomes and maintenance. Keep explicit evidence of each step. | `live-field180`, `field-service180`, `service-photos180`, `mobile-trip-interruption`, `outreach180` |
| P11 Billing | Issue from agreed work, allocate receipts, distinguish tips and held funds and trace incoming money to its funded amounts. | `clearing177`, `owner-inflows177`, `physical-money182` |
| P12 Corrections | Track refunds, failed collections, recredits, check custody and original pre-cutover evidence. Stage statement files, compare prior identities and review allocations before reconciliation. | `settlement-close183`, `statement-csv184`, `reviewed-closing181` |
| P13 Purchasing | Record receipts, purchase and supplier payments, separate business and personal portions, review capital costs, recognition and debt or tax settlements. | `finance-expense-posting-browser`, `owner-expense182`, `reviewed-books181` |
| P14 Mileage | Preserve travel decisions and trip evidence, distinguish estimates and actuals and review supporting travel. | `mileage-evidence`, `support-trip-commands`, `owner-travel180` |
| P15 Books | Maintain mapped accounts, approved openings, owner controls, double-entry history, reports, period review, locking and controlled reopening. | `reviewed-books181`, `reviewed-closing181`, `tests/performance/period-sources183` |
| P16 Analysis | Use business-date periods and source drill-through for service, receipts, costs, jobs, lead conversion, travel and customer activity. Missing allocations stay visible. | `owner-activity177`, `tests/support/owner-activity177-browser` |
| P17 Portability | Preview contacts and historical activity. Download protected CSV, workbooks, report PDFs and original batches. Reconcile numbered volumes, restore PostgreSQL and prepare an accountant package. | `statement-csv184`, `operational-recovery178`, `tests/support/neutral-volume-roundtrip` |
| P18–P19 Devices | Use the touch workspace, installable manifest, direct tool search, responsive lists, keyboard navigation, accessible forms and recoverable save references. | `mobile-workspace178`, `owner-records180-browser`, `tests/performance/mobile-pilot` |
| P20 Calendar | Preview fields, opt in to a separate outbound calendar, track the latest confirmed sync, handle external changes, disconnect and recover safely. | `google-calendar-worker-journey`, `google-calendar-outbox`, `google-calendar-disconnect` |

## Engineering choices

1. Preserve the registered history. Each database change has a forward migration, a checked prefix and release identity. Editing old posted data or replacing a historical checksum is outside this procedure.
2. Keep the same session and tenant checks for narrow workspaces. The account register, reporting reader and transaction clients use one bounded transport. Capability headers are read on context requests. The expense register loads a posting editor only for a selected expense. Accounting loads the selected area on demand. The chart can open without downloading statement, owner, transfer and monthly review tools. A file mapped in Setup stays in memory across tabs. A different business, session binding or recovery epoch unmounts the panel. An interrupted chart edit stores only a validated reference, never the account name or reason.
3. Use immutable source evidence. For mapped statements the file, provider, column positions, sign and date convention, normalized values, duplicate decisions and prior links identify a reviewed import. The server verifies the comparison under lock. Unknown saves keep their original operation identity. No posting is a side effect of importing a file. See [the statement mapping decision](STATEMENT_CSV184.md).
4. Use versioned evidence for [book entries](REVIEWED_BOOKS181.md), [cash and checks](PHYSICAL_MONEY182.md) and [earlier payments](LEGACY_SETTLEMENTS183.md). Keep original payment, refund, account and closing evidence available through corrections, restore and portable export.
5. Keep the install command, release compatibility, source inventory, backup, re-import and [accountant package](ACCOUNTANT_HANDOFF180.md) on the same edition. Check catalog definitions after a true dump and restore, including access grants. No live receipt is inferred from a synthetic successful run.

### Field work and mileage

The mileage download control reads the finance context directly. The completed-work panel and the accounting client use a single invoice-preparation reader. It still requires the capability, the session binding, a valid job and a response for that business and job. The field screens can now open without importing the accounting command catalog.

Two isolated Vite builds used the same production settings, minification and per-entry gzip. The mileage entry went from 288,583 to 77,675 bytes and the field work entry from 320,483 to 102,826 bytes. These figures measure the two entry bundles. Use the full production build and mobile pilot to assess actual route loads and interaction time.

Both cases in `tests/unit/field-finance-imports.test.ts` failed before the change on importing the accounting client and passed after it. The finance transport test covers absent permission, invalid job identity, the session binding, unfinished work, completed amounts and responses for the wrong business or job.

A production webpack comparison also measured the gzip size of the route-specific client chunks. Work went from 376,817 to 166,569 bytes and mileage from 342,738 to 137,487 bytes. This comparison excludes the common framework, deferred requests and server execution.

### Accounting and interrupted saves

Nine accounting screens now import their own commands from the same clients exposed to the rest of the application. This keeps the common authorization and response checks and lets the browser skip unrelated commands. In isolated minified Vite builds the gzip sizes of the nine entries ranged from 230,888–247,130 bytes before the change and 14,486–58,330 bytes afterward. All nine import checks detected the old dependency and passed on the separated clients.

An interrupted financial save must leave enough information to look up its outcome without retaining draft text. The original code could write an invalid reference and reject it only on readback. The shared storage helper validates the serialized reference, including its business, session binding and recovery epoch, before reserving an empty slot. A pause or restore prevents new reservations while leaving the original available for review. An unrecognized entry blocks replacement. Receipt locations cannot supply additional fields. Existing keys and record formats are unchanged.

`tests/unit/finance-pending-reference.test.ts` exercises 19 operations. The regression cases exposed seven paths that wrote extra fields before rejection and three credit or refund readers that accepted duplicate keys. The tests also cover malformed authority, valid recovery, loss of write access, invalid storage responses and attempts to replace an existing reference.

### Mileage report availability

The scheduling workspace advertises the existing finance service using the same authenticated response header as Settings. This is a discovery hint only. A mileage screen without the service can still show its saved history and offer the loaded CSV and JSON archive. If the service exists, PDF discovery checks the finance context and the file handoff independently checks current authority.

A WebKit trace on a mileage-only installation showed a new session check followed by a failed finance context request when saved history appeared. The finance lookup finished during inspection of an existing correction. Holding its request until inspection began reproduced the failure. The browser test still requires no request during inspection and unchanged mileage evidence. It now also checks that this installation makes no finance context request. The completed-job exercise checks the positive case for an installation with finance.

The scheduling client now maps all 27 workspace headers in one table. The tests check each header in isolation and cover unsupported values, body flags and unrelated headers. The 26 earlier header mappings were checked against the previous implementation.

### Fee review contrast

On the 390 px fee review, the descriptions below “Bank & provider fees” and “Fees you paid” used `#65756c` on the workspace background `#f6f6f4`. Their contrast fell just below the 4.5 to 1 requirement. The shared fee and transfer styles now use the workspace’s secondary text color for those descriptions, status messages and amount notes. The standard theme gives about 6.16 to 1 against the same background.

The existing registered fee journeys check the whole page at 390 and 1,440 px, then save a reviewed fee and confirm it in the fee history. A violation now reports the viewport, affected selectors and reason so a failed check can be reproduced directly.

### Browser test isolation

The large contact review keeps the findings heading mounted during page changes. In a WebKit exercise with 100,000 generated contacts and 5.7 seconds of added response delay, the original focus assertion ran while the first 50 rows were still visible and the control was busy. The revised test waits for the next records within the review request window, then checks heading focus. It also checks the return to the first page. The same delayed exercise passed without changing the application or the keyboard requirement.

On Windows, the real owner and original-download suites together produced intermittent access and export verification failures. More than 12,000 loopback connections were in TIME_WAIT during the overlap. The socket count alone does not establish a cause. With the same source, each suite passed separately on Chromium and WebKit, including all six original-download checks for versions 140 through 142. Run these suites serially on this host. Preserve the failed attempts and never replay a financial command to turn an uncertain response into a pass.

## Local evidence

- Public-content, canonical-document, dependency and migration checks passed. TypeScript and lint passed. The complete unit suite passed 13,569 tests in 952 files. The production web build used the same registered history as the local application.
- The database recovery suite passed 281 tests with 22 platform-specific skips on Windows. A pinned Linux run covered those cases and two shared controls, passing 24 tests. A separate object-restore suite passed 23 tests. These checks exercise generated records in controlled environments.
- The 24 registered Calendar tests passed using a synthetic provider, including disconnect, ownership, transaction boundaries and replay after restore. No Google account was connected.
- The seven owner access cases covered commissioning, suspension, account recovery and rejection of the old password and old sessions. The package audit reported zero advisories at the time of this check. The publication, document, migration and dependency checks also passed against the isolated source snapshot with the canonical baseline available for comparison.
- The HTTP export test passed for the full 184 registry and historical 180, 176 and 170 cases. The current case used MFA, session-scoped storage access, quota contention, original file retrieval, verified downloads, expiry, deletion through the test provider and refusal after revocation. The volume reader checked all five new source files added after 180, including both statement tables. The manual statement form also passed interrupted-save and matching tests on both browser engines.
- The application and file-worker restore ran with fresh encrypted software and with a signed reference to retained software. Both paths compared the registered database, financial controls, originals and compiled identities. A prior test transport failure produced a review-required outcome. A new isolated run used its own evidence. An uncertain write must never be retried as if nothing happened.
- Schema 184 adds `20270604190000_statement_csv.sql` with SHA-256 `427c0ae7c84eaf7e23f1e23cc768b3e249100b17cd1b996b673c2ec40a3fbc8a`. The migration registry is `c86447a92789fbc026ce62aa9a88b08690ba686fb143d09732b47e097e7f7063`. The PostgreSQL 17 fixture checked 2,328 routines, 22,613 schema objects and 268 recovery sources. The portable set has 246 core and 12 supplemental tables.
- `npm run test:owner-workflows` passed 54 checks including real PostgreSQL transactions, access denials, repeated requests, changed evidence, ledger tie-outs and native or portable recovery. `npm run test:security-db` passed 8 schema checks in an isolated test checkout. The retained installation test installed one empty synthetic database, verified the applied history and independently reconciled the result. It did not grant retry or live installation authority.
- The combined Chromium and WebKit run passed 15 checks with no skips. It covered MFA, registration, search, export, field photos, messaging, lost device sign-out, recovery status, earlier payments and CSV staging. The later accounting split also passed both account editor and recovery journeys and the expanded statement tests. The latter enter Setup directly, verify inactive tools are absent, then switch through accounts, unclassified money, transfers and reports and back to the original draft.
- Two mobile browser engines verified the CSV journey over HTTPS with real test MFA, including a lost response, reloading the original receipt, rejecting another use of a closed reference and comparing equal amounts. The statement remained separate from the journal. A separate full expense posting and recovery journey passed in Chromium and WebKit with the income statement and supplier features enabled.
- The 183 month-end fixture posted 10,003 fictional purchases. The preview took 996 ms and the full proof took 8,468 ms. Changing one cent failed verification. This is the dedicated large-period case, independent of the ordinary interaction budget.

### Repeat the checks

Use an isolated test checkout with the pinned database, recovery and browser tools from [TESTING](../docs/TESTING.md). Keep the real configuration, credentials, original files and owner data out of this run. Build the production bundle before testing it. The browser fixture needs a trusted test origin, the pinned authentication container and the restricted photo worker.

| Check | Entry point |
|---|---|
| Repository, lint, types, units and build | `npm run check` |
| Business writes and access | `npm run test:security-db`, `npm run test:owner-workflows`, `npm run test:google-calendar-registered` |
| Phone and desktop | `npm run test:owner-browser`, `npm run test:earlier-payments-browser`, `npm run test:statement-files-browser` |
| Workspaces and protection | `node --conditions=react-server --test --test-concurrency=1 tests/integration/mobile-workspace178.test.mjs tests/integration/operational-recovery178.test.mjs` |
| Database and file recovery | `npm run test:recovery-db`, `npm run test:object-recovery`, plus the packaged application and shared software jobs in the release workflow |
| Large periods and ordinary interactions | `npm run test:period-sources` and `node --conditions=react-server --test tests/performance/mobile-pilot.test.mjs` |

To repeat current export delivery, use the pinned native storage test environment with `CREST_TEST_REGISTERED_VOLUME_EXPORT`, `CREST_TEST_SESSION_EXPORT_STORE`, `CREST_TEST_NATIVE_STORAGE`, `CREST_TEST_NATIVE_QUOTA` and `CREST_TEST_NATIVE_CLEANUP` set to `1` for the test process. Run `node --conditions=react-server --test --test-concurrency=1 tests/integration/current-business-export170-http.test.mjs`. The historical filename is shared across supported editions.

The publication check now includes pending source files. The owner backup screen uses `/settings/backup-status` so that the protected directory name for real backup artifacts stays reserved. Run the privacy and secret review separately before publishing anything.

## Performance and recovery evidence

The lab uses Chromium with a phone viewport, touch input, 4 Mbps down, 1 Mbps up, 150 ms round trip and fourfold CPU slowdown. It measures visible progress and verified completion separately, including cold and warm navigations, saves, a desktop edit, a source export read and a backup read. The acceptance measure is confirmed result or truthful progress within 3 seconds at the 95th percentile. It also checks committed save latency for regressions. These are local observations, without a physical phone or a hosted service.

### Final schema 184 run

All 200 operations passed on the production build with 1,001 fictional customers, 5,000 jobs, 100,000 journal lines and 10,000 attachment records on PostgreSQL 17.11. The 390 × 844 touch profile used a device scale factor of two and the Indianapolis time zone. The two-second reading interval was outside each operation timer. The run covered Home, Schedule, Customers, Vehicles, Leads and Quotes.

| Operation | Count | Visible response at p95 | Verified outcome at p95 |
|---|---:|---:|---:|
| Cold navigation | 78 | 736 ms | 3,542 ms |
| Warm navigation | 72 | 574 ms | 2,455 ms |
| Save | 50 | 695 ms | 956 ms |
| Overall | 200 | 699 ms | 3,480 ms |

Every flow met the visible response target. Some cold page loads took longer than three seconds to finish. The server acknowledged committed saves in 935 ms at p95. During part of the test, a concurrent export read streamed 1,008,141 records from 246 tables in 43.98 seconds, a database dump took 16.49 seconds and a desktop edit verified in 5.75 seconds. These reads supplied competing load. The recovery evidence comes from the independent trials below.

### Previous capacity runs

| Earlier lab case | Ordinary operations | 95th percentile visible response | Verified outcome | Save acknowledgement |
|---|---:|---:|---:|---:|
| 1,006 customers, 5,000 jobs | 200 | 664 ms | 3,256 ms | 879 ms |
| 10,032 customers, 50,000 jobs | 200 | 718 ms | 3,348 ms | 1,025 ms |

Both previous trials used 100,000 journal lines and 10,000 attachment records. No measured operation failed. Cold completion at the 95th percentile was 3,297 and 3,687 ms, respectively. Warm completion was 2,673 and 2,816 ms. Earlier concurrent export reads used the then-current inventory. The current harness uses the registered inventory count instead of pinning an older number.

A same-edition comparison of production webpack client manifests counted route-specific application JavaScript, compressed one chunk at a time with gzip and rounded to KiB. The initial Expenses modules fell from 336 to 91 KiB, Reports from 299 to 80 KiB and Accounting from 502 to 94 KiB. These numbers exclude framework, network and subsequent on-demand work.

The independent capacity trials answer different questions.

- **Database.** The schema 184 growth fixture included one million balanced journal lines. An encrypted dump in 19 parts restored on a fresh PostgreSQL cluster. The comparison covered 9,515,446 rows and the 28,000-object inventory in 1,009 seconds at 612 MiB observed peak. This exercise did not verify the external object bytes.
- **Original bytes.** A separate generated-data trial encrypted, recovered and verified 100,373,018,000 original bytes and 414,965,398 preview bytes across 28,000 objects. Two key generations and six negative cases were exercised. No remote retention service or live offline key was verified.
- **Portability.** The 180 capacity export covered 9,514,453 records, 241 core plus 12 supplemental tables, 356 workbooks and 1,094 declared reference checks. A separate import into neutral PostgreSQL verified 1,000,000 journal lines and 5,000,000,000 cents on each side. A one-cent imbalance rolled back. The accountant package verifier checked 1,966 files. Later editions used smaller, populated change-specific fixtures for the additional sources.

## What remains before using Crest data

1. Review and freeze the intended source, verify all required hosted jobs on that exact revision, and verify application, worker, migration and release digests. At 09:37 UTC on December 13, the open [pull request 182](https://github.com/quinntbraun/crest-os-public/pull/182) still pointed to `cfca11c87ca7ee9c2802d9ed92e71506d918481d`, a different revision. Phase 1 verification and Quote commercial browser feedback failed on that revision. Owner expense and focused recovery passed. Local tests cannot change those hosted results.
2. Qualify the private HTTPS deployment, isolated file worker, primary original storage and independently retained recovery service within an authorized budget. Provision the outside alert receiver and verify successful restores with the actual offline key, object versions, software and database under the required retention and failure conditions. Keep `productionActivation` blocked until the applicable release controls are satisfied.
3. Verify owner identity and access, service arrangements, evidence policies, tax rules, mappings, opening balances and cutover with the appropriate records. Do not infer a tax or accounting choice. Check rollback and escalation procedures with the operator.
4. On the actual phone and desktop, exercise installation, MFA, camera and gallery files, directions, message handoff, rotation, backgrounding and connection loss before and after save. Use the approved synthetic Google acceptance account if Calendar is enabled. No personal calendar data or invitation is needed for this test.
5. Once authorized and after verifying security and recovery, use the staged pilot in PRODUCT §7. Reconcile the first customers to source records before expanding to the rest. No real customers have been imported. Verify reload, export, repeat-import behavior, booking and each financial total before handover.
