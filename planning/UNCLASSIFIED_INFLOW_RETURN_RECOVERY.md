# Return-source recovery checkpoint

This is a held implementation and prepared-integration record, not a canonical
amendment or registered release. The starting commit is
884ca02b67bffff096b807c0b5641509fb508325. Registered compatibility stays 172;
the genuine test installation uses the original proposed 173 migration and then
the separately held incoming-deposit/return extension. No migration bytes changed.

## New implementation in the current checkout

The complete instance inventory now has 253 descriptors, preserving every original
252 descriptor and exclusion. The new return source includes all 24 columns,
including its request, compact review, portions, versioned digest, parent, original
parent hash, event/movement/evidence links, actor, operation and timestamps. The
business-source vocabulary also gains that one source without enabling an export.

The new read-only snapshot collector verifies the complete actual table/column
inventory, all primary keys and row/byte limits. UTC, ISO dates and hex bytea are
explicit. It reuses the existing exact-text CSV encoder and independent reader,
including formula escaping, nulls, paired backslashes, multiline Unicode and
signed-64-bit money. It records reproducible CSV/escape-map fingerprints; it does
not pretend to provide the still-unintegrated owner download or neutral importer.

The narrowly adapted relationship reader retains the predecessor algorithm and
checks all 1,095 foreign keys, including the return source's ten keys. Excluded
columns and external parents remain explicitly distinguished. Unvalidated
constraints, orphans, forged snapshots and unknown future histories are refused.

The actual restricted-login inventory test passes 1/1 in 25,237.8086 ms. It verifies
253 sources, 1,095 relationships, CSV round trips and denial of writes, schema
creation and unsafe role switching. Its database has no posted return records;
this result is not the populated restore proof. It also reproduces normal schema
capture refusing the unregistered larger catalog. The observed pristine held
catalog contains 2,098 routines and 20,976 protection objects.

## Prepared existing-file edits — not applied

The owner's current instructions require named-file approval. These three files
remain byte-identical in the main checkout; approval requests are pending:

- tests/integration/unclassified-inflow-return.test.mjs: export the exact passing
  workflow and add an after-workflow callback. Every existing financial, evidence,
  duplicate, rollback, backdating and concurrency assertion remains.
- src/tooling/recovery-schema-catalog.ts: add one explicitly selected held-return
  capture option. Its ordinary path remains unchanged and unknown candidates
  remain refused.
- src/tooling/unclassified173-schema-normalization.ts: retain the old 20,803-object
  comparison and add the separate 20,976-object comparison with exact 173 history.
  Reuse all existing presentation checks plus the two exact incoming retirement
  policy pairs. Other fields, permissions and protections still affect identity.

The prepared files and restoration-test launcher are under .local; their hashes
and original hashes are retained in the acceptance record. The launcher depends
on these approvals and is kept out of the main test directory until integration.
It must not be described as runnable against the unchanged main-checkout files.

## Executed populated proof in the isolated review copy

A private Git-archive copy of 884ca02b, the three prepared overrides and the new
collector/helper files ran the original complete posting scenario, followed by a
real restricted-role pg_dump and pg_restore into another empty database. The
original existing files were not changed. The successful final run is 1/1 in
66,693.5451 ms, using the same database cluster. It preserves:

- Every table fingerprint, all declared CSV values and all original migration
  statements, not just the new four return records.
- All 1,095 relationships and the exact 2,098-routine owner/definition/ACL catalog.
- All 20,976 schema/protection objects, with only the explicitly checked existing
  and incoming policy presentation pairs normalized.
- All five posted financial events, independently rerun through their real
  financial verifier after restoration; root 1,000 and actual balance 300 remain.
- All four original committed return/recredit receipts and both absent attempts.

The comparison additionally detects changed forced row security, a new web read
grant and a disabled retention trigger. Altered known policy roles and a missing
catalog object are refused. All temporary workflow execution grants are removed
before capture; the backup login cannot execute the protected commands. The dump
itself runs under the restricted reader role.

All 133 focused candidate units pass, including original lineage/command checks,
the new inventory and historical schema/runtime-membership checks. Main and
prepared-copy type checks pass. Affected lint passes. Earlier failed attempts are
retained: the initial lease error was narrowed to schema routing; the proposed
option was still being refused by the existing unknown-candidate guard. Only that
explicit held option was added to the prepared guard, then the full scenario ran
successfully. No financial assertion or schema comparison was removed.

## Required next work and release status

Apply the three specifically named edits only when approved, verify their exact
current original hashes, and run this integration from the main checkout. Rehearse
complete neutral reimport, closed-role recreation and independent-host/application/
worker recovery before normal admission or complete-backup claims. This same-cluster
proof is not those broader gates. Return retirement, non-bank error corrections,
embedded fees, epoch/period acceptance and the owner screen remain required, along
with the remaining P34/P35 and full approved V1 workflows.

The separate public scheduling release still has the known terminal hosted
application/worker recovery-capture failure at public18460fab. Its prepared exact
diagnostic package has separate publication approval pending. This return recovery
proof does not fix or replace that hosted failure. Other previously pending
existing-file and public-package approvals remain unanswered.

V1 coding estimate remains roughly 75%, low confidence. Actual Crest use remains
NOT READY; real customers imported 0/160; new spend $0. Repository and direct
execution evidence are sufficient for this checkpoint. Older summary prose must
not override these source-specific results or the uncompleted release gates.
