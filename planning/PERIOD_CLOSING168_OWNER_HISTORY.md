# Historical owner matching and custody inventory

Status: held candidate168. NOT READY for normal runtime or real business use.

`period-closing-owner-history.ts` now runs for each retained close after complete
retained domain/operation/audit verification. It reconstructs registered167 owner
matching rows for every evidence root ever dated within the period by closing
time, selecting its latest historical revision and immutable channel metadata.
Active matching and alias actions account for pre-close releases; original receipts
are retained exactly. Later revisions/actions cannot replace closing-time state.

Correction status independently maps original custody consumption coordinates,
ordered by consumption ID, to restored lot coordinates and tests overlap against
saved match slices. Alias status reproduces current revision/root/link conditions,
including released/stale links and alias roots used as canonical roots. Recorded
matching-state precedence remains source_changed, alias_changed, active/stale,
or unmatched. Canonical alias snapshots and the complete component fingerprint
must match. An indexed incoming-alias set avoids scanning all links for each bound
link; targeted cases pass after this equivalent indexing follow-up.

Custody inventory reconstruction selects all mixed-personal channel versions
through the boundary, including archived history, and the latest non-superseded
initial/interval review heads available at closing. It requires exact original
receipts and recorded evidence-order bindings/heads, validates baseline or ordinal
hash points and original snapshot membership, and checks both legacy and current
component hashes. Registered channel/review/content capacities remain enforced.

This does NOT yet independently rebuild fresh custody source inventories or the
current/predecessor-current status calculation. That explicit flag and overall
history/admission/readiness remain false. Original source validity is checked by
the existing complete domain verifier first; this adds historical selection and
status reconstruction, not external completeness or production authority.

Evidence:

- Eight supplied-basis cases pass: matching and custody membership omissions,
  match releases with closing-time cutoff, future revisions/replacements,
  superseded custody heads, alias release invalidation, exact corrected source-
  cent overlap and ordered baseline evidence membership. These are consistency
  vectors, not new complete authorized transactions for every positive branch.
- Existing SQL capture matches one channel version and one genuine custody review;
  both bank close captures match the empty owner matching/custody inventories.
- Full native workflow PASS1/1,130751.2611ms,total132319.9602ms. Evidence directory:
  `.local/period-close-source-snapshot168-6c2066cd-d09c-420d-9d57-6671a7278bb6`.
  Actual SQL original-basis comparison verifies one custody channel/review. It has
  zero owner matching roots; nonempty matching/alias/correction branches are the
  supplied-basis cases above, not a claimed positive native owner-match close.
  Both bank closes, all221 source formats/streamed reimport, mutation barriers,
  authenticated390/1440 workflows and encrypted independent-cluster database
  restoration preserving eight closes pass with this verifier active.
- Types, affected lint and whitespace checks pass.

Remaining work includes fresh custody-source status and setup/opening history,
valid domain export boundaries, normal source/export/recovery/runtime admission,
coordinated original-file/off-laptop recovery, final release packaging, private
access, verified owner setup and physical iPhone launch acceptance. No accepted
SQL/schema bytes, production installation, publishing, real records, paid
provisioning or spend changed.

Fresh optimized application/server build passes. Existing container and distribution artifacts remain historical.
