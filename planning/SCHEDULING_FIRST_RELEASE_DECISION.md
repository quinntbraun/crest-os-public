# Scheduling-first release decision

The owner explicitly approved launching customers, quotes and scheduling first in this chat on 2026-11-30. The full Crest OS objective continues. This is a release scope decision, not acceptance of production activation or unfinished accounting.

## Included scope

Customers, vehicles and their associations; leads, follow-ups, matching and conversion; service catalog; quotes, commercial review and appointment proposals; booking and accepted quote amendments; recorded job history and customer profiles; interrupted-save resolution; business data exports.

These are the nineteen capabilities in `src/security/production-release-policy.ts`. Dependencies are validated before a grant is issued. Capabilities remain tied to one business, production mode and a private server-created grant. Browser flags and private configuration cannot select a release scope.

## Deferred from this first release

Accounting, financial reports and posting, expenses and receipts, original-document workers, Google Calendar integration and the field-execution/photo/pickup workflows are excluded. The scheduling navigation and tool search omit accounting and expenses. Existing authenticated capability checks remain the enforcement boundary; hiding links is not access control.

Bundled release metadata without an explicit scope defaults to scheduling. A future complete release must explicitly declare `productionScope: complete` in trusted release metadata and pass its acceptance gates. Unit fixtures using prospective complete-release metadata test composition only. They do not activate the application.

## Validation and launch gates

Affected unit coverage passes 255 tests, including the scope refusal and private-profile override checks. The actual navigation component passes a Chromium check at widths 360, 390, 430 and 1440, preserving booking/export tools, omitting money links in the scheduling view and retaining the fictional-data warning and full navigation in test mode. These are synthetic presentation and composition checks, not physical iPhone or production authentication acceptance. Optimized Next and custom-server builds pass.

The accepted compatibility file and migrations are unchanged. Production activation remains blocked. Before real use: exact reviewed source must pass required release checks; hosting and secure owner sign-in/MFA must be configured; the hosted schema and business settings must be verified; independent encrypted backups and separate-key restoration must work; and a real phone must complete the customer-to-quote-to-booking workflow. No paid hosting, live business records or public source publication is authorized by this scope decision alone.

## Release-test repairs

Current hosted checks exposed two stale browser selectors: an unscoped opening-worksheet text locator now matches both navigation and the disclosure summary, and receivables tests still expect the former invoice-only report label. The first now targets the exact disclosure summary. The others use the current customer-balances region and load button. Assertions and financial behavior are retained.

Targeted Windows Chrome workflows with genuine test sign-in and disposable fictional databases pass: opening worksheet 1/1 (43,276.5679 ms), opening receivables 1/1 (74,181.7436 ms), and paid-expense/income-statement recovery 1/1 (118,307.7737 ms). The opening-funds rehearsal also passes 1/1 (27,652.4869 ms) after admitting only the exact current registered167 registry hash; frozen138/139 packaging remains unchanged. A separate negative unit rejects even a presentation-only change to an unknown registry before constructing a candidate. The longer invoice/payment-recovery browser journey has matching selector repairs but has not been rerun locally. Fresh exact-head hosted checks, including WebKit, remain required. The scheduling-navigation and connection checks are now included in the hosted CRM job.

The hosted database foundation also exposed stale historical recovery fixtures: a frozen138 source packager rejected current167, a candidate140 helper omitted its exact registry hash, and the registered146 test applied today's complete registry. Packaging now admits the exact current167 hash, candidate140 retains exact-prefix and frozen-byte checks, and the146 fixture explicitly applies its frozen146 prefix. A real Git archive regression checks both138 and146 bundles for exact frozen registry bytes and migration files (1/1, 32,242.0162 ms); it is included in hosted recovery verification. These bundles contain synthetic image bytes and are not accepted application images. The affected full backup-reader workflows still require rerunning.
