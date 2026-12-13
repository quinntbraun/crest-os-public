# Held operational backup audit proposal

This implements the append-only `backup_runs` mirror required by DATABASE and
EXPORTS_AND_BACKUPS sections 5–6. It is not a registered migration or a production
backup publisher. Vault manifests remain authoritative. No production installation,
customer import, email, provider write or financial activation occurred.

The SQL starts from the exact registered 176 history and routine catalog. Its native
test first verifies the complete frozen schema and routine catalogs under the
schema migration lock. The SQL routine digest is deliberately computed with
`search_path=pg_catalog`: PostgreSQL's function-definition rendering changes with
the search path. A digest observed under another search path is not interchangeable.
No accepted migration or original catalog identity was regenerated.

The closed writer may insert approved columns only. Database time and login
attribution are server supplied. The reader cannot access business tables.
Uncertain outcomes can acquire new, linked observations; prior facts cannot change,
known results cannot be replaced and competing reconciliation branches are refused.
Update, delete and truncate are rejected even if privileges are accidentally added.
Successful observations require the snapshot, software, source and verification
identities plus a retained complete-marker reference. Such an observation by itself
does not prove a complete backup.

The genuine pinned Supabase CLI generated the private proposal origin. Adoption
must explicitly order the new migration after the accepted registry, record its
checksums, add complete source/export/restore coverage, verify permissions and
rollback, and pass exact-source acceptance. The proposal deliberately does not
change any of those existing version records.

Native qualification: 10 checks pass against disposable PostgreSQL 17, including
history/routine tampering, unsafe role collision, atomic rollback, real restricted
login and immutable reconciliation. All 2,100 existing routines and customer and
financial rows remain unchanged. This closes the schema proposal's focused checks,
not operational backup publication or deployment readiness.
