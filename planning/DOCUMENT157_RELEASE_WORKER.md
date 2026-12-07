# Current157 document worker release evidence

The a2a618013a5e6742dfa429a9377e3f54a064d47b application image is
sha256:2535bac8124338c295db99f43da76aa817053f8ce49bf1135ca816eb83ad1aa9.
Its build completed successfully with tracked source unchanged. No installed
owner application, production worker or provider configuration changed.

## Executed local acceptance

- Full Linux decoder/isolation: 103/103 pass, session18049,
  155631.482048ms; artifact
  .local/document157-linux-a7852a37-a0d5-4c93-8e77-b1361a2e2c02.
  JPEG/PNG/PDF/HEIC, adversarial formats, metadata removal, existing file/pixel/page
  bounds, timeouts and owned cleanup all remain enforced. The previously failing
  standalone unconfined-filter refusal now passes; missing pinned policy also
  refuses. No negative requirement was waived.
- Genuine mutual-TLS dispatcher to this image: 10/10 pass, session80648,
  9553.375295ms; artifact
  .local/document157-linux-c1149fb2-291c-47d0-aa0e-2860e9f34c19.
  All four formats, malformed refusal, compiled build identity, full inspected
  seccomp policy and owned temporary-policy cleanup are exercised. SQL/object
  transport seams remain; this is not installed owner authentication/storage.
- All10845 units/605 files pass, session58335, 23.45s.
- Actual image archive packaged:245120000 bytes,
  SHA256 be16d51fbffd04ddce831a590e42aa27f9c045d605762e5448ca2dc6596b5052.
  .local/document157-actual-distribution/build-manifest.json binds clean a2a61801
  source and appReleaseId a275e1f6ad310d5ca3d24d064471725605fbfa88.

The policy rationale and immutable upstream provenance are documented in
[FILE_WORKER_SECCOMP_PROFILE.md](FILE_WORKER_SECCOMP_PROFILE.md).
The nested Docker host's outer filter alone is insufficient. The fixed worker
policy is fully inspected before input, and its errno marker must be observed
inside the decoder before decoding.

## Coordinated recovery corrections and final acceptance

Coordinated157 acceptance on baa26387/session69377 failed after121989.8795ms,
at restored-finance stage postings. Artifact:
.local/owner-actual-return157-registered-b1301880-1fd5-4c40-a892-63810a06b70e.
The whole-instance posting verifier did not set transaction-local crest.business_id
before invoking source verifiers; the new actual-return verifier requires that
scope. Account-control recovery already sets it per business. The posting loop
now sets it from each retained event before verification. No SQL guard, financial
history, catalog hash, role grant or source comparison is relaxed. This changes a
compiled source input, so the earlier image cannot certify the corrected release.
Types and affected lint pass; new image and complete recovery rerun pending.
That is the intermediate checkpoint; final evidence follows.

Follow-up inspection found restored account controls still selected the older
opening-only report context, which explicitly rejects current owner-event
templates. Current157 now selects the exact v15 actual-return context and
requires/retains both feeSourcesTie and ownerSourcesTie in addition to every
previous ledger/opening/control check. Older release selectors stay unchanged.
The coordinated regression asserts these additional source ties. No SQL change.

On5e9470149924da4fa23fc37e71124db3ab7df5a5:

- Corrected production image build session94964 passes, tracked source stable.
  Image sha256:5f643a84d927d4700e262756331b684b12cb1af1a97a037467196fbaf7e94d8f.
- Archive packaging session9614c2 passes:
  .local/document157-recovery-final-distribution/build-manifest.json;
  image245114368 bytes,
  SHA256 1b9f57bfb34beaa5c53a6010f46b128ed29a0f5a4e400ef483e385937f4935ed;
  appReleaseId cc417a45f60a5b93ddaa942c81cc6f21249437a1.
- Genuine mutual-TLS final-image check session70246 passes10/10,
  10057.784641ms; artifact
  .local/document157-recovery-final-linux-9f9a3e41-6db1-49e2-8736-3ed559694356.
  All four valid formats and all four malformed refusals remain exercised.
- Normal current157 coordinated recovery session53118 passes1/1,
  161954.6442ms; artifact
  .local/owner-actual-return157-registered-b45cf37e-7558-4ac7-954a-b22f4eb1f6e5.
  Restores authenticated actual image archive, configuration recipe, database,
  8 published original/preview objects and2 quarantine objects. Exact table,
  financial and original inventory comparisons pass. All15 event postings,
  opening controls and owner/fee source ties pass. One session revoked, writes
  disabled, security/recovery epochs rotated. Image not activated; no reopening.
  Used destinations and uncertain object writes refuse. Current233-source
  CSV/neutral import and separate independent261-table encrypted restore also pass.

Only the two recovery verifier source files changed since the full103-case
isolation/10845-unit evidence above. That earlier evidence is retained with its
original source; it is not a new full-suite acceptance of5e947014.

## Still required

Normal current157 coordinated recovery is now demonstrated locally. Local loopback
recovery does not establish live object retention, independent backup custody,
provider revocation, old-runtime credential fencing, physical iPhone acceptance,
off-laptop restoration or production installation/activation.
