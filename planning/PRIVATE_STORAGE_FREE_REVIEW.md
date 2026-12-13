# Private storage free-plan review — 2026-12-03

Research only; no provider, credential, bucket, billing or canonical architecture change.

Supabase documents that its Free plan is not charged, with service restrictions possible above quotas. Its current storage allowance is1GB. This is a possible cost constraint, not capacity or reliability acceptance for Crest. Sources: [cost controls](https://supabase.com/docs/guides/platform/cost-control), [storage quota](https://supabase.com/docs/guides/platform/manage-your-usage/storage-size), [quota restrictions](https://supabase.com/docs/guides/platform/billing-faq#what-will-happen-when-i-exceed-the-free-plan-quota).

The existing conditional-write investigation and operator probe in EXPORT_STORAGE_CONDITION_PROBE.md remain the first reuse choice. Do not repeat that implementation. A hosted deployment must pass the real probe; an upstream fix or S3 compatibility label does not establish live behavior.

There are additional qualification boundaries. Supabase's S3 compatibility table marks Content-MD5 unsupported and does not expose S3 versioning semantics. Crest's recovery-object destination currently supplies ContentMD5 as well as conditional creation and independent SHA-256 readback. Its generated S3 access keys also bypass RLS across all buckets; scoped session-token/RLS authentication is a separate option that requires lifecycle and role tests. Sources: [S3 compatibility](https://supabase.com/docs/guides/storage/s3/compatibility), [authentication](https://supabase.com/docs/guides/storage/s3/authentication). These observations do not establish that an adapted integration is impossible; they establish that substituting credentials/endpoint alone is unverified.

Before any provider amendment, preserve conditional creation, unchanged original bytes, restricted reader/writer roles, current-session authorization, original/export retrieval, actual object restoration and independent B2 recovery. Measure retained originals, export working space, egress and failure behavior against capacity. Do not remove a checksum condition or use an unrestricted master key to make a probe pass. ARCHITECTURE.md requires an explicit ADR for a provider/storage-guarantee change.

The Supabase changelog index was checked; no SDK, CLI or dependency update was made. This review does not resolve the unactivated R2/no-overage conflict, or authorize paid services. Stop this search here until the existing probe can be exercised with separately scoped synthetic provider access; continue independent release and workflow work.
