# Durable recovery-fence incident history

2026-11-26. Implements the existing external incident-history requirement in
SECURITY7 and EXPORTS_AND_BACKUPS7. No canonical business rule, SQL, grant,
financial activation, provider account or ordinary application route changes.

`recovery-fence-journal.ts` supplies the local durable journal port previously
required by `fenceRestoredDatabase`. `fenceRestoredDatabaseWithJournal` composes
creation, the existing actual-proof/destination/canonical checks, intent-before-
mutation, database COMMIT acknowledgment, independent journal inspection and
connection/handle cleanup. Operator identities and journal methods are sealed
before asynchronous dispatch. The recovery image copies these source modules;
its normal scheduler entry point is unchanged and invokes none of this work.

An operator provisions an existing private0700 Linux directory owned by the
recovery-tool user on independently retained incident storage. Open it with
O_DIRECTORY/O_NOFOLLOW; access files through its anchored /proc/self/fd descriptor
so later path replacement cannot redirect operations. Ancestor-directory
administration, independent storage and access control remain operator duties.
Windows is refused: Windows directory durability is not silently substituted.

One operation permanently reserves an exclusive0600 header. Its original
incident/operation/point identity, creation time and hash of separately retained
incident authorization evidence are immutable. The intent retains old/new
business epochs, expected versions, endpoint fingerprint and affected counts.
Both file data and directory entry are fsynced before acknowledgment permits
database mutation. The separate immutable commit record binds the exact header
and intent hashes and is written only after the database acknowledges COMMIT.
No journal entry or reservation is automatically removed, reset or stolen.

The reader enforces bounded canonical UTF-8 JSON, exact shapes/identities, epoch
uniqueness/order, bigint version bounds, private ownership/modes, no symlinks or
hardlinks, stable file observations and cross-record hashes. Existing/torn files,
concurrent/duplicate writes, missing intent, cancellation and uncertain outcomes
refuse further mutation. Missing commit acknowledgment always requires review;
it never proves rollback. Preserve original operation identities and inspect the
actual database before any incident decision. Killing a process leaves retained
intent and permanently prevents automatic takeover.

Hashes do not authenticate an administrator or detect every removed suffix.
Before a commit record exists, a modified but internally valid intent has no
independent trusted hash in this local reader; the live writer refuses it before
acknowledgment by comparing its retained bytes. Keep signed operator evidence and
trusted journal heads independently. A hash supplied as authorization evidence
is only a reference: it does not verify owner/break-glass identity or grant
incident approval. Independent physical custody, provider revocation, old-source
credential/connection fencing and database-state verification remain separate.
Journal and command results explicitly refuse to authorize application reopening.

The Linux branch of the coordinated restore fixture uses the actual composition;
Windows keeps its explicitly synthetic journal port for the database primitive.
Standalone Linux checks cover fresh-process inspection, private modes, wrong
identity, premature commit, malformed/tampered input, concurrency, duplicate
intent, symlink/hardlink refusal, cancellation and actual writer process death.
The new native file joins the existing mandatory recovery suite. Current native
execution evidence is recorded separately after running; authored checks are not
acceptance. Full Linux database+journal composition, owner custody and actual app
reopening must not be inferred from standalone journal or older Windows checks.

## Executed evidence

Native55036545fcab4c1ffb4e2ea73f8a43f38f012dd4 passes8/8 with no skipped cases
in `.local/recovery-fence-journal-a/test.log`. Result records identical before/
after tracked-source fingerprints and exit0; the container invocation finished
and was reaped. Uses the pinned Linux Node image, non-root user, no network,
read-only source/root, no capabilities and private ephemeral temporary storage.
The real file/directory fsync calls, new inspector process, SIGKILL of the writer,
retained original intent and refusal of abandoned-operation takeover all execute.
Four relevant refusal units, types and affected lint pass on the same source.

These are actual Linux filesystem/process checks, not physical power-loss,
owner-storage custody or combined Linux database/incident-journal acceptance.
The current Linux coordinated-fixture branch is authored and included in the
mandatory recovery suite but has not been executed in this local acceptance.
The preceding Windows database-fence acceptance remains352895f-specific. No
actual business app starts, provider authority changes or production activation
follows from either evidence set. Next execute the complete Linux composition
and finish incident/provider/runtime exclusion before actual controlled reopen.
