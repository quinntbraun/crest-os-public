# Incident runtime database-login fence

2026-11-26. Implements SECURITY7's existing requirement to fence old runtime
credentials/connections before cutover. This is a privileged offline operator
primitive, not a browser/queue route, normal deployment hook or incident approval.
No migration, grant, provider account or financial source rule is changed.

The operator supplies the exact source database, explicitly selected unique
runtime login/capability pairs, incident/operation/point IDs, separately retained
authorization-evidence hash and protected Linux incident directory. Require a
direct superuser connection, an exact database match, ordinary NOINHERIT login
attributes, exactly one nonadministrative SET-only membership in a known current
runtime capability, no object ownership and no inherited capability parents.
Reject service/schema/owner/recovery credentials and malformed/ambiguous selections.
This does not discover or certify a complete configured credential inventory.

After checking for prepared transactions, fsync an exclusive immutable intent
outside the database. Set only the selected roles NOLOGIN and verify their
unchanged OIDs. Acknowledge COMMIT and fsync the disabled record before sending
any termination signal. This order closes the reconnect race. Then reject any
prepared transaction, terminate only connections with those login OIDs, await
their absence, recheck NOLOGIN/prepared state and fsync a separate drained record.
Existing audit/business/financial rows are not rewritten or deleted. Already
committed or in-flight uncertain business operations still require the original
incident reconciliation; connection termination does not invent their outcomes.

PostgreSQL roles are cluster-wide: selected role connections in every database
on that cluster are affected. The operator must verify these are dedicated Crest
runtime credentials before authorizing this action. Unselected accounts are not
altered. Other administrators can change state later; a point-in-time observation
is not permanent exclusion of a compromised administration account.

Prepared transactions require explicit owner review, never automatic commit or
rollback. If detected after NOLOGIN commits, credentials stay disabled and the
incident remains review-required. Failed/uncertain COMMIT, journal, termination or
connection checks never authorize reopening or automatically re-enable accounts.
Permanent operation files prevent automatic reuse/takeover; inspect the original
intent, disabled/drained hash links and actual catalogs after interruption.

The journal uses distinct runtime record profiles/files, preserving the existing
restored-write-fence format. It stores no passwords, hashes of passwords, raw
connection URLs, tokens or customer records. It binds source endpoint, database,
selected login/capability/OID identities and explicit operator evidence reference.
Linux private ownership/modes, anchored descriptors, exclusive writes, fsync and
retained uncertainty reuse the existing journal filesystem boundary.

Successful output certifies only selected database logins and their observed
connections. Complete runtime/cloud credential inventory, provider revocation,
verified owner authority, independent physical custody and reopening authorization
remain explicitly false. No actual source runtime or owner system is affected
while constructing/testing this code. Next verify genuine PostgreSQL termination,
reconnect refusal, untouched unselected access and preserved rows on synthetic data.

## Executed evidence

Native926ea663b747d0f4900b9075706f439658023544 passes the direct actual Linux/
PostgreSQL fixture in `.local/recovery-runtime-fence-a/result.json`, tracked source
frozen and owned cleanup awaited. The mandatory integration entry point on
bfdd9e5751bad9464edc2d25333194732eaa84ae also passes1/1 in
`.local/recovery-runtime-regression-a/result.json`, with unchanged tracked source
and terminal exit0. This entry point joins `test:recovery-db`; Linux CI runs the
fixture directly, while Windows uses the pinned non-root Linux container and an
explicit loopback forwarder. Each fixture owns and removes its private directory
and dedicated database cluster. No Docker control is exposed to the native child.

The real test verifies two active selected logins (including a transaction and a
running query), NOLOGIN, termination, old-password reconnect refusal and unchanged
unselected existing/new access. The bigint-valued source row stays exact. An
unprivate journal causes no role change; an ordinary credential and a privileged
capability selection refuse. Actual intent/disabled/drained file hashes bind the
correct order. The prepared-transaction guard executes against an empty prepared
set; a populated prepared-transaction branch has not been exercised here and is
not claimed. Complete provider/runtime/owner/reopen acceptance remains unfinished.

On the samebfdd9e5 source, the existing durable fence-journal suite passes8/8 in
`.local/recovery-fence-journal-b/result.json`, frozen source/terminal exit0. Four
focused refusal units, types and affected lint passed for the production changes;
the final test-only fixture/suite wiring has syntax/lint and genuine integration
acceptance. No new full unit/build/release or actual source cutover is claimed.
