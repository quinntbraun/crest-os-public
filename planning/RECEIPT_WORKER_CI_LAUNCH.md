# Isolated receipt acceptance launch correction

Public source bf35158b7297a3b358173b66e4998454f079c37c, tested merge 7ce96b4d1b81363ce491bf2a5b14191b54b88834, completed all 26 prerequisite jobs successfully in run 47251898680. Foundation job 144783385933 reached its final receipt-worker step, then failed while loading the test module: the server-only dependency rejected a launch without the react-server condition. Receipt assertions had not started. Earlier successful checks do not make that full run accepted.

The same import failure reproduces locally with the unchanged launch. Adding the existing --conditions=react-server setting allows the module to load. The approved correction changes that one launch command in .github/workflows/ci.yml. Every browser, format marker, assertion, permission, migration, dependency and deadline remains unchanged. A new regression check requires the server setting and retains both browser counts and all four file-format markers.

Focused workflow checks, affected lint, type checking, actionlint and whitespace validation pass. The native Windows receipt rehearsal with fictional records gets past the import failure and reaches the real workflow, but both cases stop because the pinned HEIC fixture encoder is absent on this host. The earlier setup attempts also identified missing explicit test TLS configuration and browser binaries; those were supplied without source changes. No receipt acceptance is claimed from these runs; all four formats remain mandatory in hosted Linux. The corrected source also requires its own complete hosted release gate before promotion.

Production activation, the 160 real-customer import, private-file provider qualification, hosting, password-reset delivery, independent backups and recovery, and physical phone acceptance remain gated. All approved full V1 accounting, customer attribution and Google Calendar requirements remain on the release plan. No paid commitment or production data change is included.

