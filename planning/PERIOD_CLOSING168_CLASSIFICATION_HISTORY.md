# Historical tax, ownership and suspense inventories

Status: held candidate168. NOT READY for normal runtime or real business use.

`period-closing-classification-history.ts` independently reconstructs three
registered167 inventories for every retained close after complete retained
source/domain/operation/audit verification. Accepted SQL and business rules stay
unchanged. This is source consistency, not new tax advice or external completeness.

Ownership: select every evidence root with a pre-close revision dated through
the month, retain every pre-close revision of those roots (including moved-out
later dates), and reproduce identity, channel and revision order/content exactly.
Enforce the registered1000-root/2000-revision/768000-byte content boundaries and
canonical component fingerprint. Later edits cannot replace the original evidence.

Suspense: retain all historical suspense-outflow and unidentified-inflow accounts,
including inactive/archived accounts and zero net balances. Select the last account
version available at closing, reconstruct every eligible journal line in date/id
order and exact net debit cents, and compare the component fingerprint. The
512-account/2000-line bounds remain. This does not implement typed suspense
resolution; nonempty unresolved history still cannot be waved through closing.

Tax: reconstruct only originally used invoice-item and realized-tip profile
references available by close, grouped by profile with exact original scope,
exemption, usage dates/counts and verification metadata. Unused later profile
versions cannot rewrite history. Recreate posted expense/supplier purchase-tax
amounts and review issues. Opening payables retain source tax evidence and count
as opening liabilities without adding historical purchase tax again. Exact integer
cents, local as-of day,1000-profile/issue bounds and canonical fingerprint remain.

Evidence:

- Ten supplied-record cases pass for all three nonempty inventories, archived
  suspense, later backdated postings/account names, moved-out ownership revisions,
  later/unused tax profiles, exemption/scope issues, realized-tip grouping,
  purchase review issues and opening-payable tax treatment. These arithmetic and
  membership vectors do not establish complete authorized domain transactions.
- Existing synthetic SQL bases match: populated business has three classified
  costs; both bank closes have one classified cost. Those bases have zero ownership
  roots/suspense accounts/used invoice or tip tax profiles; nonempty coverage for
  those paths comes from the targeted cases above, not a claimed native close.
- Full native workflow PASS1/1,130934.2184ms,total132536.0171ms. Evidence directory:
  `.local/period-close-source-snapshot168-278968b7-0345-4fd8-8b2b-314eb6d45965`.
  Both genuine bank closes,221-source CSV/workbook/neutral and streamed reimport,
  mutation barriers, authenticated390/1440 workflows and encrypted independent-
  cluster database restore preserving eight closes pass with this verifier active.
- Types, affected lint and whitespace checks pass.

Remaining history closure includes owner matching/custody dependencies and setup/
opening source coverage. Valid domain export boundaries, normal runtime/export/
recovery admission, coordinated original-file/off-laptop recovery, final release
packaging, private access, verified owner setup and physical iPhone acceptance stay
open. Overall history/admission/readiness flags stay false. No installation,
publishing, real data, paid provisioning or spend changed.

Fresh optimized application/server build passes. Existing container and distribution artifacts remain historical.
