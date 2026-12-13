import assert from 'node:assert/strict';
import { volumeSourceProfile } from '../../src/tooling/volume-history.ts';
import { volumeIdentity } from './capacity-bookings.mjs';

export async function assertMobileEdition(fixture) {
  const { rows } = await fixture.client.query(
    'SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version',
  );
  // The same scale checks follow the registered source through each supported upgrade.
  const edition = volumeSourceProfile(rows);
  assert(
    edition?.registered && edition.sourceSchemaVersion >= 178 && edition.sourceSchemaVersion === rows.length,
    'Install a registered operational workspace before measuring capacity.',
  );
  return edition;
}

export async function verifyExpenseRegister(fixture) {
  const identity = await volumeIdentity(fixture);
  const { client, business } = fixture;
  try {
    const ledger = (
      await client.query('SELECT count(*)::int n FROM crest.expense_revisions WHERE business_id=$1', [
        business,
      ])
    ).rows[0].n;
    assert(ledger > 1000);
    const command =
      'SELECT crest_commands.read_expense_register($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) AS result';
    await client.query('BEGIN;SET LOCAL ROLE crest_web');
    const page = async (...args) =>
      (await client.query(command, [...identity.auth().slice(0, 8), ...args])).rows[0].result;
    const first = await page('', null, null, null, null, null);
    assert.equal(first.rows.length, 25);
    assert.equal(first.posted.length, 25);
    assert.equal(first.hasMore, true);
    assert.equal(first.revisionCount, null);
    const last = first.rows.at(-1);
    const second = await page('', last.payload.paidOn, last.expenseId, null, null, null);
    assert(second.rows.every((r) => r.expenseId < last.expenseId));
    const target = second.rows[0];
    const single = await page('', null, null, target.expenseId, null, null);
    assert.deepEqual(single.rows, [target]);
    const search = await page('Sample supplies ' + ledger, null, null, null, null, null);
    assert.equal(search.rows.length, 1);
    const handoff = await page('', null, null, null, last.payload.paidOn, last.payload.paidOn);
    assert.equal(handoff.revisionCount, String(ledger));
    assert.equal(handoff.rows.length, 400);
    assert.equal(handoff.hasMore, true);
    await assert.rejects(
      page('x', null, target.expenseId, null, null, null),
      /EXPENSE_REGISTER_INPUT_REQUIRED/,
    );
    await client.query('ROLLBACK');
    await client.query('BEGIN;SET LOCAL ROLE crest_web');
    await assert.rejects(client.query('SELECT * FROM crest.posted_expenses LIMIT 1'), { code: '42501' });
    await client.query('ROLLBACK');
  } finally {
    await client.query('ROLLBACK;RESET ROLE');
    identity.destroy();
  }
}

export async function verifyIndexedMoneyAtCapacity(f) {
  const principal = await volumeIdentity(f);
  const { client, business } = f;
  const { randomUUID } = await import('node:crypto');
  const { channel, day, records, original } = (
    await client.query(
      `
    SELECT c.channel_id channel,c.effective_from::text AS day,
      (SELECT count(*)::int FROM crest.external_money_evidence WHERE business_id=c.business_id) records,
      (SELECT id FROM crest.external_money_evidence WHERE business_id=c.business_id AND external_id='CAP-1') original
    FROM crest.money_channel_versions c WHERE c.business_id=$1 AND c.provider_namespace='capacity-bank'`,
      [business],
    )
  ).rows[0];
  assert(original);
  const invoke = async (name, args) =>
    (
      await client.query(
        'SELECT crest_commands.' + name + '(' + args.map((_, i) => '$' + (i + 1)).join(',') + ') AS result',
        args,
      )
    ).rows[0].result;
  await client.query('BEGIN;SET LOCAL ROLE crest_finance_preview');
  try {
    const suspense = randomUUID();
    const purpose = 'suspense_outflow';
    const account = await invoke('save_finance_account', [
      ...principal.auth(),
      randomUUID(),
      1,
      suspense,
      '0',
      {
        identity: {
          code: '1190',
          accountType: 'asset',
          normalSide: 'debit',
          controlKind: purpose,
          reportRole: purpose,
        },
        name: 'Synthetic unidentified expense',
        active: true,
        reason: null,
      },
    ]);
    assert.equal(account.state, 'committed');
    const mapping = await invoke('approve_fixed_finance_mapping', [
      ...principal.auth(),
      randomUUID(),
      purpose,
      '0',
      suspense,
      day,
      'Synthetic capacity check',
    ]);
    assert.equal(mapping.state, 'committed');
    const params = [...principal.auth(), 'outflow', channel, day];
    const t = performance.now();
    const source = await invoke('read_fictional_unclassified_money_context', params);
    assert.equal(source.identityCheck, 'unique_economic_key.v1');
    assert(JSON.stringify(source).length < 16000);
    const available = (envelope, reference) =>
      invoke('unclassified_identity_available', [
        ...params,
        source.sourceSha256,
        envelope,
        'ledger',
        reference,
      ]);
    assert.equal(await available(randomUUID(), 'CAP-1'), false);
    assert.equal(await available(original, 'CAP-new'), false);
    assert.equal(await available(randomUUID(), 'CAP-new'), true);
    return {
      records,
      bytes: Buffer.byteLength(JSON.stringify(source)),
      ms: Math.ceil(performance.now() - t),
    };
  } finally {
    await client.query('ROLLBACK');
    principal.destroy();
  }
}
