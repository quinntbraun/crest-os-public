# Historical closing cost inventory

Status: held candidate168. NOT READY for real business use.

Receipt links alone cannot detect an omitted expense or supplier draft. The source
verifier now independently reconstructs the registered167 cost reader's inventory
from retained immutable rows and operations already committed when each close was
recorded. It compares complete expense and supplier draft revision arrays, posted
cost projections with PostgreSQL row fingerprints, and supplier cancellation
originals. A root belongs when any historical revision or related posting is dated
through the period end; all its pre-close revisions are retained, including later
revisions moving the cost outside the month. Later committed activity is excluded.
Microsecond precision is preserved. Opening supplier balances without in-app draft
roots are excluded exactly as in the SQL reader's joins.

Posted row hashes preserve bigint values, canonical PostgreSQL timestamps, JSONB
review material and the closed UUID-array representation used for supplier
duplicate references. No monetary conversion passes through JavaScript numbers.
The existing complete source/domain/operation/audit verification runs first.

The result now exposes `retainedCostInventoryMembershipVerified:true`. This proves
recorded cost membership only. It does not prove external purchase completeness,
the approved cutover's complete historical basis, or all eighteen components'
historical inventories. Full source-component history, normal recovery admission
and readiness flags remain false.

Evidence:

- Seven targeted cost-history cases plus five component-history cases pass. They
  cover omission, changed copies, costs moved to later months, one-microsecond
  future revisions, unrelated future-only roots, missing/foreign operations,
  opening supplier balances, posted supplier hashes and cancellation membership.
- Native `period-close-source-snapshot168.test.mjs` PASS1/1,127004.1458ms,
  total128497.7704ms. Evidence:
  `.local/period-close-source-snapshot168-4e68c194-fb82-462e-93c3-9f6625c598fa`.
  Includes actual nonzero bank expense, two cost-verified exported closes,
  all221 source formats/streamed neutral reimport, genuine authenticated browser
  flows and encrypted database restoration preserving eight saved closes.
- After that native run, the opening-balance exclusion was corrected to join only
  existing historical draft roots before inspecting postings. Its targeted
  regression and a final-source replay of that native capture pass (two closes,
  seven component receipts). The native run itself predates this small correction.
- Final-source type checking, affected lint and optimized Next/server build pass.
  Older container/distribution builds remain historical.

No schema, accepted SQL, production authority or business rules changed. No real
records, publishing, owner installation, provisioning or spend.
