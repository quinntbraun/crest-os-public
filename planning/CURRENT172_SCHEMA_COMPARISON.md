# Exact closing-constraint recovery comparison

The published candidate c877623c exposes the same schema comparison failure in expense, database domain/recovery and commercial-integrity jobs. It is reproduced locally with the unchanged combined expense/receipt restore. Captured synthetic schema-only dumps show five changed blocks: three previously recognized reason constraints, the previously recognized alias policy, and the new closing table's reason constraint. PostgreSQL expands BETWEEN into nested AND expressions, then flattens the parentheses when rereading the dumped SQL. The guards and values are unchanged.

The correction adds only `accounting_period_closes` to the test helper's existing exact-form table list. The unique owned table, exact 1–1000 trimmed/control-free reason predicate, authenticated source digest and every surrounding schema byte remain required. There is no general SQL/AND normalization or ignored table block. The captured fixture binds the two real closing-constraint line hashes, including the trailing comma. A new regression is red before the correction; changed limits, nullability, trimming, ownership, missing/duplicate coverage and unrelated grants all remain refused.

The focused fresh-process test then exposes a second stale fixture assertion: its managed-role scenario accepts only versions 169 and 170. Adding only registered versions 171 and 172 lets its unchanged five unsafe-membership cases execute. The shared reader still verifies exact migration history and requires the sole predefined membership with admin=false, inherit=true, set=false. No role definition or grant changes.

Executed results:

- Complete expense/receipt restoration: 1 passed, zero failed/skipped, 115.130 seconds total. Original source/receipt bytes and old/fresh write refusals after recovery remain asserted.
- Focused normal schema, fresh-process restore and managed-role checks: 8 passed, zero failed/skipped, 58.688 seconds total, including all five unsafe memberships. The intermediate 2/3 result is retained as a real failure before the version assertion correction.
- All 15 range/policy and managed-version units pass, retaining unknown-version refusal. Full types and affected lint pass.
- Application content identity remains 955f49fd7809464071f6aafd539420e2dc5e360bf2833dfe9d1dd0ed694cc3be. Application source, all migrations, dependencies, financial rules and production permissions are unchanged.

CURRENT172_SCHEMA_COMPARISON.json records source/log hashes and observed fingerprints. This local correction is pending one grouped follow-up after the current hosted jobs finish; it is not part of c877623c and no complete hosted acceptance transfers to it. The independently successful hosted172 app/worker recovery is recorded separately in CURRENT172_HOSTED_RECOVERY.json. Earlier intermittent capture/indexes refusals and all remaining V1/Calendar/provider/owner/device gates remain open. No real import, production activation or spending occurred.
