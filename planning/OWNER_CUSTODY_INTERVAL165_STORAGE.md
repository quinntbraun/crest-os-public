# Retained business-custody interval decisions

This held construction implements immutable owner review facts required by
ACCOUNTING26.4 and the correction history in ACCOUNTING24.7. It does not change
posting rules or authorize clean reconciliation, complete books or period closing.

Each original retains its typed owner decisions and the complete database-captured
wire5 source snapshot, including alternate-reference history and watermark. The
existing finance fence serializes source capture and insertion. The server
recalculates the returned snapshot before acknowledging COMMIT; an invalid timing
partition rolls back the review, operation and audit. The database also verifies
source equality, ownership, revision lineage, original payload and audit history.
The channel owner issues the V1 attestation; no employee delegation is inferred.

Same-window revisions retain a prior review. An adjacent interval may explicitly
depend on a predecessor whose end is its start. Superseding a predecessor invalidates
the dependent current status even when the dependent's own source has not changed.
Changing retained evidence also invalidates current status. Earlier records remain
unchanged and retrievable under their actual original security epoch, including
after a later epoch change pauses writes. Traversal is bounded to 256 reviews and
refuses overflow or cycles rather than asserting current status.

Current status means the retained facts still match their source and dependency
chain. It does not assert that the owner disclosed all activity. Original lookup
uses retained snapshots rather than rewriting them from current evidence.

The SQL is unregistered and ordinary runtime roles receive no command grants.
Native fixture grants are revoked. Before normal use, complete all-source
CSV/workbook/export and independent historical-source proof,
actual restore, the owner workspace, and authoritative closing/reopening controls.
Acceptance is recorded in OWNER_CUSTODY_INTERVAL_PERSISTENCE_ACCEPTANCE.json.

The separate retirement fragment now closes genuinely absent attempts under fresh
current authority and the same finance fence as saving. It records a tombstone
under the original operation ID; delayed saves and review-ID recycling refuse.
Committed originals are returned unchanged. A tombstone retains the original
attempt epoch and actual retirement epoch separately, including when explicit
review happens after an epoch change. Lookup preserves that historical epoch on
later sessions. Native forced save-versus-retire contention is recorded in
OWNER_CUSTODY_INTERVAL_RETIREMENT_ACCEPTANCE.json. Export/restore coverage and
normal owner delivery remain pending.

Held v21 business capture now preserves all 216 sources, review/closure originals,
219 workbook sheets and exact neutral SQL reimport. Independent historical
financial boundary and evidence/alias reconstruction passes, including rejection
of coordinated false boundaries with rewritten receipt/audit hashes. See
OWNER_CUSTODY_INTERVAL_SOURCES_ACCEPTANCE.json. Historical matching correction
claim reconstruction, private-instance capture and actual application restoration
remain required; normal runtime admission stays closed.

Historical matching claims now reconstruct exact source hashes and saved-cutoff
correction ranges; see OWNER_CUSTODY_INTERVAL_MATCHING_SOURCE_ACCEPTANCE.json.
The prior pending statement above describes the earlier export acceptance.
Whole-snapshot admission, private-instance coverage and working-application
restoration remain incomplete, so this still grants no ordinary use or close.

Private candidate collection now includes all 238 reviewed noncredential sources,
all six new review FKs, and full database row fingerprints. The separate backup
fragment grants only SELECT to the existing restricted reader. See
OWNER_CUSTODY_INTERVAL_INSTANCE_ACCEPTANCE.json. Captured catalog values still
include parent fixture command grants and are observations, not normal catalog
admission. Independent encrypted application restoration remains unfinished.

An encrypted exact-snapshot database dump now restores into a fresh isolated
cluster with all266 tables/72 nonlogin roles and238 reviewed sources exact.
Original review/retirement functions, dependent status and history protection
survive. See OWNER_CUSTODY_INTERVAL_DATABASE_RESTORE_ACCEPTANCE.json. This is
same-process independent-cluster database proof; fresh-process/application-image
restoration, normal recovery/adoption and production fencing remain unfinished.

Whole historical snapshot contents are now checked by strict wire5 graph parsing
and complete supplied-source reconstruction. The existing financial recovery
pipeline includes these review proofs in an explicit held-only mode; source and
independently restored financial controls match with a balanced journal. See
OWNER_CUSTODY_INTERVAL_FINANCIAL_RECOVERY_ACCEPTANCE.json. This supersedes the
earlier pending historical-source statements only. Normal165 adoption, application
image/fresh-process recovery, owner UI and authoritative closing remain incomplete.

The source-only registered165 migration now composes all four accepted fragments
and adds explicit normal private command/export permissions plus finance35 handoff.
Registered upgrade/no-op, old-source preservation and one review/retirement using
normal permissions pass; exact catalog is recorded in
OWNER_CUSTODY_INTERVAL165_CATALOG_ACCEPTANCE.json. The original held plan above
stays historical. See OWNER_CUSTODY_INTERVAL165_ADOPTION.json for current pending
normal export/runtime/recovery integration. No owner activation is implied.
