# Settling retained opening transfer transit

2026-11-26. ACCOUNTING §4 P18, §6 and §10.2 already require arrivals and failed
dispatch returns to consume their retained transit lot. Registered147 handles
ordinary departures; it cannot represent an opening P27 lot without inventing
another withdrawal. This is remaining V1 scope.

Use a separate immutable `opening_transfer_settlements` source linked directly
to the posted opening component. The component's remaining debit at cutover is
the opening principal, rather than the historical gross sent before cutover.
Arrivals debit the actual intended destination; returns debit the original
origin. Both credit the component's original transit account. Current mapping
changes cannot move that historical balance to another account. Confirmed
withheld fees debit the dated approved fee account; an unexplained difference
stays in transit. A fee-only settlement creates no zero bank movement.

Each P18 event, money movement and journal line has an explicit settlement FK.
The exact147 typed-source constraints are preserved behind checksum guards, with
a closed additional branch. Existing sources cannot acquire the new dimension.
Deferred checks verify the entire source-derived movement/journal set, current
period, original opening component, evidence and operation/audit receipt. The
finance lock serializes principal consumption, replay returns the original
receipt, and the original component is never updated. At most10000 settlements
may consume one opening component.

The exact eight-part source is now registered as148. Normal restricted runtime,
private capture/formatter/CLI, recovery catalog and build bindings are connected.
Trusted adapters, original lookup/retirement, outstanding lots/history, phone/desktop
entry, business-source v9, CSV/Excel/neutral reconstruction, finance v26 and the
complete private-instance export have local acceptance. Populated147->148 preserves
all prior rows/columns; Windows application/server build passes. See WORKING_STATE.md
and OPENING_TRANSFER148_ADOPTION.json for exact sources/evidence and limitations.

Signed-in queued encrypted download and audited finance handoff have genuine local
provider acceptance. Independent encrypted restoration preserves financial controls
and exact catalogs. Neither source registration nor these synthetic rehearsals
installs or activates real Crest use. Fee-mode exclusivity, transfer corrections,
complete financial controls and full release/owner acceptance remain.

Settlement files remain device-only; neither the form nor the source package retains
their original bytes. The opening source kernel proves this family; complete finance
and opening kernels must also run. CSV/Excel compose the existing transfer/period-count
proof; finance v26 additionally proves the original posted-opening plan and journal.
