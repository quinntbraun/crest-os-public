# Correcting a mistakenly recorded capital return

The contribution activity screen now opens a selected recorded capital return for
explicit no-movement correction. It shows original date/amount/channel/evidence,
remaining eligible amount and a dated review. The owner confirms that neither an
actual transfer nor a personal designation took place. The existing reversal command
restores the selected original contribution and Crest funds without sending money,
deleting the original return or changing its external reference. Linked corrections
involving actual money movement remain a separate required V1 workflow.

Held proposal23, `20270510190000_owner_return_review.sql`, adds two read routines and
no tables/columns/financial writes. The private reader verifies current source/range
integrity and subtracts every restoration of each original return movement. It never
offers the same original range twice, even when reviewing an older date. Both sides
must conserve the same amount; more than256 segments refuses rather than truncates.
The public command requires current authorized business access before/after the read,
a valid nonfuture date, a share lock on financial controls and a same-business original
capital return. No PUBLIC/web/export or default preview grants are added. The existing
frozen20/13/8-proposal catalogs and original SQL bytes remain unchanged.

Four explicitly opt-in private routes, exact command capability, typed reader/selection,
client receipt comparison and original-outcome handling connect the existing command.
Only opaque business/binding/operation/epoch/reversal identities persist before sending.
Unknown saves require original lookup, including while writes are paused. Absent-attempt
retirement requires a note/confirmation. All owner-money editors refuse new actions
while another family has a pending reference; corruption never silently removes it.
Date/source/sequence guards, privacy cancellation and late-file-fingerprint suppression
remain. Supporting files are fingerprinted locally; their originals must be retained.

## Executed scope, November 27

Product **ec8c74e3**, native session **98522**, exit0, **294276.2263 ms**:
`.local/owner-custody-expense-a77ceb35-1fa6-4a94-9c61-b8c388217e88/owner-return-reversal-workspace-proof.json`.
A real synthetic two-cent original return is corrected in two one-cent parts using
actual reader selections. Each current review reduces remaining eligibility; final
arrays are empty. Both preparation and PostgreSQL reject another restoration of the
same original ranges. Original lookup/replay, changed-input conflict, absent retirement
without a financial event, pre-original/unknown-reference/future read refusal and private
web execution refusal pass. Contribution/custody/owed controls return exactly to their
pre-return values. Every original source/journal/movement/external-evidence row remains
unchanged. Earlier native recovery/source/history/settlement/correction cohorts pass.

The final `post-return-reversal-private-source-capture.json` and
`post-return-reversal-source-observation.json` observe232 private sources/1465 rows,
two synthetic businesses,1643 routines,18879 schema objects. Routine digest:
`37ce3775f8994d43c71dc1108b09db92aa2cd87a6e40ff940109b83696e4c180`;
schema digest: `b0077e0c1162569fdbfb7a7e550ea3472c0783863e8c56789774a35b4adb780c`.
Temporary test grants are present during observation and revoked afterward. Earlier
opening/repayment/return/funding captures precede these posts. This23-proposal observation
is not pinned or accepted encrypted recovery; the earlier20-proposal encrypted proof
precedes21/22/23 and later posts. Normal adoption/current recovery remains open.

Types, affected lint, server bundle and21 focused cases across four owner-money files
pass. `.local/owner-return-reversal-visual/proof.json` records actual React/client with
mocked financial responses:390/1440px, original external/noncash records, history entry,
review/edit, single dispatch with lost acknowledgement, reload/original lookup with
writes paused, explicit absent retirement, opaque-only storage, exhausted-return refusal
and opposing pending refusal. Four captures retained; phone external and desktop noncash
captures inspected. No overflow, serious/critical accessibility findings or page errors.
These are scoped UI checks, not genuine HTTP/provider, installed or physical-device proof.

Next: current23 normal schema/profile/permission adoption and encrypted recovery, while
preserving all original dedicated/AP/custody/legacy/external/continuity/reconciliation/
authoritative-close and actual-movement correction requirements. Operational/Calendar/
Linux four-format worker, independent vault/storage/credentials, owner finance facts,
secure access/iPhone/off-laptop and final exact-source release/install gates remain.
No installation, real data, financial activation or spending. Actual use NOT READY.
