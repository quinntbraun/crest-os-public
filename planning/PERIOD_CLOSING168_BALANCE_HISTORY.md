# Historical trial balance and balance-control replay

Status: held candidate168. NOT READY for normal runtime or real business use.

The closing source verifier now independently reconstructs the registered167
trial-balance body and v6 balance-control rows from retained records available
when a close was recorded. Eligible financial events are bounded by posting time
and effective date; their exact journal entries/lines determine debit, credit,
signed balance, period line counts and coverage. Account labels and active state
use the latest account version committed by closing time rather than today's head.
Trial rows, four totals, event count, coverage start and opening-presence flag must
match the saved report exactly.

Control replay includes eligible account membership, opening components/cutovers,
money movements, recording-error corrections, owner custody/obligations/consumption,
funding corrections, transfer legs and opening-transfer settlements. It checks the
registered coverage rules for custody, due-owner, transit, opening and correction
journal lines; reconstructs source totals/counts, uncovered/period line counts,
physical-channel status, evidence requirements and matched/mismatch/violation
states; and verifies the canonical balance-component fingerprint. Signed amounts
remain BigInt/string values throughout. Later account versions, channels and
postings cannot silently rewrite a retained close.

This follows the existing complete source/domain/operation/audit verification;
it does not replace it. Recorded source arithmetic is not external completeness.
The report's refund-due inventory is not independently reconstructed by this
module. Other component/history, source-boundary and admission work remains; the
full source-component history/readiness flags stay false.

Evidence:

- Ten targeted cases pass: internally balanced/rehashed forged reports, omitted
  controls, changed money sources, historical labels/active state, later/backdated
  events, future effective dates, opening components, owner custody, due-owner
  funding, transit geometry, recording-error negative-cash violations, fingerprints
  and missing operations. These are supplied-record arithmetic vectors, not new
  assertions of complete authorized business workflows for every branch.
- Native `period-close-source-snapshot168.test.mjs` PASS1/1,131133.1399ms,
  total132667.5638ms. Evidence directory:
  `.local/period-close-source-snapshot168-05c7760f-512b-46ac-aa42-4ebe3cf7ad5e`.
  The actual SQL collector matches20 trial accounts,12 balance controls,8 eligible
  events and35 journal lines. The retained source fixture includes21 opening
  components,2 money movements,4 custody movements,2 obligations and2 funding-
  correction consumptions (table counts, not claims all rows contribute to every
  period). Both exported closes, all221 source formats/streamed reimport, physical
  count renewal, cross-session barriers, authenticated browser flows and encrypted
  database restoration preserving eight closes pass.
- The synthetic business-only basis is cached privately as
  `retained-close-source-basis.synthetic.json` for offline diagnosis. No auth/provider
  credentials or raw database errors are included or printed.
- Types, affected lint, whitespace checks and the fresh optimized Next/server
  build pass; older release distributions stay historical.

No SQL/schema, accepted candidate, production authority, installation, publishing,
real records, paid provisioning or spend changed.
