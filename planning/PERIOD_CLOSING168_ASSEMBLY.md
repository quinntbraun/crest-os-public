# Held period-closing migration assembly

Status: assembled and accepted synthetically, unregistered. NOT READY for owner
installation or real business use.

The later23-fragment barrier candidate and its acceptance are recorded in
`PERIOD_CLOSING168_MUTATION_BARRIER.md`. This22-fragment artifact remains the exact
accepted predecessor and is not overwritten.

`proposals/20270528185000_period_closing.sql` combines all22 accepted fragments in
their proven order, preserving every fragment byte exactly. The manifest records
each input hash/length and the registered167 baseline registry hash. The read-only
checker `scripts/check-period-closing168-assembly.mjs` reconstructs the complete
candidate, verifies its exact bytes and refuses altered inputs, ordering, baseline,
candidate bytes or activation metadata. It neither connects to a database nor
writes/registers migrations.

Accepted candidate:228821 bytes, SHA256
`479739a7a79b87338552f02a36e4953fb02e9c94a331b5cb898699e2e1a43a5b`.
Preserve this candidate and its accepted fragments. Follow-ups require a new
candidate/fragment version; do not silently regenerate these accepted bytes.

The native closing scenario now installs this single combined SQL transaction
rather than installing fragments separately. Before installation, it injects a
fixed late failure and compares database-side catalog fingerprints before/after:
namespaces, relations/ACLs/RLS, routines, columns, constraints, triggers, policies,
default grants, roles and memberships. The original fingerprint is restored, the
new closing table is absent, and the registered migration count remains167. A
successful application then installs the held schema while retaining that count.
This is a held SQL transaction check, not normal migration-CLI acceptance.

The candidate includes the accepted isolated backup-reader SELECT grant. Runtime
command EXECUTE grants remain absent. The fixture separately grants only the
specific preview/export commands it needs, as before. No installed owner database,
normal runtime configuration, source registry, schema compatibility or production
authority is changed.

Evidence:

- Four assembly/refusal checks pass, including altered part/candidate bytes,
  ordering/activation metadata and changed registered baseline.
- Native `period-close-source-snapshot168.test.mjs` PASS1/1,128215.5258ms,
  total129777.2412ms. Evidence directory:
  `.local/period-close-source-snapshot168-262fe357-cb22-4408-a114-cee49b461498`.
  Includes exact assembly and late-failure rollback, clean/qualified closes,
  nonzero owner/bank activity, physical-count renewal, all221 source exports and
  streamed reimport, authenticated390/1440 browser flows, and encrypted database
  restoration preserving eight saved closes.
- Affected lint/whitespace checks pass. Application inputs were not changed by
  assembly/planning/test-only work; recomputed identity equals the existing build:
  `107135dc5dc49ef26ac23c3abe04d2b136fa022403d02b13303ff16bddffe74a`,schema167.
  No build, image or distribution was relabeled.

Subsequent ordinary coordinator/pinned CLI acceptance is recorded in
`PERIOD_CLOSING168_MIGRATION_CLI.md`; the earlier held transaction proof remains
historical. Remaining registration gates include complete retained component/history
evidence and valid domain/portability boundaries, normal source/export/recovery
admission, registered runtime acceptance, coordinated file-inclusive
recovery, and fresh release distributions. Independent/off-laptop recovery,
operator/provider/network setup and owner business facts/access/iPhone pilot also
remain open. No publishing, installation, real records, provisioning or spend.
