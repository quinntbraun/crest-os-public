# Atomic opening journal and shared subledgers

November25 execution checkpoint under ACCOUNTING12/P27. Controlled synthetic
implementation only; registered143, public source, installed owner application,
real owner decisions and production activation remain unchanged.

Current follow-through: standard collection and core held-funds application,
release and reapplication now support opening sources; see
[collections and applications](OPENING_COLLECTIONS_AND_APPLICATIONS.md).
The earlier scope below does not establish refunds, complete selection UI or
vendor/report/correction/export/recovery acceptance.

## Implemented transaction

The held package now adds, in order after the five existing opening parts:

1. `20270305180000_opening_posting_integrity.sql`
2. `20270306180000_opening_posting_command.sql`
3. `20270307180000_opening_posting_dispatch.sql`

`post_fictional_opening_journal` takes the existing authenticated authority and
epoch, an opaque operation ID, approved record ID, reviewed source/plan hashes,
an explicitly selected period ID/generation and reason. It demands fresh READ
COMMITTED, claims the idempotent operation and takes the exclusive finance fence
before resolving sources. The immutable approval's complete original source
revisions and reviews are re-resolved under that fence; both hashes and the entire
server-derived plan must still agree. Changed accounts, revisions, source facts,
financial sequence, epoch or plan refuse rather than silently updating approval.

The selected accounting period must be the existing open opening-boundary period,
starting exactly at the cutover date and using its zone. Its current generation
must match the requested even generation. A future instant or prior financial
record before the proposed initial boundary refuses. There is no blanket rule
requiring an empty financial history: ordinary activity on or after the boundary
is not categorically excluded. Primary same-date ordering still needs the report/
consumer integration below and is not claimed by this writer alone.

Inside one transaction the writer creates the immutable cutover, atomic finance
group and P27 event; the individual typed components; shared remaining AR and
external charge identities; remaining customer-funds roots, contiguous item
partitions and lots with refund ceilings; remaining supplier payables; expanded
journal lines; and the matching audit/operation receipt. It creates no new invoice,
payment, external-money evidence, current expense or revenue. Complete zero
openings retain an evidenced P27 event with `verified_zero_opening`, without an
empty journal entry. Nonzero positions retain one journal entry with all expanded
customer/vendor dimensions and a balancing approved3000 line where needed.

The mixed-customer historical root in the native fixture becomes a5000-cent
remaining root, not its8000-cent historical receipt. Its two customer lots retain
3000/2000 and independently evidenced3000/1000 refundable ceilings. The original
3000 application is preserved in source evidence. Similarly a20000-cent original
charge with5000 previously paid becomes15000 shared opening AR, without a new sale.
All other typed bank/wallet/cash/check/transit/custody/tax/debt/owner/asset/prepaid/
other balance sources retain their exact approved component snapshots and accounts.

Only a committed operation may be acknowledged. Same-ID/same-payload replay and
authenticated original lookup return the original receipt after posting, without
trying to approve the now-changed finance sequence again. A new primary posting
for that business is refused; subsequent errors require linked corrections. The
receipt records `posted:true`, `primaryCutoverRecorded:true`,
`productionActivated:false` and `completeOpening:false`; it does not declare the
entire financial launch or remaining report/recovery gates complete.

## Database enforcement and ordinary-source preservation

P27 and its component journal lines have disjoint typed-source branches. Every
previous event/line predicate is included verbatim for records without the new
opening source. The zero-opening reason is distinct from literal-zero invoices.
Foreign keys, unique primary/source identities, positive side checks, forced RLS,
retention triggers and existing authority/recovery fences remain in force.

The command owner remains a closed role; ordinary web/preview roles receive no
table writes. New insert policies require the verified business/actor context
and that original actor's pending `finance.opening.post` operation. The preview
service role gets only explicit command/lookup execution, with fresh authority
inside each command. No HTTP route, runtime opt-in or default activation changes.

Deferred integrity checks require the exact approved component inventory, exact
expanded journal lines and account/mapping/customer pins, remaining receivable
amounts/dates/original identity, root and partition coverage, per-item customer and
refund ceiling/evidence, remaining vendor liabilities, and the exact committed
operation/audit receipt. Orphan/incomplete sources and extra journal/subledger
rows refuse. Each opening root's original item order maps to its own contiguous
partition; two lots cannot alias one partition or leave another unowned.

Five existing dispatch functions receive only an explicit opening branch. The
integration journey obtains their actual registered143 bodies before applying
the held SQL and proves that removing exactly that marked branch restores each
original body, owner, security-definer setting and configuration. Invoice, direct
receipt, unapplication and ordinary supplier paths are not rewritten or removed.
This source preservation is not full acceptance of every ordinary workflow against
the altered schema; those workflows still need their own affected checks.

## Executed evidence

The complete focused native PostgreSQL journey passes1/1 on fc91103:
`.local/opening-posting-atomic-d/result.json`, source stable and owned cleanup.
It covers:

- Source/review/classification/refund/allocation boundaries and all17 source types;
  exact Node/database plan parity and per-customer/vendor expansion.
- Zero, positive-bank and negative-bank approval/posting with forced immediate
  deferred checks, then rollback; other connections see no uncommitted event.
- A genuinely committed complete17-kind P27, two remaining AR items, a shared
  mixed-customer remaining funding root/two refund-capped lots, two supplier
  liabilities and the exact expanded journal. Negative wallet precision exceeds
  JavaScript's safe integer range without rounding.
- Wrong reviewed hash, stale approved account, wrong period and generation,
  unauthorized web execution, explicit transaction abort, replay/original lookup,
  duplicate primary refusal and immutable posted cutover.
- Five owned temporary BEFORE INSERT fault triggers: wrong bank journal amount,
  root capacity, refund ceiling, remaining AR and remaining AP. Each reaches the
  normal guarded writer and fails its deferred effect check at COMMIT, rolling
  back the operation, audit, journal and all shared records. Production retention
  and constraint triggers stay enabled throughout. Temporary fault triggers and
  functions are removed before final successful posting and cleanup.

Earlier failed runs remain retained: atomic-a fails when generated catalog
function definitions lack statement terminators; atomic-b commits the opening
but a later assertion sorts displayed text amounts lexically. Terminators are
corrected and the assertion orders by the numeric table column. Atomic-c passes
the complete corruption/commit proof; atomic-d adds stale-account and period
refusals and passes. No application integrity/security check was weakened.

## Still required before adoption/use

Ordinary collections, aging, fund application/returns and supplier settlements
still assume invoice/payment/new supplier-draft origins in several readers and
verifiers. Extend those coherent workflows to the new shared origins with the
same historical capacity, customer/owner and refund limits, never fake an invoice
or payment. P27 report admission, source/control reconciliations, money/tax/asset/
custody detail checks, primary-before-ordinary same-date order and journal
drill-through remain. Existing reports must not be called complete with this held
schema before that integration is accepted.

Typed linked corrections, intraday roster/sequence, unallocated supplier capacity
disposition, approval/posting/history UI and uncertain-operation retirement remain.
Large supported opening inventories also need bounded execution acceptance; the
current deferred verifier deliberately recomputes the complete approved effect
for every affected source trigger rather than trusting a caller-controlled cache.

All new tables/columns/routines require coherent versioned export/reimport and
recovery coverage with frozen143 preserved, then affected ordinary-workflow and
exact release checks before registration/installation. Registered143 source
profiles do not claim to cover this held schema. Actual image/deployment, owner
evidence/configuration, off-host keys/restore, provider and physical-phone release
gates remain. No public update, owner install, real data or spending occurred.
