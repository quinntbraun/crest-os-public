# Candidate168 concurrent saves and posted owner expense, 2026-11-29

Follows a5258ebc. Strengthened the save fence and added positive nonzero financial activity to the committed close cycle. Candidate168 remains unregistered with no normal runtime close admission.

## Product change

period_close_save_fence168_v2.sql retains the business finance UPDATE fence before original-result recovery and generation inspection, in the existing session-authority/finance-lock order. It checks owner membership and revalidates live mutation authority after obtaining the business fence. period-closing-command.ts checks the current period through the existing strictly parsed setup reader while holding that fence. A request that loses to another committed close returns a generation conflict without intentionally causing a SQL serialization error and leaving its transaction aborted. Original committed/retired recovery still precedes this generation check, preserving retries of the original request.

Accepted SQL SHA256 f93dbba20b9decfafde74f3a5e71881b8d88c3bb989cb96a72dabe40c54e4575. Preserve these bytes; use a later fragment/version for changes. All earlier accepted SQL bytes and registered167 migrations remain unchanged.

## Separate-session concurrency

period-close-concurrency168.mjs creates a second independent SQL authority session for the disposable owner, with distinct provider session, app session and credential hash. Two connections submit different original request identities against the same ready source/generation. Exactly one actual close commits. The loser returns conflict/generation, successfully executes another query and commits its read-only outcome, leaves no operation reserved, and remains absent in original lookup. The winning original is subsequently recovered from a separate connection and repeated without duplicate close evidence. This is SQL authority coverage, not an additional genuine browser/MFA proof.

Native25858 PASS1/1, 53636.3131ms(total55083.7084ms), .local/period-close-source-snapshot168-1d95b129-9713-443c-afd2-7368bbba5374. All prior clean/reopen/qualified close, retirement, epoch rotation and locked-source checks pass with the new fence.

## Nonzero posted activity

The second disposable new-business scenario supplies the same verified zero opening plus an owner custody channel, an ordinary supplies expense mapping and an explicit owner-contribution equity mapping. It posts a31-cent business expense through the retained mixed-owner expense command with no custody slices and an explicitly confirmed personal contribution for the full amount. The actual journal contains two nonzero lines, equal31-cent debit/credit totals, and no invented business-custody withdrawal. An original initial custody review is then committed with ordered source membership before the source-bound clean close.

Both zero-activity and posted-activity businesses exercise the same separate-session close race, exact original recovery, abandoned request retirement/ID fence, reopen to generation2, explicit pending-cost disclosure, qualified close to generation3, source creation/move refusal and original recovery after epoch rotation. The posted expense is retained in both clean and qualified close source evidence; the qualified close additionally retains one unposted pending cost exception. This establishes a nonzero posted owner-funded expense case; it does not establish a dedicated-bank statement reconciliation close.

The existing mixed-owner posting RPC was not normally executable by preview in this registered baseline. The disposable fixture verifies web/export/backup denial and grants only its own preview role the exact existing posting signature. No product permission or normal UI admission was widened. The retirement ACL assertions distinguish the first fixture's pre-grant state from the second fixture's already-established test-only grant. A failed16758 run reached postOwnerExpense42501 before this narrowly scoped fixture setup was supplied; no financial/business check was relaxed.

Native50057 PASS1/1, 56991.3894ms(total58458.3934ms), .local/period-close-source-snapshot168-f8279cc9-7255-4a9b-b320-2d70325e04ef: both full committed cycles and separate-session races pass, including nonzero exact journal, full personal-funding accounting and current original source review.

Native43301 PASS1/1, 57374.6292ms(total58831.8883ms), .local/period-close-source-snapshot168-db352d42-5b56-451b-a19b-308e73dc3da6: additionally attempts to post the retained, still-unposted pending cost after the qualified month is locked. The actual posting adapter/command refuses ACCOUNTING_OPEN_PERIOD_REQUIRED. The transaction is rolled back, no posting operation or posted-expense identity is reserved, and exact financial-event/journal-line/posted-expense hashes remain unchanged. Earlier locked source creation/move refusals also pass.

The populated genuine owner/MFA fixture still verifies its committed custody original through fresh source/audit/membership checks and correctly remains blocked by its other unresolved controls. Its eight posted events/eighteen source components and unchanged journal/lock proof remain valid. Type checking, affected lint and diff whitespace checks pass. No broader unrelated tests were repeated.

## Remaining essential gates

Dedicated-business bank statement/reconciliation close and dependent reconciliation invalidation; remaining financial/source conflict cases; normal owner HTTP/editor and interrupted-save resolution; complete source/CSV/metadata export and encoded-size coverage for close/retirement records; recoverability of the new evidence table; schema168 registration and a fresh complete app/worker/release build. Existing provider/operator/storage/network, independent recovery, owner facts/access and physical iPhone requirements remain launch gates. The underlying held mixed-owner posting feature still needs its normal admission/integration decision before real use; this fixture grant is not production authorization.

No installation, publishing, provisioning, real business data or spend. V1 coding estimate75–85%, low confidence; actual use NOT READY; context sufficient; $0.
