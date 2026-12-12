# Coordinated146 recovery with the actual Linux incident journal

2026-11-26. Native accepted source:
2e34ac9d165d853e91964aeee1a14e1c9d19bedb.
`.local/registered146-linux-composition-f/result.json` and `test.log` record23/23
passing checks, no failures/skips, identical tracked-source fingerprints before
and after, awaited owned cleanup and a reaped terminal exit0. Synthetic data only.

## Executed composition

The Windows parent owns disposable source/destination PostgreSQL clusters and a
loopback SDK vault fixture. The independent Linux recovery child receives only
the selected candidate, its offline age identity, synthetic vault credentials
and the empty destination. No source database URL, Docker socket or provider
credentials are exposed to it. Current source is mounted read-only. Execution
uses the existing pinned146 recovery-tool image:
sha256:321432ed7b1d463e74c79bc24e6d63fc381a9e6bf72f85c51aec7731a0ca76ca.

Two fixed child-local loopback forwarders reach only the parent's explicitly
selected test vault and new database ports. The existing loopback-only migration
target, owned database-name and closed restore-input checks remain unchanged.
The test-only native tool branch dispatches the packaged absolute pg_restore/
pg_dump paths, never arbitrary commands or a production target escape flag.

The actual Linux process decrypts the coordinated point and applies its database
to the new destination. Exact database contents/roles, canonical routines/schema,
financial postings, opening-aware account controls and the three retained count
payload/audit proofs pass. Six financial events across three posted businesses
retain their original controls. Published originals/previews and quarantine are
restored through real SDK requests. Before every PUT, the parent independently
reads the actual private Linux reservation record and matches binding/key/size/
hash. No synthetic reservation is substituted at this boundary.

The same fresh process runs `fenceRestoredDatabaseWithJournal`: actual canonical
and complete-table rechecks under locks, failed-intent rollback, durable intent
before mutation, local session revocation/token clearing, owner/business epoch
rotation, writes disabled, retained audit events, acknowledged database COMMIT,
durable commit record and independent journal inspection. Parent assertions
require the actual journal commit acknowledgment and false reopening/provider
revocation assurances. Original corruption, missing-file, uncertain-write/lease,
schema/routine/source and funding-range refusals remain passing.

## Cross-platform observation boundary

Earlier-a/b/c runs failed because the test storage service tried to inspect its
Windows spool instead of the real Linux reservation. Fixed by read-only inspection
inside the exact parent-owned running container before acknowledging uploads.
Earlier-d/e runs completed the Linux restore but failed the file-observation
handoff. A tiny independent probe confirmed this Docker daemon's archive/copy
API cannot see the temporary mount even while the process can read its files.
Those runs remain failures; their evidence is not relabeled as acceptance.

The parent now reads a bounded uncompressed ZIP export from the running process,
using the existing pinned fflate dependency. Every file has a source SHA256/size
manifest; the receiver checks all hashes, closed manifest fields, sizes, entry
limits and paths before exclusive writes in a new private fixture directory.
Traversal, case collisions, reserved device names, prototype keys, links and
special files refuse. Current test-observation limits are256MiB/10,000 entries;
these do not redefine production backup/recovery capacity or introduce a new
backup format. A separate5MiB probe verifies this boundary before the final run.
The child retains its temporary mount until the parent acknowledges the observed
commit hash. Raw Linux output remains in the observation; only the parent's
physical observation paths are translated for its existing byte comparisons.

## Remaining requirements

This point uses an explicitly synthetic application image. It does not start or
reopen the business application and cannot inherit actual-image/startup acceptance
from the earlier129af5e point. No image was rebuilt or loaded here as the current
application. No actual cloud/provider permissions, owner identity/incident
approval, independent key/log custody, physical power-loss or off-laptop boundary
is proven. Provider sessions and old source runtime credentials/connections still
require incident-specific exclusion before controlled reopening.

Actual app/configuration reopening, full business reconciliation and remaining
approved V1/accounting/close/reopen, accepted release/publication, owner setup and
actual device requirements remain. Production activation stays blocked. No
deployment, installation, real data, financial activation or spending occurred.
Actual use NOT READY. Full goal remains active.
