# Genuine-authentication outage expectation

2026-12-03. Test correction only; production remains blocked.

Public candidate `fed2f74bdd0303bc68eedee538922e7c1755bd96` passed all twenty browser groups, domain and recovery database groups, and provider/evidence checks. Expense, all three commercial jobs and focused actual application/worker recovery also passed. Its genuine-authentication job `144655305966` failed one assertion at `tests/integration/real-auth.test.mjs:469`: the intentional unreachable database port now returns the fixed `SessionAvailabilityError`, while the test still required `SessionLifecycleError`. The dependent Foundation prerequisite refusal is expected and does not constitute a successful full release.

The corrected lifecycle deliberately distinguishes a read connection that never opened from a rejected identity. Preserve that distinction rather than restoring the misleading denial. The focused native test reproduces the exact assertion failure before the change and passes afterward: one test, zero failures or skips, 40,587.6384 ms. Its temporary database uses the same pinned Supabase Postgres image as CI and a genuine synthetic authentication service. Two earlier private runner setup failures were retained separately; neither is evidence of an application regression.

The existing test now demands exactly `SessionAvailabilityError`, message `SESSION_TEMPORARILY_UNAVAILABLE`, and no exposed cause for the unreachable port. Its cancellation, privileged-login refusal, original-session recovery and zero retained lifecycle connections remain unchanged. No shared denial helper, application code, migration, permission, timeout, request count or financial assertion changes. The full serial authentication suite must still pass in the next exact-source hosted gate; the focused check does not substitute for it.

The same grouped candidate includes the separately documented phone icons. Their production-build and Chromium metadata/decode checks pass, but the preceding `fed2` container-recovery acceptance does not cover the changed icon source. A new actual-image recovery check and physical-phone acceptance remain required.
