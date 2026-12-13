# Encrypted closing source export delivery

`encryptPrivateClosingExport` now converts a fully verified private closing export into portable encrypted delivery. It uses one standard uncompressed ZIP per bounded source volume, encrypted with the existing pinned streaming age file primitive. The ZIP contains the exact original volume manifest and all its declared files. Original CSV, Excel and neutral SQL bytes are not reformatted, compressed into a proprietary format, omitted or truncated.

## Delivery format and ownership

- New output is a canonical owner-private Linux directory under an explicitly supplied private parent. Creation is exclusive, files are0600, directories0700, and parent/output identity is checked during work. There is no overwrite, interrupted-attempt takeover or deletion of retained encrypted artifacts.
- Each physical source volume remains bounded at64MiB. Its standard ZIP is bounded at128MiB including framing, then streamed into age encryption; this operation holds one bounded volume and ZIP buffer in memory. The entire business export is not joined into one archive. The same128MiB ZIP bound applies to the control archive; root/source capture bounds are unchanged.
- A final encrypted control ZIP contains the exact original `staging.json`, root `manifest.json`, `complete.json`, and `encrypted-volumes.json`. The latter is `crest.encrypted-closing-export-index.v1` and binds each original volume name to the ZIP plaintext byte count/SHA256 and ciphertext filename/byte count/SHA256. Business IDs, source names and original manifests are inside encryption.
- The outer `complete.json` uses `crest.encrypted-closing-export-delivery.v1`, describes the encrypted control archive and exact ciphertext list, and denies complete backup/normal recovery admission. Ciphertext filenames are generated identifiers. The outer manifest exposes counts, byte lengths and hashes; it does not establish authorship or prevent replacement of an entire package by someone able to encrypt to the public recipient. Trusted custody and original source admission remain separate.
- Every produced ciphertext is checked for location, owner/private permissions, file type/link count, length and hash, and reread before completion. Output directory membership must match the produced ciphertext list. Completed output is synchronized before the final marker is written and synchronized. Temporary plaintext ZIPs are created exclusively, removed after encryption or failure, and their buffers are cleared. Completed encrypted files in an interrupted directory remain available for explicit review without a completion marker. This is normal unlink/buffer clearing, not a secure-erasure or power-loss guarantee.
- The source reader now exposes separately pinned control files and hash-bound volume manifests for this internal composition. Source root/volume/file validations and original byte hashes remain enforced. No arbitrary filesystem path read is exposed.

The encryption port must be the existing pinned age file factory in operator composition. No private key is required for capture; key custody/decryption is separate. This operation creates no vault, scheduled retention, automatic off-laptop copy, source grant, command route, release admission or installation. It does not include application/security/provider metadata or original business attachment bytes and is not a recoverable application backup. Both normalRecoveryAdmission and completeBackup remain false.

## Executed evidence

The actual network-disabled, read-only-source Linux runtime uses the existing locally cached age1.3.2 Linux archive, verifies its pinned archive SHA256 and extracts the tools into a private executable temporary mount. Fresh test-only keys are generated privately and never printed. No downloads or spend.

Two full delivery/decryption cases pass:

1. Genuine native synthetic business capture from `.local/period-close-source-snapshot168-32dd33a2-f7c7-4244-bbf6-d581bb9bb5e4`:3 volumes, including2 retained closing rows.
2. The existing23MiB apostrophe encoding vector whose logical base file set exceeds64MiB:2 base volumes. This is formatter/storage capacity, not a valid oversized customer field or maximum-size ready financial plan.

For each, standard age decryption and ZIP decoding recover every original manifest and file, matching all original hashes. A separately created private directory receives the recovered volume tree and exact original controls; a fresh `readPrivateClosingExport` verifies it completely. Wrong identities and modified ciphertext fail authentication. A failed encryption attempt produces no completion marker and leaves no plaintext ZIP. The existing whole-file substitution, private permissions, interrupted stage, source corruption, links, extra-file and no-overwrite cases still pass. All recovered files and keys are temporary synthetic fixtures on the local host; this is not independent off-laptop retention or live database-to-disk-to-restore acceptance.

TypeScript, affected lint and optimized Next/server build pass. No native accounting rerun was required: this change does not alter SQL, domain verification or financial writes. Candidate registration, installed command/delivery-reader integration, coordinated full backup/recovery, durable external retention and the remaining launch gates are still open.

Built/source identity matches `cc713deb426583316e6166657202bb44936fff279b5efe51e0fec78be19ff3b1`, schema167. Existing release images/distributions were not relabeled or installed. Real-use readiness remains false.

Follow-up: `PERIOD_CLOSING168_ENCRYPTED_EXPORT_VERIFICATION.md` adds the fingerprint-bound delivery reader and actual read-only offline verification command. Normal capture admission and full recovery integration remain separate.
