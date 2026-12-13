# Candidate168 abandoned close recovery and retirement, 2026-11-29

Follows e6574e26. Implemented explicit cancellation/retirement of an absent close intent, preserving the existing original-result protocol. No normal runtime close route or grant is enabled.

## Implemented

period_close_retirement168.sql follows the registered period-reopening retirement model. An owner with current finance mutation authority and the business finance fence can record the absence of an original request, using its original opaque operation/closing/epoch identities and an explicit reason. The retirement reserves that original operation identity as finance.period.close.retire, appends its exact audit evidence and verifies the committed receipt with a deferred constraint trigger. No additional source table is introduced. Existing committed closes return their original receipt and cannot be retired. Closing IDs whose absent requests were retired are refused on future close insertion, including attempts with a different operation ID. The exact authenticated write context is restored before the retirement operation is claimed; existing RLS and authority checks remain intact.

The new current-result lookup is owner-only, validates reference identity, verifies retirement operation/audit/hash evidence and delegates ordinary original lookup to the existing close receipt verifier. Current-epoch absence remains absent; old-epoch absence remains review_required until the owner explicitly resolves it under the active recovery epoch. Original committed and retirement evidence survives an epoch change.

period-closing-contract.ts parses the exact compact retirement shape and binds it to business and original reference. period-closing-command.ts uses current-result lookup, returns a retained retirement instead of attempting another save, and exposes explicit retirement with current authority. The caller still owns COMMIT and acknowledgement.

pending-period-closing.ts supplies the browser recovery-reference store for the eventual editor. Only business identity, opaque edit binding and original operation/epoch/closing IDs survive reload; report content, source snapshots and reasons stay out of storage. Malformed/duplicate/private-field content, crossed clears, replacement of an unresolved request and silent storage failure are refused. Finance pending discovery recognizes the key and sends resolution to Accounting without reading or displaying its value. No new key is written by a normal screen yet; the editor/HTTP workflow remains to be connected.

## Evidence

Native33423 PASS1/1, 53688.7826ms(total55135.3569ms), .local/period-close-source-snapshot168-8f0a94e4-e5eb-4147-8264-929d632fe097. Checks execute through the actual accounting adapters and SQL commands in the disposable clean/qualified-close fixture:

- A confirmed absent current-epoch close is explicitly retired and recovered; retry preserves its original receipt/reason.
- A mismatched closing identity returns review_required.
- Save with the retired original returns the retirement; a different operation attempting its retired closing ID refuses PERIOD_CLOSING_RETIRED and leaves no operation reserved.
- Retirement does not alter economic close sources: the original ready source hash remains unchanged, and the subsequent real clean close still commits.
- After the qualified close cycle, rotating that disposable business's active recovery epoch changes an unknown old reference from absent to review_required. Explicit current-epoch retirement then commits and retains both epochs.
- Attempting to retire an existing committed close returns its original close receipt, including after epoch rotation.
- The existing clean close, separate-connection original close recovery, duplicate save, reopen, qualified close with one pending cost, generation3 relock and locked-source create/move refusals all still pass. Both original closes remain retained.
- New RPCs have no web, preview, export or backup EXECUTE privilege before narrow fixture grants. The original populated genuine-owner custody review still verifies through fresh authenticated inventory; the populated month remains blocked by its unresolved controls. Its journal and lock history remain unchanged.

Targeted units25/25 across closing contract, close review, pending close store and financial pending discovery. Type checking, affected lint and diff whitespace checks pass. One test-only type narrowing was corrected after native verification; no product/SQL source changed during the live native run. The browser-store additions were checked by their targeted units, not a repeat of the unchanged SQL suite.

Accepted period_close_retirement168.sql SHA256: 44d197fa17c910b122e31595c804a5b7ae379a992de5510207e0b9c41fa0e07d. Preserve these bytes; use a later fragment/version for changes. No registered167 migration or earlier accepted candidate SQL was overwritten.

## Remaining essential gates

Nonzero posted ordinary activity close with independent reconciliation evidence; concurrent close/conflict handling and remaining financial/source write fences; normal HTTP/editor and interrupted-save resolution; complete candidate source/CSV/metadata export including close and retirement operation kinds and encoded capacity; recovery coverage for the new close evidence table; schema168 registration and a fresh application/release build. Do not relabel prior host/image build stamps after these source changes. Operator/provider/storage/network configuration, independent recovery, owner facts/access and physical iPhone pilot remain launch gates.

No owner installation, publishing, provisioning, real data or spend. V1 coding estimate75–85%, low confidence; actual use NOT READY; context sufficient; $0.
