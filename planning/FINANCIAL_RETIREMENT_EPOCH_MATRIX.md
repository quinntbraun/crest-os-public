# Financial retirement retry audit: prepared grouped correction

Starting commit: 3ceb185b9d2e70fcf42635a73fbf6d15226af852. Existing source remains
unchanged; the eight specifically named edits require their pending approval.

## Confirmed behavior and cause

The complete existing installed-mode financial workflow supplies real posted
synthetic records and an authorized owner. The new audit retires an absent attempt
through each of seven existing adapters, changes the current authority epoch, and
compares raw database replies with their original raw replies, and parsed replies
with their original parsed replies. No role grant or SQL routine is changed.

The affected adapters are direct receipt with fee, owner-held receipt, owner capital
return, reversal of that return, owner repayment, custody-funded expense and mixed
owner-funded expense. All seven initial retirements succeed; all seven raw duplicate
database replies remain unchanged; all ordinary original lookups succeed. Every
adapter then rejects the authorized duplicate retirement because it requires the
receipt's recorded epoch to equal the new current review epoch.

The proper recorded epoch is already UUID-validated by each domain parser along
with the business, original operation/epoch and typed source reference. Current
write authorization is separately enforced by the unchanged SQL request and its
current review epoch. Comparing the historical receipt epoch with that current
authority conflates two different facts.

## Prepared patch and verification

The proposed patch removes only the seven post-parse equality assertions. It
preserves current authorization arguments, strict result/reference parsing, absence
rejection, reason validation, no automatic retry, and every save/posting check.
The existing reversal unit now tests a malformed recorded epoch rather than
incorrectly rejecting a different valid historical epoch. The patch also adds 35
regressions: seven historical duplicate successes and 28 malformed-reference,
malformed-epoch, absent-result and lost-response cases.

The new regressions first fail 7/35 on unchanged source; their 28 negative checks
already pass. The corrected private review copy passes all 35 and all 111 focused
cases across eight test files, full type checking and affected lint. The actual
installed-workflow audit first fails with all seven adapter rejections, then passes
1/1 in 73,115.0931 ms with the prepared edits. It verifies unchanged financial
fingerprints, seven original retirement operations and seven original audits.

The initial diagnostic attempt compared a raw wire receipt to a deliberately
simplified parsed receipt. That test error is retained separately; the corrected
unchanged-source run provides the actual seven-failure evidence. The intermediate
successful run and final stronger operation/audit comparison are separate records.
No failed run is relabeled, and no original financial assertion is removed.

The review copy derives from the previously recorded archive plus explicitly
recorded prepared overrides. Its provenance is not a canonical Git release or
application/worker image acceptance. The complete installed-mode scenario is
reused without editing its existing source. No real customer data is involved.

## Exact existing-file approval group

- src/bookkeeping/direct-receipt-fee-command.ts
- src/bookkeeping/owner-custody-receipt-command.ts
- src/bookkeeping/owner-capital-return-command.ts
- src/bookkeeping/owner-capital-return-reversal-command.ts
- src/bookkeeping/owner-repayment-command.ts
- src/bookkeeping/expenses/owner-custody-expense-command.ts
- src/bookkeeping/expenses/mixed-owner-expense-command.ts
- tests/unit/owner-capital-return-reversal.test.ts

Prepared originals/replacements and their hashes are in the acceptance record.
planning/proposals/financial_retirement_epochs.patch passes git apply --check and
adds the new unit file, but has not been applied. Apply only once the named edits
are approved and their original hashes still match, then verify in the main checkout.

## Remaining scope and next action

This is a command-adapter retry correction, not proof that all seven whole financial
workflows or their HTTP/browser journeys are release-accepted. Source inspection
found that some owner-money HTTP routes already perform original lookup before
retirement; the custody receipt route calls its affected adapter directly. Other
HTTP handlers retain 17 same-epoch comparisons under distinct contracts. Reproduce
those routes against actual retained outcomes and existing authorized contexts
before proposing changes; do not remove checks from a textual match alone.

Earlier deposit/return lifecycle, schema-catalog, fee-source and exact diagnostic
publication approvals remain separate and pending. No SQL, migration, permission,
stored outcome or financial history changes here. Full release/native HTTP/genuine
auth/browser/physical-phone acceptance, remaining approved V1 workflows, complete
exports/recovery, owner import and production activation remain required.

Fresh PR178 remains draft at 18460fab3a5fbc1a6f5ec48cf92c25df5b60aa51. Main run
47026141489 is terminal failure; expense47026141338 and commercial47026141350 passed.
The known hosted application/worker recovery-capture failure remains unresolved.
This audit does not explain or fix it. No unchanged hosted workflow was retried.

V1 coding estimate: roughly 75%, low confidence. Actual Crest use: NOT READY;
real customers imported 0/160; new spend $0. Direct repository/database/CI evidence
is sufficient for this checkpoint. Main-source correction and full release gates
remain unexecuted; completeBackup remains false.
