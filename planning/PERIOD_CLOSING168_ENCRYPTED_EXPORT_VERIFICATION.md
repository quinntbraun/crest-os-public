# Verify a copied encrypted closing export

`readEncryptedClosingExport` validates an existing completed encrypted delivery on private Linux storage. Its caller must supply the completion SHA256 retained from the original producer receipt. Computing a new fingerprint from the copy under inspection is not an independent custody check. Fingerprint equality binds bytes; it does not establish authorship, external completeness or genuine business facts.

The actual offline operator command is:

```sh
node --conditions=react-server scripts/verify-closing-export-delivery.mjs "/absolute/private/copied-delivery" "<original-completion-sha256>"
```

The command is read-only, needs no database, private key or network, and prints only counts and explicit verification/assurance flags. Invalid input, wrong fingerprints, cancellation and filesystem failures return a fixed review-required error and a nonzero exit. Success verifies ciphertext integrity, not decrypted plaintext authentication. It does not activate a capability or import business records.

## Enforced contract

- Strict `crest.encrypted-closing-export-delivery.v1` fields, version, false normal-recovery/complete-backup claims, valid generated filenames, byte bounds and SHA256 values. Encrypted control metadata must occur exactly once in the final ciphertext slot with identical descriptor fields. Unknown fields, duplicate JSON keys, unsafe filenames and duplicate descriptors refuse.
- The dedicated encrypted-delivery JSON parser accepts at most104097 ciphertext descriptors:100000 closing volumes plus4096 base volumes plus one control archive. Its32MiB byte and existing depth/node/integer/Unicode safeguards apply. Ordinary recovery JSON and the original source-volume root parser bounds stay unchanged.
- Canonical owner-private directory, exact members, owner-private regular files, single links, no-follow opens, stable descriptor/path metadata and per-file length/hash checks. Every ciphertext is verified before the reader returns. The original completion file and completed directory metadata are pinned for later reads; directory changes, replacement or changed completion records refuse.
- Complete membership is scanned once; immutable directory metadata is subsequently checked rather than repeating a full directory scan for every file. Initialization and later verified reads remain cancellable. Each later read is restricted to a declared ciphertext and checks its bytes/hash again. Individual buffers are bounded by the existing129MiB ciphertext ceiling; verification hashes through64KiB buffers.
- Evidence requires explicit `forOperator()` or `forDecryption()` access and refuses JSON serialization. CiphertextIntegrityVerified is true only for the checked byte set; plaintextAuthenticated, normalRecoveryAdmission and completeBackup remain false. The reader does not decrypt, apply, render or create a runtime recovery point.

The producer now uses this same strict manifest parser before writing completion and rechecks final directory membership after ciphertext readback. The delivery format/field layout and historical valid artifacts remain unchanged.

## Evidence

- Four focused manifest cases pass in1.02s, including the full104097-descriptor boundary and refusal of one additional descriptor. This proves parser capacity, not a physical full-size multi-terabyte archive or maximum-size valid financial-domain capture.
- Actual Linux, network disabled/read-only source, pinned age1.3.2: both native synthetic3-volume delivery and the greater-than64MiB2-volume base encoding fixture pass the fingerprint-bound reader and fresh-process offline command. Standard age/ZIP decryption and fresh recovered-spool verification still preserve every original file. Wrong fingerprints fail the CLI without printing paths, private keys or business data.
- The native3-volume delivery additionally exercises missing ciphertext/marker, extra members, changed completion bytes with unchanged JSON meaning, insecure permissions, symbolic/hard links and replaced directories. Fresh-reader and already-open-reader refusals are checked where applicable. Both fixture sizes reject changed ciphertext on new and pinned reads. Wrong-key, failed-encryption/no-completion/plaintext-cleanup and existing private source spool checks still pass. Files, keys and copies are disposable same-host synthetic fixtures, not actual off-laptop retention or production filesystem acceptance.
- TypeScript, affected lint, whitespace and optimized Next/server build pass. No SQL, migration registration, grants, financial behavior, installed release or actual owner configuration changed. No publication, real records or spend.

Full operator capture command admission, verified decryption/recovery integration, coordinated original files/application metadata, durable independent retention, candidate registration/packaging and owner/device/pilot acceptance remain unfinished. Real use remains NOT READY.

Built/source identity matches `0fedb43ba1297e1d080870666c3f669cb6824163733cc5c8ea943b42f8aba249`, schema167. Existing images/distributions remain historical.

Follow-up: `PERIOD_CLOSING168_ENCRYPTED_EXPORT_RECOVERY.md` adds the actual authenticated portable-export recovery command and fresh recovered-folder verification. Application/database/original-file recovery and normal admission remain separate.
