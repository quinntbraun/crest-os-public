# Retained closing component receipts

Status: held candidate168; NOT READY for real business use.

The closing source verifier now traverses all eighteen typed retained component
snapshots and binds their explicit operation references to committed operations
from the same business, committed no later than the close (microsecond precision).
Embedded original receipts must equal the retained operation result exactly.
Expense, supplier draft and receipt revision images use only their canonical
schemaVersion1 expense/draft/record result wrappers. Missing operations, altered
copies, extra fields, foreign businesses, pending operations and future commits
refuse. The existing prior source verifiers still verify the operations' domain
history and audits; this additional step connects the historical close copies to
those originals rather than relying on each copy's own hash.

This does not reconstruct historical inventory membership or mutable projections.
`embeddedComponentReceiptsLinkedToOriginals` is true after verification, while
`sourceComponentHistoryLinksVerified`, normal recovery admission and readiness
remain false. Do not equate the narrower receipt proof with full history closure.

Validation:

- Five adversarial unit cases pass, including nested/repeated receipts, canonical
  wrappers, changed payloads, missing/foreign/pending operations and a one-microsecond
  future commit. Type checking and affected lint pass.
- Retained synthetic capture replay verifies two closes and seven component
  receipts/references without recreating the fixture.
- Native `period-close-source-snapshot168.test.mjs` PASS1/1,127141.8136ms,
  total128639.5885ms. Evidence directory:
  `.local/period-close-source-snapshot168-cb070eb7-0df2-4bb6-afce-32612238ea8c`.
  The actual database capture requires nonzero linked receipts and verifies all221
  sources, CSV/Excel/neutral and streamed exports, authenticated390/1440 browser
  flows, and encrypted whole-database restore with eight saved closes.

No SQL, registered migration, production authority or business rule changed.
No installation, publishing, real records or spend.
