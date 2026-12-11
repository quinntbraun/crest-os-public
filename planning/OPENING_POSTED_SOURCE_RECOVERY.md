# Posted opening and statement source roundtrip

Implemented source 03ed86b642c16e175f27427c7faf8104ed479e5f.

Held `20270331180000_opening_posted_workspace_source.sql` adds a fixed v6
business dictionary and read-only snapshot page command. Its 187 sources preserve
the registered143 projection plus seven new retained tables and extensions to
seven existing tables. New sources retain opening approval material/decision,
posted cutover/components, external receivable identity, statement approvals and
ordinary/opening allocation children. Extensions retain typed opening origins,
fund ownership/refund evidence, supplier origins, journal/event links and draft
schema version. Operations and audits already belong to the complete business
projection, including retained reconciliation abandonment decisions.

The reader uses the existing export authority/context, business-scoped RLS,
repeatable-read read-only snapshot, fixed columns, exact text types, primary-key
paging and bounded responses. Legacy v1-v5 readers/projections are unchanged.
The seven new tables receive scoped export policies; existing tables receive
only the newly required projection grants. No browser or financial posting role
receives direct export authority.

The explicit held `captureCurrentBusinessRows144` selects profile
`crest.current-business-rows.v6`. Its formatter binding is reserved to candidate
144 only. CSV, workbook, neutral reimport and attachment inventory understand
that profile. This does not register schema144, change the production export-job
composition, open the report gate, or claim complete portable export/backup.

## Executed evidence

The native lifecycle fixture creates real synthetic customers, jobs, issued
invoices/collections, expenses, opening stock/consumption and consecutive
statement approvals. On that populated database it now additionally:

- Compares the v6 SQL dictionary to the 187-source application inventory and
  verifies the v5 dictionary remains the exact previous180-source projection.
- Checks every actual catalog column for all fourteen changed/new tables is
  represented, rather than inferring coverage from a hand-written manifest.
- Captures all187 sources through the scoped export role; all seven new sources
  are populated. Draft version2 and reconciliation retirement operations survive.
- Decodes every generated CSV back to the exact source rows; produces an actual
  workbook; imports the neutral SQL into a separate empty database and compares
  all187 source tables, values and dictionary entries.
- Refuses web-role invocation and invocation outside a read-only consistent
  snapshot; verifies exports do not change financial/operation counts.
- Encrypts a consistent whole-database dump, refuses wrong keys and corrupted
  ciphertext, decrypts exact bytes and restores into a separate cluster. Exact
  schema, row inventory and role definitions must match. The restored export
  reproduces every captured business source; the retained approval is current
  and an abandoned original remains retired.

Final native1/1 passes in `.local/opening-posted-source-restore-c/result.json` on
the above clean stable source with owned cleanup awaited. Actual Next/Node build
passes on the same source in `.local/opening-posted-source-build/result.json`.
Full types and affected lint passed; seven existing source/CSV/workbook/reimport/
attachment suites41 cases passed. The earlier source-only native pass is retained
in `.local/opening-posted-source/result.json`.

The initial independent restore correctly failed its strict schema-byte check:
PostgreSQL flattened a BETWEEN-derived conjunction and two row-equality-derived
policy conjunctions when parsing the dump. Private bounded DDL diagnostics located
the three differences. The held definitions now express the same predicates as
flat comparisons. No normalization exception, missing check, role relaxation or
weakened assertion was introduced. Earlier failing evidence remains in
`.local/opening-posted-source-restore` and `-b`; the final corrected run passed.

`tests/support/opening-posted-parts.mjs` records the exact35-part held chain for
restore provenance, in addition to the previous nine opening-detail proposal
parts. This is local synthetic rehearsal evidence, not off-host backup custody.

## Remaining adoption and release work

The instance noncredential source inventory/reader grants and export coverage
manifest still need these seven sources and fourteen-table column projection.
Exact next-version migration assembly, routine/schema catalog pins, compatibility
and recovery profiles, owner export-job/worker/verifier/delivery composition,
populated upgrade/rollback and source adoption must be completed coherently.
Production profile matching remains closed to144. Existing registered143 source
bytes/checksums and compatibility maximum remain unchanged. No owner installation,
source publication or real-data activation occurred.

Independent key custody/configuration/original-file recovery and off-laptop
restore acceptance remain separate launch gates. Remaining financial corrections,
opening UI, period close, operations/Calendar requirements and genuine desktop/
iPhone acceptance also remain; this source roundtrip does not complete V1.
