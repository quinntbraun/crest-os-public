# Recovery-tool launcher correction

Hosted run47143875273 is terminal failed at `Build and rehearse isolated pinned recovery tools`. Its public head `ebef42740d0eedac40d30a97f5950dac20d19b9d` and tested merge `bcda602e15ca868330f534d9205cef9f604ec486` have the same tree, `b5290b196ae139d61626a11d3e54050008d17cb6`. All24 prerequisites passed. The actual current170 application/worker/owner-accounting/originals recovery also passed1/1,162,704.724336ms. Those results do not make the full run successful; subsequent worker/browser checks were not run after the failure.

The large-release test failed during module loading, before its assertions. The installed `server-only`0.0.1 package selects its empty marker under the `react-server` condition and throws under its default export. The CI command omitted that condition, even though the isolated recovery image and neighboring server tests already use it. The original local command reproduces the same import error and exit1. A new regression also fails against the original workflow.

Both candidate checkouts now add only `--conditions=react-server` to that test command. The two test files, pinned images, file/part limits, encryption, counts, isolation, deadlines and all assertions remain unchanged. The existing failure artifact also retains four bounded recovery evidence files: the tool test log, application recovery log, public build manifest and tool image ID. The failed run's verified browser artifact contains only browser reports; it does not contain those recovery logs. The terminal job-log excerpts and tree comparison are retained separately rather than attributing recovery proof to that artifact.

Executed verification:

- Both corrected tests pass together,2/2,zero failed/cancelled/skipped,10,731.7015ms, using an actual newly built172 isolated recovery-tools image. The image verifies Node24.22.0, PostgreSQL17.11 and age1.3.2; the probe runs as node with read-only root, dropped capabilities, no-new-privileges and an internal disposable database network.
- The real age boundary case separately passes1/1. It encrypts/restores the default256MiB boundary plus17 bytes and preserves authenticated hashes without changing its limits.
- The command regression passes in both checkouts. The accounting group including current172 and historical CI preservation passes7/7. Full types, affected lint and workflow validation pass.

No application source, SQL, dependency or production permission changes. The prepared f7a81a42 source archive predates this correction and must not be published as the next candidate. Prepare/scan a fresh coherent172 archive containing this correction, then obtain its own complete hosted acceptance. Earlier intermittent capture/indexes refusals remain unexplained; this deterministic module-import fix does not resolve them. No real customer import, activation or spending occurred.
