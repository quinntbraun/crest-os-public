# Owner-money report coverage candidate

Current status: registered156 and genuine report/month-end read integration accepted
in scope. See CURRENT_FINANCE156_RELEASE.md for current evidence and remaining work.
The candidate notes below are retained historical construction evidence.

2026-11-27. Unregistered candidate; no production or owner database changes.

The genuine current155 HTTP check fails at the trial balance after owner repayment,
funding corrections, capital returns and a recorded no-movement reversal. Direct
diagnosis under the same private role/session confirms SQLSTATE23514 with
FINANCE_REPORT_TEMPLATE_REVIEW_REQUIRED. Missing permissions were separately fixed
by registered155; they do not make the older fee report support owner events.

Candidate SQL20270516185000 adds fifteen named routines, preserving all original
routine definitions/ACLs and all recorded financial history. A private scoped
integrity reader invokes the existing custody/contribution/obligation and event
posting verifiers. The new context retains all fee/opening/transfer/subledger checks
and admits only typed P31v1/P21v2/v3/v4 owner sources. It does not waive the template
guard, fabricate a balancing amount, classify new business facts, or close a period.

The new report formats are trial balance14, recorded income5, journal19. Journal
sources and sorted references identify owner settlements, funding corrections,
capital-return reversals and custody movements. Existing fee18 remains closed to
these new formats. The new month-end balance/count/review routines use the owner
context while retaining original operation identities and missing-evidence rules.
Explicit internal owner-report reader options default off; current155 HTTP remains
on its registered historical routines until the next migration is fully adopted.

Native source1a946efe/session36408 passes1/1 in24215.9879ms:
.local/owner-report156-source-c0611cb4-bc84-4fc1-8af3-2ece378e1a48.
It reproduces the old refusal, posts synthetic P31 and all P21 versions, applies the
candidate, checks every original function definition/ACL unchanged, checks all15 new
routines deny web/export/PUBLIC execution, parses the actual new reports, compares
each account's debits/credits with independent ledger aggregation, and pages every
journal line once at page size2. Owner-only activity gives zero recorded income.
The ordinary month-end workspace collects balances/counts/disclosures/outstanding/
balance reviews and remains needs_review, lockAuthorized:false, completeBooks:false.
It is not an authoritative close or external owner-custody reconciliation.

Earlier native96bea0bb/session29754 and parser dfe8c0d0/session98033 passed the
nine-routine report candidate before the six month-end routines were added.
First1851e064/session22209 failed the synthetic setup's missing due_owner mapping
before candidate application; supplied explicitly in96bea0bb. Original failures remain.
Types/affected lint and11 existing fee HTTP units passed before the last month-end
addition; types/affected lint also passed for1a946efe.

Next: complete current-source reader/writer and refusal coverage, add the separate
next-version export audit, capture catalog identities, adopt156 across normal
release/export/recovery, connect authenticated routes and browser consumers, and run
the genuine report/month-end regression that remains failing on155. Do not relabel
candidate-only proof as registered, HTTP, installed or full-release acceptance.
All original approved V1 requirements remain active; no new spending.
