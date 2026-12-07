# Opening original-deposit returns checkpoint

## Workspace connection, local65425a0

The original-lot return now has explicit private options/submit routes under
existing excess-return AND opening-funds capabilities. Fresh session/business
binding and exact input checks precede SQL; source/customer/range/channel/date/
amount/reason receipt matching occurs inside the acknowledged command transaction.
No caller-selected authority, source interpolation or automatic write/retry.
Ordinary payment return input remains separate and rejects opening metadata.

The customer payment workspace exposes the shared return form in opening mode.
It shows the original external deposit reference and documented remaining refund
limit separately from unspent ranges. Over-limit amounts cannot select a valid
range or save. Settled outgoing evidence remains mandatory. Existing private
clearing/abort and sign-in recovery apply. Original payment actions remain.

The same opaque pending-reference key retains legacy entries and explicit
`source:opening` entries with business/customer/session binding and operation IDs
only. It prevents overwrite, refuses malformed/duplicate/private fields, clears
only an exact match and directs an attempt to the matching action. Lookup works
independently of the open-deposit reader, so fully refunded/exhausted deposits
remain recoverable. An absent attempt must be explicitly retired before retry.

Executed: all13 focused cases across opening contract, private HTTP boundary and
pending-reference storage pass; full types and affected lint pass. Actual Next
and Node build passes on65425a0 (.local/opening-return-workspace-build/result.json),
stable source. Complete native lifecycle1/1 also passes on that exact source
(.local/opening-return-workspace/result.json), including original deposit label,
actual ceiling/range/customer/date refusals and retained receipt/lookup; owned
cleanup awaited. Native result's scope text means no *rendered* refund UI proof:
the UI is implemented and built, while genuine-MFA phone/desktop interactions,
interrupted response and CSV browser acceptance remain unexecuted.

Next: supported descendant/corrective return lineage, vendor opening reads and
settlements, report/control/order integration, remaining opening UI and coherent
release/export/recovery adoption. Source adoption and owner installation remain
unchanged. This supersedes the HTTP/client/form next-step paragraph below, which
records the preceding backend-only checkpoint. Do not rerun either one-shot refund
generator: tracked outputs now include reviewed metadata and reference changes.

## Preceding backend checkpoint

2026-11-25. Implements the original opening-lot branch of ACCOUNTING4.3/P09,
not completion of all opening refunds, corrections, reports or production use.
Registered schema143 and owner installation remain unchanged. Both new SQL parts
are held pending coherent schema/export/recovery adoption.

## Implemented

- `20270311180000_opening_funds_return.sql` adds an explicit opening-original-lot
  command. It retains the established P09 fresh authority/finance lock, opaque
  operation replay, actual-date/open-period/channel/evidence checks, append-only
  range consumption, journal and audit. The ordinary payment-bound command stays
  unchanged. The opening command's payload digest has a distinct namespace while
  using the existing authorized excess-return operation/audit policies.
- Original source is P27 and the actual opening cutover/item/partition, not an
  invented payment. Mixed-customer roots use the lot's customer, never the nullable
  root customer. Source resolution uses the existing typed origin helper.
- The retained documented per-item refund ceiling is reduced by recorded returns
  across the same root partition. It is separate from live range availability.
  The writer checks before insertion under the finance fence; deferred verification
  independently refuses a negative remaining refund ceiling. No automatic
  restoration or guessed corrective entitlement is admitted.
- Receipt2 explicitly has `originalPaymentId:null` and
  `openingOrigin:{cutoverId,itemId}`. Ordinary receipt1 is unchanged. Original
  lookup and identical-operation replay return the same retained receipt.
- `20270312180000_opening_funds_return_options.sql` supplies an explicit private
  opening review. It returns the original cutover date, actual available ranges
  and remaining documented ceiling independently, plus existing eligible money
  channels/open-period review. Exhausted ceilings and consumed lots disappear.
  No permanent financial write is performed by the review.
- Strict client contracts accept exact receipt1/2 and typed opening options,
  rejecting fabricated/mixed/missing payment/opening identities. Existing receipt
  CSV handling preserves actual opening identity rather than substituting a
  payment ID. No new HTTP submit/options route or opening refund form is exposed.

## Executed evidence

- Four focused contract cases pass: ordinary/opening receipt compatibility,
  source/operation/business/range identity refusals, separate availability/ceiling,
  duplicate/invalid/future source and unexpected receipt-field refusals.
- Full TypeScript check and affected lint pass. The initial nullable-payment CSV
  type error was corrected with an empty payment cell and explicit opening IDs.
- `.local/opening-funds-return-c/result.json` on aa72fe8: native full held
  P27/P03/P04/P05/P09 lifecycle1/1 passes, stable tracked source and owned cleanup.
  Customer2 has2000 held with1000 documented refundable: rejects1001, wrong
  customer and pre-cutover date; commits600, original replay/lookup and parsed
  receipt2; review shows400 remaining vs1400 unspent; rejects401 and reused range;
  commits400 then hides the ceiling-exhausted lot and rejects1 more. Customer1's
  applied opening ranges cannot be returned. Actual outgoing evidence/journals
  create two movements, no new payment/invoice/revenue/expense.
- Earlier `.local/opening-funds-return/result.json` remains failed: operations
  result metadata declared1 while the receipt declared2. e7368bf corrected only
  the opening command's result schema metadata. The unchanged operation invariant
  remains. `.local/opening-funds-return-b/result.json` then passed the financial
  lifecycle; c adds actual reader and client parsing acceptance.

## Remaining work

Connect explicit opening refund options/input/submit through private HTTP/client
and the real customer workspace, preserving pending lookup/retirement and exact
receipt matching. Prove genuine authenticated phone/desktop behavior. Extend
refund lineage to supported released/reallocated descendants and typed corrective
restorations without raising capacity or inventing cash reversals. The original-lot
command deliberately does not claim those branches exist.

Then finish vendor opening settlement, report/aging/control/same-date ordering,
typed corrections, remaining opening approval/posting/history UI, intraday and
supplier-disposition requirements, coherent source/export/recovery adoption and
the exact release package. Actual installed image/provider/off-host backup/key
custody/physical-phone/owner facts and financial approval remain launch gates.
No spend, real data, publication or owner installation occurred here.
