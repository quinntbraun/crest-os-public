# Private runtime profile staging

Render supports runtime secret files at /etc/secrets/<filename>. Crest's unchanged production readers require owner-only files belonging to the runtime user. A small new staging adapter bridges those contracts: read one operator-selected provider file through the existing bounded, no-symlink, same-inode reader; create a unique private temporary directory; write an exclusive 0600 profile; fsync and read it back through the unchanged private reader; keep it until the caller settles; remove only the owned file and directory. Provider file bytes, ownership and permissions are never changed. Errors omit private data and paths.

The input-only provider read intentionally allows readable provider ownership/modes. The destination retains all existing private-file requirements. The adapter does not parse or authorize a profile, grant a capability, create an environment variable, spawn a subprocess, rewrite credential/file references, activate a blocked release or issue provider requests. Existing parsers, origin/TLS, owner authentication, selected capabilities and release admission remain authoritative. A caller must await its runtime lifecycle and separately provide any referenced private certificate/configuration files; staging one profile does not establish complete backup configuration custody.

Six Linux cases pass in 132.515622 milliseconds with zero failures/cancellations/skips. They cover private permissions/readback, cleanup on runtime failure, genuine root-owned readable input, pre-cancellation, unsafe/malformed input and isolated parallel lifecycles. Focused lint and strict helper type checking pass. Tests run as nonroot with network disabled, read-only source/root and private temporary storage. Inputs are fictional, with /etc/hostname used solely as a harmless root-owned mount. No real account credential or customer data is read.

This additive helper is held outside the release candidate. It has not been connected to a Render startup entry, production profiles or a live service. Remaining integration should add a narrow compiled entry through scripts/build-server.mjs and keep release refusal before opening provider secrets; the existing Dockerfile already carries compiled server entries. Existing source edits require the project's specific authorization. Do not change the active candidate while its exact-source checks run. Actual Render mount permissions, trusted ingress peers, private secret delivery, hosted startup/shutdown and recovery must still be verified.

Provider references checked December 2, 2026:

- https://render.com/docs/configure-environment-variables#secret-files
- https://render.com/docs/blueprint-spec#prompting-for-secret-values
- https://render.com/docs/one-off-jobs

One-off jobs inherit their base service's environment and cannot access its disk. Do not put backup/import credentials into the web service to make a one-off job work. The current connector lacks the complete image/secret-file/job configuration required for this deployment; use an appropriately scoped supported provider interface when actual setup is ready. No service, subscription, disk or paid resource was created by this preparation.
