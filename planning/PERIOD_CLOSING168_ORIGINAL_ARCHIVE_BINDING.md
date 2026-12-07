# Bind attachment archives to the closing database snapshot

The held candidate database recovery capture now mints a process-local original-file binding for its exact original inventory and snapshot. Original and retained-file archive capture can use this binding; copied evidence, copied inventories and another business/base migration header cannot authorize it. No file/archive context can be reconstructed merely by presenting matching JSON fields. The token is private, nonserializable and not a durable restore authorization.

## Candidate admission and file preparation

When the original inventory reader observes registered167 metadata plus the unregistered `crest.accounting_period_closes` table, it labels the original inventory `heldCandidate:periodClosing168` with normalRecoveryAdmitted false. Registered167 without that extra table retains its existing behavior. Explicit incompatible candidate/version requests refuse. The label is included in the same encrypted metadata as the database inventory and financial controls. This prevents the original-file archive component from treating the held schema as ordinary registered167 recovery.

`createPeriodClosing168RecoveryCapture` registers only its successful canonical envelope, exact original-inventory object, source snapshot ID and coordinator business ID. The held-original context gate additionally requires the exact registered167 migration-registry fingerprint. This is a candidate binding, not a new catalog approval or normal168 registration. Existing held cohorts remain distinct.

The existing original/retained archive implementations are reused unchanged for object checks, encryption and publication. A new retained-archive getter admits only genuine periodClosing168 archive envelopes. `createPeriodClosing168ObjectRestore` requires all three domain archives from that exact capture/snapshot/point, verifies complete published-original coverage, distinguishes extra retained bytes as quarantine, and authenticates each encrypted file into a private preparation folder. Its distinct prepared-object profile is `crest.held-period-closing168-prepared-objects.v1`; old cohort getters reject it. It cannot be passed off as a custody/normal recovery capability. Normal admission, artifact authorization, runtime activation and complete backup remain false.

This prepares source files for a later controlled destination application. It does not yet write recovered application buckets, hydrate an authorization after process restart, compose a durable full recovery-point manifest or reactivate sessions/providers/workers. Those are required remaining integration steps.

## Acceptance scope

The genuine database recovery fixture publishes a new supporting opening document through the registered reservation/authorization/publication workflow with actual image validation. The original and preview enter the same snapshot as the encrypted database and inventory. The fixture checks copied capture/inventory, missing candidate admission and wrong-cohort refusals before file publication. It captures all three original-file domains (supplier documents nonempty, receipts/photos empty in this fixture), encrypts/authenticates the published original and preview, retains their staging bytes as quarantine, and prepares the files using the new genuine candidate capabilities. Every prepared byte must match its captured metadata/source bytes.

The source uses the actual object-store SDK reader against a local read-only S3 protocol service, including observed object identity and two matching listings. Publication/retrieval use explicit local private-file seams; they do not establish independent vault retention, durable journal behavior or live provider policies. Real age1.3.2 authenticates the artifacts. Independent PostgreSQL restore then compares the complete source database and controls, including the original metadata and retained closes. File destination application is still false.

Existing original inventory/archive/preparation units pass25/25 in1.53s. TypeScript, affected lint and the optimized Next/server build pass. Initial native attempts stopped during the new retained-source fixture because its temporary adapter lacked the required stability operation. It was replaced by the actual SDK reader; an isolated read/list/stability check passed before the combined rerun. These failed iterations are not recovery acceptance.

No SQL proposal/migration bytes, registration, source grants, owner installation, real business data, publication or spend changed. Full coordinated original-file destination recovery, independent retention, normal capture/export/recovery admission, remaining business/capacity gaps and owner/device/pilot acceptance remain open. Real use is NOT READY.

## Recorded combined result

Native `.local/period-close-source-snapshot168-7da8601a-25e0-4668-b19d-dfdd1e265bcb` passes130712.4659ms (132279.674ms total). The bound original inventory, copied/raw capture and inventory refusals, normal archive refusal,2 authenticated published original/preview files,1 quarantined retained staging object, all3 domain archives and distinct held preparation pass. The independent database restore preserves all243 application sources, catalog/protections/financial controls and8 closing records, including the newly published original metadata. Existing221-source exports, accounting/concurrency and authenticated390/1440 browser cases still pass.

This establishes same-snapshot metadata/file binding and authenticated private file preparation using the actual source SDK plus local publication/retrieval seams. It does not establish target bucket writes, durable vault acknowledgement, full recovery-run admission, off-laptop restore or production worker/provider acceptance. `originalFilesRestored`, `originalDestinationApplicationVerified`, `durableVaultAcceptance`, normal admission and real-use readiness remain false in the combined result.

Built/source identity matches `b63954334f286db5dc2df957307f26755c83659d8adbd8e74fa5ae477cf8020a`, schema167. Existing images/distributions remain historical and were not relabeled or installed.

Follow-up: `PERIOD_CLOSING168_ORIGINAL_DESTINATION_APPLICATION.md` connects genuine prepared files to controlled destination application with a journal and actual local SDK verification. Full recovery-point admission, runtime access and independent provider/durability acceptance remain separate.

`PERIOD_CLOSING168_COLD_ORIGINAL_INDEX.md` adds an encrypted, fingerprint-bound index and fresh-process file preparation without the original live capture. Full recovery-point authorization and activation remain separate.
