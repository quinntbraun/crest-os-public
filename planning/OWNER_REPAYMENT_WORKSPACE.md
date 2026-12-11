# Owner repayment workspace

The Reports owner-money screen records a reviewed repayment against one original
obligation and dated, available Crest funds held by that same owner. The existing
accounting command handles actual transfers and noncash personal designation;
neither action sends money or records a second expense. No SQL/schema was added.

Before dispatch, the screen retains only opaque original-save identities in session
storage. An unknown response requires original lookup; no automatic retry or new
funding selection occurs. Lookup remains available while writes are paused. An
absent attempt can be explicitly retired with a reason and confirmation. A known
original outcome must match the pending reference before it can be cleared.
Local supporting files are fingerprinted, not uploaded; the original must be kept.
Drafts are bound to their origin and date; changed source sequences require reload.

## Executed evidence, November 27

Native source 7b2fee17, session 82383, exit 0, 267253.3517 ms:
`.local/owner-custody-expense-7cc3c239-9f82-4e1e-9b4b-31ff2d494ecd/owner-repayment-workspace-proof.json`.
Two actual synthetic one-cent posts (external and noncash), original replay/lookup,
changed-input conflict and absent retirement pass. A real period-setup command opens
July. Owed and custody controls each decrease two cents; contributions and every
original event/journal/debt/contribution/custody-lot row remain unchanged.

The same directory's `post-repayment-private-source-capture.json` and
`post-repayment-source-observation.json` are the post-write observation: 232 private
sources/1362 rows, two synthetic businesses, 1641 routines, schema digest
`b0077e0c1162569fdbfb7a7e550ea3472c0783863e8c56789774a35b4adb780c`.
Earlier opening captures precede the new period and repayments. Frozen 20-proposal
catalogs remain immutable. This current 22-proposal observation is neither pinned
nor accepted encrypted recovery; normal adoption and current recovery remain open.

Final UI checks in `.local/owner-repayment-visual/proof.json` use actual React/client
with mocked financial responses at 390/1440 px: review/edit, hidden entry form,
lost acknowledgement with exactly one submission, reload plus original lookup while
writes paused, opaque-only storage and explicit absent retirement. Both captures
were inspected; no overflow, serious accessibility findings or page errors. These
are presentation checks, not genuine HTTP/provider or installed-device acceptance.
Types and affected lint pass; ten focused owner-money/repayment cases passed earlier.

Production activation remains disabled. Actual Crest use is NOT READY. Next:
capital-return and funding-correction/reversal consumers, normal adoption/current
encrypted recovery and the remaining approved V1/release/install/owner gates.
