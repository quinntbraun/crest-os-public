# Current154 dedicated statement workspace

The explicit current-finance launcher configuration now enables statementStaging,
statementMatchReview and statementMatchDrafts. Previously it omitted those three
existing features. The normal registered SQL, permissions, source inventory and
business rules are unchanged. Existing responsive statement/reconciliation screens
receive their actual availability flags. Dedicated bank/wallet channels only: the UI
filters for reviewed dedicated ownership, and SQL independently refuses other scopes.
This does not implement reconciliation of the owner's entire personal account.

The source already contains the continuous dedicated statement review/approval and
retained-original commands. Connecting these three features makes that existing owner
workflow reachable with the current154 opening/finance context. PeriodCloseControls
and closeWorkReviews remain outside this runtime cohort; statement approval is not an
authoritative accounting-period close/reopen.

## Definite refusals versus unknown outcomes

The genuine test found a duplicate-file SQL refusal was scrubbed by the session database
boundary, producing503/outcome unknown instead of the known409. A new narrow statement
command refusal classifier accepts only an exact trusted parameterized command, fixed
message and reviewed SQLSTATE pair. The database wrapper remembers that exact failed
query error object and returns only its fixed marker after acknowledged rollback,
with no cancellation. Another role/read-only call/query/callback error, wrong code/
message, failed/wrong rollback or unknown outcome remains private/unknown. Raw causes,
details, hints and parameters never cross the boundary.

This supports duplicate-file, dedicated-channel/input, draft/source/revision and the
fixed current-draft/plan/generation/needs-review/already-current approval refusals.
No raw exception allowlist or mutation retry is introduced.

## Executed evidence

20bd5586 first native71991 fails at duplicate staging:503 instead of409,28609.6731ms.
The real database had correctly refused the duplicate; transport classification was
the defect. c5d15a28 fixes that boundary and passes genuine MFA/HTTPS/private154
session50171,1/1,65211.8923ms:
.local/owner-money154-auth-a7ec3bc2-2dd8-4bea-a7ae-65157a441ab7.

Actual HTTP checks:
- Stage the complete synthetic June dedicated bank statement, exact original lookup
  and same-operation replay; another original with the same file hash gets409 with
  STATEMENT_IMPORT_FILE_ALREADY_RETAINED.
- Save/replay/read an initial empty ordinary-match draft for opening-source allocation.
- Clear the actual retained300-cent deposit and100-cent withdrawal against their exact
  opening evidence, producing book10000/statement10000/difference0.
- A valid-shaped wrong plan hash gets409/STATEMENT_RECONCILIATION_PLAN_CHANGED and leaves
  current approval absent. Correct approval, original lookup/replay and current-status
  read then pass.
- Financial event count stays unchanged. This is approval of source evidence, not a
  journal adjustment or automatic balance plug.

The same run retains all earlier owner repayment/funding/capital/recorded-reversal,
original/retirement/paused/CSRF/setup and actual React audited CSV+Excel checks.
The first export snapshot now includes322source rows/210business tables/213text files,
the matching213-sheet workbook and217-entry ZIP. Export checks include the populated
statement/reconciliation records. This is not an independent restore of this newest
combined action/statement dataset.

Ten focused constructor/rollback cases across2files, typecheck and affected lint pass.
Build40672 exposed a test-only unknown-error assertion type;0a5477cc corrects only that
assertion. Final Next+Node production build0a5477cc/session97559 passes,exit0.
The prior actual-image restore proof remains source-specific to976a6f45; the application
runtime changed here, so it is not a final image/recovery acceptance for this source.

## Remaining full goal

Continuing interval/source-change acceptance at this exact current runtime, custody/
external/legacy reconciliation, remaining actual-money/dedicated/AP/custody flows and
authoritative close/reopen remain full-release scope. Preserve operations/Calendar,
deployed document worker and unresolved Linux-host isolation, owner facts, live independent
vault/key/storage/provider/old-runtime fencing, access/phone/off-laptop and current
public source/hosted CI/final release/install requirements. No owner data, installation,
production/financial activation or spending occurred.

Goal active. Actual use NOT READY. Rough coding75–85%,low confidence.
Repository/evidence context sufficient;$0 spent.

