# Calendar appointment-change fixture date range

Public candidate `b4a30916263a3515f5bb46b1e1800f9737fc61b7` passes 25 of 26 prerequisite groups. Its records-browser group reports 11/12 passing cases: the appointment-change case expects a fixed November booking in the default today-minus/plus-30-day range. By December 4 UTC that booking is outside the range. The UI correctly reports no appointments; the test fails before holding a status response or changing the appointment.

The unchanged case reproduces the same empty-list assertion locally: 0/1 passing, 32,513.1711 ms. An earlier local setup attempt failed before the browser because the private runner referenced an uninstalled PowerShell executable; that retained setup failure is separate from the Calendar reproduction.

Only this test's initial URL changes. Its date parameters use the controlled booking fixture's start/end dates. The application default range, global clock, shared fixture, timeout, financial rules, permissions and every assertion stay unchanged. Both real browser engines and all appointment-change, original-state, focus, five-width, accessibility and phone-layout checks remain.

The corrected complete case passes 1/1, zero failures/cancellations/skips, 61,540.8093 ms, with actual Chromium/WebKit and genuine MFA/HTTPS. All 12 related Calendar activity units and affected lint pass. Private red/green logs and source/assertion-preservation hashes are bound in `.local/CALENDAR_DATE_FIXTURE_ACCEPTANCE.json`. The full modified browser file and complete hosted release still need to pass for the next exact source.

Both actual application/worker recovery modes on b4a also pass. Their downloaded artifact hashes, clean tested-merge identity, registered172 catalog and unchanged application content are verified in `.local/B4A_HOSTED_RECOVERY_ACCEPTANCE.json`. This does not qualify provider retention or the complete production backup.

Production remains blocked; real import is 0/160 and new spend is $0. Full V1, normal172 owner/runtime, held173/customer attribution, Calendar, private storage/email, independent off-laptop recovery and physical-phone acceptance remain required.
