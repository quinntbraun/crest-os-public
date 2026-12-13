# Bank and wallet CSVs

## Why this edition exists

BR15.1, PRODUCT P17 and ACCOUNTING §§10 and 24 require an explicit mapping, immutable file and row provenance and a nonposting review before any statement is reconciled. Earlier staging accepts manually transcribed dates and signed amounts with a file digest. Those records keep their existing meaning. A checksum alone cannot show how the owner's file was interpreted.

The first release supports a dedicated business bank or wallet statement, with a UTF-8 header, up to 250 records per statement and amounts in USD. Report the limit before approval and never silently split a statement. For larger files obtain complete, non-overlapping statement periods with their own opening and ending balances. Personal channels stay on the separate owner-custody evidence path. Keep the original privately. Unmapped columns, card numbers, bank credentials and personal descriptions have no place in a Crest transaction reference.

## Evidence

The owner maps the date format, signed balance change or separate debit and credit columns, optional provider reference and status values. A file without a status field requires explicit confirmation of booked activity. Preserve exact case and leading zeroes in references. A pending notice never affects the balance. A reversal must be a confirmed change with its own transaction identity and signed amount. A void notice with no movement is metadata. An identical duplicate line may be omitted from the equation only when an earlier identical source row is identified. A personal use of business money still belongs in the books.

The preview compares retained source identities under the same business and account. Keep distinct payments of equal value. Reuse exact identities on overlapping exports. A date and amount match is evidence for review only. Block conflicting provider facts. Preserve raw file checksum, column positions, interpretation, every input record number, review choices and the link to each resulting statement row. Store none of the unselected cells. A repeated approval must resolve to its original receipt or fail on changed content. A changed review requires a new preview.

Staging never posts revenue, changes an earlier reconciliation or creates a bank movement. Use the appropriate reviewed transaction screen for a missing receipt, expense, transfer or other movement, then match or split the posted movements. Reconciliation separately requires complete evidence and an exact balance equation. No bank access, scraping, live feed or new payment processor is authorized.
