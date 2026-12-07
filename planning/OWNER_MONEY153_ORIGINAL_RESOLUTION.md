# Interrupted owner-money attempts: lookup, pause and retirement

The original-resolution boundary now matches the database's existing recovery policy.
Checking a known result remains available while posting is paused. Creating a new
retirement record requires active, fresh posting authority. Retirement never reverses
or deletes a committed financial outcome.

## Fixed boundary

The first genuine paused-retirement attempt was refused by the database's established
lock_financial_retirement_authority / lock_mutation_authority gates. The initial fixture
assumption that a new retirement could be written while paused was wrong; the SQL fence
is preserved. The HTTP route previously permitted reaching that gate and returned a
generic400, while the pending review form still offered the action.

The four owner-money handlers now look up the original receipt first. Committed/retired
results return unchanged without a new write. If the result is absent and current posting
access is unavailable, the route returns acknowledged409 OWNER_MONEY_RECOVERY_PAUSED
before marking a mutation submitted. Paused contexts intentionally withhold a usable
write epoch, so this read-only lookup path does not require one; any new retirement still
requires ready state/current epoch and the unchanged SQL locks. This does not expand
lookup authority beyond the existing authenticated original-lookup endpoints.

All four client recovery methods refuse retirement dispatch while paused, including a
stale context that still contains a valid-looking epoch. Lookup remains available. The
repayment, capital-return, funding-edit and recorded-return correction screens hide the
retirement form while posting is unavailable and explain that original lookup can still
be used. Opaque pending references are retained, not silently cleared. No schema or
database permission change is applied by this fix.

## Executed evidence

Product0aef4af5/session63884 passes1/1,exit0,63380.2312ms. Evidence:
.local/owner-money153-auth-e86dcbcb-fbc0-4efe-a562-ae07937ccbf5/result.json.
Actual local password/TOTP MFA, HTTPS, private Node/PG connections and registered153
data exercise all previous owner actions and CSV/Excel/React download acceptance.

Five absent originals (repayment, capital return, both funding-edit directions, recorded
return correction) can be looked up while paused, but attempted retirement receives409
without a financial event. Seven committed originals remain exactly their recorded
outcomes when passed through the retirement endpoint. After a correctly versioned fixture
authority resume, those same five absent attempts can be explicitly retired. Lookup and
repeated retirement preserve the original recorded receipt/reason; no financial event
is added. The authority change is synthetic fixture setup, not an application recovery
or production resume mechanism.

The first added HTTP guard still compared against the hidden write epoch before lookup;
the final code moves only that paused read/known-result path ahead of the write-epoch
requirement. It does not relax the mutating path.21 focused client/pending/selection/
reversal cases across5files pass, including no-network retirement refusal with a stale
usable-looking epoch. Typecheck and affected lint pass. Finalf2030b6c Next production
and server builds pass. Native proof precedes only the added client regression and
unregistered permission proposal, not a later production-code change. No process is live.

## Concrete next adoption

planning/proposals/20270514185000_owner_money_runtime_permissions.sql and
OWNER_MONEY154_RUNTIME_PERMISSION_PLAN.json prepare an explicit19-signature runtime
permission set for the already established private crest_finance_preview role, plus a
separate correctly versioned154/v28 download handoff. The proposal checks existing role,
ownership, public/web/export exclusion and the pinned153 audit body, preserves older
routines, creates no login and grants no table/schema-wide financial authority.

It is NOT registered or applied. Routine-body pins for the19 functions and native
acceptance remain pending. Next finish those checks, register the exact154 migration
coherently and bind its observed default permissions/catalog to normal runtime,
finance export and recovery. Do not label the proposal as deployed or mutate153 in place.
No real owner data, live provider, production permission or installed app changed.

All previously approved actual-money corrections, remaining accounting/reconciliation/
closing, operations/Calendar/Linux document-worker, owner setup, independent live recovery/
provider/credential, phone and final exact-source release/install scope remain. Actual
use is NOT READY; goal active; rough coding75-85percent low confidence; context sufficient;
$0 spent.
