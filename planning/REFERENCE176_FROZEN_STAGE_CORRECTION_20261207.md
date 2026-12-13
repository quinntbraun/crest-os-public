# Frozen reference176 stage checks — December 7, 2026

Public d2b31728 finished its main prerequisite jobs with two failed partitions: classifications and accounting. All other 31 prerequisite jobs passed, including the full corrections partition. The final Foundation check correctly refused the failed prerequisite set. No build artifact acceptance is inferred.

Three historical tests intentionally assemble earlier held176 revisions. Their expectation that those partial revisions expose today's five-function capability became false when revision6 added recognition references. Current runtime refusal is correct. The tests now assert refusal at their original partial stage, append the exact existing later revisions, and only then assert the current capability and catalog. Their atomic installation, rollback, accounting, unsafe-access and unknown-version assertions remain.

Files:

- `tests/integration/unclassified176-classification-source.test.mjs`: retains revision4→5, then appends revision6.
- `tests/integration/unclassified176-resolution-sources.test.mjs`: retains revision3→4→5, then appends revision6.
- `tests/integration/unclassified176-normal-reports.test.mjs`: retains revision2→3, including the historical 2,097-routine catalog, then appends revisions4/5/6 and verifies today's 2,100-routine catalog. All 102 posted journal lines and trial/income/balance checks remain.

Executed red/green: source pair failed twice before the correction; afterward both pass in 96,237.277 and 98,376.3775 ms. Normal reports failed before the correction and pass afterward in 91,127.9685 ms. Private before/after logs use `.local/recognition-r6-source-capability-*` and `.local/recognition-r6-report-capability-*`.

No production capability, SQL migration, permissions or financial rule changed. New hosted acceptance must run on the complete grouped source. Public78ba7e82 remains the independently verified 39-job fallback.
