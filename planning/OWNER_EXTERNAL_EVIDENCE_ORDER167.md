# Prospective business-global evidence order

2026-11-29. Held construction on exact registered166. This implements the explicit missing foundation in CUSTODY_HISTORICAL_EVIDENCE_MEMBERSHIP167.md; it does not change owner funding, tax or posting policy. No normal migration adoption or owner installation.

## Decision

Retain every existing evidence revision unchanged in an explicitly unordered baseline. UUID sorting is used solely to produce a deterministic rolling baseline digest, never to infer historical order. A fresh baseline UUID binds the new protocol boundary. Baseline membership/count/digest become immutable. Old review snapshots without this watermark retain their existing incomplete historical-membership claim.

After cutover, an AFTER INSERT trigger on the actual evidence revision writer records a business-wide ordinal and chained revision digest in the same transaction. Reuse the existing finance UPDATE fence. The head is a normal transactional row rather than a PostgreSQL sequence, so aborted saves leave no ordinal gap. Existing original operation retries return before insertion and add no order entry. Source updates/deletes/truncation remain denied. Head advances require a corresponding appended entry and cannot alter the baseline.

Migration captures every forced-RLS source row through the reviewed privileged migration administrator, explicitly requiring that authority. A table write lock spans baseline capture and trigger installation, while migration avoids taking finance row locks in the opposite order. Runtime roles receive no new login, membership, CREATE privilege or ordinary direct access. The existing non-login finance owner executes private triggers; temporary function-creation rights are revoked. The existing export role keeps direct schema/table access denied. A separate snapshot-bound, repeatable-read/read-only paging function is owned by the existing business-source role, verifies the fixed two-table dictionary and exact schema/RLS/PK, and exposes only the requested business. Normal dictionary v21 is unchanged. New businesses initialize an empty baseline on their first genuine evidence save; unexpected old revisions without a baseline refuse rather than invent order.

## Verifier and scope

The independent TypeScript verifier checks the exact original revision hash, baseline digest/count, gap-free global ordinals, hash chain/head, and per-observation predecessor/sequence compatibility. A captured watermark binds baseline UUID, ordinal and digest. Earlier heads are selected from all known baseline records plus exactly the ordered records up to that watermark. Later low-sequence roots or later edits cannot change that result. Mutable supplied objects do not escape as verified source data.

This verifies supplied retained membership since the new baseline. Original operation/audit/channel integrity and trusted complete source capture remain separately required. It does not certify undeclared external activity, retroactively certify an old review, or authorize a close. Integrating this watermark into a new interval/initial snapshot protocol, source inventories/recovery/catalog/runtime adoption remains required. Accepted old wire formats, saved originals and existing incomplete-history flags are unchanged.

## Verification status

Native35347 FAIL40551.8507ms (total41940.7993ms): all ordering/rollback/retry/source-tampering assertions ran, then a fixture attempted direct export-table access and correctly hit42501. The correction preserves that denial and uses the separate bounded source RPC. No direct schema privilege was added.

Final85729 PASS40022.0722ms (total41388.9556ms), .local/owner-evidence-order167-e28f3b44-1480-4e49-b65e-c52df9bb97f1. SQL SHA256 a0e40d52d87b4bef761f1d123e1299f678869daea7702959402298a0361704e3 is now immutable. The focused native case executes genuine owner/MFA, two legacy revisions, multiple new roots with local sequence1, edits, concurrent restricted clients, original retry, rollback/reuse, immutable baseline, altered/omitted-source refusals, direct exporter-table denial and snapshot-bound one-row paging, exact CSV/text-neutral reimport of both added tables and unchanged financial journal. These are scoped order-source exports, not the complete normal business export or coordinated backup. The new tables are intentionally not silently admitted into the existing166 source/recovery registry.

Real use NOT READY. Context sufficient; no spending. Types, affected lint and diff checks pass. The lazy empty-baseline initialization for a business created after cutover remains separately unexercised.

The next concrete step is to bind this genuine order into newly captured review snapshots and exact source/recovery verification; do not promote a legacy snapshot by attaching a newer watermark.
