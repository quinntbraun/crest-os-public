# Workflow capacity: indexed draft/outcome relationships

Status: held candidate168. Workflow read bottleneck removed; overall capacity and
normal runtime/export/recovery admission remain incomplete. Real use is NOT READY.

Both the typed workflow parser and historical workflow reconstruction previously
scanned every pending draft for each unbilled outcome. With10000 pending drafts and
6000 work outcomes this meant60000000 draft visits, before selected-outcome lookup
costs. This was unnecessary work on the closing review/export path.

Both now index outcome-to-draft relationships once. The typed parser also uses a
set for the supplied pending-draft IDs, preserving exact membership, duplicate
refusal and job/customer scope checks. The historical index preserves sorted draft
order and the previous includes/set semantics. No source fields, SQL, financial
rules, fingerprint material, storage capacities or accepted candidate bytes change.

Evidence:

- Three focused capacity cases plus ten historical workflow regressions pass
  (13/13,955ms test-suite duration; not a portable load benchmark).
- A typed workflow vector contains10000 drafts and6000 unbilled outcomes, fits
  within7340032 bytes, and preserves every draft/outcome link. Extra/incorrectly
  scoped links refuse, unordered membership remains accepted as before, and the
  existing10000-item limits still refuse overflow.
- This is a valid typed component wire, not a new assertion of a complete authorized
  transaction history or ready financial plan at that size. It does not close the
  full valid-domain size/node/cumulative export acceptance requirement.
- Cached genuine native SQL business captures replay through the whole221-source
  verifier: populated business and both retained bank closes pass, with source
  history consistency true and normal recovery admission false. Cache basis:
  `.local/period-close-source-snapshot168-4d6e1261-507f-4055-9bdf-5b8459bc1cf8`.
  A new database/browser/restore fixture was not repeated for this equivalent
  relationship-index change; the preceding accepted full native run remains
  historical evidence of the unchanged workflows.
- Types, affected lint and whitespace checks pass.

Next capacity/release work includes complete valid close evidence at byte/node and
cumulative volume boundaries, inherited base-source limits, normal operator export
and recovery admission, coordinated original-file/off-laptop restoration, final
release packaging, private access, owner setup and physical iPhone acceptance.
No production installation, publishing, real data, paid provisioning or spend.

Fresh optimized application/server build passes. Existing container and distribution artifacts remain historical.
