# Current154 decoder image and actual-image recovery

## Actual compiled candidate

A real Docker application image was built from clean5725aa63 with pinned base/lock/native
tool inputs; source/head/tree stayed unchanged throughout. Buildsession69127,exit0:
.local/document154-candidate-image/result.json and build.log.
Image:sha256:d729f6e6e595a06af35ab78eae7b9e4bdf855f8f28addbeb076ebba8a9480214.
App release:88f0dd43ad57ed59997c89efff7185b3a4d4f4c0.
Runtime source hash:88f0dd43ad57ed59997c89efff7185b3a4d4f4c08202fb535a20003dc08f8e35.
Registry remains154/766dad9f553535c6e78ee847f1527b6b795f99244d6a24a26dcfcdc6be4c3dac.
No service/profile installation or application activation occurred.

## Linux format and limit evidence

The trusted disposable Linux operator harness has Docker CLI/socket access; the decoder
containers retain no network, mounts, socket, root user or additional capabilities.
Only public source/config/test paths were mounted read-only into the operator harness.
Its private test certificate directories use tmpfs. Harness setup added OpenSSL and the
candidate image's pinned qpdf to the older cached harness, not to the web runtime.

-10cases pass through real mutual TLS and createLocalSandboxValidator:
 .local/document154-linux-60c52f6e-f26e-4773-bbe5-280f59725e3a,
 session72513,exit0,9142.875692ms. JPEG/PNG/PDF/HEIC decode, source/checksum/preview
 checks and malformed-file refusal pass. Embedded image identity equals the source;
 the HEIC fixture is extracted from the checksum-verified upstream source archive.
-32PDF cases pass:
 .local/document154-linux-5e651a50-e12a-48fd-8d76-45c01754c66f,
 session91230,exit0,47118.015788ms. Includes encrypted/active/malformed inputs,
 25MiB/100page boundary, raster limits, isolation and watchdog behavior.
-Broader image/PDF/HEIC attempt:
 .local/document154-linux-b898e4fc-426c-49b6-921f-ec1f1729677c,
 session48238,exit1,107515.136375ms.68/76cases pass. All HEIC cohorts and
 JPEG/PNG cases except the standalone seccomp-negative test pass. Six PDF parent
 failures were missing fixture qpdf; the later32case PDF run resolves that tooling
 failure. The standalone seccomp failure remains UNRESOLVED, not waived.

The observed Docker Desktop normal container reports Seccomp:2/Seccomp_filters:2;
seccomp=unconfined reports Seccomp:2/Seccomp_filters:1 from an inherited outer filter.
The entrypoint's Seccomp:2 check therefore cannot independently establish that the
requested worker filter was installed on this nested host. The actual dispatcher
still inspects exact HostConfig.SecurityOpt before starting/passing bytes; its existing
guard rejects unconfined/custom/missing profiles. Do not weaken the test or count this
as complete Linux-host negative-isolation acceptance. An appropriate verified release
host/runner and current exact-source checks remain required.

Initial transport attempts failed only on harness tmpfs/OpenSSL setup and remain in
.local/document154-linux-b3389801-96f5-4df0-9edb-5ca166d58941 and
.local/document154-linux-248681c4-d2eb-44ed-b462-cee62df2ca09.

## Actual archive recovery acceptance

Registered152/153/154 recovery support now accepts an actual authenticated application
archive, using the existing recovery image verifier. It imports the exact verified
archive and probes compiled/file identity in an isolated container before applying
database roles/dump. It never starts an application/worker service. Synthetic fixtures
retain their original path. Parent evidence requires actual-image restoration and
nonactivation for actual distributions, or the original synthetic assertion otherwise.
No financial/database/recovery comparison was removed.

4c3363f1 added this support. Its first native attempt(session44878,98192.056ms)
reached the old synthetic-only parent assertion and failed; evidence retained in
.local/owner-money154-catalog-893a7b47-74b0-4054-bd25-085c21eee0f7.
976a6f45 corrected that assertion without changing application Docker inputs.

A fresh clean976a6f45 source archive and the same compiled image were packaged by the
normal release manifest machinery:
.local/document154-actual-distribution-retry/build-manifest.json.
The exact244772864-byte image archive hash is
af701a5040f6b5529c0a785be82781809645234ae138cc38ddc6cefd17d53bcb.
Original failed candidate archives remain separate.

Native session36497 passes1/1,exit0,139720.3028ms:
.local/owner-money154-catalog-e97a5de1-6e94-4b56-a567-0778f431e788.
Normal232-source/236-file export, independent260-table/72-role database restore and
full included financial/source/original equality still pass. Coordinated encrypted
recovery restores the actual source/config/application archive and8published/
2quarantine objects. The imported application's authenticated archive hash and embedded
compiled/file identity match. Two business epochs rotate; writes remain off and two
sessions are invalidated. Used destinations refuse; uncertain writes stay retained.
The standalone database round-trip also passes.

This is an actual-image local rehearsal with synthetic business data. It is not an
off-laptop/independent-host drill, live vault/key durability proof, provider revocation,
old-runtime credential fencing, physical phone acceptance, or completeBackup. The
restored application was NOT started. Its dataset is two approved-opening businesses,
separate from the genuine MFA multi-action dataset.

## Publication and remaining full goal

Read-only GitHub inspection on2026-11-27 found public main atd4adeb78/PR115 and no open
PRs. The current local work is not published or backed by current hosted CI. Retain the
public privacy/provenance review, protected-branch process and full exact-source checks.

Next pursue unresolved Linux-host isolation/deployed current worker/storage and remaining
approved financial corrections/dedicated/AP/custody/legacy/external/continuity/close,
operations/Calendar, owner finance facts, live independent backup/provider/credential
fencing, access/physical phone/off-laptop and final security/release/install/publication.
Goal active. Actual Crest use NOT READY. Rough coding75–85%,low confidence.
Repository/evidence context sufficient;$0 spent.

