# Forward 172 atomic installer acceptance

The existing managed installation rehearsal now accepts an explicit 172 mode.
It applies the unchanged 167–171 migrations through the pinned CLI, appends
only the exact permission migration from the verified proposal, and verifies
the resulting registry hash before compiling the existing atomic installer.
Older rehearsal modes retain their original version selections.

The native 172 case passes in 115.805 seconds. It retains every prior owner,
verified authenticator, provider-auth bridge, role, schema, default privilege,
original migration history and restricted-reader assertion. The target has
60 connections, 64 locks per transaction and no prepared transactions. The
late-failure case proves the existing atomic rollback of roles, schema,
migration history and provider policy. Catalog counts remain 1,960 routines
and 19,998 schema objects. Affected-file lint and whitespace checks pass.

This is a synthetic rehearsal on independently owned local database clusters,
not an independent-host recovery drill. No hosted credentials or customer
workbook are read, and production is unchanged. The active registry remains
171; the forward 172 source remains unregistered. Registration, actual 172
application/worker recovery, normal startup and browser acceptance remain
separate release gates.
