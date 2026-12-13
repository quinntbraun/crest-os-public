# Retained close review selections

Status: held candidate168. NOT READY for real business use.

Several close components contain projected review IDs and approval flags rather
than full original receipts. The source verifier now reconstructs their latest
original selections from retained committed operations, scoped to the business,
period and item/group, using only operations committed no later than the close.
The highest review sequence wins independently of export order. Future reviews
cannot replace a historical selection.

Covered projections: cost reviews, work disclosures, balance reviews, cost
duplicate reviews and document duplicate reviews. Expected item membership comes
from the existing typed cost/workflow/balance/duplicate component parsers. Every
projected row must match the selected original operation, sequence, decision and
available source metadata. Source currency and disclosure/distinct/verified flags
are recomputed against the exact original item/group, source fingerprint and
period generation. Missing/extra/duplicate projected rows refuse. Balance
verification additionally requires matched/kernel-verified source state.

These are supplied-record consistency helpers, not authorization capabilities.
Complete retained domain/operation/audit proofs run before them. The source result
records projected/selected counts and `retainedReviewSelectionsVerified:true`.
Complete underlying historical inventory membership for all eighteen components
is not established by this change. Full component-history, normal recovery
admission, complete-backup and readiness flags remain false.

Evidence:

- Twelve adversarial unit cases pass across all five projection families. They
  include fabricated/missing IDs, altered sequence/decision/current state, changed
  items, stale period generations, out-of-order original sequences, future reviews,
  missing/duplicate rows and a foreign original.
- Actual retained synthetic close replay passes.
- Native `period-close-source-snapshot168.test.mjs` PASS1/1,127425.5216ms,
  total128990.8041ms. Evidence directory:
  `.local/period-close-source-snapshot168-da13c36d-d386-4d9e-b4f6-6562f4d6f4fb`.
  Actual exports require nonzero selected originals, verify all221 declared business
  sources and streamed neutral reimport, authenticated390/1440 browser flows and
  encrypted database restoration preserving eight saved closes.
- Type checking, affected lint and the fresh optimized Next/server build pass.
  Existing container/distribution stamps remain historical.

No schema, accepted SQL, production authority, installation, publishing, real
records, provisioning or spend changed.
