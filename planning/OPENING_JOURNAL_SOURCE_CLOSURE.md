# Retained opening sources, journal preview and approval

November25 execution checkpoint. Implementation under ACCOUNTING12/P27; no
canonical accounting-rule amendment, real owner decision or launch approval.
Registered schema143 is unchanged. These three proposals remain held, in order:

1. `20270228180000_opening_journal_source_closure.sql`
2. `20270301180000_opening_journal_database_plan.sql`
3. `20270302180000_opening_journal_approval.sql`

The next held component expansion and shared origin storage are now implemented
and separately verified; see [typed posting components](OPENING_POSTING_COMPONENTS.md).
They do not yet provide the actual atomic posting command or its consumer/export/
recovery integration. The three-part evidence below retains its original scope.

## Source resolution and preview

The v5 context extends the registered v4 source reader under fresh READ COMMITTED,
existing owner/session/recovery authority and the finance fence. It reads the
complete bounded balance-sheet account inventory, cutover-effective mappings
and channel inventory, latest exact worksheet/AR/funds/AP/allocation/details
revisions, original receipts and hashes. Detail references are rechecked against
current account, channel, owner and tax context. Authority is rechecked after
waiting and after building each result. It does not trust account/source arrays
supplied by the browser, perform accounting writes or infer an external balance.

The resolver requires an explicit evidenced review of every non-equity account,
exact string integer cents, matching signed totals and no unresolved required
source reviews. Unknown bank positions, missing details, unresolved asset/tax
classification, expired prepaid positions, unknown refund ceilings and missing
supplier allocation review refuse closure. A net-zero account containing source
legs cannot masquerade as a verified-zero account. Negative dedicated bank/wallet
balances remain signed assets, with warnings; no borrowing reclassification is
invented. Financial event count, commit sequence, recovery epoch and all retained
source/account/mapping/channel pins remain in the source material hash. Only the
ephemeral read clock is excluded.

The journal uses one descriptor per immutable AR, funds or AP schedule. Each
complete customer line, funding root/item, bill, reduction and allocation remains
inside retained source material. Aggregation is a journal representation only:
posting still must create and reconcile every typed subledger origin. It cannot
replace customer/vendor records with a control-account lump sum. Bank source IDs
are actual channel-version UUIDs; detail IDs are retained item UUIDs. Global ID
collisions and duplicate whole-account money sources refuse; no synthetic UUID
hashing scheme was introduced for historical AR JSON rows.

The database planner derives every line, balancing3000 debit/credit, negative
money warning, zero-effect state and exact total from that resolved material.
It generates the same canonical JSON and `planSha256` as the established Node
planner. The contract has fixed ASCII object keys, string cents and bounded
integer sequence/schema values. Unicode evidence text and JSON escaping are
covered by native parity checks. No caller supplies posting lines.

Two hashes have distinct purposes: `sourceMaterialSha256` binds the complete
database review context; `planSha256` binds the exact accounting preview. Neither
proves the truth of external evidence, physical completeness or owner consent.
Nested original receipts preserve their historical nonposting flags verbatim.

## Immutable fictional approval

The held approval command requires explicit D02/D12 acceptance, a supporting
document and reason, the exact reviewed source and plan hashes, and all expected
source revisions. It takes the exclusive finance fence before calling the shared
reader, independently resolves the current material and derives the plan again.
This avoids a shared-to-exclusive lock upgrade deadlock. Changed previews refuse.

`opening_journal_approvals` retains both full materials, both hashes, cutover and
worksheet identity, epoch, actor, operation, timestamp and immutable audit link.
Forced RLS and restricted command grants preserve scope. Deferred constraints
require the matching committed operation and exact audit receipt, recompute the
source hash and entire canonical plan, and check the plan hash. Update, delete
and truncate are prohibited. Replaying the same operation retrieves its original
receipt even after source changes; a changed payload using that operation
conflicts. Authenticated original-result lookup supports uncertain outcomes.
Approval does not write a financial event or authorize a later stale plan.

## Executed evidence and remaining work

Native controlled-auth PostgreSQL acceptance on8b8ed0a passes the complete new
integration journey, with source stable and owned container/database cleanup:
`.local/opening-journal-source-closure-g/result.json`. The initial run metadata
scope string predates the approval addition; its phrase "No approval" is not a
claim that the current test omits synthetic approval. No real owner approval or
production activation occurred. The test covers all17 source kinds, exact cents
beyond JavaScript's safe integer range, zero/positive/negative opening parity,
Unicode/escaped evidence, six stale revision classes, malformed/foreign/missing
reviews, source classifications/refund/allocation refusals, finance-fence locking,
private-role refusals, rollback, saved approval, replay/conflict/original lookup,
retained-material equality, immutable history and no journal side effects.

Earlier runs remain retained: a/b fail during synthetic setup (mapped chart
codes and channel namespace); c reaches the final stale-account refusal but
expects the wrong error; d passes source closure; e passes source/plan parity;
f reaches deferred approval verification and refuses an overbroad integrity
SELECT. The final integrity reader selects only required columns with explicit
column grants. No existing security or accounting guard was weakened. The new
integration file is required in CI; hosted execution has not occurred.

Still essential before adoption or use:

- Atomic primary P27 posting, typed AR/funds/AP/custody/tax/asset origins and
  movements, used mapping pins, report/control integration and linked corrections.
- Posting must take the exclusive fence first and independently resolve again,
  compare the approved source and plan hashes, prevent duplicate primary cutovers
  and enforce period/chronological capacity rules. Approval is not a substitute.
- Named disposition for any unallocated supplier payment/credit capacity; the
  present resolver refuses nonzero remainder rather than dropping it.
- Intraday roster/sequence support remains required by the full cutover scope.
  Current registered worksheet boundaries support local midnight only; no
  midnight-only replacement for the overall goal is declared.
- Approval history/read/UI, uncertain-request retirement, complete source exports,
  recovery coverage and a coherent registered migration package including the
  new approval table. Registered143 export/recovery evidence does not cover this
  held table. No runtime route or default production grant is added.
- Actual owner evidence/configuration, current deployment image and installation,
  provider/off-host/key custody, physical phone and real-use release acceptance.

No production schema, owner preview, public branch or credentials changed. $0.
