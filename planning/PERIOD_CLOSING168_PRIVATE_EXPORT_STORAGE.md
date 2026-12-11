# Candidate168 private export storage

Added a Linux-only private staging writer and verified reader for the streamed source volumes. Directories must be canonical, owner-private and owned by the running operator. Files use exclusive creation, no-follow opens,0600 permissions, flush-to-filesystem and verified readback. Volume directories and the parent are synchronized. Supplied files must match exact declared names, byte counts and hashes. Duplicate/out-of-order volumes, scope mismatches and undeclared files refuse.

The caller writes volumes during its repeatable-read/read-only snapshot. Only after COMMIT succeeds may it call `finishCommittedSnapshot`. Finalization independently rereads every volume/file, writes and synchronizes the root manifest, then writes and synchronizes the completion marker. Interrupted stages remain incomplete; there is no overwrite, stale-attempt takeover, automatic retry or deletion. A fresh reader requires the complete marker, matching stage/root identity, exact directory membership and all declared hashes. Reads stay bound to the original validated metadata and verify requested bytes again. This mechanism does not itself establish the caller's database COMMIT or historical authorization.

Root/volume parsers enforce the specific held protocols and scope. A dedicated32MiB root-index JSON parser supports the root's declared maximum volume count while ordinary recovery JSON remains8MiB and retained-close JSON remains12MiB. Existing duplicate-key/NUL/integer/depth/node safeguards remain.

## Corrected producer bug

Strict storage parsing caught the part formatter spreading a structurally typed full capture into its manifest. This included extra source metadata and could replace the part profile. The formatter now explicitly selects only business ID, snapshot token and observation time. A regression test passes a rich capture and requires the exact valid part protocol with no source rows. Native export acceptance now parses root and volume manifests strictly. Old malformed held artifacts are not normalized or promoted; no normal release used them. New spool timestamps also use the application's required six-digit UTC representation.

## Evidence

- Actual Linux filesystem checks pass in the existing local application runtime with the current tooling mounted read-only and networking disabled. Tests verify fresh-process readback, interrupted-stage refusal, corruption, symbolic/hard links, extra files, insecure permissions, sealed scope and no overwrite. A completed candidate is then reopened successfully by a separate container after the writing container exits, using a temporary named disk volume. The test volume is removed only after verification. `.local/period-closing-export-files-linux-proof.json` contains proof flags only.
- This proves filesystem synchronization/readback and process/container persistence on the local Docker host. It is not a power-loss test, independent/off-laptop restore, production filesystem/provider acceptance or encrypted vault integration. The spool contains owner-private plaintext export files.
- Targeted part/CSV/workbook tests pass7/7,11.29s, including the rich-capture regression and large encoding vectors.
- Native29390 PASS1/1,89292.4694ms (90934.0227ms total), `.local/period-close-source-snapshot168-33307001-a4c8-4dbd-b7aa-5b13d54b9e61`: strict manifests, streamed all221-source neutral reimport, original accounting cycles and authenticated browser recovery/retirement all pass. The filesystem test separately replays native synthetic business rows; it does not claim a combined live-database/Linux-spool failover proof.
- Affected lint, TypeScript and whitespace checks pass. Fresh optimized Next/server build succeeds with local source identity `670888cba310367e53a4b11d28ea265842bbf086888b8af2cf912a90c19ad9ae`, schema167. No container/distribution was relabeled or installed.

## Remaining essentials

Integrate the spool with the admitted operator/export workflow, encrypted delivery and coordinated recovery; preserve the COMMIT-before-completion order. Full application/metadata/original-file restore including close evidence, complete retained component/history links, remaining size/base-source admission boundaries, candidate168 registration and fresh release distributions remain open. Independent recovery, deployment and owner facts/access/device pilot remain required. All manifests deny complete backup and normal recovery admission. Real use is NOT READY. No publication, installation, real business records or spend occurred.
