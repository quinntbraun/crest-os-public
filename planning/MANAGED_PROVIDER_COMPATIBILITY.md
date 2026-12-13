# Managed-provider compatibility: proposed installation decision

Status: the exact compatibility successor is now registered locally as168, with [explicit source-adoption evidence](MANAGED_PROVIDER168_ADOPTION.json). It is not deployed or approved for real records. The candidate manifest below remains the immutable proposal identity; its earlier registration flag is historical. This document does not change financial rules or open production admission.

## Problem and selected approach

The hosted PostgreSQL administrator cannot grant the closed session reader Auth namespace usage. Original migration bootstrap also refuses PostgreSQL17's automatic creator memberships. Rewriting historical migrations, giving runtime logins administrator access or weakening session revocation checks would violate the existing controls.

Prepare an append-only compatibility successor and a fresh-install baseline made by the existing pinned CLI. Preserve all167 migration files, checksums and CLI-created history. The baseline contains Crest application objects and the authentic migration ledger; it excludes provider Auth users, Auth schema, provider extensions and provider-owned default privileges. The original provider schema remains provider-managed.

The proposed SQL has three bounded changes:

- Move two unchanged security-invoker utilities from the provider administrator to the existing closed schema owner. Their bodies and caller privileges are preserved.
- Replace the existing live-session reader with a SQL-standard bound body. It retains the same owner, caller grants, security-definer boundary, RLS, exact subject/session identity, AAL2 requirement and expiry behavior. Its new invoker helper preserves the READ COMMITTED requirement and existing stale-read error.
- Remove unnecessary Auth namespace usage and temporary function-creation access from the closed reader. The four-column SELECT grant and the existing scoped RLS policy remain necessary; removing either makes the lookup fail closed.

The proposal verifies exact prior routine definitions, owners and reader attributes before any change. Existing installations with unexpected definitions are refused. All changes occur in the ordinary CLI migration transaction; a late error leaves no changed utility ownership, helper, permission or migration-history entry.

## Source identity and conflicting ordinal

Machine-readable identity is in [the candidate manifest](MANAGED_PROVIDER_COMPATIBILITY_CANDIDATE.json). The frozen167 registry SHA-256 is `5a1c098db0daea56283a9849c26b8ae595b2a8d5e6ef147aca9df2e3bd2d1c34`. The proposed successor uses version `20270528185100`, name `managed_provider_compatibility`, and predicted registry SHA-256 `dec04d7f5b5bba5be235ca9862171d612cffece198093c02eb0cdf68f7703ace`.

A separate held period-closing proposal already describes ordinal168. It remains immutable, unregistered and excluded from this installation candidate. If this compatibility successor is registered as168, period closing requires a separately reviewed successor against the new prefix; its old metadata must not be silently relabeled or admitted. Production accounting remains disabled under the owner's scheduling-first scope.

Observed candidate catalogs:1,931 routines, SHA-256 `9fba3b7101a3852d2c936607240d4df127e09a0849acfc8d2706314cb856387b`;19,894 schema objects, SHA-256 `29bbbade98f86afea18ffce9250ef9ba2e89b54adcb0500be1e11aab63337681`. The existing narrowly enumerated PostgreSQL constraint normalizers recognize this exact candidate history identity for cross-cluster comparison. Unknown future identities receive no admission.

## Managed baseline boundary

The rehearsal creates source and destination as independent owned disposable clusters, with the pinned official Auth schema in each. It never connects to a hosted target or accepts a production-mode flag. Fictional provider accounts exist only while exercising session checks and are removed before application capture.

An install-only nonsuperuser role creates closed application roles and restores the application under the original owners. Temporary namespace CREATE permissions allow ownership transfers, then are revoked before restoring exact ACLs. Only that installer receives temporary owner memberships. Removing the installer removes its creator grants; final application-role memberships are zero. The permanent managed administrator never becomes an application runtime identity.

The original CLI ledger is restored separately and compared byte-for-byte at the row/statement level. Both catalog hashes, namespace ownership/grants and global default privileges compare exactly. The live-session adapter is exercised through a real restricted login before and after restore. Those checks also prove denial without the column grant or RLS policy and rejection under repeatable-read isolation.

## Required before production adoption

The repeatable tests are `tests/integration/managed-provider-compatibility.test.mjs` and `tests/integration/managed-provider-baseline.test.mjs`; both are required by the database foundation workflow. They establish compatibility and transactional behavior, not release acceptance.

Source registration now preserves the exact168 identity through recovery catalogs and242-source instance/CSV capture, with all167 previous migration bytes unchanged. Existing row/financial data formats are reused explicitly because no business table or column changed; their metadata retains the actual168 source version. Owner financial downloads/posting remain outside the scheduling release. A real restricted-reader capture and all246 output-file/CSV round trips pass, while forged captures are refused.

Before a hosted application installation: accept the remaining managed backup-role change; bind the baseline and accepted app image to exact source; independently retain sealed source/history/attempt receipts; accept interruption, concurrency and unknown-outcome reconciliation; recheck the selected empty target and provider bridge; and pass the complete hosted release checks. Never retry an uncertain installation blindly or overwrite a populated target. Runtime credentials stay separate from install credentials.

The hosted administrator cannot directly grant Auth namespace usage and can delegate SELECT on only16 of27 provider Auth tables. It can administer PostgreSQL's predefined `pg_read_all_data` role. A one-use transactional permission probe confirmed that an exact non-administrative, inheritable, non-SET membership supplies the required Auth namespace/table reads and grants zero writes to any non-system table. The probe read no account contents, rolled back and verified its temporary role absent. This is permission evidence, not an installed backup configuration. The required exception to the closed backup role must be separately migrated and validated; do not substitute administrator credentials or weaken existing guards silently.

Before loading the private customer package: accept production import admission and the restricted worker, preserve stable source identifiers and duplicate review, and complete live secure access and recoverable backups. Test fixtures must never contain the real customer workbook. No production rows have been loaded by this work.
