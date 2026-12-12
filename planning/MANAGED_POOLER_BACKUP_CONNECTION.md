# Managed session-pooler backup connection

Private continuation candidate, 2026-12-01. The separately published installer source fe400d01 remains unchanged while its hosted checks run.

The backup capture profile and pg_dump target parser formerly required a plain PostgreSQL role name. Supabase shared session pooling uses ROLE.PROJECT_REF as the transport username, while PostgreSQL session_user remains the actual role. Both parsers now share a narrow routing validator: an ordinary identifier remains valid; a qualified identifier is accepted only on an aws-INDEX-REGION.pooler.supabase.com hostname at session port5432, with a1–63-character role and20-character lowercase alphanumeric project reference. Arbitrary dotted names, lookalike domains, transaction port6543 and URL option overrides remain refused.

The credential is passed unchanged to pg_dump through its private environment. No SQL role name, privilege, snapshot-source binding, TLS certificate requirement, live reader-role guard, retention rule or production admission is changed. No migration is needed because this changes connection syntax only. The existing live reader still checks the actual session role and sole non-inherited/non-admin SET membership.

Validation:20 focused units and all11,753 units across761 files pass, complete TypeScript and affected ESLint pass. The first full run stopped one fixture on Windows symlink EPERM; the complete repeat with local symlink permission passes without changing the test. Three native synthetic PostgreSQL capture cases pass, including real snapshot-consistent age encryption and separate-cluster exact-value restoration. These do not prove a deployed Supabase backup-reader login, actual managed-provider dump or complete scheduled production backups. Actual provider verification remains required after the accepted installer and restricted backup identity have been provisioned.

Primary provider reference: https://supabase.com/docs/guides/database/connecting-to-postgres (shared session pooling and custom-role username). Changelog checked2026-12-01; no client/CLI dependency upgraded.

This candidate is not published or activated. No production database or real customer record was changed.
