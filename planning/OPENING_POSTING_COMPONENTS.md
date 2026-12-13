# Typed opening posting components and shared storage

November25 implementation checkpoint under ACCOUNTING12/P27. This continues
the full opening/cutover goal; it is not a replacement for atomic posting,
ordinary collections/refunds/settlements, corrections, reports or launch gates.
Registered143 and the installed owner application remain unchanged.

Current follow-through: the next three held parts now implement and verify the
actual atomic writer and deferred effect checks. See [atomic posting](OPENING_ATOMIC_POSTING.md).
The storage-only boundaries and next-step list below retain this earlier slice's
scope; ordinary consumers/reports/corrections/UI/export/recovery are still pending.

## Implemented components

Held `20270303180000_opening_posting_components.sql` expands the freshly resolved
approved journal into deterministic individual ledger/subledger components.
AR becomes one component per retained customer charge; funds becomes one per
customer-owned held item, preserving its root and refund ceiling; AP becomes one
per original supplier bill. Every other typed balance and the balancing equity
line retain their exact original source. Every component has an exact plan-leg
sequence, component sequence, source/version/hash, account/version, debit/credit,
customer and retained item identity where applicable, and complete source snapshot.
Each leg's expanded debit/credit sums must equal its approved aggregate exactly;
the complete component totals must match the plan. No floating point is used.

`prepare_fictional_opening_posting` resolves current sources and derives the plan
again, then returns these components and a deterministic canonical component hash.
It remains read-only, finance-authorized, fenced and nonposting. Ordinary web and
the preview role cannot call the private component builders directly. The full
source material hash already binds every original line/root/bill and its order;
the component projection does not change the approved aggregate plan hash.

The aggregate journal plan alone cannot be inserted as anonymous AR/funds/AP
control lines. ACCOUNTING3 requires customer and receivable/funding dimensions.
The eventual writer must insert individual journal lines linked to the shared
subledger records and these components. This expansion is that required bridge.

## Closed shared storage

Held `20270304180000_opening_posting_storage.sql` adds:

- `opening_cutovers`: immutable primary cutover, approved plan, operation/audit,
  financial group/event, exact date/instant/zone and recovery/actor provenance.
  V1 retains one primary cutover per business; later errors use linked corrections.
- `opening_posted_components`: immutable exact typed component snapshots, approved
  account versions, mapping/customer pins and shared receivable/fund-lot/AP links.
- `opening_receivable_origins`: original charge-evidence SHA and legacy reference
  identity, independent of customer selection, with stable internal UUID and source.

All three are forced-RLS and retained. No application or preview read/write grant
is added. The storage proposal alone cannot perform an opening transaction.

The shared `receivable_items` parent now has mutually exclusive invoice/opening
origins. An opening receivable uses its remaining cutover charge and original due
date, without issuing a new invoice or creating revenue. External identity does
not rely on newly generated UUIDs.

The shared `funding_origins` parent has mutually exclusive payment/opening-root
branches. The ordinary payment branch still requires its customer and payment.
An opening root contains remaining held money, not a second receipt. Existing
retained source schedules can have several customers' items in one historical
root; only this opening branch permits the root customer to be unassigned. The
writer/verifier must derive the customer when all items share one, and retain
each item's actual customer regardless. The shared fund lot retains its opening
item, cutover, known refund ceiling and evidence as a disjoint source branch.
The old lot predicate is retained verbatim for every ordinary origin. Opening
roots admit the existing200-item schedule bound; ordinary receipt validators
must retain their original180-partition effect rules.

Shared `supplier_payables` admits a distinct retained opening bill origin while
ordinary bill/revision/original-document requirements remain intact. Opening
gross means remaining unpaid liability, not a newly incurred cost. Full original
metadata belongs to the component snapshot; its ordinary review field must carry
an explicit small opening-reference profile rather than pretending to be a new
supplier draft. Multiple opening bills may belong to one atomic operation; the
one-operation/one-payable unique index remains for ordinary bills. Stable opening
root/item/bill uniqueness prevents recreating an original under another UUID.

## Executed proof and limits

Complete focused native journey on e1ca234 passes1/1 with source stability and
owned cleanup: `.local/opening-posting-storage-b/result.json`. It applies all five
held parts after143 and exercises source closure, exact plan parity, component
expansion, immutable approval and the private boundaries. Two customers, two AR
charges, two held items with different refundable ceilings and two suppliers are
preserved. A20000-cent original invoice becomes15000 remaining AR after a prior
5000 payment. An8000-cent historical receipt with3000 already applied retains a
5000-cent opening root, split3000/2000 between the two customers. Historical money
is retained as evidence rather than new cash or sales. All17 source types, signed
wallet, zero/positive/negative positions and exact per-leg totals remain covered.

The component-only first run fails at SQL parsing because `position` was used as
an argument; it is retained. The corrected argument is `item_position` and the
complete component rerun passes. Storage installation/private RLS checks also
pass before the final multi-customer/history proof. No existing guard is removed.

This proves component derivation and closed storage installation, not a successful
posting or compatibility of every ordinary financial command after adoption.
No cutover/component/shared opening record is written by the current journey.
The real writer, deferred source/effect verification, exports, recovery and the
consumer changes below must precede adoption. No production activation occurred.

## Concrete next implementation

1. Add the disjoint P27 event and opening-component journal-line source branches,
   preserving the exact existing typed-source predicates for all ordinary events.
   Permit a distinct evidenced zero-opening reason only for that P27 branch.
2. Implement the atomic writer: existing authority; idempotent operation claim;
   exclusive finance fence before source resolution; exact approved source/plan
   hash comparison; valid open boundary period; insert cutover/group/event, all
   typed components and shared AR/funding roots/partitions/lots/AP, journal and
   audit; acknowledge only after COMMIT. Recheck authority after waits/computation.
3. Add deferred checks of exact approved component inventory, expanded journal,
   account/mapping/customer pins, all shared origins/amounts/dates/refund ceilings,
   root partition coverage, committed operation/audit and duplicate-cutover refusal.
   Existing deferred dispatchers need an opening branch for receivables, funding
   roots/partitions, fund lots and supplier payables; every original path remains.
4. Extend ordinary source-origin readers: AR issuance/date/aging/collection and
   historical capacity; fund-lot origin/refund/application/correction capacity;
   supplier payable reads/settlements/control checks. The current routines assume
   invoice/payment/new supplier-draft origins and must not silently omit openings.
5. Integrate P27 into report template admission, per-item control reconciliations,
   money/tax/asset/custody detail checks and journal drill-through. Primary opening
   order must precede ordinary same-date activity; do not substitute an arbitrary
   "no previous fictional financial activity" restriction for the full cutover scope.
6. Complete typed linked corrections, intraday roster/sequence, unallocated supplier
   capacity disposition, approval/posting UI and uncertain-operation retirement.
7. Add every new table/column/routine to a coherent versioned source/export/reimport/
   recovery package, retain frozen143, then verify relevant ordinary workflows and
   exact application release before registration or installation. Root143 source
   profiles deliberately do not claim to export this altered held schema.

Actual deployment image/install, owner configuration/evidence, off-host keys and
restore, provider and physical phone acceptance remain required. $0 spent.
