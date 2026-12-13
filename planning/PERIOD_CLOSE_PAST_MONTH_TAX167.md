# Elapsed-month tax review and actionable cost evidence

2026-11-29. Follows67d1d488. No original SQL, migration, tax-policy or posting-rule change.

## Implemented

The tax card now lists the retained unresolved cost references already provided by the verified source: expense, supplier bill or opening supplier debt, actual effective date and the missing-evidence reason. Each reference is keyboard-accessible behind a disclosure. Display is bounded to25 records with an explicit Show more action. Existing source limits, order, validation and private-page clearing remain. This makes the blocking source identifiable; it grants no edit, evidence waiver, posting or close authority.

A separate native fixture now exercises the elapsed-month path using historical expense/supplier postings through normal commands and actual opening debts. Current issued invoices and tips remain current and must be excluded from the historical source window. The current-month fixture remains separate. The test evidence field pastMonthTaxClosingNative denotes coverage of the elapsed-month review branch, not a completed authoritative close. It now derives that branch result from the actual parsed view instead of hardcodingfalse. It does not label an unexecuted branch successful.

## Preserved issue-date rule

First99329 FAIL40210.7734ms (total41653.5027ms), .local/past-month-tax167-a6df3763-a4fd-476a-8b22-d83272be529a. The fixture attempted to treat its requested historical date as the invoice issue date. The real issue command chooses today's business date and correctly refused ACCOUNTING_OPEN_PERIOD_REQUIRED because only the historical period had been prepared. No SQL or issue-date guard was changed. The fixture now establishes the actual current issue period and only supplies the explicit historical incurred/paid dates supported by the cost-posting commands. It does not alter database/system time, rewrite ledger sources, insert fake invoices or backdate an issued document.

## Verification

Types and affected lint pass. Native41352 PASS60770.975ms (total62207.2972ms), .local/past-month-tax167-a8a47412-ef45-40b6-ac14-9a70467c2f64. Follow-up review found that negative parser checks in the shared standalone helper requested unrelated cost sections absent from its positive cohort. Those checks now use the same negotiated source flags as the positive read, avoiding an unrelated reason for refusal. Expanded67164 PASS2/2 (total125843.0473ms): elapsed-month60542.528ms, .local/past-month-tax167-3a112bc0-1ba2-49bb-9cd5-55c8001fc4d6; current-month62412.2893ms, .local/tax-classifications167-4a5684a7-4276-467e-af5c-6155115deefa. Executed positive scope: historical posted costs and opening debts, later invoice/tip exclusion, verified tax-balance evidence still insufficient for missing opening-tax evidence, nonwaivable final checklist/exceptions, original source/generation/identity/date guards, actual HTTP and390/1440 accessibility/keyboard/private clearing, unchanged ledger during review and all216 normal166 CSV sources/219 workbook sheets/neutral SQL rows after removing only the held read. Phone/desktop screenshots inspected; new cost rows, date/reason, expanded saved reference and keyboard focus are legible without overflow. The elapsed source is June2026: one actual posted expense and one ordinary supplier payable with3cents included purchase tax; two opening supplier debts remain evidence issues and add no new purchase tax. No invoice/tip profile lies in that elapsed source window.

This is not a positive for historical invoice/tip profiles issued in an earlier real execution, actual tax guidance, non-synthetic profiles, immutable close authority, coordinated recovery or owner deployment.

Real use remains NOT READY. Remaining source/date/provider/funding/coverage controls, authoritative immutable close/global evidence ordering, coherent normal167 release, real tax/opening setup, final worker/package/Calendar and independent off-laptop restore/physical phone/pilot remain required. Rough V1coding75–85%, lowconfidence; context sufficient; spend0.
