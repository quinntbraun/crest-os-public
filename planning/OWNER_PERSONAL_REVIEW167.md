# Personal observations and source-bound date corrections

This change fixes two false review blockers while retaining the unresolved business, funding, provider and close gates. It adds no database table, migration, posting, original-record rewrite or owner waiver.

## Explicit personal activity needs no financial match

The custody graph initialized its unresolved list from every observation whose raw matching state was not active. That incorrectly included confirmed observations explicitly allocated entirely to personal activity. The coverage reader already recognized personal exclusions, so the two calculations disagreed and a legitimate exclusion could prevent the custody review from being verified.

A shared predicate now excludes an observation from financial matching only when its provider status is confirmed, all allocations are explicitly personal, and there is no retained active match. Pending/unknown/failed/reversed providers remain unresolved. Unknown allocations remain unresolved even when they offset to zero. A stale or corrected active financial claim cannot be erased by changing the latest ownership to personal; it still needs the original release/correction workflow. The graph and coverage reader use the same predicate. Financial movements, amounts, matching identities and original evidence are unchanged.

## Safe personal-only date correction

The previous month-review matching view deliberately retained moved-out observations, but offered no safe distinction for a date correction that had always been entirely personal. Normalized viewv2 binds that decision to the independently verified complete ownership revision chain in the same business, period, generation and finance transaction. The raw matching collector remains exactly the acceptedv1 SQL.

A moved-out observation can be classified `personal_boundary` only when its current original is confirmed, unmatched, has no active alias, has no business/unknown allocations or unmatched business amount, and every retained revision is explicitly personal-only. Current revision identity, channel and date must agree with the retained ownership head. The whole ownership source digest and deterministic sorted set of eligible envelope IDs accompany the normalized matching view. Both the server and browser recompute eligibility; missing, stale, crossed, invented or unnegotiated proof refuses.

This source-bound exclusion does not waive a past business or unknown classification, an active/stale financial match, or a provider problem. Those remain visible. Legitimate business date changes still require their typed source/timing/reconciliation treatment; this feature does not create a generic date-change approval button.

## Admission and privacy

The explicit `X-Crest-Held-Owner-Personal-Boundaries-167` capability negotiates normalized viewv2 only alongside actual matching and ownership capabilities. Version1 remains available to its explicit older reader mode; a new reader does not silently accept a missingv2 proof. The ownership source is read and verified once under the existing finance fence and reused by both checks. Matching status, proof metadata and ownership remain part of the month-review fingerprint. The owner card explains the verified personal-only correction without exposing additional private source contents.

Source completeness, missing external coverage, complete books, posting and lock-authority flags remain false. Normal166 registry/catalog and accepted SQL are unchanged. Normal167 adoption, financial-source closure, tax review, authoritative period locking, independent recovery and actual owner/device readiness remain unfinished.

## Verification

Construction52 focused cases across11 affected graph/coverage/initial/matching/ownership/exception/workspace files, type checking and affected lint pass. Cases include confirmed personal observations, pending/unknown offsets, retained stale financial claims, complete personal-only history, earlier unknown/business versions, crossed/missing/stale/invented proof and strictv1/v2 negotiation. Native49165 PASS477403.0091ms (total478963.0615ms), directory `.local/owner-fee161-runtime-5aeb36ac-156f-4a19-9d15-e78876fbcd71`. The actual graph and coverage exclude the confirmed personal observation while retaining pending/unknown items; owner HTTP/client/React shows the personal-only date correction and preserves the earlier-unknown moved record as unresolved.390/1440/Axe0/keyboard/reduced motion/pagehide pass, both screenshots inspected. All218 CSV sources/221 workbook sheets/neutral SQL rows remain exact and the ledger is unchanged. SQL SHA256 `9749cca8e82f11a2f546947d649fd1ffc700bae6d9af50c94c6fe83df314898b` still matches the earlier accepted bytes; no SQL changed. See OWNER_PERSONAL_REVIEW167_ACCEPTANCE.json.

The native scenario requires the genuine custody graph and coverage to exclude the confirmed personal observation while retaining pending/unknown observations, then checks the personal-only date correction through the owner HTTP/client/React view. The older unknown-then-personal moved record must remain blocked. Checklist/exception binding, complete exports and unchanged ledger remain mandatory.

Follow-up inspection: prepare-time alias graph summaries should expose coverage-only alias failures consistently after personal exclusion. Final saved-decision calculation already unions graph and alias-coverage failures; do not weaken it or claim a clean linked-alias native positive from this run. Business date corrections, required tax/source closure and immutable close remain unfinished. Earlier intermittent sign-in/request/export failures remain unresolved; this pass is not their diagnosis.
