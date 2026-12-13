import { open, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { verifyPortableVolumes } from '../src/tooling/verify-portable-volumes.ts';

const usage =
  'npm run verify:volumes -- <records folder> <manifest SHA-256> [--originals <folder>] [--sql <new .sql file>]';
async function verify(argv) {
  const [records, manifestSha256, ...flags] = argv,
    options = { records, manifestSha256 };
  if (!records || !/^[0-9a-f]{64}$/.test(manifestSha256) || flags.length % 2) throw Error('arguments');
  let target;
  for (let i = 0; i < flags.length; i += 2) {
    const path = flags[i + 1];
    if (flags[i] === '--originals' && path && !options.originals) options.originals = path;
    else if (flags[i] === '--sql' && /\.sql$/.test(path) && !target) target = resolve(path);
    else throw Error('arguments');
  }
  const cancellation = new AbortController();
  const stop = () => cancellation.abort();
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  let output,
    complete = false;
  try {
    if (target) {
      output = await open(target, 'wx', 0o600);
      options.sql = async (text) => {
        cancellation.signal.throwIfAborted();
        await output.writeFile(text, 'utf8');
      };
    }
    const result = await verifyPortableVolumes(options, cancellation.signal);
    if (output) await output.sync();
    complete = true;
    return result;
  } finally {
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
    if (output) {
      await output.close();
      if (!complete) await unlink(target);
    }
  }
}
try {
  console.log(JSON.stringify(await verify(process.argv.slice(2))));
} catch (error) {
  console.error(
    error?.message === 'arguments'
      ? usage
      : error?.code === 'EEXIST'
        ? 'Choose a new file for the neutral SQL. No existing file was replaced.'
        : 'Verification failed. Check the manifest SHA-256, available space and the complete set of files from one export.',
  );
  process.exitCode = 1;
}
