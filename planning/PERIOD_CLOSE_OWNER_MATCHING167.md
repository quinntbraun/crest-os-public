# Retained owner-observation matching in month review

This held167 change removes a specific false positive: the owner month review previously marked `money_movements` verified from ledger controls even when recorded personal-account observations still needed matching. Ledger totals and custody balances remain separate controls. ACCOUNTING10.2,11 and24.4/F05 require source-aware reconciliation and explicit duplicate identities; an offsetting total is not proof that the underlying observations were reviewed.

## Scope and decisions

The new read-only collector selects every owner-evidence root with any retained revision dated within the selected period. It reads its current original snapshot, original active match, registered correction/alias-aware matching status, and any active observation link plus its current canonical snapshot. An edited date cannot remove a previously relevant root. A new root whose only dates are outside this month does not change this source fingerprint. Archived channels are retained through actual evidence roots. This is current source membership, not a fabricated reconstruction of legacy historical evidence order.

Confirmed fully personal observations need no financial matching entry. Unknown allocations remain unresolved even when their signed total is zero. Pending/failed/unknown/reversed provider states remain unresolved even if ownership is personal. Existing matches become unresolved when the original revision, source corrections or bound alias evidence changes. Business allocation coverage uses exact disjoint ranges and signed match totals; absent or partial matches cannot clear the control.

An explicitly linked observation can clear only through a current, reviewed canonical observation in the same account and on the same date. It is not counted as a second economic movement. To establish this narrower allocation-coverage result, business and personal amounts must each agree in both directions, not merely net to the same amount. This does not invalidate or rewrite an existing alias receipt; a weaker old link remains valid historical evidence but insufficient for this matching control. Equal dates/amounts alone never create links.

The normalized owner response contains reference IDs, dates, statuses and unmatched business magnitude, not original private evidence notes, files, full personal account contents or candidate financial components. Raw source digests are independently recomputed by the server. The browser recalculates row/checklist states and rejects missing, unsolicited or inconsistent sections. Current normalized matching state and its raw digest join the month-review source fingerprint.

## Closure and limitations

Unresolved observations contribute nonwaivable reconciliation exceptions. Unknown ownership already present in the ownership exception list is not duplicated. The `money_movements` checklist becomes Needs review while recorded owner matching is unresolved. Supporting notes and qualified-cost disclosures cannot waive these exceptions.

Resolved recorded observations do not prove missing external activity was supplied, settle unknown funding, certify complete business-bank/provider coverage or authorize a period lock. The existing incomplete source/exception, tax, immutable close, normal release, recovery and actual-device gates remain. No financial posting, new source table, journal change, original receipt rewrite or production grant is introduced.

## Implementation bounds and admission

The SQL is a new held proposal on exact registered166, with current business authorization before and after the finance UPDATE fence, exact period/generation/time-zone scope, UTC/ISO formatting, at most1000 relevant roots,768000 bytes of retained revision content and bounded output. It reuses the registered correction/alias workspace calculation rather than inventing another version of matching authority. Temporary candidate component arrays are discarded, and retained current-source JSON stays bounded. Capacity failures refuse rather than truncate or report an empty clean result.

PUBLIC and ordinary-role execution are denied. The held context header and owner workspace require the actual owned/security-definer routine, safe search path/RLS/date settings and narrow runtime execution. Normal166 and previous accepted SQL remain unchanged; normal167 adoption is still unfinished.

## Verification

Construction:31 focused cases across six affected matching/ownership/custody/exception/workspace files, type checking and affected lint pass. Native41985 PASS475318.8704ms (total476862.0998ms), directory `.local/owner-fee161-runtime-5b40c6d7-4e1f-4632-b08b-ecee99bbe1ba`. SQL SHA256 `9749cca8e82f11a2f546947d649fd1ffc700bae6d9af50c94c6fe83df314898b` matches the actual executed bytes. Both screenshots inspected; all218 source CSVs/221 workbook sheets/neutral SQL rows remain exact after the additional observations and revision. The ledger is unchanged. See PERIOD_CLOSE_OWNER_MATCHING167_ACCEPTANCE.json. The new native scenario requires confirmed-personal, pending-personal, zero-net unknown, moved-date and future-only observations; nonwaivable checklist/exception binding; exact capability/HTTP response; foreign/expired/generation/date-style checks; phone/desktop browser/accessibility/private clearing; unchanged ledger and exact complete exports after the added records.

The actual native view contains a current matched positive and six outstanding observations. The live linked-alias clean positive is not claimed here; actual original alias fixtures pass focused coverage, including stale canonical and opposite-sign/gross mismatch. Explicit source-bound resolution for a legitimate moved-date boundary remains unfinished, alongside complete external/provider/funding coverage and the authoritative close command. Earlier intermittent sign-in/request/export failures remain unresolved; this passing run is not their diagnosis.
