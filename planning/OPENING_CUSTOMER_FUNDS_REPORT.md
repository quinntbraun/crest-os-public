# Customer-held opening deposits report

2026-11-25. Localcc1cd9e. Held after registered143; not installed/adopted.

`20270320180000_opening_customer_funds_report.sql` extends the existing private
customer-funds report through the opening-aware report kernel. It includes actual
P27 lots without requiring a fake receipt event/payment or a customer on the
mixed funding root. Existing P03/P05/recredit/grouped source branches remain; the
receipt-tip source matches the kernel's admitted lot origins. Ledger, source,
per-lot and total controls remain. Refund-only transfer liabilities stay excluded
from ordinary held funds and separately represented in the ledger.

Report2 is used when an opening is effective by the selected date. Existing
ordinary row shapes/report1 remain. Opening rows add actual cutover/item/reference
and cutover date plus the documented refund limit for the currently held amount.
The limit is the lesser of remaining held cents and original documented ceiling
less original recorded returns through that report date, across the same root
partition. It is not current-date capacity injected into a historical report.
Negative derived capacity fails the existing funds-control check rather than
being silently clamped. Unsupported corrective restorations/descendant refund
branches are not manufactured by this reader.

Funds held remain a liability even if the documented refund limit is zero.
Applying funds reduces held amount; it does not become a refund. A later actual
return affects its economic date, not earlier reporting. This follows the
existing ACCOUNTING opening-funds/lineage contract; no new business rule, receipt,
revenue or posting is introduced. The displayed limit is an upper bound, not
authorization to bypass evidence, range, date, ownership or actual-outflow checks.

The existing HTTP/client reader validates both formats. UI distinguishes opening
balances from ordinary held dates and shows original references and refund limits.
Listed CSV retains exact cents, original opening identity, time zone/snapshot and
bounded-detail versus full-total coverage. Legacy row CSV remains supported.
This does not establish complete source-data export/recovery coverage.

Executed: four focused cases pass, including prior legacy/count/total/date tests
and mixed-customer shared-root identity, zero refund limit, CSV and malformed
metadata/over-limit refusals. Full types and affected lint pass. Complete native1/1
passes oncc1cd9e (.local/opening-held-funds-report/result.json), stable tracked
source/owned cleanup: all prior lifecycle/report/source/journal acceptance plus
5000 initial held across two customers/one root,2000 after application,1000 held
with0 refundable after returns; historical June2 still shows1000 refund capacity
despite June4 returns; pre-cutover0 and actual CSV. Actual Next/Node build passes
on the same source (.local/opening-held-funds-build/result.json), stable source.
New funds-report genuine-MFA/rendered/device/actual download acceptance remains.

Next: other affected reports (income/balance sheet/outstanding views) and detailed
dated control bridges; ordinary-source navigation and full-stack device checks;
corrective/descendant refunds, remaining opening approval/posting/history UI,
intraday/supplier disposition; coherent source/export/recovery/profile adoption,
production report gate activation and exact release/install. Actual owner/provider/
off-host/key/phone gates remain. No real data, spend, publication, owner install or
financial activation. Registered143 unchanged; no owned runner lives.
