# Accountant package from an owner export

This is a local reporting tool for ACCOUNTING §18 and EXPORTS_AND_BACKUPS §§2–3. It has no account, provider or database login, sends no files and makes no postings. Use it on a private computer with encrypted local storage. Use synthetic records until the separate release, recovery and accounting gates pass.

## Owner workflow

1. Sign in recently. In **Data exports**, request the complete business records. Open a ready package and keep the manifest SHA-256 separately. Save `source_manifest.json` and every numbered records ZIP together. Save the original ZIP batches in a different folder. Use the on-device comparison before an export expires. Do not combine generations.
2. Under **Prepare an accountant package**, select effective start and end dates. You can choose a later cutoff for balances. The cutoff must be on or before the business day captured in this export. Use **Copy build command** to copy only the local instruction. The generated folder names are relative to the installed tools directory, in its private sibling folder. Paths can be changed in the command. Use a **new** output directory for every run.
3. In the qualified Crest OS tools checkout with locked dependencies installed, use the checked Node runtime and npm. The command takes the records folder, separately saved records fingerprint, new destination, start date, end date and balance cutoff in that order.

```text
npm run reports:handoff -- build ../crest-private/records <64-hex-manifest-sha256> ../crest-private/accountant-2026-09-30 2026-07-01 2026-09-30 2026-09-30 --originals ../crest-private/originals
```

4. Keep the printed **new** handoff SHA-256 separately. Verify the copy against this value after moving it. Leave the sealed directory unchanged. Store any working copies elsewhere.

```text
npm run reports:handoff -- verify ../crest-private/accountant-2026-09-30 <64-hex-handoff-sha256>
```

5. Read `statements.pdf`, `README.txt`, Coverage and Controls. Check unbilled completed scope, missing receipts, unresolved money, classification, cutover, locked months, invalidations and actual reconciliation evidence. Review the recipient and every included record before deciding what to share. No release to another person is automatic. Qualified advice is still required for actual tax, asset, opening and filing decisions.
6. If documents are intentionally excluded, replace the final flag and folder with `--records-only`. The resulting copy discloses the omission. Reservations, missing documentation and verified originals have different states. Service and custody photos stay out of the finance copy even when all batches are supplied. The separate complete owner export retains all domains.
7. For any failure, keep the partial directory private. Ignore a directory with `incomplete.txt`, without `manifest.json` or with a failed digest. Inspect disk capacity, original batches and source generation before using a fresh destination. Clean up partial and working data under the owner's secure retention procedure. Account for extracted originals, a disposable sort index, evidence and reports when planning disk capacity.

## Scope and controls

Every report in a package uses the same pinned owner snapshot. Selecting a period filters the activity projections. Positions include all posted effects through the chosen cutoff. Current account labels and open draft status reflect the snapshot. The separate financial evidence archive intentionally covers the **whole financial history** so pre-period balances and later reversals remain traceable. Only specified business dimensions and finance audit metadata enter the index. Unrelated service photographs, communications, signed-in devices and provider credentials are excluded. Never assume this is a redacted customer document.

The P&L includes net revenue and recorded expense movements. The balance sheet includes cumulative recorded earnings once. GL lines use effective date, atomic commit sequence, event sequence, entry sequence and line ID. Account openings are repeated for context. Running balances are signed net debits with a normal-side companion. Controls compare each account's ending position to the trial balance, compare activity to each revenue and expense projection, and reconcile AR, funds, AP and unresolved amounts to control balances. Credits and collections stay separate. AR ages on the calendar due date. Mileage uses the latest retained trip and evidence versions. Unverified, missing and estimated distances are distinct.

The handoff manifest records the source generation, application and schema versions, source validation class, dates, control totals, sheets and part ranges. CSV ordinals and escape-map rows are one-based data rows, excluding the header. The source dictionary records primary keys, types and foreign key joins. Text uses UTF-8, quoted CRLF CSV, escaped backslashes, explicit nulls and companion apostrophe maps. The workbook uses typed dates and amounts with an exact text companion for cents. Read the corresponding CSV where a value cannot be displayed losslessly. A digest verifies identity against its separately retained fingerprint. Neither a balanced ledger nor a matching copy proves all activity was entered. A handoff cannot replace a tested recovery point.

## Implementation boundaries

The existing bounded mobile download path stays available for day-to-day reports. The larger accountant package is built entirely on the owner's computer. A read-only local processing pass consumes the already authorized volume files. Bounded decoded batches populate a disposable private Node SQLite sort index. The index has no network access, extensions or login and is removed before sealing. It is not a business datastore. It lets the tool process large statement and ledger exports after the live database snapshot has closed. Receipt, supplier and opening documents are matched to the same generation and every delivered byte is verified. A records-only copy does not claim attachment recovery.

The operator-only streaming workbook path uses ExcelJS 4.4.0 with the existing Node toolchain, scoped lockfile selections for glob 15.0.3, uuid 11.1.1 and unzipper 0.12.5, and no installation scripts. It writes rows and never reads arbitrary spreadsheets. This keeps its dependencies out of the web runtime. The lockfile licenses on the added path are MIT, Apache 2.0, BSD 3-Clause, BlueOak 1.0.0, ISC and Zlib, with MIT selected where dual-licensed. Preserve distribution notices. The unmodified dependency tree failed the low-severity dependency gate. Run `npm run audit:dependencies` and the workbook tests when changing the pins. The PDFKit pages use the supplied Crest mark and embedded report typefaces.

Checks include `tests/unit/accountant-handoff.test.ts`, `tests/unit/portable-volumes178.test.ts` and `tests/support/handoff-evidence180.mjs` in the real PostgreSQL field-service round trip. They cover the selected controls, month boundaries, XLSX types, escaped formulas, generation checks, interrupted output, tampering, reader compatibility and comparison of running balances against independent PostgreSQL window sums.
