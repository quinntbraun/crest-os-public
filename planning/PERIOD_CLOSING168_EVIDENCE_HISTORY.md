# Physical count and supporting document history

Status: held candidate168. NOT READY for real business use.

The source verifier now reconstructs latest physical counts per account/period
from retained originals committed by closing time. It compares the original
receipt, observed/recorded times, actor, reason, evidence, source state and exact
ordered cash locations or check items. Source currency is recomputed against the
saved balance component. Later counts cannot replace historical originals.

It also reconstructs complete expense receipt revisions for the verified cost
roots and requires the same revision inventory in both duplicate components.
Supplier document originals are scoped to retained bill roots and closing time;
their IDs, draft revisions, references and file hashes must match exactly. These
are file-record consistency checks, not proof that file objects are available.
Complete prior domain/operation/audit proofs still run first. Full historical
balance/workflow/other component completeness and normal admission remain open.

Seven targeted cases pass: omissions/altered evidence, latest/future/other-period
counts, ordered cash locations, full check evidence, receipt inventory agreement,
supplier original scope/time, foreign/missing operations and stale count status.
Types, affected lint and the fresh optimized Next/server build pass.

Native `period-close-source-snapshot168.test.mjs` PASS1/1,127765.5932ms,
total129251.7579ms. Evidence directory:
`.local/period-close-source-snapshot168-e8dfa9fd-67d9-499a-bd6c-371a89b65181`.
The bank scenario now creates an effective-dated physical cash channel with a
verified zero opening and records an actual zero cash-box count before closing,
then renews that count after reopening. Two immutable count revisions and both
saved closing views pass full source/export/streamed neutral-import verification.
Authenticated browser flows and encrypted database restoration preserving eight
saved closes also pass. Final retained capture replay verifies the same counts.

Earlier native attempts stopped during count setup: the initial fixture selected
an old command and, after correction, lacked a cash channel effective in the
elapsed month. Historical account selection correctly excluded it. The final
scenario uses the registered_v167 command and real dated channel setup; no
historical account dates, rules or SQL were patched to make it pass. Failed
setup attempts are not acceptance evidence.

No schema, accepted SQL, production authority, installation, publishing, real
records, provisioning or spend changed. Existing distributions remain historical.
