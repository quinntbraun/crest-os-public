# Historical setup and opening projections

Status: held candidate168. NOT READY for normal runtime or real business use.

`period-closing-setup-history.ts` runs for every retained close after complete
retained domain/operation/audit verification. It recreates the registered setup
projection using the recovery epoch recorded with that close, never today's active
epoch. Series and period creation must have committed by closing time. Opening
period and requested-start-date period selection are exact, and the latest lock
already committed at the historical boundary determines state/generation. The
closing lock itself commits later and cannot replace its original open generation.

Opening presence and the complete cutover receipt are independently reconstructed
from the historical cutover, original approval plan/source fingerprints, posting
metadata and full opening-component count, and compared with the retained posting
operation result. Existing opening journal/subledger proofs still run first.
Later series/recovery/locks/opening postings cannot rewrite a historical close.

The setup reader's informational today field is retained and bounded between the
closed-through day and the closing business day. Its exact read timestamp was not
stored, so no exact clock provenance is invented; this also avoids an incorrect
rejection at midnight when setup was read before the report/close timestamp.
The helper explicitly reports exactSetupClockReadTimeReconstructed:false. Financial
setup/period/opening references are reconstructed independently of that display day.
No SQL/candidate bytes, business equations or production authority changed.

Evidence:

- Eight targeted supplied-basis cases pass: epoch-specific series, absent/present
  series, future locks and committed generation changes, exact opening receipt/
  totals/component count, later posting exclusion, missing/forged originals and
  informational day bounds. These vectors do not themselves establish complete
  authorized domain transactions.
- Prior actual retained bank-source capture independently matches both closes,
  including the absent active-epoch invoice series, original open generations and
  genuine posted opening receipts.
- Full native workflow PASS1/1,130571.9698ms,total132182.3363ms. Evidence directory:
  `.local/period-close-source-snapshot168-149f69a1-4bf9-4b62-91c6-28a0d56aeb98`.
  Populated actual SQL basis includes a historical series/period and recorded
  opening; both bank closes/export verification execute the new helper as well.
  All221 source formats/streamed reimport, mutation barriers, authenticated390/1440
  workflows and encrypted independent-cluster database restoration preserving
  eight closes pass with these checks active.
- Types, affected lint and whitespace checks pass.

A combined history-coverage audit is still needed before changing overall closure
flags. Valid domain export boundaries, normal runtime/export/recovery admission,
coordinated original-file/off-laptop recovery, final distributions, secure access,
owner setup and physical iPhone launch acceptance remain open. No installation,
publishing, real data, paid provisioning or spend changed.

Fresh optimized application/server build passes. Existing container and distribution artifacts remain historical.
