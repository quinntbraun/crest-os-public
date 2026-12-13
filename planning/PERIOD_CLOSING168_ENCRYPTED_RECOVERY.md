# Candidate168 encrypted database recovery

Status: held synthetic evidence; NOT READY for installation or real business use.

The existing encrypted whole-database recovery bundle now has a held candidate168
capture wrapper. It verifies the registered167 migration baseline, all 243 reviewed
application/private source descriptors (221 business sources), and the dedicated
read-only backup identity before exporting one repeatable-read snapshot. The dump,
row inventory, original-file references, financial controls and encrypted candidate
catalog observation are captured while that snapshot and backup lease remain live.
Observed catalogs do not register or authorize a release.

`proposals/period_close_backup168.sql` grants only SELECT on the immutable closing
evidence table to the existing isolated backup reader. It grants no runtime command
or mutation privileges. Accepted fragment SHA256:
`99d5924acaa5667c5e328dc5b98799fc85127389eaaeec9c5579074980ed3052`.
Preserve these accepted bytes; further SQL changes require a new fragment.

Native check: `tests/integration/period-close-source-snapshot168.test.mjs`, PASS 1/1,
128350.3302ms (total 129825.9624ms). Local count/flag evidence:
`.local/period-close-source-snapshot168-7c9fa7dd-be9e-46fe-a2a9-8c3d435a3a7a/encrypted-recovery-summary.json`.

The helper authenticates ciphertext size/hash and fully decrypted plaintext size/hash
before restoring trusted SQL. The fresh independent PostgreSQL cluster recreates
only the reviewed closed roles, without original runtime login credentials. It
compares every restored table's rows, column metadata, ownership and RLS, closed
roles and creation order, extensions, routine catalog, structural catalog, and
financial controls. Eight retained closes survive. Temporary encrypted artifacts,
test recovery keys, restore database and owned containers are cleaned up.

The initial comparison exposed PostgreSQL's known BETWEEN deparse/reparse change
on the new reason constraint. The schema observer resolves the exact full closing
constraint identity and accepts only the same two reviewed pure-text definitions
already used for reopening/owner reasons. Registered167 without the closing table
is unaffected. No constraints or other catalog differences are ignored.

This is same-host database preservation, not complete disaster recovery. It does
not restore original file objects, fence/activate a normal runtime, establish live
provider retention, revoke provider sessions, exercise old runtime credentials,
move keys offline or prove off-laptop restoration. Normal recovery admission,
candidate168 registration and real-use readiness remain false. No production
records, paid services, publishing or owner installation were used.
