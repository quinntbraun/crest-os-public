# Populated143 upgrade and prior-point recovery

Executed source f95081cefbe83387fbfe8a4c6c7ce771bb7d7925. Final native1/1 in
`.local/opening-posted144-upgrade-d/result.json` passed on clean stable source,
with owned cleanup awaited. This adds acceptance evidence; application/SQL bytes
are unchanged from the previously built owner-export package.

The dedicated fixture starts with actual registered143 and creates its data
through the existing restricted commands: retained customer/vehicle/quote/job,
completed work, issued invoice25000, actual partial payment10000, bank movement,
staged statement and saved nonempty schema1 match draft. It also runs a real143
owner export through encrypted loopback SDK custody to Ready before any upgrade.

Before migration it records all180 old business-source projections, the full
database row inventory, the original export request result/download catalogue and
encrypted object hashes. It then executes the complete candidate SQL followed by
an intentional exception in the same transaction. Failure leaves the entire row
inventory and old source projection identical, with no opening_cutovers table.
This is an atomic DDL failure rehearsal, not migration-coordinator failure-ledger
recovery or a forced retry of a quarantined deployment.

An encrypted consistent143 dump is restored into a separate cluster with exact
schema, rows and roles. While that prior point exists, the primary populated143
database upgrades through the real migration coordinator to144. Acceptance checks:

- All180 earlier source projections remain exactly equal after upgrade.
- The issued original25000 and outstanding15000 remain unchanged. Each read's
  newly generated observedAt is validated as fresh and excluded only from the
  comparison of retained facts. Stored source timestamps are still compared.
- The old match draft gets schema_version1; the old invoice receivable retains
  its invoice origin and has NULL opening_origin_id.
- The original v9 export request replays the same retained result. Its Ready143
  download catalogue is identical and a selected part is decrypted/read/hash
  checked under fresh SQL authority. All original ciphertext hashes are unchanged.
- The independently restored143 point reproduces all180 old projections, the
  same invoice/outstanding facts and the earlier export catalogue. Its migration
  count remains143 and no144 opening table exists.

The first fixture attempts were refused for an incorrectly classified bank
account, JSON arrays bound as PostgreSQL arrays, and an assertion comparing two
fresh observation timestamps as though they were retained data. The fixture was
corrected; application business rules and recovery comparisons were not relaxed.
Earlier evidence remains in `.local/opening-posted144-upgrade`, `-b`, and `-c`.

## Release rollback boundary

A prior-point restore is a recovery option while writes are quiescent and every
required database, original-file, configuration, image and key component is held
and verified. Recovery runs in isolation before any reopening, with the existing
authority/session/provider invalidation procedure. The restored point is checked
against its own exact release and schema identity. This rehearsal leaves
productionReopenAccepted and completeBackup false.

After new144 writes, restoring143 would discard those later operations. Preserve
the current database and original files, retain the earlier point, identify the
post-cutover operations and follow the documented recovery/correction workflow
before deciding which state can reopen. No automatic downgrade or deletion of
posted144 history is introduced. The isolated fixture is not an owner's off-host
restore drill, a service/image rollback or approval to reopen production.

## Registration prerequisites still open

The complete owner/private raw source packages preserve the new records, but the
separate finance-only export selector and server composition still recognize only
the older posting vocabulary. `financePostingSchema(144)` deliberately remains
144 and `postedFinanceProfileForSchema(144)` refuses it. Mapping144 to109 just to
pass the old checks would misrepresent the changed P27/opening origins and draft
schema2. Complete a compatible versioned finance-only export/verification path
and server selection, then register source/coverage/compatibility and recovery
profiles coherently. Keep older143 exports and interpretations exact.

Root remains registered143, candidate registration is false, production gates
remain closed and the owner installation is unchanged. No source publication,
real business data, spending, hosting/provider activation or physical-device
acceptance occurred. Remaining full V1 workflow and activation requirements stand.
