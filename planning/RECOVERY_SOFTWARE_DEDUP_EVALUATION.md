# Software-backup deduplication evaluation

2026-12-03. Investigation only; no architecture adoption, provider activation, paid commitment, migration change or real-data import.

## Problem and bounded candidate

The exact hosted compressed-recovery rehearsal on public source `04d7fa720b3bf9aa5671a01b6e84b63b9ee8d67b` passes the existing actual application/worker recovery test. Its application and worker images total 540,041,641 bytes after compression, compared with 2,249,308,672 bytes before compression. This establishes lossless software transport, not a complete provider recovery point.

The existing publisher creates fresh point-scoped ciphertext. Thirty fresh copies of those compressed images alone would require 16,201,249,230 bytes. That exceeds the last owner-confirmed 10 GB storage cap before source, database, original files, configuration, tools, additional monthly retention or retries. Do not raise caps, remove originals, weaken point bindings or shorten retention to make this pass.

Time-boxed maintained-component research selected Kopia 0.23.1 for an isolated filesystem experiment with public software archives only. It is an external trial binary, not an application dependency or accepted recovery format. The alternative of changing existing readers to accept arbitrary cross-point artifact keys is rejected: those keys carry integrity and scope protections.

## Component review

- License: [Apache-2.0 at the pinned release](https://github.com/kopia/kopia/blob/v0.23.1/LICENSE). The downloaded distribution retains its license. No component source was copied into Crest.
- Version: [0.23.1 release](https://github.com/kopia/kopia/releases/tag/v0.23.1), including the upstream compaction-race/data-loss correction. Linux x64 archive SHA-256 `416d0f84a3dbb321a8b2d8f0997b1a0a6e915babe79ee76fa6e4d2bd1e1c5178` matches the upstream checksum file. Signature verification is not completed; a checksum is not a substitute for it.
- Reviewed upstream [SSH proxy-command advisory](https://github.com/kopia/kopia/security/advisories/GHSA-2q4c-3mrw-63c3): patched in 0.23.0. Reviewed [JSON status credential-disclosure advisory](https://github.com/kopia/kopia/security/advisories/GHSA-j5vm-7qcc-2wwg): patched in 0.16.0. No unauthenticated server, SFTP backend or JSON repository-status command is used. This limited review is not a complete transitive vulnerability assessment.
- Compatibility: the CLI runs inside the existing Node/Linux test image; its filesystem backend and fresh read-only client work with the actual software archives. There is no JavaScript integration dependency.
- [Upstream ransomware-protection guidance](https://kopia.io/docs/advanced/ransomware-protection/) requires the S3 backend for B2 Object Lock support. Retention extension and maintenance timing matter for shared live blobs. Neither B2 locks nor cloud credential restrictions were tested here. Client read-only mode is not evidence of provider-enforced read-only credentials.

## Executed local feasibility result

The trial runs with network disabled, a read-only container root, dropped capabilities, 512 MiB memory limit and no Docker socket, host home, provider credentials or customer files. The input is the existing real schema-172 synthetic application/worker release and source archives. A random ephemeral trial password is supplied privately; it is not an owner recovery key and is not persisted in the evidence.

Thirty pinned snapshots each include identical software and a distinct tiny synthetic point record. Forced full source hashing prevents a size/mtime-only reuse result. Measured repository files occupy 615,981,820 bytes after the first snapshot and 616,293,036 bytes after the thirtieth: growth of 311,216 bytes. The input software totals 615,871,938 bytes; thirty complete fresh copies would total 18,476,158,140 bytes. These are local archive measurements, not predictions for hosted release changes or customer-photo growth.

All thirty distinct point records restore exactly through a fresh client/configuration/cache. The oldest and newest full software trees restore with every original file size and SHA-256 unchanged. A wrong password is refused; the read-only client refuses a write. The expected negative-test errors remain in the log and are not counted as unexplained failures.

Private evidence: `.local/kopia-retention-trial-latest.json`, the pointed directory's `proof.json`, `.local/kopia-retention-trial.log` and `.local/kopia-trial-tool.json`. The trial repository is disposable and cannot be treated as an owner recovery backup: its trial password was intentionally ephemeral.

## End-to-end acceptance remains separate

The first unchanged actual Crest recovery test using the restored newest software fails before the restore phase: the synthetic owner funding-restoration request returns HTTP 400 instead of 200. The assertion is retained. The failed test reports 0/1 passing, 42,452.993832 ms. Evidence is in the directory referenced by `.local/active-kopia-restored-crest-recovery.json`, `recovery.log` and `execution.json`.

A follow-up adds only sanitized database-query observation in a separate preload file, preserving existing test assertions. It passes the previously failing funding operation but then correctly refuses a source mismatch: the restored manifest declares source `6b9981c652a696a1b37f0bf1db67ea3ab9b457ce`, while the first test harness cloned newer diagnostic source `bb8fb81d896a7aed7a1637a2c261dfa1e00b4287`. Equal compiled application identity does not waive the exact archive/source binding. This attempt reports 0/1 passing, 59,081.926339 ms. No sanitized funding-query refusal was emitted.

The corrected setup clones the restored archive's exact original source and reuses its existing full recovery test. It preserves both the original source-identity assertion and every financial/restoration assertion. Inspect this attempt's result separately. A later passing attempt does not explain or fix the initial intermittent funding refusal. Do not blame or qualify the deduplication transport using a failure that occurred before restoration.

The corrected-source attempt also initially refuses an owner capital-return request with HTTP 400 before restoration (0/1 passing, 46,558.027246 ms). With only sanitized query/HTTP observation added, that same source and restored software subsequently pass the complete existing scenario: 1/1, zero failures/skips, 175,688.474724 ms. The independent proof SHA-256 is `e71f28cfd3ce1d8a3238164501a7deb0159db3598f10c402e5964304842ac6ca`; its normal registered recovery, actual image/compiled identity, authenticated worker archives and actual isolated-decoder removal flags are all true. The supported proof's complete-backup flag remains false. No financial assertion, permission or command was changed to obtain this result.

This establishes that software restored from this local deduplicated repository can pass the existing actual recovery scenario. It does not resolve either intermittent HTTP refusal. Four focused synthetic owner-action repetitions with validation-location observation are prepared to isolate that separate problem; their failures must not be suppressed or replaced with retries in product code.

## Adoption gates and integration cost

This candidate has meaningful integration cost beyond invoking a CLI. Any adoption requires an explicit versioned software transport, exact authenticated source/build/image bindings, a restricted restore adapter and retained compatibility with existing recovery formats. Existing business data, original files, configuration and offline owner-key protections remain authoritative. An online repository password cannot silently replace the offline owner recovery-key boundary.

Required work before acceptance:

1. Resolve the observed intermittent owner funding/capital-return refusals. The actual application/worker, owner-accounting and original-file recovery scenario on restored software has passed, but that later pass does not explain the earlier refusals.
2. Finish signature/provenance and applicable dependency-security qualification; pin the complete tool distribution and retain attribution.
3. Qualify actual B2 S3 compliance locks, restricted reader/writer credentials, overwrite/delete denials, retention extension, maintenance failures and independent point-in-time restoration.
4. Prove at least 30 daily and 12 month-end complete points, including every referenced source/configuration/tool/original byte through expiry. Exercise changing software releases and realistic original growth, not just identical archives.
5. Account for complete off-laptop download volume, repository indexes, metadata, encryption framing, retries, temporary storage and provider requests. Preserve the 24-hour recovery objectives and hard budget settings. Deduplication does not guarantee that arbitrary future growth fits a free allowance.
6. Test wrong keys, tampered/missing software, foreign point/build references, interrupted publication and an unavailable online system through the independent supported recovery path.

The active release branch is unchanged by this investigation. Current production readiness remains blocked; no production schemas or real customer records are created, and new spend is $0. Preserve all full V1 financial, operational, Calendar, accessibility and owner/device requirements.
