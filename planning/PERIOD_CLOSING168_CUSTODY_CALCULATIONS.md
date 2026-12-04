# Candidate168 custody calculations, 2026-11-29

Follows658f560d. Added pure SQL counterparts for custody bridge arithmetic, original source decomposition, and explicit duplicate-observation alias history. These are building blocks for the required raw-source close policy; they do not yet replace the incomplete custody branch in period_close_policy168.sql. No caller-provided calculation or ready flag becomes close authority.

## Implemented

period_close_custody_math168.sql computes the exclusive interval or inclusive opening-day bridge using exact numeric integer cents, complete disjoint movement settlement ranges, confirmed external allocation references, future clearing evidence, noncash changes, original gross/fee event grouping, allocation overlap/revision/direction checks, stock/control ties, owner attestation and recorded exceptions. It returns controls/totals/timing and arithmetic verification only. Aggregate balances may exceed a single source bigint; individual movement/allocation amounts retain bigint bounds. All source-completeness, external-coverage and close-authority claims remain false.

period_close_custody_components168.sql reconstructs source components from retained movements and embedded receipt originals. It validates receipt cash attribution, exact fee attribution/ranges, zero-net evidence, mutually exclusive net-versus-gross/fee matching bases, original opening binding, mixed-funding split/source ties and original movement identities. Personal funding is not subtracted from custody a second time. This decomposition deliberately retains future components: the next match/timing graph stage must decide relevance based on book and external clearing dates. Future source rows must not disappear from the retained source snapshot.

period_close_custody_aliases168.sql derives active explicit links and releases from the original alias history. It verifies current revisions and provider/allocation proof, unique canonical identities, release targets, no duplicate active aliases/chains, and the original match's as-of alias review. It returns canonical envelopes, duplicate observations, invalidated matches and stale alias IDs. Equal amounts/dates never infer an alias. These source helpers are intended only for a freshly captured and authenticated retained inventory; they are not substitutes for the original receipt/audit/history verification.

period_close_custody_math_access168.sql grants the accounting owner access to its pure nested validation helpers. All calculations were exercised as crest_finance_account_owner, not merely as the administrative fixture role. No normal runtime EXECUTE grants were added. All prior accepted SQL bytes remain unchanged.

## Evidence

- Native4214 PASS1/1, 49470.0207ms(total50939.2392ms), .local/period-close-source-snapshot168-1b03ba02-efea-411c-9f85-c2206fb18e85: sixteen arithmetic vectors match the existing application calculation exactly; sixteen invalid cases refuse. Includes both timing directions, partial external allocation, gross/fees, zero net, stock/control discrepancies, owner review/exceptions, inclusive opening, exclusive boundary, one-day source window and cents beyond JavaScript safe integer limits.
- Native70125 PASS1/1, 49654.7879ms(total51115.8783ms), .local/period-close-source-snapshot168-ac3201ec-4f1a-49bb-b431-6041f2e162bf: the same arithmetic proof under the accounting role; original components match both retained synthetic full-interval and one-day fixtures, with irrelevant future component count and date separately checked. Twelve malformed source cases refuse.
- Native4644 PASS1/1, 49826.3923ms(total51276.8037ms), .local/period-close-source-snapshot168-90c2e250-a1bb-43fb-b378-3708bee6fcd3: six alias-history cases match the application, including current link, changed revision, release, stale personal observation and alias-affected canonical match; six invalid histories refuse. All prior arithmetic/component checks pass under the accounting role.
- Existing eighteen-source/eight-posted-event snapshot, blocked-command/adapter, immutable history, orphan lock, scope/generation and unchanged journal/lock checks still pass. The actual close policy still leaves the fixture blocked. Targeted lint and diff whitespace checks pass.

Retained failures:74459/40953 refused component installation with42601, traced to unparenthesized CASE expressions inside PL/pgSQL IF conditions; fixed before acceptance.33045 refused22P02 because the fixture sent a JavaScript array as a PostgreSQL array instead of encoded JSON; corrected fixture encoding.58090 reached comparison but incorrectly compared all retained future components with the date-filtered one-day graph; corrected stage-specific assertions, preserving future sources and separately checking ignored count/date. No posted business rule or integrity check was weakened.

Accepted fragment SHA256 values; use a new fragment/version for subsequent changes:

- period_close_custody_math168.sql: ada9df1a2a80b315b941b24966b0790084f8a1076d63f039228383752224ad90
- SHA-256 `e262999d8898fe3b49959f23f593a77b400dfde9f2cc7013381d1227095c476c` for `period_close_custody_math_access168.sql`.
- period_close_custody_components168.sql: 43595fee3c11f807ff80bfa63153a016e4a1db235c170b8c4e3fc3207c5d1b70
- period_close_custody_aliases168.sql: 17c41c73bf7206b7f51513e6c97658daa8e6fd49c779f81e1ce8cc5ea49f1b34

## Required next work

Build the independent SQL match/settlement graph from these canonical envelopes and original components: current revision and correction claims, documented business allocation coverage, separate personal-funding allocation ranges, exact component partitions, explicit timing decisions, relevance of future components and all cross-source overlaps. Apply both the ordinary day-end boundary calculation and approved-opening inclusive boundary calculation. Verify ordered review membership and original source/decision binding, then replace the raw custody policy branch in a NEW policy version. Do not accept persisted status.current or caller-derived coveringReviewVerified as arithmetic proof.

This is not a positive close acceptance or successful committed receipt. Clean/qualified close, duplicate recovery, concurrency, reopen/relock and write fencing, retirement, normal HTTP/UI, encoded exports/source/recovery and candidate registration remain required as documented in PERIOD_CLOSING168_COMMAND.md. Registered167 and deployed data/artifacts are unchanged. No installation, publishing, real data, provisioning or spend. V1 coding75–85%, low confidence; actual use NOT READY; context sufficient; $0.
