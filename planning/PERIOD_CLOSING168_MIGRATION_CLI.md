# Ordinary migration coordinator acceptance

Status: held candidate168 verified through the ordinary coordinator and actual
pinned Supabase CLI. Root source remains registered167; NOT READY for installation
or normal168 runtime use.

Later v2 barrier-candidate acceptance is recorded in
`PERIOD_CLOSING168_MUTATION_BARRIER.md`; the original result below stays historical.

`tests/integration/period-closing168-migration-cli.test.mjs` copies the exact
accepted candidate and prior migrations into isolated test source workspaces.
It uses the existing `applyTestMigrations` coordinator through `migrationSandbox`
and its actual digest/version-pinned CLI execution path, protected journal, schema
lock, migration metadata and receipt chain. It does not alter the root registry,
accepted candidate or normal application configuration. The separate command-line
wrapper's clean-checkout check is not invoked by this API-level integration.

Failure case: after bootstrapping registered167 with the existing synthetic Auth
schema setup, append a fixed late failure to a disposable candidate copy. The CLI
refuses; the original schema/permission catalog fingerprint,167 migration-history
rows and receipt HEAD remain unchanged. Its pending journal survives and blocks
another attempt. The test never removes that pending file or repairs migration
history. Test-owned databases/roles are cleaned up afterwards; local journal files
remain evidence. Successful acceptance uses a fresh independent PostgreSQL
instance, preserving the baseline's role-isolation rules.

Success case: exact accepted SQL upgrades the disposable database to168 history
rows. The new entry matches the candidate checksum/version/name. The durable
receipt links to the prior HEAD, matches its own digest and parsed contents, and
has no pending journal. Closing evidence remains schema-owned with forced RLS;
only the isolated backup reader receives SELECT, no runtime role receives a new
mutation or close-command permission. No normal source-profile/runtime acceptance
is inferred from successful DDL/history execution.

Native PASS1/1,33016.9708ms,total33249.7916ms. Count/flag evidence:
`.local/period-closing168-migration-cli-ce0f29db-e062-41c4-8bf7-bd8f5cca739f/proof.json`.
Affected lint and whitespace checks pass. Application build inputs are unchanged.
The earlier baseline failures identified missing synthetic provider setup and the
prohibition on sharing closed application roles across independent test databases;
neither is accepted as candidate success. Final acceptance uses the established
provider setup and independent clusters.

This upgrades fresh synthetic baselines, not populated owner databases. Populated
closing/export/browser/recovery behavior remains evidenced by the separate held
assembly scenario. Complete retained component/history and size boundaries,
normal source/export/recovery/runtime registration, coordinated file-inclusive
recovery and final distributions remain open. Actual provider/operator setup,
off-laptop recovery, owner facts/access/iPhone checks remain separate launch gates.
No publishing, installation, real records, paid provisioning or spend.
