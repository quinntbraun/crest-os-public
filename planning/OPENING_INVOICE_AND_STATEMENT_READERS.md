# Opening-aware invoice balances and statement matching

2026-11-25. Held SQL after registered143. Final native source83a5011.

`20270322180000_opening_invoice_outstanding.sql` replaces the issued-invoice
reader's legacy posted context with the complete opening-aware context. The
invoice/customer/event/receivable/date/amount coherence checks and exact version1
wire remain. An opening receivable is not an issued invoice. Missing, wrong
customer and foreign-business invoices remain absent, never a fabricated zero.
The reader rechecks authority before returning. Existing ownership and grants
are retained; no new endpoint or browser parser is needed.

`20270323180000_opening_statement_match_review.sql` connects the existing v2
ordinary-movement review to that same context. It preserves statement/account/
date scope, exact signed movement identities, row/movement limits and version1
wire. P27 stock is not a bank transaction. The original v1 reader is unchanged.
This enables reviewing and saving a draft against actual ordinary movements
alongside approved opening stock. It does not approve a reconciliation or widen
the separate initial verified-zero reconciliation contract.

Focused invoice contract/client/HTTP cases34 and statement matching cases10 pass.
Affected JavaScript syntax/lint and diff checks pass. Final isolated native run
`.local/opening-statement-match/result.json` passes10/10 on83a5011 with stable
source and awaited owned cleanup. It includes the original registered invoice
suite and the complete held opening journey, plus:

- Real service/booking/arrival/completion/reviewed invoice issuance25000, followed
  by actual10000 and15000 receipts. Outstanding25000 ->15000 ->0, original amount
  unchanged, settled invoice absent from positive receipt choices.
- Wrong customer, foreign business and opening-receivable ID absent; web role
  denied. Original opening AR remains10000 and actual total income24800 after
  the separately recorded200 expense. No new sale from opening stock.
- Real retained statement with10000 opening and actual ordinary movement rows;
  statement difference0, exact returned movement IDs/cents, matching review fully
  allocated and actual saved draft committed. Foreign statement/web role refused.

Earlier native attempts retained in `.local/opening-invoice-outstanding` and
`-b`: the synthetic invoice date needed a configured current monthly period.
Corrected the fixture through the official setup command and required first-day
boundary; no period guard was weakened. `-c` then passed10/10 before the added
statement coverage, and the final combined run passed again.

No app runtime code changed this slice; the prior application build evidence is
not presented as a new final-release build. Genuine authenticated UI, browser
downloads and physical phone acceptance remain. Registered schema/public source/
owner installation remain unchanged. Both proposals await coherent migration,
source/export and independent recovery adoption with the complete opening chain.

Next: first-statement opening/timing bridge and later statement continuity under
ACCOUNTING10, exact current approval/invalidation controls; detailed dated account
bridges, ordinary-source navigation and full-stack checks; corrections/descendant
refunds, remaining opening UI/intraday/supplier disposition; complete portability/
recovery/profile adoption, release installation and owner/provider/off-host/key/
phone activation. No cosmetic scope added, real data used, provisioning or spend.
