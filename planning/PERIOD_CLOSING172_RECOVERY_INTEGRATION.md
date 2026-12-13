# Forward 172 recovery and export integration

The owner approved thirteen existing recovery/export/installer files. These
changes extend their existing checks to the complete exact 172 migration
history. They preserve historical branches and refuse altered predecessors
and unknown successors. The registered migration list and compatibility
manifest remain at 171; the 172 profile remains unregistered.

The new collector uses the existing 243-source inventory, relationship checks,
financial source/event checks, original-file inventory and full database
inventory. The backup reader retains its restricted login, membership, table,
sequence and security-definer execution checks. The operator command and CSV
formatter have an explicit 172 identity. The installer compiler retains the
same SQL program and controls, changing only the final expected migration
count and exact migration identity.

## Verification

* The directly affected recovery/export/installer unit group passes 113 tests.
* A focused regression verifies the complete 172 transfer-source history and
  exact tip, refusing a mismatched aggregate tip and an unknown successor.
* Genuine restricted-reader capture passes with posted synthetic closing
  history, all 243 sources, closing relationships, financial, original-file
  and database checks. Normal registered collection remains refused before
  adoption. Changed predecessor and future identities remain refused.
* The isolated adoption acceptance fixture passes its five existing scenarios:
  restricted-reader denials; real complete collection; all 247 export files,
  CSV values and neutral SQL reimport; actual database dump/restore with normal
  catalog comparison; and altered/future source refusal.
* Full TypeScript checking and affected-file lint pass. The final full unit
  suite passes all 11,836 tests with zero failures.

The adoption fixture replaces only the immutable registration flag in a local
test module. It uses real PostgreSQL, the real collector/formatter and actual
dump/restore tools. It does not mock database results or change the checked-in
release profile. It has a separate configuration so the ordinary unit command
does not acquire a Docker dependency. The initial configuration merged include
arrays and selected the full unit suite as well; that run is retained. The
corrected configuration explicitly replaces the include selection and the
targeted real acceptance case passes independently.

The fixture follows the installed Vitest 5.0.5 APIs and official documentation
for [separate configuration](https://vitest.dev/config/) and
[module factories](https://vitest.dev/guide/mocking/modules.html).

Two failed native attempts are retained. First, the seed helper's historical
mixed-owner-posting grant correctly failed exact routine identity. The new
test restores that specific temporary grant to its original denied state
before collection. Second, the transfer-source selector lacked the forward
tip in its exact identity comparison. The correction adds the exact verified
tip; no identity, financial or privilege assertion was removed.

The initial combined full run passed 11,822 tests and failed one historical
preview case. The owner separately approved a one-line correction in
`src/server/synthetic-current-finance.ts`: its supported historical previews
154–167 exclude the new forward closing feature. All fourteen historical
versions and the original failure pass in a 20-check focused run, followed by
the complete passing unit rerun. Every original source-identity check remains.

## Remaining gates

Registration, coverage/compatibility records, normal application startup,
normal business-export delivery, installer/rollback acceptance for 172,
actual 172 application/worker recovery and hosted release acceptance remain.
Neither this integration nor a component restore proves complete scheduled
backups or an independent-host recovery drill. Production installation,
customer import, financial activation and paid services remain separate.
