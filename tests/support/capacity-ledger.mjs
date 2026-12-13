import { growthOriginals, growthBatch } from './capacity-originals.mjs';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { rejectedFixtureStatement, volumeIdentity } from './capacity-bookings.mjs';

export async function capacityImage() {
  const width = 640,
    height = 800;
  const original = await sharp({ create: { width, height, channels: 3, background: '#fefefe' } })
      .composite([
        {
          input: Buffer.from(
            '<svg width="640" height="800"><path d="M40 92h560M40 640h560" stroke="black" stroke-width="4"/><path d="M40 140h190m220 0h150M40 188h110m340 0h110M400 700h200" stroke="gray" stroke-width="20"/></svg>',
          ),
        },
      ])
      .png()
      .toBuffer(),
    preview = await sharp(original).jpeg().toBuffer();
  const bytes = (value) => ({
    sha256: createHash('sha256').update(value).digest('hex'),
    byteSize: value.length,
  });
  const image = {
    status: 'PrivateValidatedCandidate',
    validationVersion: 'crest-image-v1-sharp-0.35.5',
    source: { ...bytes(original), detectedType: 'image/png', width, height },
    original: bytes(original),
    preview: { ...bytes(preview), contentType: 'image/jpeg', width, height },
  };
  return { image, original, preview };
}

async function configure(f, principal) {
  const { client, business, actor } = f;
  const existing = (
    await client.query(
      `SELECT c.channel_id AS channel,m.id AS mapping,c.effective_from::text AS day
  FROM crest.money_channel_versions c JOIN crest.account_mapping_versions m USING(business_id)
  WHERE c.business_id=$1 AND c.provider_namespace='capacity-bank' AND m.purpose='category_supplies'`,
      [business],
    )
  ).rows;
  if (existing.length) {
    assert.equal(existing.length, 1);
    return existing[0];
  }
  const day = (await client.query("SELECT (clock_timestamp() AT TIME ZONE 'UTC')::date::text AS day")).rows[0]
    .day;
  await client.query('BEGIN');
  try {
    await client.query(
      `INSERT INTO crest_private.finance_controls(business_id,recovery_authority_id,created_by,origin)
   SELECT $1,id,$2,'system' FROM crest_private.business_recovery_authorities WHERE business_id=$1`,
      [business, actor],
    );
    await client.query('SET LOCAL ROLE crest_finance_preview');
    async function save(name, ...parts) {
      const args = [...principal.auth(), randomUUID(), ...parts];
      const result = (
        await client.query(
          'SELECT crest_commands.' + name + '(' + args.map((_, i) => '$' + (i + 1)).join(',') + ') AS result',
          args,
        )
      ).rows[0].result;
      assert.equal(result.state, 'committed');
      return result.receipt;
    }
    const bank = randomUUID(),
      supplies = randomUUID(),
      channel = randomUUID();
    await save('save_finance_account', 1, bank, '0', {
      identity: {
        code: '1000',
        accountType: 'asset',
        normalSide: 'debit',
        controlKind: 'bank',
        reportRole: 'money',
      },
      name: 'Sample dedicated bank',
      active: true,
      reason: null,
    });
    await save('save_finance_account', 1, supplies, '0', {
      identity: {
        code: '5000',
        accountType: 'expense',
        normalSide: 'debit',
        controlKind: null,
        reportRole: 'expense',
      },
      name: 'Sample supplies',
      active: true,
      reason: null,
    });
    const mapping = await save(
      'approve_fixed_finance_mapping',
      'category_supplies',
      '0',
      supplies,
      day,
      'Sample category approval',
    );
    await save('save_money_channel', channel, '0', {
      identity: {
        accountId: bank,
        kind: 'bank',
        ownershipScope: 'dedicated_business',
        providerNamespace: 'capacity-bank',
        maskedSuffix: '1234',
      },
      label: 'Sample dedicated bank',
      effectiveFrom: day,
      ownershipEvidence: 'Verified synthetic ownership',
      openingState: 'verified_zero',
      openingOn: day,
      openingCents: '0',
      openingEvidence: 'Verified synthetic opening',
      active: true,
      reason: 'Capacity fixture setup',
    });
    await save('configure_fictional_invoice_setup', {
      kind: 'accounting_period',
      startsOn: day,
      reason: 'Fictional test accounting period',
    });
    await client.query('COMMIT');
    return { channel, mapping: mapping.id, day };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

export async function seedCapacityLedger(
  f,
  { lines, attachments, growth = false, onOriginal, onBatch = () => {} },
) {
  assert(Number.isInteger(lines) && lines >= 2 && lines % 2 === 0 && lines <= 1000000);
  assert(Number.isInteger(attachments) && attachments >= 0 && attachments <= lines / 2);
  if (growth) assert(lines >= growthOriginals.last * 2 && attachments === 10000);
  const { client, business } = f;
  let identity = await volumeIdentity(f),
    issued = Date.now();
  try {
    const { day, channel, mapping } = await configure(f, identity);
    const { image } = await capacityImage();
    await client.query(await readFile(new URL('../fixtures/capacity-expenses.sql', import.meta.url), 'utf8'));
    await client.query('SET statement_timeout=90000');
    const initial = (
      await client.query('SELECT count(*)::int n FROM crest.posted_expenses WHERE business_id=$1', [business])
    ).rows[0].n;
    assert(initial <= lines / 2);
    let interruptedBatches = 0;
    for (let start = initial; start < lines / 2; start += 50) {
      if (Date.now() - issued >= 600000) {
        identity.destroy();
        identity = await volumeIdentity(f);
        issued = Date.now();
      }
      const end = Math.min(start + 50, lines / 2);
      const images = growth ? await growthBatch(start + 1, end, image, onOriginal) : image;
      const batch = async () =>
        (
          await client.query(
            'SELECT pg_temp.capacity_expenses($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) AS n',
            [...identity.auth(), channel, mapping, day, start + 1, end, images, attachments],
          )
        ).rows[0].n;
      let written;
      try {
        written = await batch();
      } catch (error) {
        // Synthetic setup only. The whole statement was rejected and rolled back.
        // Never retry an uncertain commit, failed review, or a broken connection.
        if (!rejectedFixtureStatement(error)) throw error;
        const count = (
          await client.query('SELECT count(*)::int n FROM crest.posted_expenses WHERE business_id=$1', [
            business,
          ])
        ).rows[0].n;
        assert.equal(count, start);
        interruptedBatches++;
        identity.destroy();
        identity = await volumeIdentity(f);
        issued = Date.now();
        written = await batch();
      }
      assert.equal(written, end - start);
      await onBatch(end * 2);
    }
    await client.query(
      'ANALYZE crest.journal_entries; ANALYZE crest.journal_lines; ANALYZE crest.financial_events; ANALYZE crest.posted_expenses; ANALYZE crest.expense_revisions; ANALYZE crest.expense_receipt_revisions; ANALYZE crest.external_money_evidence',
    );
    const result = (
      await client.query(
        `SELECT count(*)::int lines,sum(debit_cents)=sum(credit_cents) AS balanced,
    (SELECT count(*)::int FROM crest.expense_receipt_revisions WHERE business_id=$1 AND revision=2) AS attachments
    FROM crest.journal_lines WHERE business_id=$1`,
        [business],
      )
    ).rows[0];
    const added = growth ? growthOriginals.last - growthOriginals.first + 1 : 0;
    assert.deepEqual(result, { lines, balanced: true, attachments: attachments + added });
    return { ...result, interruptedBatches };
  } finally {
    identity.destroy();
    await client.query('RESET statement_timeout');
  }
}
