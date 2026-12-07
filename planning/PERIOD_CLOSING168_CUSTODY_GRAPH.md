# Candidate168 custody graph and saved-review policy, 2026-11-29

Follows acbe6f2b. Implemented the independent SQL match/timing graph and original saved-review binding, then wired those calculations into a later version of the held close source policy. Existing accepted SQL fragment bytes are unchanged. No normal runtime close grant or registration was added.

## Implemented

period_close_custody_graph168.sql binds the source inventory digest and owner decisions, derives current versus stale/corrected/alias-affected matches, checks original correction ranges, reconstructs current documented business allocation coverage and match totals, and keeps personal funding separate from custody. It validates component and allocation ranges, personal-funding range reuse, actual movement/book change, exact timing decisions and future-component relevance. It calls the previously accepted bridge arithmetic for ordinary day-end controls and, when supplied by the approved-opening wrapper, the inclusive opening-day boundary. It returns calculation facts with close authority false.

period_close_custody_saved_review168.sql binds original receipt identity, business, source, owner decisions, current/predecessor status, interval scope and channel. Initial reviews additionally verify the hashed original wrapper and approved cutover: local midnight, source/opening/owner/account identities, original opening hashes/sequence and same-date ordinary movements after the opening sequence. It checks the source-bound evidence-order marker and exact envelope/revision membership; legacy membership cannot qualify. Covering review requires exact period boundaries, current original status, verified membership and independently successful arithmetic/allocation review. The fresh database inventory reader remains responsible for original receipt/audit provenance and membership-watermark verification against retained database history; these pure functions do not replace that reader.

period_close_policy168_v2.sql replaces the held v1 policy routine in a later fragment. It computes saved custody reviews from raw sources once, instead of looking for derived fields absent from the wire inventory. Required owner custody must have a covering calculated review with the correct channel owner/account and ending book balance; the balance source must be matched at elapsed period end. Other source policy branches retain their prior behavior. The source-policy result profile advances to v2. This remains a candidate, not an enabled production workflow.

## Evidence and limits

- Native88222 PASS1/1, 49724.8183ms(total51174.0861ms), .local/period-close-source-snapshot168-4b87bbbc-69b1-464f-9bf6-720119002875: full retained initial and one-day graph cases, each with and without owner review, match application controls, totals, timing, movements and review states. Six unbound/extra decision cases refuse.
- Native72758 PASS1/1, 49404.5263ms(total50865.3287ms), .local/period-close-source-snapshot168-3f445dcf-5011-415b-b7ec-750f0affc854: eight graph comparisons total, including four positive cases (fully matched, explicit unmatched timing, external clearing before book date, and mixed custody/personal funding). Six saved-review cases match the application parser across interval/initial and ordered/legacy/stale modes. One synthetic interval review qualifies as covering; two altered membership inventories refuse. These saved-review cases are constructed retained-wire fixtures, not proof of original receipt/audit persistence in the live database.
- Native23987 PASS1/1, 50161.3913ms(total51637.1251ms), .local/period-close-source-snapshot168-df76672c-c5fc-4ba8-a0d3-416b2a21e9dc: v2 policy installs with all preceding graph/wrapper comparisons passing under the accounting role. All fourteen decisions still match the existing application review for the populated actual database fixture, which correctly remains blocked. Actual blocked close command and Node adapter leave no reserved operation/close/lock. Eighteen known components and eight posted events remain verified, with journal and lock history unchanged.
- Earlier sixteen arithmetic comparisons/sixteen refusals, two original-component fixtures/twelve refusals and six alias-history comparisons/six refusals remain passing. Affected lint and diff whitespace checks pass.

Accepted SHA256 values; subsequent fixes belong in a new fragment/version:

- period_close_custody_graph168.sql: edf546a78a159e46d03dc56b94524cf696a9a7358afd3a07a41b6b64ebce40fe
- period_close_custody_saved_review168.sql: 2391c70f96a982f3415085b8d9d08be82caaa204377039b88e1c849e0e74398b
- period_close_policy168_v2.sql: 821dc7cfc29f171d98f39dcaed84410154dd7c9bc319b0bcee8f66a476ebfc4b

## Required next

Exercise the new policy with an actually committed original custody review and fresh SQL inventory, including database-audited evidence-order membership. The positive pure graph/wire cases do not prove the full fresh-source close command succeeds. Complete clean/qualified close acceptance with real transaction commit, duplicate original recovery, conflicts/concurrency, reopen/relock and financial/source write fencing. Cost cancellation/cutover and owner-match alias positive coverage also remain required. Then finish retirement, normal owner HTTP/UI, encoded source/CSV/metadata exports and recovery coverage, schema168 registration and current release build. Do not activate from the present blocked fixture or infer clean books from a supplied completeness declaration.

Registered167, deployed owner data and release artifacts remain unchanged. No installation, publishing, provisioning, real business data or spend. V1 coding estimate75–85%, low confidence; actual use NOT READY; context sufficient; $0. Remaining project gates also include finance completeness, Calendar scope, secure operator/storage/network/provider setup, independent recovery and owner facts/access/physical iPhone pilot.
