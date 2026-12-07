# Protected revenue and expense CSVs — December 7, 2026

The existing income statement now offers separate Revenue CSV and Expenses CSV actions when protected report downloads are available. Both select the same loaded posted snapshot as the income/PDF views. Revenue retains discounts, returns, tips and other classified income; expenses present cost as positive and cost credits as negative, retaining original debit/credit and income-contribution cents alongside that presentation. Account IDs, archived status, period, timezone, snapshot, basis and incomplete-books warnings remain explicit. No new dependency, migration, accounting rule or permission.

The existing ReportCsvDownload seals exact bytes, verifies fresh business authority and a committed audit handoff before creating a browser download. Denied, malformed and failed authorization creates no file. Privacy suspension/unmount cancellation and spreadsheet-safe bigint/text serialization are reused.

## Executed qualification

- 17 focused serialization/reconciliation cases pass, covering contra-revenue, expense credits, archived identities, exact amounts beyond JavaScript safe integers, Unicode/formula text, empty selected scope and immutable inputs.
- Full final unit gate: 12,840 tests in 891 files, 40.34 seconds. Full lint, production app/server build and subsequent types pass; later fixture additions also pass focused lint and the retained CI-group checks. Actionlint passes for the added required acceptance step.
- Genuine password/TOTP, HTTPS, PostgreSQL and both actual browser engines: final complete capture repeat passes 2/2, no skips, 370,698.9579 ms. Chromium 196,500.317 ms; WebKit 172,494.5774 ms. The preceding fully populated repeat also passes 342,536.9584 ms.
- The optional expanded fixture reuses genuine completed-job invoice issue and ordinary expense commands. An independently read CSV reconciles every selected account, source debit/credit/contribution and displayed amount to the exact one response loaded by the screen: revenue 25,000 cents, expense 789 cents, net income 24,211 cents. Independent PDF decoding retains $250.00 and $7.89. Each engine verifies all original reports plus the added populated reports: eight PDFs, ten CSVs and 18 matching actor/business/source/hash/size audit entries. Existing owner-finance/original-result/source-export assertions remain.
- Loaded-font, no-overflow and 44-pixel new-action checks pass at 360/390/768/1440; Axe has zero violations. Valid full-page captures cover all four widths. Single scoped detector result: zero findings. Independent finish review disposition: **ship**, limited to the secondary-download extension and supplied synthetic harness captures. Existing DESIGN files are preserved.

Private logs: `.local/income-detail-csv-browser-r4.log`, `-r5.log`, `.local/income-detail-full-unit-final.log`, `.local/income-detail-build-r1.log`, `.local/income-detail-types-r1.log`. Final Chromium captures: `.local/posted-finance-live/case-LfaFXE/income-*-full.png`. Final per-engine results: `.local/owner-money-http157-e01376e4-646a-4cd2-94e0-48c7f0f46dec/result.json` and `.local/owner-money-http157-74e4ece6-7ec4-4c08-bfe8-2f2f30d9d387/result.json`.

Earlier empty-scope runs were valid empty-report checks, not evidence of nonzero totals. The first populated run verified the reports but exhausted the ordinary request window before the existing owner receipt phase. Both failures and the exact 429 diagnostic remain retained. The fixture now waits for real admission expiry between those phases using the existing bounded helper; no session row, request limit, application behavior, assertion or test deadline was relaxed. The initial YAML indentation error in the new step was corrected and actionlint rerun successfully.

## Remaining gates

The new complete populated scenario is required in the accounting CI partition and needs its own exact-source hosted acceptance. This is not business-wide mileage/history completion, full P16/P17 acceptance, physical-phone acceptance, a registered database upgrade, complete operational backup or production launch. Full V1 remains incomplete; real customers imported 0/160; new spend $0.
