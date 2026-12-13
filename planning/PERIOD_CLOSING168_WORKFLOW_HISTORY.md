# Retained pending drafts and unbilled work

Status: held candidate168; NOT READY for normal runtime or real business use.

The closing source verifier now reconstructs the workflow collector from retained
operations committed by closing time. Job state comes from the latest historical
job event; completion time comes from completion/end-correction events. Later
mutable job heads are not trusted. A start correction cannot substitute its event
time for completion time. Draft heads use their latest historical revision and
retain drafts created through month end or tied to work completed through month
end, matching the registered collector's cumulative scope.

Invoice and item membership is likewise restricted to closing time. Invoices
issued through month end consume work; an already-existing later-month invoice
removes its pending draft but keeps the work unbilled at period end, with the
original later-invoice reference. Invoices committed after closing cannot replace
that original view. Selected outcome order and pending draft links are preserved.
Civil dates use the business time zone and monetary values remain exact strings.

The existing domain/operation/audit verifier runs first. The new check validates
the exact pending/unbilled arrays in every retained close. It is recorded-source
membership evidence, not external work completeness, authorization, full balance
history or normal recovery admission. The full source-component history flag
remains false while those other component proofs remain unfinished.

Ten targeted cases pass: omitted/changed work, current-head independence,
later-month invoice treatment, post-close issuance, period-end consumption,
future voiding revisions, late-created drafts, start/end corrections, later
backdated corrections and time-zone month boundaries. Types/affected lint pass.

Native `period-close-source-snapshot168.test.mjs` PASS1/1,131288.6742ms,
total132791.3468ms. Evidence:
`.local/period-close-source-snapshot168-b8f7ba3f-0f8f-4608-8718-9850799671c9`.
The real SQL collector matches retained history containing one job head and one
invoice; its pending/unbilled arrays are empty. Positive pending/unbilled scenarios
are covered by the targeted cases, not claimed as new actual committed close
scenarios here. Both retained exported closes, all221 source formats and streamed
reimport, cross-session barriers, physical count renewal, authenticated390/1440
browser flows and encrypted database restoration preserving eight closes pass.

Source audit of expense receipt and supplier original publication paths confirms
they enter the existing shared mutation-authority fence (directly or through their
writable/change wrappers); the exclusive close barrier therefore uses the same
locking protocol. No separate worker SQL change was introduced in this work.

No schema, accepted SQL, production authority, publishing, installation, real
records, paid provisioning or spend changed. The fresh optimized Next/server build
passes; older release image/distribution identities remain historical.
