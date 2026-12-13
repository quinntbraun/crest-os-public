# Historical statement-plan calculation replay

Status: held candidate168. NOT READY for normal runtime or real business use.

`period-closing-statement-plan-history.ts` follows reconciliation membership
verification for every retained close. It independently recreates registered167's
legacy initial, opening and continuing statement calculations from the retained
business basis available by closing time. This supersedes the calculation gap
recorded in PERIOD_CLOSING168_RECONCILIATION_HISTORY.md; that membership helper
still accurately reports that it alone does not replay calculation status.

The replay selects historical matching-draft heads and immutable statement rows,
channel/opening evidence, opening bank timing, journal lines and money movements.
It recomputes signed allocations, row matching, source remainders, supported timing,
book/source/statement ties, all readiness checks, exact ledger identity and the full
canonical plan hash. Continuing statements carry prior opening/movement timing
and require current ancestor approvals/drafts/plans. Ancestor traversal is bounded
to1200 links with cycle refusal. Source selection uses posting/operation time at
close; statements can extend beyond the month, so each plan applies its own end
rather than incorrectly truncating all source events at the close period end.

The saved current/needs-review status, current plan hash and ancestor-review reason
must equal the independently reconstructed result. A later backdated posting,
matching edit, reopening draft copy or renewed approval cannot silently rewrite
the historical status. Legacy unsupported opening coverage and absent approvals
remain governed by the preceding membership verification. Registered equations,
accepted SQL/candidate bytes and runtime authority are unchanged.

This requires the existing full retained domain/operation/audit checks first. It
replays statement calculations, not every internal financial report-context
validator again at each historical timestamp, external bank completeness, original
file availability or production authentication. Remaining component histories and
normal source/export/recovery admission are still required; overall readiness
flags remain false.

Evidence:

- Thirteen targeted cases pass for all three formats, exact matched ledger rows,
  supported timing, rehashed forged plans, changed matching drafts, legitimately
  stale status, later/backdated records, continuing ancestry, changed parent
  drafts, carried unmatched movement cents and ancestor cycles. These are supplied
  business-basis vectors, not assertions of complete authorized domain workflows
  for every format/continuity branch or maximum chain capacity.
- Actual prior bank closing source independently replays both original plans.
- Full native workflow PASS1/1,130675.4992ms,total132303.0323ms. Evidence directory:
  `.local/period-close-source-snapshot168-b3f132fb-48c8-47a2-a8bd-7ad26d3b5d0a`.
  Both genuine bank-case closes/export verification execute this new replay after
  reopening and reconciliation renewal. All221 source formats/streamed reimport,
  mutation barriers, authenticated390/1440 browser workflows and encrypted
  independent-cluster database restoration preserving eight closes pass. Actual
  positive bank proof covers the current initial-continuous plan; legacy and
  continuing-chain arithmetic coverage above is targeted supplied-basis evidence.
- Types, affected lint and whitespace checks pass.

No production installation, publishing, real data, paid provisioning or spend.
Source-history/boundary completion, normal runtime/export/recovery admission,
coordinated original-file/off-laptop recovery, final distributions, private access,
owner setup and physical iPhone launch acceptance remain open.

Fresh optimized application/server build passes. Existing container and distribution artifacts remain historical.
