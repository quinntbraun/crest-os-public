import { createDeviceMaintenance } from '../src/security/provider-cleanup-maintenance.ts';

// Run only in the isolated maintenance process. URLs and account identity
// arrive from the protected service environment. Never include IDs in logs.
try {
  if (process.argv.length !== 2) throw Error();
  const {
    CREST_ENV: environment,
    CREST_DEVICE_INVENTORY_URL: inventoryUrl,
    CREST_DEVICE_EXECUTION_URL: executionUrl,
    CREST_DEVICE_ACTOR: actorId,
    CREST_DEVICE_ISSUER: issuer,
  } = process.env;
  const run = createDeviceMaintenance({ environment, inventoryUrl, executionUrl, actorId, issuer });
  const result = await run(AbortSignal.timeout(50000));
  process.stdout.write(JSON.stringify(result) + '\n');
  if (result.unknown || result.notStarted) process.exitCode = 1;
} catch {
  process.stderr.write('Device sign-out needs maintenance review.\n');
  process.exitCode = 1;
}
