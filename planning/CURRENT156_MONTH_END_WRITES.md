# Current156 retained month-end counts and account reviews

2026-11-27. Local implementation and scoped acceptance; no owner/production activation.

The current156 ordinary authenticated routes now have executed count and account-
review write/history acceptance after owner-money transactions. A matching cash count
is retained, exact replay/original lookup return the same receipt, and a subsequent
one-cent discrepancy remains visible as needs_review. Both historical counts remain.
An account-evidence review and a later needs_review decision retain their full chain.
Stale count revisions and stale review sources are refused. No financial event,
journal entry/line or period lock changes during these nonposting reviews.

The first native2379297f/session41676 fails at stale account-review submission:
503 instead of409. Count save/replay/history, account-review save/replay/history and
concern retention had already succeeded. Session database scrubbed the known SQL
40001/CLOSE_WORK_SOURCE_CONFLICT marker, incorrectly presenting a definite rollback
as an unknown save.

46b2fe57 fixes that boundary only for the exact original and owner-aware review-save
SQL strings with SQLSTATE40001 and CLOSE_WORK_SOURCE_CONFLICT or
CLOSE_WORK_REVIEW_CONFLICT. The same actual query error must propagate and rollback
must be acknowledged without cancellation. Raw errors/details/causes never cross.
Client recognizes only these exact409 envelopes as refused; unknown statuses,
additional fields and unrecognized errors remain uncertain. The editor tells the
owner that records/review changed, retains its opaque pending reference and requires
original lookup/explicit resolution before another decision. No automatic write retry.

Native46b2fe57/session64570 passes1/1 in96266.8674ms:
.local/owner-money156-auth-5b8d1ef1-68c5-4922-928d-749a67f8610b.
month-end-writes.json contains both saved count revisions, account-review history
and the final blocked workspace. The full prior genuine MFA/HTTPS owner/statement/
report/browser/export/paused-original journey also passes. A fresh finance-source
capture after these writes passes normal source verification. This is not an
independent restore of the newest combined dataset or full clean-close acceptance.

Final1dd74bed:43 focused cases/7files pass, including error-identity/rollback/unknown
outcome/privacy/cancellation boundaries and client no-retry/unknown-response cases.
The first client fixture lacked required private response headers; fixed fixture
only, keeping the real transport requirement intact. Types/affected lint/canonical/
migration checks pass. Production Next+server/worker build1dd74bed/session33835 passes.
No SQL, registry, role, financial rule, account fact or source inventory changed.

Remaining: actual-money linked corrections; dedicated/AP/custody/legacy and external
evidence/coverage continuity; complete close exception inventory and authoritative
close/reopen; remaining operations/Calendar; deployed current worker/Linux isolation;
actual owner accounts/openings/tax facts; independent live backup/key/provider and
old-runtime fencing/off-laptop drill; secure access/physical iPhone; current source
publication/full hosted CI/final image/release/install. An asynchronous owner setup
question for account names/business use and cutover date is pending; never infer its
answer from continuation messages.

Full goal active. Actual use NOT READY. Rough V1 coding75–85percent, low confidence.
Repository/evidence context sufficient; $0 spent. No owned process live at checkpoint.
