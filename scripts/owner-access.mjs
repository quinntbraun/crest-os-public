import { randomUUID } from 'node:crypto';
import { stdin, stdout } from 'node:process';
import pg from 'pg';
import { readHostedMigrationTarget } from '../src/tooling/hosted-migration-target.ts';
import { operateOwnerAccess } from '../src/tooling/owner-lifecycle.ts';
import { checkOwnerAccess as check } from '../src/tooling/owner-provider.ts';
import { uuid } from '../src/security/provider-evidence.ts';

// Owner-attended, private terminal only. Refuse shell arguments, pipe I/O,
// control sequences, pasted multi-line instructions and captured transcripts.
async function prompt(question, signal = AbortSignal.timeout(120000)) {
  check(stdin.isTTY && stdout.isTTY && !signal.aborted);
  stdout.write(question + ' (hidden) ');
  stdin.setEncoding('utf8');
  stdin.setRawMode(true);
  try {
    return await new Promise((resolve, reject) => {
      let value = '';
      const finish = (ok) => {
        stdin.pause();
        stdin.off('data', key);
        signal.removeEventListener('abort', abort);
        if (ok && value.length) resolve(value);
        else reject(Error());
      };
      const abort = () => finish(false);
      function key(data) {
        if (data === '\r' || data === '\n' || data === '\r\n') return finish(true);
        if (data === '\b' || data === '\x7f') {
          value = Array.from(value).slice(0, -1).join('');
          return;
        }
        if (/\p{Cc}/u.test(data) || value.length + data.length > 4096) return finish(false);
        value += data;
      }
      signal.addEventListener('abort', abort, { once: true });
      stdin.on('data', key);
      stdin.resume();
    });
  } finally {
    stdin.setRawMode(false);
    stdout.write('\n');
  }
}
async function enter(seed, signal) {
  check(/^[A-Z2-7]{16,128}={0,6}$/.test(seed));
  stdout.write('\x1b[?1049h\x1b[2J\x1b[H');
  try {
    stdout.write(
      'Add this setup key in the owner’s authenticator on the trusted device.\nKeep the key private. Do not photograph or share it.\n\n' +
        seed +
        '\n\n',
    );
    return await prompt('Enter the current six digits', signal);
  } finally {
    stdout.write('\x1b[2J\x1b[H\x1b[?1049l');
  }
}
async function instructions(action, env) {
  if (action === 'inspect') return { action };
  const first =
    action === 'enroll' && !env.CREST_OWNER_REFERENCE && !env.CREST_OWNER_ACTOR && !env.CREST_OWNER_BUSINESS;
  const link =
    action === 'link' || first ? null : { actor: env.CREST_OWNER_ACTOR, business: env.CREST_OWNER_BUSINESS };
  if (link) check(uuid.test(link.actor) && uuid.test(link.business));
  if (action === 'suspend') return { action, link, reference: randomUUID() };
  const reference = link ? env.CREST_OWNER_REFERENCE : null;
  if (link) check(uuid.test(reference));
  const email = await prompt('Verified owner email');
  if (action === 'request') return { action, email, link, reference };
  const password = await prompt(action === 'reset' ? 'New owner password' : 'Owner password');
  if (action === 'enroll') return { action, link, reference, credentials: { email, password }, enter };
  const factorId = env.CREST_OWNER_FACTOR;
  check(uuid.test(factorId));
  const credentials = { email, password, factorId };
  if (action === 'reset') {
    check(password === (await prompt('Repeat the new owner password')));
    credentials.emailCode = await prompt('Code from the recovery email');
  }
  credentials.code = await prompt('Fresh code from the enrolled authenticator');
  if (action === 'link')
    return {
      action,
      credentials,
      owner: env.CREST_OWNER_LABEL,
      legalName: env.CREST_OWNER_LEGAL_NAME,
      timezone: env.CREST_OWNER_TIMEZONE,
    };
  return { action, link, reference, credentials };
}

const actions = {
  inspect: 'Check the owner link and current hold, if any.',
  enroll: 'Add a first authenticator to the preverified identity.',
  link: 'Create one owner and a new business in setup. No financial activation.',
  suspend: 'Suspend the business and sign out all devices. Verify the owner independently before proceeding.',
  request: 'Request an email code. Use only a recovered, verified owner mailbox.',
  reset: 'Change the password with email and authenticator proof. Access will remain suspended.',
  restore: 'Sign out all provider sessions and end this hold. Confirm the incident is resolved first.',
};
let db;
try {
  const action = process.argv[2],
    env = process.env;
  check(
    process.argv.length === 3 &&
      Object.hasOwn(actions, action) &&
      stdin.isTTY &&
      stdout.isTTY &&
      env.CREST_ENV === 'production' &&
      env.NODE_TLS_REJECT_UNAUTHORIZED !== '0',
  );
  const projectId = env.CREST_OWNER_PROJECT,
    subject = env.CREST_OWNER_SUBJECT;
  check(/^[a-z]{20}$/.test(projectId) && uuid.test(subject));
  const issuer = 'https://' + projectId + '.supabase.co/auth/v1';
  const provider = { issuer, publicKey: env.CREST_OWNER_PUBLIC_KEY, environment: 'production' };
  stdout.write(
    'Crest OS private access control\n' +
      actions[action] +
      '\nProject ' +
      projectId +
      '\nSubject ' +
      subject +
      '\n',
  );
  const approval = action + ' ' + projectId;
  check((await prompt('On a verified private terminal, type “' + approval + '” to proceed')) === approval);
  const host = env.CREST_OWNER_DB_HOST || 'db.' + projectId + '.supabase.co',
    direct = host === 'db.' + projectId + '.supabase.co';
  const target = readHostedMigrationTarget(
    {
      schemaVersion: 1,
      projectId,
      mode: direct ? 'direct' : 'session',
      host,
      port: 5432,
      database: 'postgres',
      username: direct ? 'postgres' : 'postgres.' + projectId,
      password: await prompt('Temporary installation or incident administrator password'),
    },
    { projectId, region: 'us-east-2' },
  );
  const command = await instructions(action, env);
  db = new pg.Client({ ...target.forMigrationTools(), application_name: 'crest_private_owner_access' });
  db.on('error', () => {
    process.exitCode = 1;
  });
  await db.connect();
  const result = await operateOwnerAccess(db, { subject, provider }, command);
  stdout.write(JSON.stringify(result) + '\n');
} catch {
  process.stderr.write('Owner access needs private review. Inspect the current state before retrying.\n');
  process.exitCode = 1;
} finally {
  await db?.end().catch(() => {
    process.exitCode = 1;
  });
}
