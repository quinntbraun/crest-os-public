# Production customer-import admission

Status: implemented composition, not live activation or a completed import. The actual bundled release remains blocked. The owner's supplied customer workbook stays in ignored, access-restricted operator storage and is never a test fixture or public build input.

## Trusted owner workflow

`contactImports` is an explicit scheduling-release operation capability requiring customers and operation recovery. It is bound to the selected business through the existing private production capability object. Browser inputs and private profile assertions cannot forge that object or turn a blocked release into an accepted one.

Production enables the complete existing stage, effect review, target review, decisions, approval, background application, status and source-download flow. It derives those switches internally; caller-supplied synthetic import switches remain test-only, including when a real grant exists. Application always queues through the existing owner-authenticated command. The web role receives no direct apply or worker credential. Existing request-origin, CSRF, admission, body-size and two-upload concurrency limits remain in force.

No raw customer SQL, ad-hoc insert path, fake customer-since date, inferred outreach consent or historical financial posting is introduced. Stable source identifiers and exact original file bytes remain part of the existing reviewed batch and export/download contract. Duplicate decisions and immutable approval evidence remain necessary before applying a batch.

## Separate restricted worker

The compiled `contact-import-worker.mjs` accepts only `--production-contact-import-worker` and a private profile filename. The profile has exactly schemaVersion1, businessId and connectionString; it rejects extra fields, URL options, fragments and malformed credentials without echoing them. The profile cannot be serialized. Reading from disk uses the existing private-file safeguards.

The actual accepted bundled release must grant the import capability before the worker can open. Its database connection verifies TLS and assumes only the closed `crest_legacy_contact_dispatch` role, with the existing checks for login attributes and explicit non-inherited, non-administrative SET membership. No administrator or web connection is used as a fallback.

This is the existing database-wide queue dispatcher, not a browser-selected customer operation. Each queued request retains its own business, actor, recovery/security epochs and immutable approval; the database rechecks that authority before committing. The worker's profile/business capability authorizes composition for this deployment; it does not relabel the queue as business-filtered. Future shared-host deployments must retain this service boundary or add a separately migrated scoped claim contract.

Each invocation performs one bounded tick. Claim and application use separate committed READ COMMITTED transactions and one random lease identity. A failed or uncertain application is not repeated by the process; cleanup can release only that lease. Existing durable attempt limits, leases, outcomes and owner-visible reconciliation remain authoritative. A processed queue item is not proof that customer rows were imported; the application outcome and resulting records must be checked separately. SIGTERM/SIGINT abort the tick and all output uses fixed nonprivate status codes.

The process is separately runnable and compiled into the existing app distribution. It is not started inside the web server and does not create a paid worker or recurring service. Hosting/scheduling configuration and accepted release source remain required before execution against production.

## Verification and remaining gates

Focused production configuration, HTTP, capability and worker tests pass. The complete unit suite reported11,710 passing tests and one Windows fixture-creation restriction; the affected offline export file passed all10 tests when rerun with the required local filesystem access. Full TypeScript checking and affected lint pass. The compiled server/worker build passes, and the actual worker process refuses the blocked release before attempting to read its profile.

The real disposable-database matching/staging/recovery suite passes8/8; its registered-application variant passes7/7. These fixtures use fictional records and do not establish a production customer count. The authenticated opening-journal browser flow passes1/1 after fixing capture of the genuine approval response before the UI advances. This preserves all approval, deliberate posting-response-loss and recovery assertions. The first local browser attempt lacked the Windows test-certificate helper setting; the correctly configured test passed. These are local checks for unpublished work, not a production release pass.

Before real import: finish compatibility-source registration and the receipt-backed hosted installer, accept the exact deployment source, configure restricted runtime identities and secure owner access, and prove production backups/recovery. Then stage the retained private file, review actual live duplicates, approve its exact effects, queue once, inspect the durable outcome and reconcile all retained stable source identities against the CRM. No real customers have been loaded by this update, and the app is not ready for use yet.
