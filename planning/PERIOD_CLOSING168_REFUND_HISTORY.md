# Historical refund-due replay

Status: held candidate168. NOT READY for normal runtime or real business use.

`period-closing-refund-history.ts` independently reconstructs registered167's
refund-due report for every retained close. Recredits and retry payments must
have been posted by the closing time and effective through the accounting month.
Remaining amounts use exact integer cents. The report preserves the original
service, excess and tip-return classifications, deterministic date/event ordering,
full count and total, and the first100 report rows. Later backdated retries do
not silently rewrite history.

Customer display names come from the highest customer audit version committed
by closing time, rather than the current mutable customer head. The preceding
complete retained domain/operation/audit verification remains required; this
helper is a report comparison, not a new source of authority or proof that every
external refund has been recorded. Accepted SQL and migration bytes are unchanged.

Evidence:

- Nine targeted cases pass: large integer cents, tampered/omitted reports,
  partial/full retries, later/backdated and future-effective retries, customer
  name chronology, obligation classifications, absent originals and a101-item
  report with a100-row limit. Supplied-record vectors establish report arithmetic
  and boundaries; they do not by themselves prove every authorized domain path.
- Existing genuine committed refund workflow PASS1/1,41584.783ms,
  total42041.5436ms. Independent replay matches all four outstanding obligations
  spanning service, excess and tip returns, including partial retries. This uses
  the registered95 refund fixture, not a new candidate168 positive-refund close.
- Full native candidate168 workflow PASS1/1,130916.1319ms,
  total132491.7605ms. Evidence directory:
  `.local/period-close-source-snapshot168-ee4edc19-a693-48c2-bd5b-e076cc10dd78`.
  The populated original basis has zero refund-due rows; both retained closing
  exports,221 source formats/streamed reimport, cross-session close barriers,
  authenticated390/1440 browser flows and encrypted independent-cluster database
  restoration preserving eight closes pass with this additional verifier active.

Remaining component-history/boundary and normal export/recovery/runtime admission
work stays open. Original-file coordinated recovery, off-laptop restoration,
final distributions, owner setup, private access and physical iPhone acceptance
are not established by these checks. No production installation, publishing,
real data, paid provisioning or spend changed.

Types, affected lint, whitespace checks and the fresh optimized application/server build pass. Existing container and distribution artifacts remain historical.
