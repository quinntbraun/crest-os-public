# Candidate168 dedicated-bank close acceptance

The dedicated-business-bank fixture now exercises an independently supplied opening statement balance of 100 cents, a posted 31-cent expense, and a complete statement closing at 69 cents. The debit is explicitly allocated to its original money movement and the statement and book differences are both zero before approval.

The first close retains the actual reconciliation ID. Reopening invalidates that reconciliation and copies its matching draft from revision 1 to revision 2. A fresh close plan remains blocked until the copied draft receives explicit renewed approval. The qualified second close retains the renewed reconciliation ID, rather than the invalidated original. Both original close receipts remain recoverable.

Evidence: completed native run `.local/period-close-source-snapshot168-c608172a-9641-4775-a2a9-9f2d189dd43c`, with `bank-close-summary.json` and final `result.json`. The same run also completed the zero-activity and owner-funded-expense cycles, competing-session close saves, absent-intent retirement, source write fences and original populated-business conservation checks. Fixtures use synthetic data and isolated SQL authority; this does not prove browser authentication or production readiness.

No accepted SQL fragment changed. Existing receipt validation already binds the exact sorted reconciliation ID set to the retained original source snapshot; its duplicate/count check also rejects null members. No additional replacement fragment is needed for those checks.

Normal runtime remains disabled. Owner HTTP/editor integration, schema admission, complete export/recovery coverage, a fresh release build, secure deployment and owner business setup remain necessary before real use. No owner installation, publication, real data or spend occurred.
