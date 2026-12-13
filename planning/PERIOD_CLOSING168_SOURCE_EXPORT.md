# Candidate168 close evidence export

Added the exact21-column close-evidence descriptor to the existing220 business sources. The held reader exports all221 sources in one repeatable-read, read-only snapshot. It retains ordinary page limits and requires single-record pages for closes, with a separate32MiB encoded-page bound. No normal EXECUTE grant was added. The new table's source-owner SELECT policy is business scoped and forced RLS/schema/column checks remain in the reader.

The verifier composes the existing167 source proofs, reparses each retained eighteen-component close snapshot, recomputes the source/plan/report hashes and ready policy, and binds stored report, exceptions, reconciliations, lock, operation and audit. Historical reconciliation receipts are matched to retained originals even after reopening invalidates their current state. Posted-event references are matched to canonical event/entry/line originals, including exact SQL row fingerprints and the posting-time cutoff. The first lock correctly has a NULL stored predecessor while the close intent's previous generation is zero. Retirement records are verified against their original identity, payload hash and audit, with no corresponding committed close, lock or finance group.

The neutral source formatter retains CSV values exactly, uses explicit CSV references for Excel cells over32767 UTF-16 units, and produces text-only SQL reimport. These are portability/inspection components, not an application restore or proof of historical authorization. Source-component history links beyond the posted originals remain explicitly unproved in the verifier result.

## New-business setup correction

Source verification exposed a valid new-business case with no evidence-order head: the167 migration seeds existing businesses and later custody/evidence activity initializes heads lazily, but an otherwise empty new business need not perform that activity. A new AFTER INSERT finance-controls trigger calls the existing scope-checked order initializer and restores the prior business setting. This creates prospective empty metadata without inventing business activity or historical evidence membership. Migration preflight refuses an already missing head rather than rewriting an ambiguous existing history. No old source verifier or accepted167 migration was weakened.

## Evidence

- Native30961 PASS1/1, 86605.9397ms (88145.4306ms total), `.local/period-close-source-snapshot168-018177ca-8af3-48cd-9b1f-4ade8d1e239c`. The bank fixture exports all221 sources, verifies two closes/two retirements/four retained posted-event references, round-trips every CSV and reimports every source into a separate empty database as neutral text. Close workbook values or explicit long-cell references match. Altered source hash, report and reconciliation-ID evidence refuse. See `closing-source-proof.json` and `bank-close-summary.json`.
- The same run retains the zero and owner-funded cycles, concurrency/retirement/original recovery checks, bank reopening/renewal, and genuine authenticated browser close/lost-response recovery/retirement at390/1440 widths with no overflow or automated accessibility violations. Original populated-business journal/lock history remains unchanged.
- An offline replay of the captured synthetic rows also verified all221 CSV and workbook source sheets. Synthetic captures remain private local artifacts; no auth/provider metadata or credentials are included or printed.
- Affected lint and TypeScript pass. Fresh optimized Next/server build succeeds with local source identity `75ad80152fe09447112ed1ad35921d5e42e1a2dfc9d9eed3cceb8732eb47c68a`, still registered schema167. This is not a new release container or distribution.

Failed iterations are retained as bounded diagnostics: native65645 SQL-expression syntax;77596 missing new-business head;29805 initial lock predecessor convention;94945 posting timestamp field;62535 test worksheet offset omitted the three metadata sheets. Product invariants were preserved. Offline synthetic replay allowed verifier/format diagnosis without another database setup. The final native run proves the corrected pipeline.

Accepted SQL bytes must remain unchanged; use new fragments for follow-ups:

- `period_close_sources_export168.sql`: `f741c2f95bc9bb0ad573390f9a6020149f6a91609bfab828827353c9b5571e6d`
- `period_close_source_bootstrap168.sql`: `35483a2b1359c1fd977f283d718882fd4bed47069d7ec7ba4d1037c83d0dd7d5`

## Mandatory remaining work

The12MiB stored-row ceiling is not a proof of all export capacities. The existing32MiB capture/CSV bounds,64MiB formatted bundle bound and8MiB recovery-JSON parser bound still require boundary/cumulative-volume acceptance against valid close evidence; streamed/chunked handling or justified write admission must preserve full records. Do not reduce supported business evidence merely to satisfy the current formatter.

Complete retained component-to-history linkage, full application/metadata/original-file recovery including the new table, candidate168 consolidation/registration, normal export/HTTP admission and fresh release distributions remain open. The neutral reimport is same-host and carries no runtime authorities; it does not satisfy independent/off-laptop recovery. Broader deployment and owner setup/pilot gates remain. Real use is NOT READY. No installation, publication, real business data or spend occurred.
