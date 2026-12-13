import { buildHandoff } from '../src/tooling/handoff/build.ts';
import { verifyHandoff } from '../src/tooling/handoff/files.ts';

const usage = [
  'npm run reports:handoff -- build <records> <manifest SHA-256> <new folder> <from> <through> <as-of> (--originals <folder> | --records-only)',
  'npm run reports:handoff -- verify <folder> <handoff SHA-256>',
  'Use calendar dates in YYYY-MM-DD form and an encrypted private destination.',
].join('\n');
async function run(args, signal) {
  const [mode, source, pin, output, from, through, asOf, choice, originals] = args;
  if (!source || !/^[0-9a-f]{64}$/.test(pin ?? '')) throw Error('arguments');
  if (mode === 'verify' && args.length === 3) return verifyHandoff(source, pin, signal);
  if (
    mode !== 'build' ||
    !output ||
    !(
      (choice === '--records-only' && args.length === 8) ||
      (choice === '--originals' && args.length === 9 && originals)
    )
  )
    throw Error('arguments');
  return buildHandoff(
    {
      records: source,
      manifestSha256: pin,
      output,
      dates: { from, through, asOf },
      evidence: originals ? { originals } : { recordsOnly: true },
    },
    signal,
  );
}
const controller = new AbortController();
for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => controller.abort());
try {
  const result = await run(process.argv.slice(2), controller.signal);
  console.log(JSON.stringify(result));
} catch (error) {
  process.exitCode = 1;
  if (error?.message === 'arguments' || error?.message === 'HANDOFF_DATES_REQUIRED') console.error(usage);
  else if (error?.code === 'EEXIST')
    console.error('Choose a new private directory. Existing files are never replaced.');
  else
    console.error(
      'Handoff verification failed. Check the manifest fingerprint, matching records, original batches, storage space and financial controls. Do not use a partial folder.',
    );
}
