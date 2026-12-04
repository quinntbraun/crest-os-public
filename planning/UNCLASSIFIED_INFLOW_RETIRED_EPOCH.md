# Initial-deposit retirement epoch correction: prepared, not applied

Starting checkout commit: 7810d6f97e2bb5ea19980fe2b15b0002e100a566.
Existing source remains unchanged. The owner's named-file approval request covers
src/bookkeeping/unclassified-inflow-contract.ts and
tests/unit/unclassified-inflow-command.test.ts. The proposed patch also adds seven
new regression cases after approval; it passes git apply --check without applying.

## Reproduction and cause

The actual disposable PostgreSQL scenario retires an absent initial deposit under
epoch A, then changes the current authority to B. The raw database lookup correctly
returns the same immutable retirement receipt with reviewEpoch A. The application
parser rejects it because it incorrectly requires receipt.reviewEpoch to equal B.

The unchanged parser fails both new positive unit regressions (five negative cases
pass) and the native scenario at typed_original_1 after its raw database receipt
comparison passes. The failure is UNCLASSIFIED_INFLOW_REVIEW_REQUIRED at the retired
receipt guard. No database record is lost or changed; the application misclassifies
the valid historical outcome as an error.

All callers were searched: the parser feeds the existing inflow save and recovery
command adapter. Its save-mode rejection of retired outcomes remains unchanged.

## Prepared correction and executed verification

The two parser edits validate the stored retirement epoch as a UUID and return
that recorded value. The current review epoch still goes to the authenticated SQL
command as before. Original operation, original epoch, business, item, funding root,
audit ID and exact receipt shape checks all remain. The existing negative test now
uses a malformed epoch rather than incorrectly rejecting any different valid
historical epoch. It retains its other original-reference checks.

The isolated review copy passes all seven new regressions and all 162 focused
candidate cases, full type checking and affected lint. Its native scenario passes
1/1 in 23,298.8125 ms, through two controlled epoch changes. Typed lookup and repeated
retirement preserve the exact database receipt, keep one audit record, refuse wrong
original references, leave old absence review-required and preserve every financial
table fingerprint. These controlled authority updates do not constitute an operator
recovery/reopen or genuine external-provider MFA acceptance.

The original existing files were never changed. The isolated copy contains the
previously prepared reusable fixture callback and other held comparison edits;
the native correction uses that callback but does not invoke the held schema mode.
It is not an exact Git release or application/worker image acceptance result.

The proposed source correction changes no SQL, migration, permission, amount,
posted source or audit history. It does not register or enable a feature. The raw
database receipt remains authoritative; a later review must not rewrite history.

## Next steps and complete release scope

Apply the two specifically named edits only after approval and confirm their
original hashes first. Add the prepared new regression file, then run the focused
checks and native scenario from the main checkout. The earlier fixture callback,
two held recovery-catalog edits, fee-source/attribution changes and exact public
diagnostic publication requests remain pending separately.

Search found other current-epoch comparisons in retirement-only command and HTTP
paths. They have distinct contracts and are not confirmed failures from a text
match alone. Reproduce those against actual retained outcomes before proposing
changes; do not broadly remove authorization or receipt checks.

The remaining full approved V1 workflows, retirement-aware neutral reimport and
complete restoration, closed-role recreation, independent host/app/worker recovery,
normal runtime admission, owner UI/phone acceptance, real import and production
activation remain required. Earlier return-recovery and lifecycle proofs retain
their original scope and identities; this correction does not replace those gates.

Fresh public PR178 remains draft at 18460fab3a5fbc1a6f5ec48cf92c25df5b60aa51.
Main47026141489 is terminal failure; expense47026141338 and commercial47026141350
passed. The hosted recovery-capture failure remains unresolved; no unchanged job
was retried. No new source was published.

V1 coding estimate: roughly 75%, low confidence. Actual Crest use: NOT READY;
real customers imported 0/160; new spend $0. Context is sufficient from direct
repository, database and live CI evidence. Main-checkout correction, full unit/
release checks and complete-backup acceptance remain unexecuted.
