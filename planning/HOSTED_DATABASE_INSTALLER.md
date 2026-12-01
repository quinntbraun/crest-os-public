# Hosted database installation: connection admission

Status: preparation only. The owner authorized continuing the hosted installer and importing the supplied customer list into the accepted live CRM. No real contacts belong in development fixtures, source control or public build artifacts. Production installation and customer import have not occurred.

## Connection boundary

`src/tooling/hosted-migration-target.ts` admits an explicitly selected Supabase project in the existing US East2 hosting plan. Direct connections must use that project's exact hostname and the administrator login. Session connections must use the regional Supavisor hostname, port5432 and the selected project's qualified username. Transaction pooling, foreign project/region/host, arbitrary URL options, extra TLS/role overrides and malformed credentials are refused with a fixed error that omits credentials. Connection details live behind a nonserializable private value.

Certificate and hostname verification remain required. Supabase's shared pooler uses its published certificate authority rather than the default public root set. Obtain that CA through the authenticated dashboard or the exact download URL in the official dashboard's `apps/studio/hooks/custom-content/custom-content.json`; verify its certificate authority flag, self-signature and validity, and retain source/fingerprint evidence. Supply the reviewed CA to the Node process without disabling verification. The public website path suggested in a community discussion returned404 and was not used as a trust anchor.

The private local setup page binds only to loopback, checks Host/Origin and a random request token, bounds request bytes, clears the password field, avoids logging values, and stores credentials in an ignored owner-only folder. After an initial save that did not authenticate, the page now verifies TLS and the exact database/login before reporting success. A confirmed password rejection permits another user-driven attempt. Uncertain file-write outcomes remain review-required. No automatic password reset, account setting change or repeated authentication retry is performed.

## Read-only preflight

The operator checks the existing migration advisory lock on a session-capable connection, then PostgreSQL17, expected database/administrator, cluster-identity access, role-creation attribute, absence of Crest objects/roles and absence of migration history. Populated targets require a separate receipt-backed upgrade/adoption path. Identity is retained as a digest; passwords and raw database identifiers are not printed. Locks and owned connections close on exit.

These observations never authorize SQL application or production activation. A managed nonsuperuser administrator is explicitly marked as requiring role-bootstrap review. The existing local test coordinator, immutable migrations and release admission remain unchanged. No hosted-target escape flag was added to the test coordinator.

## Outstanding installation work

The first immutable role migration rejects the administrative membership created by ordinary nonsuperuser PostgreSQL17 role creation. A pinned-CLI reproduction retains that refusal. The selected hosted administrator is a nonsuperuser; it cannot assume provider Auth ownership or grant the application's reader Auth namespace usage. The accepted original migrations remain unchanged. Shared independently preserved migration receipts, interruption/concurrency acceptance and an exact accepted deployment source remain prerequisites.

A complete disposable installation-and-restore rehearsal now passes with the compatibility successor proposed in [the compatibility decision](MANAGED_PROVIDER_COMPATIBILITY.md). The pinned CLI creates the original167 history and applies the proposed successor normally. A separate PostgreSQL17 cluster with the official Auth schema restores only the application and authentic CLI history through a nonsuperuser installer. All19,894 schema objects and1,931 routines match exactly. Namespace owners/grants and global default privileges also compare exactly. Removing the temporary installer leaves zero application-role memberships. Direct membership revocation alone was insufficient because PostgreSQL retains the creator's automatically issued administrative grants.

Actual hosted permission probes independently confirmed the four-column session grant and scoped policy can be installed; both probes rolled back and verified their temporary roles/policies absent. SQL-standard bound references allow the existing restricted session reader to work without Auth namespace usage. Tests use the actual session adapter and a restricted login before and after restore, including deleted/expired/foreign sessions, missing grants/RLS and stale transaction isolation. No local Auth users or Auth schema are restored into the hosted project.

This remains a proposed fresh-install method, not production admission. The candidate is unregistered; root source and release metadata remain167 and production activation stays blocked. Independently retained baseline/receipt identities, interruption and concurrency recovery, an accepted source package and hosted release checks must be completed before applying it to the selected empty database.

The existing legacy bulk-import HTTP and worker routes remain test-only. Their production admission, narrow worker configuration, duplicate review, durable source/operation identity and reconciliation must be accepted before the private customer package is applied. Do not use synthetic flags, raw SQL inserts or an unaccepted alternate write path to make the live directory appear populated.

## Verification

Hosted target and unchanged disposable-target unit checks pass43/43. Seven focused recovery-command tests pass in the pinned Linux Node image, without network and with read-only source. The recovery fixture now uses the current registry and matching release metadata; a new negative case proves historical140 distribution metadata cannot capture the current registry or dispatch tools/providers. Existing current-registry and release checks remain strict. This fixes the observed five hosted test failures without changing the backup implementation.

Three new real-CLI regression tests pass: successful167-to-candidate168 upgrade and no-op repeat, changed-source refusal, and late-failure atomic rollback with pending-attempt refusal. A fourth repeatable full managed installation/restore test passes. Both test files are mandatory in the database foundation workflow. These local edits remain unpublished and do not replace the failed public release run or authorize a deployment.

Private setup checks pass9 request/privacy cases plus confirmed-authentication-refusal correction. After correction, actual database authentication and exact target admission pass. The owner enabled incoming SSL enforcement; both client-to-pooler certificate/hostname validation and pooler-to-database TLS were independently verified. The setup helper is stopped. No application installation or customer import has occurred. Fresh hosted release verification remains required after any approved publication; local checks are not a complete release pass.
