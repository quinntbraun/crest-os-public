# Private reconciliation API and browser contracts

2026-11-25. Source9272b59. Held complete-chain capability after registered143.

`statement-reconciliation-contract.ts` supplies strict request, plan3, receipt1,
original outcome and current-status contracts shared by server and browser. Review
requests bind actual statement/draft revision/predecessor and exact typed opening
allocations/individual timing evidence. Approval binds an opaque original reference
(business scope is separate; reference includes statement/reconciliation/operation/
epoch IDs), review, expected account generation, exact plan hash and reason.
Duplicate sources/pairs, malformed identity, zero allocations, unknown keys, missing
notes and out-of-range integers refuse. Money math uses BigInt throughout.

Plan validation retains exact opening/predecessor/statement/source hashes and
identities, signed money, declared controls, original opening sources, carried
remaining sources, ordinary/opening allocations and actual outstanding evidence.
It independently checks browser-visible readiness consistency, book/statement/
supported remainder arithmetic, exact note binding, requested opening allocation
inventory and available opening-source capacity when the source controls pass.
It accepts explicitly unready preparation results, including missing timing notes,
without interpreting unsupported amounts as zero. It checks hashes' exact format
and binding; it does not claim to reproduce PostgreSQL JSONB hash serialization
or independently authenticate database source evidence in the browser.

Receipts bind business/statement/operation/reconciliation IDs and, for a submitted
approval, exact next generation, reviewed draft and plan hash. The server also
checks the actual authenticated approving actor. Original lookup can return an
original committed receipt, absent, review_required or operation conflict; it
does not imply the approval is current. Current read requires an exact matching
current plan hash, a changed-plan needs_review, or explicit ancestor invalidation
with no invented current hash. Unknown/current mixtures refuse.

Four private routes connect actual version3 SQL: review, approve, current, lookup.
All require the coherent existing test-only openingPostedReports capability and
statement review/draft capabilities before authentication or database I/O. Normal
session/origin/CSRF/business/edit binding and no-store responses remain. Review
and current use a command-profile transaction because their read-only business
work needs the existing SELECT FOR UPDATE finance fence; they do not post or claim
financial submission. Approval parses the exact result inside its transaction
before success; malformed/mixed acknowledgments remain unconfirmed. Lookup passes
the fresh server epoch separately from the original reference epoch.

A separate bounded nested JSON reader supports only the two larger reconciliation
request envelopes (1.25MiB/100000 nodes, existing duplicate-key/depth/timeout guards).
Existing routes retain their original limits. Browser review responses have a
separate3MiB ceiling, retaining smaller limits on other responses. SQL and strict
contract allocation/timing limits still apply. Parameterized SQL sends actual IDs,
versions and JSON arrays separately; no caller-selected function names or plan
JSON are accepted as approval authority. Known refusals are explicit409 results;
there is no automatic retry, re-review or silent reapproval.

Browser finance methods independently parse the original wire, preserve exact
integer strings and distinguish review refusal, approval receipt, original lookup
and current status. The existing capability/context binding and write epoch apply.
This slice does not add the owner editor or opaque pending storage/retirement.

Executed evidence on9272b59:

-33 focused contract/client/HTTP cases pass, including actual route capability
  closure before authentication, duplicate nested input refusal, locked fresh
  authority/parameter binding, exact approval receipt/actor verification before
  acknowledgment, unconfirmed replies, fresh/original epoch distinction and
  ancestor/refusal handling without automatic retries.
-Full typecheck and affected lint/syntax/diff checks pass.
-Actual native `.local/reconciliation-private-api/result.json` passes1/1 complete
  accounting journey, stable source/owned cleanup. Actual initial and continuing
  plans, an overcapacity unready plan, the original second approval and all current/
  changed/ancestor-invalidated statuses pass the same browser contracts. All prior
  first/empty/three-statement, refund/vendor/report/invoice, corruption/overlap/
  source/role proofs remain. The HTTP lifecycle/provider mocks in focused tests
  are not presented as genuine MFA or a deployed full-stack acceptance.
-Actual Next/Node build `.local/reconciliation-private-api-build/result.json`
  passes on the same stable source. This is a build, not installation or release
  approval. The workspace-root package-lock warning is unchanged historical tooling
  output, not a failed build or a justification to rewrite the checkout.

No registered migration/source profile adoption, public publication, owner install,
real business data, provisioning, provider activation or spending occurred. The
production capability remains closed. Registered143/export/recovery scope remains.

Next: an authoritative selected-statement workspace/options reader (actual latest
draft/account generation, eligible predecessor, opening/ordinary carry and rows),
owner review/approval/current/history screens without manual UUID entry, typed
opaque pending lookup/retirement; genuine authenticated/device acceptance; complete
source/export/reimport/independent restore/profile adoption and all remaining
WORKING_STATE release gates. Financial report completeness flags remain unchanged.
