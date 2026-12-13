# Legacy settlement evidence and later adjustments

## Boundary

ACCOUNTING §§4.4, 24.3 and 24.6 and BUSINESS_RULES require a nonposting source for payments made before cutover. A reference belongs to the approved cutover, customer, historical invoice, original payment and component. It never consumes a current invoice number. It cannot by itself affect income, accounts receivable, money, tips or customer funds. All evidence is synthetic in acceptance tests.

A receipt may have more than one component. Use the original cent coordinates and a common receipt identity across the slices. Preserve the original charge, allocated discount, tax, receipt value, original due date where applicable, pre-cutover consumption, external identities, retained evidence fingerprint and the owner's bridge to the approval. Reject overlapping references. Exclude amounts already in opening receivables, customer funds and other supported opening positions. Stop when the original capacity, tax, enforceability or cutover facts are unknown. Refer actual unidentified movements to the existing suspense workflow.

## Posting boundary

A later verified service concession creates money owed to the customer. Reverse only the supported return, discount and tax components. The new customer fund lot descends from the original settled range. Preserve a separate event for a subsequent actual payment. A legacy tip return reduces the proven original tip and attributable tax. A failure of a still-enforceable paid charge creates a receivable using the original due date and credits the account that actually lost funds. Event dates must be within an open period on or after cutover.

Use a single reviewed operation, immutable receipt, guarded epoch, exact input replay and explicit interrupted-save resolution. Use authoritative checks inside the database transaction. Maintain a stable mapping from each reference and subsequent range to its evidence, movement, journal and descendants. Keep the bounded portable and recovery readers independent of the command transaction.

Original legal entitlement, tax recoverability, actual evidence and verified opening facts remain owner decisions.
