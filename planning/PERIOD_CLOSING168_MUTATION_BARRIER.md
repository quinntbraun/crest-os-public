# Closing mutation barrier decision and acceptance

Status: held candidate168 v2. NOT READY for normal runtime or owner installation.

Finding: the finance row lock serializes financial commands, but operational
commands using different app/provider sessions can hold only the shared recovery
authority lock. The old workflow collector explicitly anticipated a future close
fence. A close must exclude those concurrent mutations while collecting its source
evidence and committing the lock; sharing a finance lock alone does not prove that.

Decision: reuse the existing per-business authorization lock protocol, with an
exclusive recovery-authority row lock for closing. The internal helper preserves
the exact authenticated actor/business/session lock order, checks and post-wait
reauthorization of the registered mutation helper. Only its recovery-authority row
lock changes from SHARE to UPDATE. The close-save fence and direct close RPC use
this helper on their first authorization call, before finance/source reads or
original lookup. This avoids starting with a shared lock and then upgrading it
when two closes race. Ordinary commands retain the unchanged shared helper.

The tradeoff is temporary per-business serialization during a close. This adds no
rule forbidding later operational work and no new table mutation privilege. It
does not alter recovery epochs, stored history, owner declarations or financial
policy. Preview reads may conflict with concurrent activity; the save recaptures
and verifies its source basis under the exclusive barrier. This acceptance covers
commands using the standard authorization fence, not an unproven claim about every
specialized worker path or all historical source membership.

New fragment `proposals/period_close_mutation_barrier168.sql` derives the helper
from the exact checksum-pinned registered definition and modifies one reviewed
lock statement. It patches the first authorization call in two exact checksum-
pinned close routines. Changed predecessor definitions or missing statements fail
closed. The new helper is session-owned, definer-restricted, and executable only
by the existing closed finance-account owner. Normal web/finance/export/backup
roles receive no EXECUTE grant. The original shared routine checksum is unchanged.

Accepted fragment SHA256:
`b80fadc76c38f98924fbc4694947542845edf493c63650145e2092c812644a25`.
Accepted v2 assembly `proposals/20270528185000_period_closing_v2.sql`,232625 bytes,
23 fragments, SHA256
`62400838c0ec3539dd94b53ae9945cd3a087f662cbde7bc7406f3eb3c48a84b8`.
It preserves the complete accepted22-fragment predecessor byte-for-byte. Manifest:
`PERIOD_CLOSING168_BARRIER_ASSEMBLY.json`; read-only checker:
`scripts/check-period-closing168-barrier-assembly.mjs`. Preserve these accepted
bytes; subsequent SQL changes require new fragments/candidates.

Evidence:

- Assembly/refusal checks PASS5/5, including exact predecessor preservation and
  changed barrier bytes refusing.
- Native full workflow PASS1/1,132177.127ms,total133857.0162ms. Evidence:
  `.local/period-close-source-snapshot168-cf102cea-cb9c-4d2b-9b4d-b7fff86f4ba6`.
  Two separate authenticated sessions prove mutual blocking in both directions
  using actual PostgreSQL blocking observations, then resume after release. The
  existing two-close race still has exactly one winner, a clean generation
  conflict and a usable losing transaction. All221 source exports/streamed imports,
  physical count renewal,390/1440 authenticated browser behavior and encrypted
  database restore preserving eight closes pass. Late-failure rollback includes
  the entire23-fragment assembly.
- Ordinary coordinator/pinned CLI PASS1/1,34562.2386ms,total34791.9474ms:
  `.local/period-closing168-migration-cli-8a959c6f-877e-4adc-aa9f-9fd8d309eac7`.
  It verifies the v2 candidate's success receipt, deliberate failure rollback,
  pending-attempt fence and unchanged root registration. Function hash observations
  also retain the unchanged shared authority definition.
- Affected lint and whitespace checks pass. Runtime application inputs did not
  change; source/migration registration remains167 and existing release images
  remain historical.

Complete historical source closure/boundaries, normal export/recovery/runtime
admission, coordinated original-file recovery, distributions and external/owner
launch gates remain open. No publishing, owner installation, real records, paid
provisioning or spend.
