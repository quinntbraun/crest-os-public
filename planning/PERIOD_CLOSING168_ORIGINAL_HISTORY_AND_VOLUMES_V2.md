# Original custody history and source-volume manifest v2

Status: held candidate168. Source-component history consistency checking complete;
normal runtime/recovery admission and real business use remain NOT READY.

This resolves the specific original-snapshot gap in
PERIOD_CLOSING168_COMBINED_HISTORY_AUDIT.md. All18 closing components have typed
scope/fingerprint checks and retained historical source reconstruction; original
custody snapshots are now independently rebuilt as well. This is a claim about
internal consistency of supplied records, not historical authorization, source
authenticity, external completeness or production readiness.

`period-closing-custody-original-history.ts` checks every retained initial/interval
review, including superseded reviews and records not selected by any closing.
At each retained operation committed_at boundary it rebuilds the entire source
and requires exact JSON equality and the row's original source hash. Source heads,
all evidence roots, movements/boundaries, fee attribution, personal funding,
matching/correction/alias history and opening references must all match. A genuine
original may be stale at closing; its original source must still reconstruct.

Boundary decision: registered review INSERT fences hold finance_controls FOR UPDATE
while verifying/saving current source; the command then marks its operation
committed without changing collector inputs. Other relevant finance/evidence/alias
mutations use the same fence. The retained operation committed_at is the logical
command completion marker, not a newly claimed PostgreSQL transaction-commit
clock. It provides a consistent reconstruction point for these nonposting reviews.
Builders are reused only for equal timestamps; only one boundary builder is kept
at a time, avoiding an unbounded cache of full business snapshots.

After complete baseline/domain/audit proofs, all original custody sources, and all
retained closing component checks pass, the supplied-record verifier now returns
sourceComponentHistoryLinksVerified:true. Normal recovery admission, complete
backup and real-use flags stay false. Existing narrow helpers' false flags still
accurately describe what those helpers alone do not establish.

Export protocol decision:

- Newly emitted root manifests use schemaVersion2 and
  crest.period-closing-source-volumes.v2 with the checked source-history flag true.
- Historical schemaVersion1/profile v1 roots remain readable only with their
  original false source-history flag. Their bytes and historical claims are not
  rewritten or promoted. Mismatched version/profile/assurance combinations refuse.
- Base and individual close volume formats remain v1; their identities, hashes,
  file layout and private storage semantics are unchanged. Root parsing exposes
  formatVersion and the recorded source-history claim; parsing is not verification
  of authenticity, backup completeness or permission to activate recovery.
- Both root versions still require normalRecoveryAdmission, completePortableExport
  and completeBackup false. This is a manifest version, not a registered database
  migration or installation.

Evidence:

- Sixteen custody tests pass (nine freshness plus seven original-history cases),
  including both original families, later changes, superseded originals, a rehashed
  future finance watermark and an omitted evidence root with a retained maximum
  revision counter. These supplied-basis vectors are not complete domain workflows.
- Four manifest tests pass for v1/v2 reading, unchanged volume identities, refusal
  of relabelled/mismatched flags and refusal of backup/portability/admission claims.
- Cached genuine populated business passes the whole221-source verifier with zero
  closes and one original interval custody snapshot reconstructed. This is a full
  supplied-source check, not merely a direct helper assertion.
- An actual historical three-volume v1 export remains readable with its false
  source-history flag and original version intact.
- Full native workflow PASS1/1,130663.5827ms,total132205.0272ms. Evidence directory:
  `.local/period-close-source-snapshot168-4d6e1261-507f-4055-9bdf-5b8459bc1cf8`.
  Actual SQL basis reconstructs one original interval review. Bank export asserts
  the new root version/true history flag, then round-trips all221 source formats
  and streamed neutral reimport. Mutation barriers, authenticated390/1440 flows
  and encrypted independent-cluster database restoration preserving eight closes
  pass. Nonzero original initial reviews/max-chain/domain-capacity scenarios are
  not established by this particular native fixture.
- Types, affected lint and whitespace checks pass. Accepted SQL bytes and schema
  registration167 remain unchanged.

Next release gates are valid domain size/node/cumulative export acceptance, normal
runtime/export/recovery admission, coordinated original-file/off-laptop recovery,
final distributions, secure access, verified owner setup and physical iPhone launch
acceptance. No production installation, publishing, real data, paid provisioning
or spend changed. The overall project goal remains active and incomplete.

Fresh optimized application/server build passes. Existing container and distribution artifacts remain historical.
