# Recover encrypted portable business exports

The operator can now decrypt a fingerprint-verified encrypted closing export into a new private folder using product code. This recovers CSV, workbook, dictionary, neutral SQL and original export control files. It does not execute SQL, import financial records, restore original attachments or activate an application.

## Operator command

Create an owner-private JSON request file with exactly these fields (paths are canonical absolute Linux paths; the fingerprint comes from the original producer receipt):

```json
{
  "schemaVersion": 1,
  "directory": "/private/copied-encrypted-delivery",
  "completionSha256": "<original-completion-sha256>",
  "outputParent": "/private/recovered-exports",
  "workspace": "/private/recovery-work",
  "identityFile": "/private/offline-key.txt",
  "ageExecutable": "/trusted/tools/age"
}
```

```sh
node --conditions=react-server scripts/recover-closing-export-delivery.mjs "/private/recovery-request.json"
```

The command reads a bounded private request, uses a fixed executable path with the existing age1.3.2 version/permission checks, supports cancellation and prints only the recovered directory/count/fingerprint and explicit assurance flags. Errors are fixed review-required messages. Neither the key nor business rows are printed. Existing folders/files are never overwritten; interrupted recovered folders remain private and incomplete for review.

## Recovery contract

`recoverEncryptedClosingExport` first verifies the outer delivery fingerprint and all ciphertexts. The new bounded age decryption primitive checks expected ciphertext length/hash/header and plaintext length/hash, private key ownership/permissions/link count/path stability, and tool exit/authentication. It buffers at most one bounded archive and exposes plaintext only after all subprocess/pipeline checks succeed. Wrong keys, excess output and failures discard internal plaintext buffers; child processes are awaited and their temporary homes cleaned up. Existing database/original/release restore profiles and limits are unchanged.

The authenticated control ZIP must contain exactly four expected files. The source root and encrypted-volume index must bind every source name, ordinal, ciphertext descriptor and plaintext ZIP digest to the outer delivery. A dedicated index parser retains the existing32MiB byte bound,104096-volume array bound and ordinary JSON safety checks; ordinary recovery JSON stays8MiB. A full-width104096-descriptor fixture fits this existing bound, so no broader byte limit was introduced.

ZIP handling accepts the delivery format's stored entries only. It checks names, duplicates, complete membership, declared sizes, total bytes and hashes before accepting payloads. It first extracts only the bounded volume manifest, binds its SHA256 to the source root, and then admits the exact declared files. Unsafe paths, unknown/missing entries, compressed streams, size/hash mismatches and malformed archives refuse. Up to230 physical entries are allowed:226 logical base files, at most three additional nonfinal16MiB fragments within a63MiB payload group, and its physical manifest. Byte bounds remain unchanged. An early227-entry assumption failed the large encoding fixture; the derived230 bound and a regression case correct that failure without reducing evidence.

`restorePrivateClosingExport` writes exact authenticated controls and volumes into a fresh0700 directory with exclusive0600 files, no-follow reads/writes, synchronization and readback. It verifies the complete source-volume layout and all logical/physical hashes before writing the original `complete.json` last. It preserves the original stage/commit evidence rather than manufacturing a new database COMMIT claim. A fresh private export reader then verifies the completed recovered tree. A failed later volume leaves no completion marker. Shared original control parsing was factored so normal and recovered source folders enforce the same checks.

Successful evidence explicitly distinguishes plaintextAuthenticated/sourceFileIntegrityVerified from normalRecoveryAdmission and completeBackup. The latter two remain false. Authentic decryption and matching export bytes do not establish historical authorization, external business completeness or a full runtime recovery point.

## Executed evidence

- Ten focused ZIP/index/delivery cases pass in2.06s, including unsafe/unknown/compressed/missing/incorrect entries, the physical-fragment regression, root/delivery index binding and the full-width104096 index. These parser/encoding vectors are not a maximum-size valid financial-domain or physical multi-terabyte restore proof.
- Actual pinned age1.3.2 in the local network-disabled Linux runtime: both genuine native synthetic3-volume export (2 retained closes) and the greater-than64MiB2-volume base encoding vector recover through `recoverEncryptedClosingExport` and the actual operator command. Fresh readers verify all original controls, volume manifests, declared files and reconstructed logical hashes. Independent standard age/ZIP decoding still matches the product output.
- Wrong-key and already-cancelled recovery refuse. An injected failure on a later genuine source volume leaves a private recovered folder without `complete.json`. Existing ciphertext corruption, fingerprint, missing/extra/link/permission/replacement, no-overwrite, encryption interruption and private source-spool checks still pass. The larger vector does not repeat every filesystem refusal; it establishes full large-export product/command recovery. All files and keys are same-host temporary synthetic fixtures.
- TypeScript, affected lint, whitespace and optimized Next/server build pass. No native accounting rerun was needed: no SQL, financial write, migration registration or grant changed. No publication, installation, real business records or spend.

Remaining: admitted operator capture/CLI routing, combined live-database-to-durable-export acceptance, coordinated database/application/security/provider/original-file recovery, durable independent/off-laptop retention, remaining domain capacity/business-rule gaps, release registration/packaging and owner/device/pilot acceptance. Crest OS remains NOT READY for real financial use.

Built/source identity matches `5c0b907d0652639b7557bbacfa40c624ce8c8c17b52cb767d73c2e7288b350cc`, schema167. Existing release images/distributions remain historical and were not relabeled.
