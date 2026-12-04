# Candidate168 close command and recovery adapter, 2026-11-29

Follows bc41e769. This is held development work, not a registered release or an enabled owner workflow.

Added an authoritative SQL source-policy candidate and atomic close command. The command obtains mutation authority and the existing business finance fence, recaptures sources, compares the bound economic hash, independently evaluates source policy, binds plan/report/exception evidence, and only then reserves an operation and appends close evidence, lock, audit and receipt. Command-specific operation and locked-row policies restrict the account owner to its business, actor, operation and pending close. No normal runtime EXECUTE grants were added.

Added a separate save fence and original-result lookup plus a server adapter. Save locks before lookup to avoid shared-lock upgrades, recaptures and parses all source components, recomputes the process-local plan, and invokes the SQL policy even for a blocked plan. The caller owns COMMIT and must acknowledge receipts only after successful commit. Lookup distinguishes absent current-epoch intent from an unknown old-epoch intent requiring review. Original receipt parsing binds source, plan, period, generation and owner confirmation to the request. Wire blockers accept bounded public policy codes only.

## Evidence

- Policy-only native62591 passed in .local/period-close-source-snapshot168-9d5416b8-a772-4968-9ad3-419e4c97f21f: all fourteen SQL decisions match the existing typed application review for the actual populated blocked fixture.
- Command native20651 passed, 1/1, 48621.5402ms (total50069.2291ms), .local/period-close-source-snapshot168-11588412-3d89-406d-97ce-bac008b00596. The actual SQL command returns the policy blockers without inserting an operation, close row or period lock. Candidate command has no normal role grant.
- Lookup/adapter native78165 passed, 1/1, 49666.277ms (total51122.7269ms), .local/period-close-source-snapshot168-d99e3cf8-e7f4-4996-ae4e-9d9a740f93c2. New lookup/fence install without default preview grant; narrowly granted fixture verifies current-epoch absent, foreign-epoch review_required, and the real Node save adapter in an explicit transaction returns the same blockers with no reserved operation. All existing source, immutability and orphan-lock checks still pass; eight posted events and eighteen known components; journal and lock history unchanged.
- Targeted units: 16/16 across closing-contract and close-review. Affected lint and type checking pass. Diff whitespace check passes.

Accepted SQL bytes must remain unchanged; add subsequent changes in a new fragment/version:

- period_close_policy168.sql: 910218c07d90528baac0c6d92339f43cfc637daf5c85f3ab8e00598b62584106
- period_close_command168.sql: 8cd67e6cb57059c6e844f1b1304d974b5baaa510722fdf98781b0e79d437cfe3
- period_close_lookup168.sql: 9679e0d230e6596a756de03b41f07c9c77c758a13b81131378cee8ab23da2729

## Mandatory remaining work

The SQL policy currently checks derived custody-review fields that are absent from raw custody sources. It conservatively refuses required custody reviews, including potentially valid ones. Implement the original receipt/decision/interval graph calculation and evidence-order membership against raw sources in a new version. Do not resolve this by accepting caller-derived ready flags or excluding custody from the close requirement. The blocked fixture pass does not establish positive policy correctness.

Positive clean and qualified close, actual persisted receipt/audit validation, duplicate original recovery, concurrency, reopening/relocking and financial/source write fences remain unproved. Matching aliases and cost cancellation/cutover need positive vectors. Retirement of uncommitted original intent, owner HTTP/UI integration, candidate registration, ordinary CSV/export/source coverage, encoded size limits and recovery for the new evidence table remain incomplete. No receipt from a successfully committed close has yet been produced by these tests.

Registered167 and its prior deployment artifacts remain unchanged. Candidate source changes require a fresh app build; existing build stamps must not be relabeled. Do not register, grant or activate168 until positive and negative acceptance and portability/recovery coverage are complete.

No owner installation, publishing, provisioning, real business data or spend. V1 coding estimate75–85%, low confidence; real use NOT READY; context sufficient; $0 spent. Other essential gates remain finance completeness, Calendar scope, secure operator/storage/network/provider configuration, independent recovery and owner facts/device access/pilot.
