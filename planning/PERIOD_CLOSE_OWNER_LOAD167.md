# Month-end owner loading

2026-11-29. Follows3a6b882b. Development only; no owner installation or release approval.

## Implemented change

The owner-workspace adapter previously queried and parsed balance controls and physical counts before invoking the review collector, then supplied callbacks that queried both inventories again. The owner response now retains the exact wires returned by those existing collector callbacks and parses those for its displayed balances/counts. The collector still performs the same authorization, finance fencing, period/generation and source-hash checks. The final setup read and all independent source validation remain intact. There is no cross-request cache, new permission, SQL change, partial response, altered accounting rule, deadline increase or reduced source coverage.

The outer initial period binding still validates both captured inventories. If the selected period/generation changes, parsing refuses the response rather than joining incompatible views. The collector's original source order and final review calculation are unchanged. The returned review is still incapable of posting or locking the period.

## Executed focused proof

Native51654 PASS41255.1715ms (total42657.4418ms), .local/period-close-owner-load167-84250aba-8492-43a4-b0b0-8ba0284a9783. Genuine registered166 provider/MFA and HTTP with the separately held session metadata fix. Both actual month requests parse successfully at1063ms and1125ms. Each performs exactly one explicit balance-v5 inventory and one physical-count-v157 inventory read; the next request performs fresh reads again. Altered count-source fingerprint is refused. Journal lines, financial events and atomic groups remain exactly unchanged. This proves the normal166 cohort, not the much larger combined held167 month source set or physical iPhone performance.

35 affected units in7 files pass; types and affected lint pass. Original source SQL/migration registry remain unchanged.

## Combined evidence and diagnosis

Previous93489 remains FAIL457200.4311ms (total458847.7152ms). Owner matching exceeded the original5000ms visibility check while loading; the catch snapshot subsequently contained the matching panel with no page error. That is evidence of late arrival, not proof of a particular transport or SQL latency cause.

Current29938 PASS467949.4816ms (total469523.7497ms), .local/owner-fee161-runtime-9e8bd545-9d85-4733-964f-bce3208f47d1. The same combined held167 journey passes with duplicate reads removed, including the original5000ms owner-matching visibility deadline. The original deadlines/assertions remain unchanged. Its direct and browser month reads now retain bounded per-routine timings through the existing test-only diagnostic callback. Only fixed application routine identifiers, elapsed milliseconds and aborted state are retained; no SQL text/arguments, bodies, headers, credentials or raw database causes are logged. Owner matching clears previous timing observations before its own direct/browser reads and saves the result on either outcome. Production emits none of these diagnostics.

## Next

The successful direct/browser matching reads each execute22 source queries; their source-only totals are4031ms and3850ms. Each has exactly one balance-v6 call and one physical-count-v167 call. Those calls take1203–1215ms and573–576ms respectively in this fixture, demonstrating material avoidable work in the removed duplicate pair without inventing a before/after wall-time percentage. The larger journey also completes current tax classifications (original source profiles/opening evidence retained, unresolved tax remains nonwaivable), actual390/1440 React/Axe/keyboard/private-clear checks, and all218 held business sources/221 workbook sheets/neutral SQL rows exactly. These source exports are not coordinated backups. Past-month tax-closing native and real tax-profile positive remain unproven. Original93489 remains failed.

NEXT: finish remaining essential source/business controls and immutable month close, then coherent normal167 adoption and release. Normal167 integration/catalog/runtime/export/coordinated recovery and remaining essential accounting/source controls, real financial setup, final worker/launcher/package/Calendar, independent protected off-laptop restore and physical phone/pilot remain incomplete. No real-use readiness claim follows from this optimization. Rough V1coding75–85%, low confidence; context sufficient; spend0.
