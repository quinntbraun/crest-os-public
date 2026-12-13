// The existing staged-candidate executables keep their fail-closed behavior.
// This command is only for the separate pinned Linux recovery service.
import { setTimeout as pause } from 'node:timers/promises';
import { nextRecoveryBackupSlot } from '../src/tooling/recovery-protection-policy.ts';
import { recoveryOperation, OperationalRecoveryError } from '../src/tooling/recovery-operation.ts';
import { watchRecovery, extendRecoveryRetention } from '../src/tooling/recovery-independent-watch.ts';

const controller = new AbortController(),
  stop = () => controller.abort();
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
const { signal } = controller;
const args = process.argv.slice(2);
function emit(value) {
  process.stdout.write(JSON.stringify(value) + '\n');
}
function failure(error) {
  const phase = error instanceof OperationalRecoveryError ? error.stage : 'review';
  process.stderr.write('OPERATIONAL_RECOVERY_REVIEW_REQUIRED ' + phase + '\n');
}
try {
  const [action, file] = args;
  if (
    !file ||
    process.platform !== 'linux' ||
    process.versions.node !== '24.22.0' ||
    args.length !== (action === 'reconcile' ? 3 : 2)
  )
    throw Error();
  if (action === 'service' || action === 'watch') {
    while (!signal.aborted) {
      const start = Date.now();
      try {
        if (action === 'service') emit(await recoveryOperation(['slot', file], signal));
        else emit(await watchRecovery(file, AbortSignal.any([signal, AbortSignal.timeout(8 * 60000)])));
      } catch (error) {
        failure(error);
      }
      const next =
        action === 'service'
          ? Date.parse(nextRecoveryBackupSlot(new Date(start).toISOString()))
          : start + 300000;
      if (!signal.aborted) await pause(Math.max(1000, next - Date.now()), undefined, { signal });
    }
  } else if (action === 'observe') emit(await watchRecovery(file, signal));
  else if (action === 'extend') emit(await extendRecoveryRetention(file, signal));
  else emit(await recoveryOperation(args, signal));
} catch (error) {
  if (!signal.aborted) {
    failure(error);
    process.exitCode = 1;
  } else process.exitCode = 130;
} finally {
  process.removeListener('SIGINT', stop);
  process.removeListener('SIGTERM', stop);
}
