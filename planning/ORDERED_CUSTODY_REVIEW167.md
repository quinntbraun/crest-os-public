# Captured evidence-order bindings for custody reviews

2026-11-29. Held extension to the accepted prospective-order foundation. No owner installation or normal167 admission.

## Storage/protocol decision

Preserve original interval/initial source snapshots, bodies, receipts and original audits byte-for-byte. Add one nullable evidence_order_binding jsonb column to each immutable review table. Existing rows remain NULL, explicitly legacy. New BEFORE INSERT triggers run after the original source-fence validation and capture baseline UUID, global ordinal/digest, business/channel/review/operation/epoch and original source digest under the same existing exclusive finance fence. The binding has its own deterministic digest. A caller cannot supply it. Existing retained-history triggers prevent subsequent editing/deletion, including removing the binding to downgrade a new record.

This is storage-protocol metadata, not a new owner decision or financial posting. It is deliberately separate from the original receipt/audit payload; no signature or independent historical authorization claim is inferred. Trusted capture, original operation/audit/source consistency and immutable database storage remain necessary. The versioned read projection returns the unchanged original receipt plus the binding, with explicit legacy behavior for NULL. Reading an old original never attaches today's watermark. Save/retirement/recovery contracts remain unchanged.

A private initializer creates a genuine empty order baseline for a new business only when no evidence exists, under the finance fence. Unexpected unindexed old evidence refuses. This preserves first-use behavior without inventing historical order.

## Source verification and portability

The candidate source dictionary contains all219 business sources: the216 registered166 sources, initial reviews, and the two order tables. Both review column sets include the new binding. A separately named snapshot-bound exporter uses the existing restricted business-source role; direct export table access and normal dictionary v21 remain closed. New profile/mode is explicit and cannot be relabeled as a normal166 workbook.

Verification first projects the original217-source vocabulary and runs every existing initial/interval operation, exact audit, payload, financial, matching and retained-snapshot verifier unchanged. It then independently checks the full order chain and compares every new snapshot's exact channel observation/head set at its captured watermark. The old collector includes all retained roots in its channel, so the comparison does not guess a date filter. Legacy proofs remain incomplete. Completeness of retained evidence membership for a newly bound snapshot does not prove undeclared external completeness or historical authorization, and grants no close authority.

## Verification status

Types and affected lint pass. Native10844 PASS43232.5781ms (total44629.6536ms), .local/ordered-custody-review167-f9915ac6-0f43-431c-9d47-690d9c3acb34. Expanded79756 PASS43602.8286ms (total45062.0498ms), .local/ordered-custody-review167-d87bb95d-d50d-4eb5-a39c-8b456a853dc2. Both execute genuine commands/MFA, old and new interval/initial saves, later low-sequence roots and edits, immutable binding, expired access refusal and paused-write read recovery. Both verify all219 CSVs/222 workbook sheets/neutral text SQL rows and unchanged journal. Their original217-source proofs independently verify original operation/payload/audit/financial and retained-snapshot facts. Two legacy reviews retain false historical-membership completeness; two new bound reviews prove exact retained membership at the captured order. The expanded case rejects an otherwise valid ordinal0/baseline digest with its binding checksum recomputed: the recorded channel head set is wrong for that capture point. It also creates a new synthetic business after cutover and positively executes the empty-baseline initializer. This is primitive first-use initialization, not a complete new-owner pilot. Expired reads fail; paused-write reads and exact original receipts remain available; binding removal is refused by retained-history enforcement. SQL SHA2567a1c143657d136f9fd5edb9aca939e84f59f9a6331ef9b82fc02d76636f38329 is now immutable.

Normal runtime negotiation, the combined reopening/source cohort, complete coordinated database/private-file recovery and normal catalog/operator adoption remain required. Existing normal166 source/export registry was not silently opened; the custom candidate workbook cannot be relabeled normal166.

Realuse NOT READY; coding roughly75–85% low confidence; context sufficient; spend0.
