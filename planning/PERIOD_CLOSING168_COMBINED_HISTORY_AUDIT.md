# Combined closing-history audit and component fingerprints

Status: held candidate168. NOT READY for normal runtime or real business use.

The combined audit follows each declared source component through typed parsing,
retained domain/operation/audit validation and historical reconstruction. Existing
source rows remain the basis; a matching checksum is not authenticity or proof
of missing external records. The overall source-history/admission flags stay false.

| Component | Historical basis/check |
| --- | --- |
| workflow | Historical job events, draft heads, outcomes and issued invoice membership |
| reconciliations | Required channel/ledger accounts, statement membership, approval generation and full historical plan/status replay |
| balances | Posted journal originals, historical account versions and all registered control-source equations |
| physicalCounts | Historical latest counts, exact receipt/detail children and balance-source reference/currentness |
| balanceReviews | Latest historical original review for each reconstructed balance item |
| outstanding | Exact month-end current reconciliation projection and original plan timing |
| workDisclosures | Latest original review against historical pending/unbilled workflow items |
| costs | Complete historical roots/revisions/posts/cancellations and typed original row hashes |
| costReviews | Latest historical original review for each reconstructed cost item |
| costDuplicates | Complete receipt revision membership and independently derived cost duplicate groups |
| duplicateReviews | Original selections and registered duplicate projection/hash checks |
| documentDuplicates | Complete original-file record membership and independently derived document groups |
| documentReviews | Original selections and registered document projection/hash checks |
| ownership | All relevant roots and every historical revision, including moved-out dates |
| custodyReviews | Historical channel/review heads, original receipts/order bindings and fresh-source/current/predecessor status at closing |
| ownerMatching | Historical evidence heads, active matches/releases, aliases and correction-range effects |
| taxClassifications | Original invoice/tip uses, exact profile metadata, purchase-tax sources/issues and opening-payable evidence |
| suspense | Every historical suspense account/version and eligible journal line, including archived accounts |

Top-level trial/refund reports, setup/epoch/period selection and opening receipts
also have dedicated historical checks. Informational setup-read clock precision
is explicitly not invented; source observation dates retain their registered rules.

Audit fixes:

- New `period-closing-component-fingerprints.ts` requires the exact declared18
  components and independently recomputes all17 collector body fingerprints.
  Balance hashing excludes observedBusinessOn, matching registered SQL.
- Physical counts deliberately carry the balance source hash, not a hash of their
  own rows. Their reference is checked explicitly; evidence-history reconstruction
  separately verifies their rows and child details.
- Cost inventory approvedCutover must equal the actual opening receipt's cutover,
  approval, date and timezone. Rehashing a substituted approval cannot pass.
- Some existing read wrappers already check fingerprints/projection hashes. The
  combined guard makes the rule explicit across all components, including workflow,
  work disclosures and balance review projections whose parsers only accepted hash
  shape. Existing SQL wire formats and accepted candidate bytes are unchanged.

Remaining history gap found by the audit:

Fresh custody review sources are rebuilt at the closing boundary, and older saved
snapshots have their retained sources checked at embedded watermarks. The existing
baseline helpers explicitly do not establish full historical evidence membership
for every original custody snapshot. Rebuild those original snapshots at their
recording/commit boundary as well, including superseded reviews and predecessor
sources where relevant. Do not turn the aggregate sourceComponentHistoryLinksVerified
flag true merely because all18 rows have a current closing-time checker.

Evidence:

- Twenty-six targeted cases pass: every collector fingerprint, changed content in
  previously weakly covered components, missing/extra sections, registered balance
  day exclusion, count balance references and a rehashed substituted opening approval.
  These are checksum/reference vectors, not complete domain workflows.
- Actual retained SQL basis matches all17 body fingerprints plus the count reference.
- Full native workflow PASS1/1,130549.9264ms,total132140.6556ms. Evidence directory:
  `.local/period-close-source-snapshot168-42fba03f-f450-41e4-a9b7-f1be0fc85745`.
  Actual original-basis comparison reports17 hashes, the count reference and opening
  cross-reference verified. Both bank closes,221-source formats/streamed reimport,
  mutation barriers, authenticated390/1440 flows and encrypted independent-cluster
  database restore preserving eight closes pass with the guard enabled.
- Types, affected lint and whitespace checks pass.

Original snapshot history, valid domain size/node/cumulative export acceptance,
normal runtime/export/recovery admission, coordinated original-file/off-laptop
recovery, final distributions, secure access, owner setup and physical iPhone launch
acceptance remain open. No installation, publishing, real data, paid provisioning
or spend changed.

Fresh optimized application/server build passes. Existing container and distribution artifacts remain historical.

Follow-up: PERIOD_CLOSING168_ORIGINAL_HISTORY_AND_VOLUMES_V2.md resolves the original
custody-snapshot gap and records the separately versioned internal source-history
assurance. Earlier evidence and v1 manifests remain historical; launch is NOT READY.
