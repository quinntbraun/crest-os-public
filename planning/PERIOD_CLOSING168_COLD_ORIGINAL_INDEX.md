# Recover held closing originals after process restart

Follow-up: [combined saved database/control/file authentication](PERIOD_CLOSING168_COMBINED_DATA_RESTORE.md) now composes this index with authenticated database and inventory artifacts in a fresh process. Full application recovery and normal admission remain separate.

The held original-file workflow previously required a live capture envelope and retained-archive capabilities in memory. Saved JSON receipts alone could not recreate those capabilities. The new encrypted original index allows a fresh restore process to authenticate saved file information without the original database connection or live capture object. It remains a candidate file component, not a normal recovery-point authorization.

## Persisted format and binding

`createPeriodClosing168OriginalIndexCapture` accepts only the genuine closing capture and all three genuine retained-domain archives from the same snapshot and point. It validates published coverage, quarantined extras and original/source byte hashes before index publication. Binding includes point/business IDs, snapshot ID, application release, candidate168/base167, the exact registered167 migration fingerprint, and both database/inventory ciphertext fingerprints. The binding and root artifact/plaintext descriptors must be retained with the recovery-point receipt.

The original inventory and per-domain listing/stability facts are preserved in `crest.period-closing168-original-index.v1`. File entries, original published-source metadata and source observations (ETag, version and observation timestamps) are preserved in `crest.period-closing168-original-page.v1` pages. Pages use at most16MiB plaintext, with a bounded page reference list in the root. Original/provider/artifact versions and byte hashes are not discarded. Published receipt identities retain their version suffix; preview dimensions and PDF preview page metadata stay intact. Unknown fields, invalid source-table/domain identities, unsafe object paths, duplicate/missing coverage, other-point artifacts and mismatched counts refuse.

Existing encrypted file publication and journal/vault ports publish pages first and the encrypted root last. Interrupted/uncertain publication does not return a usable root receipt. Each returned artifact must match the exact reserved point/key, ciphertext hash/length and retention acknowledgement. No automatic overwrite, retry or complete-point marker is added.

A dedicated `file_index` authenticated artifact kind and JSON entry point permit at most25MiB index plaintext, within the existing file-encryption ceiling. Ordinary recovery metadata remains8MiB; original/page/DB export limits are unchanged. The reader keeps the existing duplicate-key, UTF-8, exact-integer, depth and node safeguards. Existing overall file/journal/resource limits still require the broader capacity acceptance; the new paging format is not proof of a maximum-size physical restore.

## Fresh-process restoration

`createPeriodClosing168OriginalIndexRestore` authenticates the root and every page against externally retained artifact/plaintext descriptors and the expected binding. It checks global file/artifact uniqueness, page/domain counts and complete published coverage before minting an opaque authenticated index capability. Temporary decrypted index files are removed. Copied JSON never mints a capability.

Only that authenticated capability can recreate retained-archive bindings. `createPeriodClosing168ColdObjectRestore` then reuses the established original/quarantine file decryption and preparation checks and produces the same protected periodClosing168 prepared-file capability used by the controlled destination writer. A cold index cannot authorize a fresh source capture or enter normal registered recovery. No public setters or raw-JSON registration path were introduced.

The file/index binding is not a signature proving historical authority, nor proof that the included business data is externally complete. The expected root receipt and database/inventory fingerprints must come from trusted recovery-point custody. All new evidence keeps normalRecoveryAdmission and completeBackup false. Application/configuration/worker restore, source fencing and normal activation remain separate.

## Recorded evidence

- New binding/page/metadata tests plus existing original archive/preparation checks pass18/18 in1.40s. Cases cover receipt-version identities, image/PDF preview metadata, all existing original domains, point/business/snapshot/database/inventory mismatches, invalid admission, incomplete domains, duplicate/wrong pages, unsafe keys, unknown fields and floating artifact versions.
- Native `.local/period-close-source-snapshot168-0006c6a7-3549-4859-bd8f-5f624411c671` passes132325.4825ms (133926.1786ms total). A genuine snapshot-bound document original/preview and retained staging file are indexed with real age encryption and recovered in a separate Node process using only saved index/archived-artifact receipts and the private identity file. The child has no live capture reference or database connection; it rejects a changed database fingerprint, authenticates the index, and prepares2 published files plus1 quarantine file with matching hashes. This fixture exercises one index page, not a large multi-page physical recovery.
- The same run preserves the existing controlled destination application, source tamper/occupied-target/uncertain-write protections, all243 restored application sources, catalogs/protections/financial controls and8 closing records. Exports and authenticated390/1440 browser cases pass. Source services remain available during the test; no off-laptop outage or production provider/durability acceptance is claimed.
- TypeScript, affected lint, whitespace and optimized Next/server build pass. No SQL/migration/grant/registration, installation, real records, publication or spend changed.

Remaining essentials include complete recovery-point packaging/custody and normal restore admission, Linux/provider durability and independent retention, combined target app/worker access, remaining valid-domain capacity and business-rule gates, registered release packaging and owner/device/pilot acceptance. Real use remains NOT READY.

Built/source identity matches `d61466018ed9c3eaa0b2b5d13491558fcf61585ff3b9e4bc6f8678c5e559a7d9`, schema167. Existing images/distributions remain historical and were not relabeled or installed.
