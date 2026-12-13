# Opening receivable collection and customer-funds application

November25 held implementation under ACCOUNTING12/P27 and existing P03/P04/P05.
Registered143, installed owner application and production activation are unchanged.
Apply after atomic posting, in order:

1. `20270308170000_opening_source_origins.sql`
2. `20270308180000_opening_receivable_collection.sql`
3. `20270309180000_opening_funds_application.sql`

## Implemented behavior

The private invoker `receivable_origin` resolves the shared receivable's actual
invoice event or typed P27 charge/component/cutover event, with business, customer
and account linkage. Opening AR never receives an invented invoice UUID, number,
issuance date or current sale.

Channel selection retains the original dated ownership, account/control and current
availability checks. Alongside explicit verified-zero channel openings, it admits
a channel covered by a recorded cutover's approved inventory and account review.
Channel/account/owner/kind/ownership, active-at-cutover state, zone and date must
match. Retained channel reviews are not edited to pretend nonzero money was zero.

Payment options include remaining opening AR by source event/date. Schema2 uses
null invoice fields and an explicit opening origin/cutover/reference/date object.
Ordinary rows keep their original shape; schema1 remains when no opening row is
present. Client/HTTP parsing accepts both versions, rejects invented/missing
invoice metadata, rounded cents and unknown versions, and permits overdue legacy
due dates before cutover. The customer payment form labels an opening balance by
its original reference. Existing pending-save/private-clearing controls remain.

Standard receipt wrappers reach the existing P03 writer. Source selection and
deferred effect verification now resolve either typed AR origin, while retaining
historical capacity, finance/period/authority, duplicate/evidence, root/partition
and journal rules. Only actual new settled cash is recorded. No invoice, revenue,
new tax charge or commercial entitlement consumption is created.

The shared fund-lot origin helper retains every ordinary P03/P05/P11 branch and
adds P27 through the actual customer item, original root, shared partition and
cutover event. Mixed-customer historical roots retain each item's customer.
The P04 writer/verifier resolves the destination AR's actual origin and admits
the exact P27 stock source. Customer/account/mapping/date, historical capacity,
chronological group order and unconsumed-range checks remain. Applying funds is
Dr customer funds / Cr AR, with no new cash or revenue.

The unchanged P05 command can release part of a post-cutover P03 allocation against
opening AR into a lot of that actual receipt's root. P04 can reapply that released
lot. This does not supply a general reversal of arbitrary P04 applications or
substitute for the still-required typed opening-error corrections.

## Executed proof

Complete native journey passes1/1 on272faa3, source stable/owned cleanup:
`.local/opening-funds-consumption-b/result.json`. All earlier P27/approval/five
corruption checks remain. It then posts these actual synthetic financial effects:

- 15000 opening AR →5000 new collection →10000 remaining.
- 3000 original opening deposit application →7000 remaining.
- 1000 P03 allocation release →8000; reapply that same original lot →7000.

Customer/range/capacity refusals and original replay pass. There remains exactly
one actual payment and one money movement, no invoice and no revenue/expense
journal lines. Before-boundary balances/channels are unavailable. Other customer
items remain separate. Collection-only native1/1 also passes on aee3587.
All8 affected client contract cases, changed-source type checking and affected
lint pass. Browser/full release/export/recovery acceptance is not inferred.

The first funds run remains retained: alias `e` conflicted with the existing
PL/pgSQL posting variable. Both origin queries now use `origin_event`; the full
journey passes. No guard was disabled. Do not rerun one-shot collection/funds
generators: tracked SQL includes reviewed role/alias corrections beyond them.

## Remaining before use

The explicit shared-receivable reader, customer opening selector, typed receipts
and interrupted-save locations are now implemented; see [funds workspace](OPENING_FUNDS_WORKSPACE.md).
New-origin genuine browser journeys remain unaccepted. Ordinary invoice options
can resolve opening held lots, but that does not complete every new-origin flow.
Refund/return paths must retain opening refund ceilings/ranges, without inventing
a payment or increasing capacity. Vendor reads/settlements, P27 report/control/
aging admission and primary same-date ordering remain.

Typed corrections, intraday roster/sequence, supplier capacity disposition,
opening approval/posting/history UI and uncertain-operation retirement remain.
Complete versioned exports/reimport/recovery with frozen143 and affected ordinary
workflow acceptance must precede adoption. Current143 profiles do not cover this
held schema. Actual image/install, owner configuration/evidence, off-host keys/
restore, provider and physical-phone gates remain. No publication, real data,
production activation or spending occurred.
