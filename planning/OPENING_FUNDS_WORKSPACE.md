# Opening funds selection, receipts and recovery

November25 held implementation after the collection/application parts. New SQL:
`20270310180000_opening_funds_workspace.sql`. Registered143 and owner installation
are unchanged; no production activation or public update occurred.

The new explicit `read_fictional_receivable_funds_application_options` selects by
the shared receivable ID, with its actual invoice/opening source, exact customer,
date, historical capacity, open-period state and available funds portions. The
old invoice-bound reader remains unchanged. The private HTTP/client route uses
the existing fund-application capability, fresh bound authority, strict request/
response identities, a parameterized read, no-store response and no write call.

Customer payments now offers opening-balance selection and reuses the existing
funds application form for the chosen shared receivable. Ordinary invoice controls
and behavior remain. Customer/business changes remount the selector; closing,
pagehide and hidden-page transitions abort reads and clear private choices.
Failed/absent reads remain distinct from a verified empty list.

Application receipt schema5 explicitly identifies both funding and charge origins
when either is an opening source. Funding identifies its opening item, original
receipt, release or restored collection source/event; the receivable identifies
its opening reference/cutover or actual invoice. It never manufactures a payment,
invoice UUID or invoice date. Old nonopening schemas1–4 retain their original SQL
expression and client checks. Crossed cutovers, self-origin events, invented invoice
fields, inconsistent releases and unknown versions refuse parsing. Native results
are now accepted by the same client/HTTP parser that acknowledges actual saves,
closing the earlier backend-only receipt gap. CSV includes typed source and
original reference; existing formula-safe formatting is retained.

Interrupted-save references support either the original invoice location or the
explicit receivable location, with the same opaque-only storage and exact-match
clearing. Old references remain readable; mixed locations/private payloads refuse
without deleting the original. A retained receivable is resolved directly before
ordinary open-only selection: a committed application that fully paid its balance
can still be reviewed. The same business/sign-in binding is required; no automatic
replay, retirement or financial write is introduced.

Executed proof on2a78bbf:

- All11 focused contract, private HTTP and pending-reference cases pass. Current
  TypeScript checking and affected lint pass.
- Complete native PostgreSQL lifecycle passes1/1 with frozen source and owned
  cleanup: `.local/opening-funds-workspace/result.json`. It preserves all prior
  P27/P03/P04/P05 and corruption checks, exercises the actual new typed reader,
  rejects another customer's target/ordinary web execution, and parses actual
  opening-stock and released-stock receipts through schema5.
- Actual Next and Node application build passes with frozen source:
  `.local/opening-funds-workspace-build/result.json`. No owner installation follows.

This is not genuine-MFA/rendered phone/desktop acceptance of the new selector,
fully paid interrupted-response journey or CSV view. Those remain required before
release. The existing genuine browser fixture needs a coherent held-opening seed;
its ordinary financial parents and opening date/period must be preserved rather
than bypassed or replaced by a fake login. No new browser acceptance is claimed.

Next essential work: refunds/returns preserving evidenced opening ceilings and
exact ranges; vendor reads/settlements; P27 reports/aging/control/primary ordering;
typed corrections and remaining opening approval/posting/history UI; intraday/
supplier disposition and coherent exports/reimport/recovery/frozen143. Then exact
release, installation, real owner configuration/evidence, off-host keys/restore,
provider and physical-phone gates. The one-shot workspace generator should not be
rerun after later reviewed edits. $0; real Crest use remains not ready.
