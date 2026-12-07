# Streamed closing base capture budget

2026-11-30. The genuine command-driven boundary fixture creates10000 expense revisions, commits its qualified close and measures30153 base records occupying87652254 normalized JSON bytes. The earlier all-in-memory source capture refuses this data at its fixed32MiB ceiling. Closing-base capture used that same ceiling despite its dedicated multipart writer already permitting128MiB per logical file.

Decision: only mode closingBase may capture up to134217728 normalized row bytes. All legacy/full single-volume candidate modes remain33554432 bytes. The100000-record ceiling, exact schema/scope/snapshot/key ordering/UTF-8 checks, full source/history/audit verification,128MiB logical-file and64MiB volume limits, and COMMIT-before-completion policy remain. No financial rule, SQL, schema, grant or normal admission changes. Oversize encodings continue to refuse rather than truncate. This is a bounded increase to the existing private operator path, not an unbounded-history architecture or new production acceptance.

## Export fixes and executed evidence

The dedicated closing-base CSV encoder and independent decoder now share that128MiB logical-file budget. Ordinary CSV entry points retain32MiB. Escaping, formula protection, exact scalar text and the existing row/column bounds remain unchanged.

Closing-base Excel workbooks retain ordinary scalar cells exactly. JSONB evidence exceeding1024 characters uses explicit references to the complete paired CSV, recorded in workbook_coverage.json and explained on the Read Me sheet. This avoids duplicating large audit/operation evidence inside the bounded workbook. Ordinary workbook output and its existing Excel-cell handling remain unchanged; no value is truncated and the existing workbook size bounds remain.

The genuine populated close also exposed a typed custody-order binding being mistaken for a complete operation receipt. Only the exact crest.custody-review-evidence-order.v1 profile is now parsed as its existing typed reference. Its original committed operation, scope, command, epoch, review, channel, source hash and binding digest are checked. Actual embedded receipts retain full result equality. The separate complete source/order/history proofs remain mandatory.

Final native check: .local/period-close-domain-capacity168-574533b3-83ef-41e8-a5ed-3009b17516a5,1pass/0fail/0skip,157297.4569ms case time (158835.911ms total). It creates10000 aggregate expense revisions through real save commands, retains2 closes and1 qualified pending-cost exception, verifies30153 base records/87652254 normalized bytes and all source/history checks. Close CSV, workbook and neutral reimport round trips are exact; all221 source neutral record counts match the root. Streamed completion follows acknowledged snapshot COMMIT. The largest stored close is6691175 bytes. This proves the expense-history-count boundary, not all combinations of maximum component bytes/nodes or cumulative history.

The preceding run completed these same substantive assertions but failed because the outer test callback omitted its expected return value; it remains a failed run, not an accepted one. Earlier failures exposed the old32MiB capture/CSV budget, oversized duplicated Excel JSON, the typed-marker mismatch, and test-only grant/revision/count-path errors. None was resolved by bypassing a business guard. A cached synthetic-page replay provides quick serialization diagnostics only, without database/authorization/COMMIT acceptance.

Focused checks:16 tests across6 files pass, including ordinary CSV/workbook regressions. Types, affected lint and optimized application/server build pass. Application source fingerprint270055da09087b5debeddd144c07bda79f0c94b5ebeba7ad4d31f18c42bdf84f matches the built identity. Existing ecce image/distribution/recovery artifacts are historical and do not attest this new source.

## Remaining limits

Other domain/node/byte/cumulative capacity requirements and normal release gates remain unproved. An earlier intermittent23514 refusal during a revision save has not been identified from its old limited diagnostic; later runs retain explicit message hashes/constraint/count diagnostics. The two latest complete save/close/export executions did not reproduce it, which does not establish its cause or resolution. Do not claim complete capacity/reliability acceptance from this isolated passing boundary.

Registered167, held168, accepted SQL bytes, release activation block and installed application remain unchanged. Actual host/provider/storage profiles, production startup, independent persistent off-laptop recovery, matching final delivery, verified owner business facts and physical-device pilot remain required. No real records, publication, installation, paid provisioning or spending occurred. Real use remains NOT READY.
