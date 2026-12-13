# Opening-period owner review

This held167 feature connects the retained initial-review commands to the existing owner-account review screen. It is not registered release167, an owner installation, or approval for real records.

## Behavior

The owner chooses **From approved opening**, selects the account and included end date, and reviews the approved opening balance plus that day's and subsequent business activity. There is no excluded start-date field in this mode. The existing cutover contract still refuses an unsupported non-midnight boundary; this UI does not invent missing opening facts.

Evidence fingerprints, timing explanations, exceptions and owner confirmation remain required by the existing decision rules. Saving retains the exact source and decisions; a current saved review with unresolved matching/timing/evidence remains explicitly unverified for closing. No journal entry or month-close authority is introduced.

Initial and later-period reviews retain separate original record families. Opening history lists bounded metadata, and opening an entry independently verifies the original source. Replacing an initial review retains its initial prior-review identity. An initial ID cannot be passed as an ordinary predecessor; the next-period action is therefore offered only for ordinary reviews. A later-period review can still be selected separately.

## Interrupted saves and private data

The existing session-only custody pending key now accepts an optional exact `family: initial` discriminator. Legacy records retain their original shape and ordinary dispatch. This shared key preserves all existing peer-write interlocks. It contains only business/binding/original reference and the discriminator, never dates, amounts, notes, evidence or source snapshots. Exact reference comparison and acknowledged original recovery/retirement precede removal. No automatic resend is added. Hidden/pagehide state clears private screen data while retaining the opaque pending reference.

## Source verification

The server continues to verify SHA256 against actual PostgreSQL-jsonb text before accepting a source. The browser uses Web Crypto on a sealed copy and checks all three nested source digests before exposing an inventory or releasing a recovered committed reference. Shared wire contracts preserve strict identity, shape and arithmetic checks; a correctly shaped hash alone supplies no authority. PostgreSQL-jsonb formatting is shared without Node/Buffer imports in client code. Original receipt bytes and financial flags are unchanged. The browser bounds the complete initial-review response at8MiB, allowing the SQL-bounded6MiB source plus the bounded decisions and receipt; the old generic192KiB browser limit was insufficient. A padded legitimate source response above that old limit passes actual digest verification, while an oversized response refuses.

## Read-only history and admission

`owner_custody_initial_history167.sql` adds only a versioned read routine on the exact registered166 baseline. It requires authorized current business context before and after reading, scopes rows to business and channel, uses descending immutable sequence with an exclusive cursor, returns at most25 rows with a262144-byte bound, and fixes date/time formatting. Public/ordinary role execution is denied. Runtime admission also requires the six original initial-review routines and an explicit held feature flag; default installation remains closed.

## Verification status

All31 focused cases across eight source/hash/history/pending/transport files pass. Type checking and affected lint pass; the final type/lint results include the new transport tests. Native15430 PASS464908.3796ms (total466461.2309ms), directory `.local/owner-fee161-runtime-f6a646ef-d2dd-412e-a2d4-28c7d264e02b`, supplies actual PostgreSQL/Auth/HTTP/React acceptance for this held feature. SQL SHA256 `084349a489c4124dc259eb84e76da064322003ba26f241948d92ac22bad55a5c` matches the native bytes. All218 source CSVs/221 workbook sheets/neutral SQL rows pass after the third initial review. Both screenshots inspected. See OWNER_CUSTODY_INITIAL_EDITOR167_ACCEPTANCE.json. The first native attempt was deliberately interrupted after inspection found a server history response-shape mismatch; it supplies no acceptance. The corrected server now validates and returns the original wire format, with an explicit browser-parser regression. Native88045 failed268316.3808ms before the new feature at an existing supplier month reload: auth/session400, safe diagnostics identify provider-verification but not its exact cause. No failure is waived or cured by a later pass. A subsequent diagnostic run94223 was deliberately interrupted to correct the independently identified browser response limit and tighten function admission; it supplies no acceptance. The provider boundary now optionally reports fixed-stage/status/timing metadata in tests only, with no credentials, private causes or response bodies. All105 provider tests pass, including production suppression and a throwing diagnostic hook; authentication refusal remains unchanged.

The native scenario requires actual opening history/original lookup, an initial replacement, a response lost after real COMMIT, exact family recovery without resend, unresolved close warning, phone/desktop accessibility/layout, private pagehide and complete exports after the third retained initial review. No ordinary-role permission, source check, old-history assertion or accounting gate is waived.
