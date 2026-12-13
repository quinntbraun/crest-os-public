# Historical custody freshness replay

Status: held candidate168. NOT READY for normal runtime or real business use.

`period-closing-custody-status-history.ts` independently rebuilds registered167's
fresh initial/interval custody source inventories at each saved closing time, then
recomputes sourceCurrent, superseded, predecessorCurrent, checkedReviews and current
status. This closes the fresh-source/status gap recorded in PERIOD_CLOSING168_OWNER_HISTORY.md; the
membership helper still correctly reports that it alone does not do this replay.

The historical basis selects financial events by posting time and operation-backed
rows by commitment time. Rebuild includes all retained channel movements (even
book dates outside the requested interval), lots and journal boundaries, embedded
receipt fee attributions, personal funding splits/typed source fingerprints,
complete latest evidence-root membership, matching/correction claims, alias action
history and all four global source counters. Opening approval/channel evidence,
cutover boundary and initial opening sequence are retained exactly. Full canonical
source hashes are recomputed; matching balances or unchanged finance sequence alone
are insufficient to establish freshness.

The existing boundary arithmetic moved unchanged into the shared pure helper
`custody-financial-boundary-replay.ts`, used by both historical saved-source proofs
and fresh replay. Prior fixed business/financial source verification still runs
first; this is not standalone domain validation or recovery authority. Existing
source capacities remain in force. Interval predecessors are walked with a256-link
bound and cycle refusal; each predecessor's source and replacement state is checked.
No accepted SQL/schema bytes or registered business equations changed.

Evidence:

- Nine targeted supplied-basis cases pass: exact zero-activity initial and interval
  source bodies, global financial changes, later backdated events, matching changes
  with unchanged balances, review replacement, predecessor chains/cycles,
  superseded parents and later fee attribution without a finance-sequence change.
  These are arithmetic/membership vectors, not complete authorized transactions.
- Six existing custody matching-source/initial-source cases also passed after the
  shared-boundary extraction (15 total before the added attribution case).
- Offline actual retained SQL basis replay matches the complete original interval
  source hash and its recorded status, not merely its balance.
- Full native workflow PASS1/1,131013.6412ms,total132592.6256ms. Evidence directory:
  `.local/period-close-source-snapshot168-7335a3df-45b4-4474-9a80-c8a8549c1904`.
  Actual SQL original-basis comparison checks one interval custody review and one
  fresh source replay. It does not establish a new native positive initial-review
  or maximum predecessor-chain scenario. Both bank closes,221-source formats and
  streamed reimport, mutation barriers, authenticated390/1440 flows and encrypted
  independent-cluster database restore preserving eight closes pass with this
  verifier active. The shared saved-source proof also passes in the full pipeline.
- Types, affected lint and whitespace checks pass.

Setup/opening history coverage, full source closure and valid export boundaries,
normal runtime/export/recovery admission, coordinated original-file/off-laptop
recovery, final distributions, secure access, owner setup and physical iPhone launch
acceptance remain open. Overall history/admission/readiness stay false. No production
installation, publishing, real data, paid provisioning or spend changed.

Fresh optimized application/server build passes. Existing container and distribution artifacts remain historical.
