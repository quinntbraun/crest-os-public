# Cloud account setup — 2026-11-30

Owner confirmed Render **Quinn's workspace** and Supabase **Crest Detailing** organization explicitly in this chat. Both connected service APIs are working. Reuse these choices; do not ask the owner to sign in again or choose the same account again. Request-scoped Render workspace selection is used; its session-global fallback remains unset.

## Provisioned

Supabase organization lookup reports Free. Its project-specific cost quote was monthly amount0; quoted cost was communicated before creation. Created project **crest-os** in `us-east-2`. A separate `get_project` confirms `ACTIVE_HEALTHY`, PostgreSQL engine17, version17.12.0.002, GA. Application/public table listing and migration listing are empty. Initial security, performance and health checks all report complete, with no issues; this checks an empty provider project, not Crest application security or reliability. No customer records, application migration, role/bootstrap or owner-auth configuration has been loaded.

The deployment identifiers are retained only in the ignored local `.local/hosting-setup-status.json`, not in this public-facing documentation. No passwords, keys or connection credentials have been retrieved or placed in chat or source control.

Render's confirmed workspace service list is empty. No paid web/worker/cron service, domain, subscription or database upgrade was created. New recurring provisioned cost is quoted0; Free-tier quotas, pausing and independent recovery still apply. Existing section9 architecture budget and no-automatic-upgrade policy remain in force.

## Verified release mismatch

Live GitHub branch lookup identifies `quinntbraun/crest-os-public` main at `d4adeb789a7a0aaaa5849e65c3821dff71e0bced`, tree `bb134a0d2849df24c8fe2aa3c612f05126f1ceb5`, November5. Its fetched `release/compatibility.json` has schema maximum53 and productionActivation blocked. Current local candidate at2e7574fd has schema maximum167 and productionActivation blocked. The existing remote is accessible, but main is not the current accepted deployment source. Do not point an automatic production deployment at that older main or remove the activation guard to obtain a green service.

## Next delivery work

Publish a coherent current candidate through the existing strict source-publication process, resolve its normal release/accounting/worker/recovery acceptance and obtain an exact accepted deployment source. Then prepare the Render application configuration with the existing HTTPS ingress/private profile and capability dependencies. Any paid provisioning requires its concrete reviewed cost/configuration; do not reinterpret the budget ceiling as a purchase instruction. Actual database bootstrap/migrations/roles, private owner Auth/MFA, original storage/document host, independent encrypted backups/restore and phone booking acceptance remain required. An empty healthy cloud database is not a live usable Crest OS app.

Provider documentation consulted: <https://render.com/docs/mcp-server.md>, <https://render.com/docs/compute-plans.md> and <https://supabase.com/changelog.md>. Current compute nomenclature uses0.5c-512mb for the former Starter class where the chosen interface accepts it; this is not measured capacity acceptance or permission to change the established architecture. No provider client dependency or application source changed in this account-setup step.
