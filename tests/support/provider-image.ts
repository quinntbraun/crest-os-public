import { execFile } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);
const digest = /^supabase\/gotrue:v2\.197\.0@sha256:[0-9a-f]{64}$/;
const temporary =
  /timeout|timed out|temporary|reset by peer|unexpected eof|unavailable|too many requests|toomanyrequests|(?:^|\D)(?:429|50[0234])(?:\D|$)/i;

async function docker(args: string[]) {
  await run('docker', args, { timeout: 45000, maxBuffer: 1048576, windowsHide: true });
}

// The old fixture let docker run download the provider and execute its DDL in
// one step. Failures couldn't be distinguished safely. Only retry acquisition,
// never a database command or a container with an unknown exit status.
export async function prepareProviderImage(
  image: string,
  execute: typeof docker = docker,
  wait: (milliseconds: number) => Promise<void> = setTimeout,
) {
  if (!digest.test(image)) throw Error('SYNTHETIC_PROVIDER_PIN_REQUIRED');
  const inspect = () => execute(['image', 'inspect', '--format', '{{.Id}}', image]);
  try {
    await inspect();
    return;
  } catch {
    /* An empty runner normally has no image yet. */
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await execute(['pull', '--quiet', image]);
      await inspect();
      return;
    } catch (failure) {
      const errors = failure as { stderr?: unknown; killed?: unknown };
      if (!errors?.killed && !temporary.test(String(errors?.stderr ?? ''))) break;
      if (attempt < 3) await wait(1000 * attempt);
    }
  }
  throw Error('SYNTHETIC_PROVIDER_IMAGE_UNAVAILABLE');
}

export function providerMigrationFailure(failure: unknown) {
  const details = failure as { stderr?: unknown; stdout?: unknown; killed?: boolean; status?: number };
  if (details?.killed) return 'timed out';
  const text = (String(details?.stderr ?? '') + '\n' + String(details?.stdout ?? '')).toLowerCase();
  const category = [
    'permission denied',
    'must be owner',
    'does not exist',
    'connection refused',
    'connection reset',
    'timeout',
    'invalid',
    'not found',
    'no space left',
    'authentication failed',
    'too many clients',
    'deadlock detected',
    'already exists',
  ].find((s) => text.includes(s));
  // Never reveal the URL, Docker command, or underlying exception.
  if (category) return category;
  return details?.status === 125 ? 'docker startup' : 'unclassified';
}
