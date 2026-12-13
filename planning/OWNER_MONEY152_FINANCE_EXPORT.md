# Current owner-money finance CSV and Excel source formats

Registered152 business finance capture now has a complete source format independent of
the smaller150/v27 profile. No historical profile, migration or descriptor is relabelled.
This implements the capture/format/offline-verification component; the app's audited
download handoff remains unfinished and is explicitly described below.

## Implementation

captureOwnerMoneyBusinessRows152 uses the already registered restricted PostgreSQL
business_source_page_v14 reader under one repeatable-read, read-only snapshot. Its
normal profile is crest.current-business-rows.v14, with210 fixed business sources and
the complete current columns for opening owner obligations, repayments, contribution
changes, custody movements/ranges and return corrections. Global actors, credentials,
provider security metadata and original object bytes remain separate private components.

createOwnerMoney152FinanceSourceCollector requires the152 migration count and exact head
version/name, then the existing collector verifies every migration name, restricted login
membership and export role before capture. The result's explicit finance wire profile is
crest.posted-finance-source.v28, sourceSchemaVersion152, not150/v27. It carries213 exact-text
files:210 CSVs, dictionary, escape map and README. Its own new CSV profile passes the same
complete source/ledger/receipt/period-close/owner-capacity checks as the accepted owner
recovery kernel. Pure source verifiers explicitly accept this normal profile; no candidate
capture is manufactured, no recovery brand is minted and no private recovery authority is
broadened. Existing held capture/formatter families and source bytes remain distinct.

The general offline finance verifier recognizes v28 only with schema152 and the exact
210-source inventory. It validates file hashes, names, scalar escapes, key ordering,
column/types/key dictionaries, business scope, posting history and original opening
provenance, owner source/consumption/restoration capacity, journal balance and inherited
financial controls. Missing/extra source files or rehashed inconsistent financial rows
remain errors. Internal consistency is not authenticity, complete portability or a backup.

formatOwnerMoneyFinanceWorkbook152 consumes the verified CSV package and creates an Excel
companion from that same snapshot. It preserves exact text cents/IDs, null versus empty
cells, filters, frozen headers, unique bounded sheet names and explicit CSV references
for values beyond Excel's cell limit. Keep workbook coverage and the original CSVs with
the workbook. It creates no formulas or external relationships. The workbook is not a
replacement for CSVs, source provenance or recovery components.

## Executed evidence

Final product1b0cd2f0/session9503 passes1/1,exit0,26621.5179ms. Evidence directory:
.local/owner-money152-auth-c05615e7-cc5a-49b7-90a6-357269c57290/:
result.json, finance-export-manifest.json, business_records.xlsx, workbook_coverage.json.

The genuine local MFA/HTTPS/private152 PostgreSQL fixture posts a real synthetic one-cent
repayment, then captures it using the restricted export login and ordinary new collector.
Export:210 sources/213 text files/309 rows; the actual original settlement ID/cents appear
in CSV and the corresponding Excel sheet. Workbook:213 sheets including its three index/
provenance sheets, all unique and at most31 characters; all worksheet cells are text with
no formula/external-link XML. Replacing the repayment amount, recalculating file hashes
and updating the escape map still fails both financial verification and workbook creation.
Existing authenticated repayment lookup/replay/paused-write acceptance remains passing.

The first normal-profile run stopped at the old period-close profile gate after reading
the complete source inventory. The period-close verifier now explicitly accepts the
new normal profile while preserving every original financial check. A bounded read-only
diagnostic identified the exact source stage; no raw customer/provider request or token
is emitted. The final whole fixture passes.28 focused source/workbook/integrity/recovery
cases across7 files pass. Typecheck, affected lint, migration registry and canonical
baseline/12 amendments pass. Final1b0cd2f0 Next production and server builds pass.

## Next: audited app delivery

The ordinary posted-finance HTTP selector, Node feature/schema checks and download audit
still select no source newer than150. The existing record_posted_finance_export_access_v150
routine explicitly records only150/v27. It must not be used for a152/v28 file, and it must
not be rewritten in place. Next implement an append-only, explicitly versioned handoff
migration with its correct source/registry and audit scope, integrate the complete normal
business export and Excel companion into the app, and exercise genuine authorized
download/audit/uncertain-handoff behavior. Adopt its new schema/catalog/recovery bindings
coherently, preserving every current and historical migration byte. Do not advertise the
new export as available in the installed application before those steps pass.

Private runtime permission adoption, the remaining owner-money financial actions and
actual-money corrections, reconciliation/close and all approved operations/Calendar/Linux
document-worker/security/recovery/device/release scope remain. No new schema, permission,
installed app, live provider or real record changed in this step. Complete backup and
actual-use readiness remain false. Rough coding75-85percent low confidence; context
sufficient; $0 spent.
