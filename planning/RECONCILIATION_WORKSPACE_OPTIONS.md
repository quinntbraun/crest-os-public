# Statement selection and reconciliation workspace inventory

2026-11-25. Source4c0b985; held after registered143 and the full reconciliation
chain. This is authoritative screen data and private browser/API access, not yet
the rendered owner editor or interrupted-save recovery flow.

`20270329180000_statement_reconciliation_workspace.sql` adds two scoped readers.
The statement directory returns up to40 rows ordered by statement end/start/ID,
with a scope-checked keyset cursor and explicit hasMore. It includes actual dates,
signed opening/closing/difference, retained account/channel labels and the latest
recorded receipt for each statement. Recorded receipt metadata is deliberately
not a claim that the approval is current. It lists existing staged statements
without reuploading the same file or manually entering internal identities.

The selected workspace uses fresh authorization, READ COMMITTED and the finance
fence. It returns actual statement evidence/rows, current account/channel labels,
current account approval generation, latest saved transaction-match draft, checked
current status, latest20 selected-statement approval receipts/explicit hasMore and
the retained opening clearances/timing notes from the latest selected approval.
Every row includes exact saved ordinary matched and remaining amounts.

Preparation is explicit: initial, continuing, opening_required, previous_required,
ancestor_review_required or bank_source_required. The first interval resolves the
actual retained P27 bank source. A later interval resolves the unique latest
approval for an actual statement ending on the immediately prior day, same account
and business, and freshly verifies that entire ancestor chain. Ambiguity refuses;
it never chooses an arbitrary approval or assumes an absent balance is zero.

An active inventory includes original opening timing capacity for the first
interval, or exact remaining opening/ordinary carry from the predecessor plus
actual new-interval money movements. It preserves source/event IDs, dates, original
reference/evidence SHA, signed capacity, saved ordinary matched amount and exact
remaining capacity. Friendly movement labels and actual external evidence IDs are
display data; they do not replace source identity or accounting proof. Fully cleared
older sources do not reappear. Unsupported saved ordinary matches are explicitly
flagged; negative overcapacity is not clamped into a fabricated available zero.
If the predecessor needs review, no actionable source inventory is returned.

Opening clearances are separate from ordinary draft matches. Returned source/row
remaining amounts are after the saved ordinary draft; the separately retained
opening clearances must be represented by the editor/review rather than silently
combined with a different draft generation. Preparing a workspace does not approve
or post anything. Existing source/report controls remain in force.

Strict shared contracts validate business/statement/account binding, dates and
directory ordering/cursor, exact signed statement arithmetic and row counts, draft
allocation sums against row/source capacity, ordinary-match support, predecessor
continuity, account generation and latest receipt/history consistency. They reject
undeclared truncation or a fabricated current approval. The private list uses a
read transaction; the selected workspace uses the command transaction profile for
the existing finance row lock. Both new routes use the same closed coherent
opening/statement capability gate, session/CSRF/edit binding and no-store behavior.
Browser methods independently validate the original wire. Only the selected
workspace receives a6MiB response bound for10000 actual rows plus bounded sources/
history/evidence; older response bounds remain. No caller-supplied account or
financial total is accepted as read authority.

Executed evidence on4c0b985:

-32 focused workspace/client/HTTP cases pass. Full typecheck, affected lint/syntax
  and diff checks pass. Capability closure covers both new routes before auth/I/O.
-Actual native `.local/reconciliation-workspace-options/result.json` passes1/1
  complete accounting journey, source stable and owned cleanup awaited. Existing
  proofs remain. Actual zero/signed first workspaces, first capacity300/-100,
  second remaining opening150/ordinary40, current account generation and matching
  predecessor pass strict browser parsing. A backdated ancestor yields blocked
  preparation/no sources; renewed root automatically becomes the eligible parent
  with the newly supported50 source. The final workspace has current generation6,
  exact selected history, no remaining ordinary capacity and empty saved timing.
-Actual directory count matches retained statements, latest recorded root receipt
  is generation4 while an unapproved overlapping alternative has no approval;
  keyset continuation, foreign empty listing/cursor refusal, absent statement,
  web-role refusal and unchanged event/entry/line/operation counts pass. This does
  not claim a maximum-volume or forced-concurrency release acceptance.
-Actual Next/Node build `.local/reconciliation-workspace-options-build/result.json`
  passes on the same stable source. Mocked private HTTP checks are not genuine
  authenticated/rendered/device acceptance or an installed owner-facing editor.

Registered143/export/recovery profile and test-only production gate remain. No
public source publication, owner installation, real business data, provisioning,
provider activation or spending was performed.

Next: render the statement directory and coherent matching/opening/timing/approval/
current/history workflow using these inventories, without manual UUID entry;
opaque pending references/original lookup and safe retirement after an absent
outcome. Then genuine authenticated phone/desktop acceptance, complete held-chain
source/export/reimport/independent restore/profile adoption and all remaining
financial/release gates in WORKING_STATE. Do not replace account-specific current
checks with the directory's recorded-approval metadata.
