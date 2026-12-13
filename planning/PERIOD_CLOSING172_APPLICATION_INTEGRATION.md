# Normal closing integration, forward candidate 172

The registered release remains schema 171. Candidate 172 is not registered or
activated by these changes. Its exact migration and registry identities remain
in `current-period-closing172-identity.ts`, with `registered: false`.

The explicit `periodClosing` finance feature reuses the existing review, save,
lookup and retirement handlers, error handling and negotiated client protocol.
Production selection requires the exact registered 172 build, owner-workspace
support, close-work review, period controls and external matching. Existing
database command-capability checks still govern individual requests. The
development-only closing switch remains forbidden in production.

Schema catalog normalization recognizes the exact forward history and reads
one additional row to refuse unknown successors. This does not admit a backup,
installer, export profile or production release on its own.

Historical fixtures previously selected every current feature. Appending a new
feature exposed that coupling. Unit scenarios use the frozen 61-feature
selection. Genuine historical Auth scenarios additionally select only features
adopted by their intended schema (144, 150 or 153). This also fixes their earlier
selection of later owner-accounting modes. Assertions, MFA, HTTPS, SQL roles and
financial command bodies remain unchanged. The optional diagnostic callback
type now excludes an explicitly undefined callback when present.

## Evidence and remaining gates

The affected 253-test unit group, full TypeScript check and affected-file lint
pass locally. The isolated adopted-build unit fixture exercises ten normal HTTP
cases and does not change the real unregistered profile. The actual forward
migration's two native permission/workflow cases and its catalog observation
pass in separate synthetic databases.

The forward actual-restore rehearsal passes: all 243 declared sources, complete
migration history, all database-table rows, routine protections and schema
protections survive, and restored close/reopen/relock/retirement workflows pass.
Its altered-definition refusals and unrelated-grant comparisons remain active.
This uses isolated databases on the same local Docker host; independent-host
restore and normal registered recovery remain separate gates.

All eight genuine historical Auth/browser checks pass together (353.966s),
including actual phone/desktop components, original-save recovery, guarded
downloads and revoked-session denial. The catalog binding also passes against
a fresh real database upgrade. Failed attempts are retained privately, including
restricted Docker access, unsupported historical feature selection and an
unconfigured local browser. The supported browser override uses installed
Chrome with a disposable test profile; it does not access an owner's session.

Normal release registration still requires the complete source/export/recovery
and installer integration, actual application/worker recovery, server startup
and browser acceptance, and applicable full release checks. This candidate
does not install production, import real customers, enable accounting, provide
complete backups or authorize paid services.
