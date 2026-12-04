# Supplier original source serialization (held167)

Supplier document reservations, upload authorization and publication must use the same finance UPDATE fence as month-end source reads and retained draft cancellation, before taking the bill advisory lock. The registered document mutation currently takes the advisory lock without that finance fence. Two exact old body/owner/definer guards add the fence while preserving existing owners, permissions, configuration, candidate validation, original receipts and operation digests. Accepted migrations and prior held SQL are unchanged.

New document changes refuse a cancelled bill or any locked period represented in that bill's retained revision dates. A future-only bill does not become a past-period source merely because another period is locked. Existing posted/draft/revision checks remain in force. Completed reservation/publication requests replay their original result before the new eligibility check; published original reads remain available. This retains access and recovery evidence without allowing a new document to alter a closed/cancelled source.

Upload authorization cannot hold a database lock across an external object transfer. Publication therefore rechecks eligibility under the finance fence. A request that loses to cancellation/locking cannot publish a new original metadata record. Its previously retained intent and candidate bytes are not deleted or silently treated as published evidence. Private-object custody, orphan handling and tested complete recovery remain separate release requirements.

Private helpers receive no ordinary execute grants. The authorization wrapper binds the already verified actor explicitly before using the scope-bound fence. The fence allows pre-finance preparation when no finance control row exists, matching the earlier expense-receipt fence; no cancellation or month lock can exist in that state.

## Verification

Native59614 PASS245767.8055ms in `.local/owner-fee161-runtime-1dd84e11-e209-4897-8030-18223fef9d3c`. Seven actual reservation/write-authorization/publication calls wait behind the source collector. The collector uses a separate genuine MFA app/provider session; each wait requires the finance-controls RowShareLock and actual collector blocker, while a separate advisory probe proves that the bill lock remains free. Both altered routines preserve exact owner/ACL/configuration; ordinary roles cannot execute the private helpers.

New reservation, authorization and late publication refuse after cancellation and under a rolled-back synthetic period lock. Completed reservation/publication requests still replay in those states, and published original metadata remains readable. Refused new operations leave no operation row. The genuinely separate login also reads the published original metadata and recovers the cancellation original after epoch rotation. This is not physical-device, actual private-byte transfer or isolated decoder acceptance.

The existing actual cancelled-cost owner HTTP/390/1440/Axe/reload chain repeats, and all218 source CSVs/221 workbook sheets/neutral SQL rows remain exact. Fixture syntax/affected lint pass. Product TypeScript is unchanged; prior88 focused cases/15 files/types/lint remain prior evidence and were not rerun for this SQL-only slice. See SUPPLIER_ORIGINAL_SOURCE_FENCE167_ACCEPTANCE.json.

The owner cancellation HTTP/editor, exact interrupted-save references and cancelled-state supplier navigation remain next. Inspect the pending-document worker terminal/recovery behavior when cancellation wins; the metadata refusal does not itself prove that lifecycle. No normal167 registration, owner install, physical device, isolated Linux worker or private-object recovery is claimed.
