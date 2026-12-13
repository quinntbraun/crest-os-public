# Held167 session metadata locking

2026-11-29. Candidate, unregistered; no owner database installation or real-use approval.
SQL SHA256: 358f1c2a790c9a58789666b9cc3efb290048c4ef0e02e7d42ad27c49c6ac32b5.

## Problem and decision

The combined held167 run17986 failed after304784.5678ms (total306331.154ms) in supplier-cancellation navigation. The session diagnostic reported query55P03 at761ms; the following admission was refused. Correctly returning503 instead of an identity denial did not remove the lock collision. Earlier connect-startup failures remain a separate transport issue; this change does not claim their root cause is repaired.

Ordinary admission and CSRF binding formerly acquired FOR UPDATE on the session root. Financial authorization retains FOR SHARE for security fencing. Metadata writes therefore unnecessarily conflicted with legitimate accounting work. Change ordinary metadata access to FOR SHARE plus a shared, transaction-scoped per-session advisory mutex. Keep the actor-before-session order in browser binding. Keep the original ordered FOR UPDATE path when replacing a previous credential. Preserve the session root fence, all provider/expiry checks, eight retained random CSRF proofs, both120-per-minute buckets, bounded pruning, and conservative future timestamp accounting.

Old code still takes FOR UPDATE, which conflicts with the new root SHARE before either protocol counts or prunes metadata. New-code requests serialize through the same advisory key. Hash collisions only conservatively serialize unrelated sessions; all data predicates still use exact session UUIDs. Locks release on transaction end. This uses the documented [PostgreSQL17 row-lock and transaction advisory-lock behavior](https://www.postgresql.org/docs/17/explicit-locking.html). No new stored source, role, authority or financial mutation is introduced.

The held SQL requires exactly registered166 and the original two function bodies, owner and security configuration. CREATE OR REPLACE preserves function identity and grants; temporary schema CREATE is revoked. The native helper independently compares OIDs, owners, ACLs, configuration, security/volatility and schema ACL before/after. Original migrations and registered checksums remain unchanged. Coherent normal-release adoption and recovery/catalog identity updates remain required before deployment.

## Startup failure behavior

A read connection that never opens returns private temporary unavailability, not an identity denial. Finance context catalog discovery likewise returns503 without partial capability headers on its database failure. Identity refusals remain closed. Command uncertainty remains unchanged: no financial command retry, cookie clearing, timeout increase or permissive fallback.

## Executed evidence

- 91 focused unit cases in6 files pass; types and affected lint pass.
- 99154 PASS: genuine provider/MFA and HTTP fixture,42951.6623ms (total44394.9785ms), .local/session-startup-availability167-b1d5a56b-db78-45ce-8a17-a5aced1967b2. Eight retained proofs and two overlapping checks remain usable; actual session and finance login outages produce private503 and recover without revoking the session; shared accounting snapshot no longer blocks session access. Existing exclusive-root refusal/recovery remains checked.
- 42711 PASS: expanded version including unchanged function/schema security metadata and concurrent mixed old/new admission;44086.8059ms (total45468.5448ms), .local/session-startup-availability167-0edbfd51-c11a-4117-b5e9-ef2060c1c6ab. At119 reservations, eight concurrent calls (four original-protocol/four new) accept exactly one and refuse seven; final count120. The test-only legacy clone is removed. No token or credential is written to proof output.
- 93489 combined accounting journey FAIL457200.4311ms (total458847.7152ms), .local/owner-fee161-runtime-be6a9bde-ad1c-4bc6-ab63-a944c4d3c7b1. It passes the earlier supplier navigation, document review, supplier/expense cancellation, document duplicates, ownership and initial-review UI stages. It then fails the original5000ms owner-matching panel visibility assertion while the month is loading. The catch-time snapshot subsequently contains the owner-matching panel and no page errors: late arrival is observed, but its timing/transport/query cause is not proven. No deadline/assertion is increased or removed; combined218/221 exports and tax tail remain unaccepted. NEXT: instrument the bounded month-workspace response/status/timing and reduce genuine loading cost without removing source/authentication checks. Do not blindly repeat the full run.

The previous38399 terminal handle was missing on resume; its final result is not available from that handle and is not claimed here. Earlier full failures remain failures. The original screenshot's Codex Bad Request is not proven to have this application's lock cause.

## Remaining release requirements

Normal167 registration/catalog/runtime/export and coordinated recovery admission; complete source/accounting month-close work and real tax-profile setup; final launcher/document worker/Linux checks and package; Calendar scope; verified actual financial setup/openings; independent protected off-laptop restore; secure laptop/physical iPhone access and controlled pilot. Real use NOT READY. Coding roughly75–85%, low confidence; focused fixes do not imply a percentage increase. Cost0.

Follow-up diagnosis support: the matching browser fixture now captures at most four fixed-route month-workspace durations/statuses/terminal states. It records no URL/query, payload, headers, credential or raw network cause. Original assertions/deadlines remain unchanged. This diagnostic addition is linted but has not been executed in a fresh native run; it does not change the failing93489 evidence.
