# Transfer reports and period-close transit controls

Current registration, 2026-11-26: the exact three-part149 cohort is registered in root.
See TRANSFER_REPORT149_ADOPTION.json and WORKING_STATE.md for the accepted encrypted
restore, genuine signed-in export, populated upgrade and Windows production build.
All prior148 migration bytes are preserved, with frozen148 registry/coverage/compatibility.
No installed database, owner balances or production activation changed. Historical
candidate checkpoints below retain their original scope and are superseded only by
this explicit source-registration evidence. Remaining approved V1 work still applies.

2026-11-26. Implements ACCOUNTING sections4 P17/P18/P19,6,10.2 and11.
Root148 stays registered; the two149 proposals are not registered or installed.

## Reproduced failures

An actual P18 opening arrival makes the registered opening-aware report kernel
raise FINANCE_REPORT_TEMPLATE_REVIEW_REQUIRED: its admitted templates omitP17-P19.
After correcting that admission with verified source histories, the old balance
reader still reports the retained700-cent opening transit as source700 while the
ledger is400 after a300-cent arrival, with an uncovered/unavailable line.
Neither failure is a valid reason to change or waive the ledger.

## Read-only correction

20270502170000_transfer_report_kernel.sql preserves the exact prior report body
behind its source digest, adds a restricted transfer-history verifier and admits
P17-P19 only after checking their full retained source, operation/receipt/payload,
audit, movement and journal sets. Historical checks reuse the accepted write-proof
logic with explicit read semantics: original/reopened event generation, dated
channel/mapping identity, and no requirement that an account remain active today.
Current posting guards remain unchanged. Old periods and inactive accounts must
remain readable; enabling new postings still uses current eligibility.

20270502180000_period_close_transit_balances.sql guards the old148 balance reader
and replaces it with an explicitv2 view. For each transit account:

source = retained opening + actual money + recording-error adjustments + transfer activity

Transfer activity is ordinary dispatch gross minus subsequent arrival/return gross,
plus negative opening-lot settlements. Same-day P19 has no transit leg. Every amount
and leg count is restricted to its event's effective date at the selected period
cutoff. Ledger coverage requires matching typed source/owner/account/purpose/amount.
Unsupported lines remain unavailable; a negative transit stock is an economic
violation. Transfer activity is never labelled as bank money or a recording error.

The browser-safe parser accepts the exact oldv1 shape or the exact newv2 shape,
checks the independent equation and groups, and refuses missing/mixed/changed fields.
No count, lock, complete-exception inventory or complete-books claim is granted by
matching arithmetic. Existing physical-count commands re-read the same reader and
bind their source fingerprint, so new counts usev2 and old retained counts remain
unchanged and require fresh review when their original fingerprint differs.

## Local acceptance and remaining work

On1c60490 the actual PostgreSQL/trusted parser journey passes1/1, exit0,17126ms,
owned cleanup awaited. Evidence:
.local/period-close149-transit-f9e1ef5c-c795-417d-9860-41a8e7eab293/result.json.
It reproduces both148 failures, then verifies opening partial arrival/return/fee-only,
ordinary dispatch/partial arrival/return, seven transit legs, same-day transfers,
June-November period cutoffs, stable old-period hashes after later events, three
parser corruption refusals, web/stale-generation refusal, and three existing physical
count records usingv2 without new financial events. Synthetic administrative lock,
reopen and relock state fixtures prove historical generations; they are not a real
period-close command or owner sign-off. A real final transfer empties the destination,
then existing channel/account retirement commands preserve its historical reports.
The first native failure established the template issue. Another failed fixture
supplied immutable identity fields during retirement; changed to the existing
identity:null update contract, without changing the account/channel business rule.

All34 focused period-close cases/seven files, full types and affected lint pass.
No full-suite, build, genuine HTTP/browser, source/export/recovery catalog or installed
acceptance is transferred to these later proposals. Next assemble a coherent149
read-only release with its exact catalog, source/job/runtime/recovery bindings and
populated upgrade. There are no new persistent business columns; the reviewedv9
business andv26 finance layouts can be retained only with explicit149 bindings.
Root148's registered SQL/registry/coverage remain unchanged. Fee-mode exclusivity,
transfer corrections, cash/check custody, full close controls/commands and the full
remaining approved V1 and real-use gates remain required.
