import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { stageOwnerOperations177 } from '../../scripts/assemble-owner-operations177.mjs';
import { reviewedTimeZones } from '../../scripts/reviewed-time-zones178.mjs';
import { identityReview178, indexedEvidence } from '../../scripts/indexed-evidence178.mjs';
import { reviewUnclassifiedMoney } from '../../src/bookkeeping/unclassified-money-source.ts';
import { saveUnclassifiedInflow } from '../../src/bookkeeping/unclassified-inflow-command.ts';
import { verifyOwnerSource177 } from '../support/owner-source177.mjs';
import { exerciseUnclassifiedInflowReturn } from './unclassified-inflow-return.test.mjs';

async function timeGrammar(admin, customer) {
  const decisions = [];
  for (const [timezone, start, offset, accepted] of [
    ['UTC', 14, 0, true],
    ['America/Indiana/Indianapolis', 9, -300, true],
    ['America/Indianapolis', 9, -300, true],
    ['America/New_York', 9, -300, true],
    ['Europe/London', 14, 0, true],
    ['America/Indiana/Indianapolis', 10, -240, false],
    ['Not/AZone', 14, 0, false],
    ['utc', 14, 0, false],
    ['UTC-0', 14, 0, false],
  ]) {
    const time = (n) => '2026-01-13T' + String(n).padStart(2, '0') + ':00:00.000000';
    const body = {
      customer_id: customer,
      lead_id: null,
      label: 'Sample visit',
      state: 'proposed',
      start_at: time(14) + 'Z',
      end_at: time(15) + 'Z',
      timezone,
      local_start: time(start),
      local_end: time(start + 1),
      start_offset_minutes: offset,
      end_offset_minutes: offset,
      notes: null,
      reason: null,
    };
    const result = (
      await admin.query('SELECT crest_private.valid_appointment_hold_payload($1) AS accepted', [body])
    ).rows[0].accepted;
    assert.equal(result, accepted, timezone);
    decisions.push(result);
  }
  return decisions;
}

async function checkIndexedHistory(ctx) {
  const { admin, owner, prepare, record, draft, tx, query, initial } = ctx;
  const { business, epoch } = owner;
  const prior = await timeGrammar(admin, owner.customer);
  const returned = await record(await prepare('return', '100'));
  assert.equal(returned.state, 'committed');
  await ctx.sandbox.applyHeldSql(admin, reviewedTimeZones() + indexedEvidence());
  assert.deepEqual(await timeGrammar(admin, owner.customer), prior);
  const access = await admin.query(
    "SELECT rolname,has_function_privilege(rolname,$1,'EXECUTE') AS allowed FROM pg_roles WHERE rolname IN ('crest_finance_preview','crest_web','crest_backup_reader','crest_export')",
    [identityReview178],
  );
  assert.equal(access.rowCount, 4);
  for (const row of access.rows) assert.equal(row.allowed, row.rolname === 'crest_finance_preview');
  const review = (body) => tx(() => reviewUnclassifiedMoney(query, owner.auth(), business, epoch, body));
  const save = (body) => tx(() => saveUnclassifiedInflow(query, owner.auth(), business, epoch, body));
  const next = () => {
    const updated = structuredClone(draft);
    Object.assign(updated.reference, {
      operationId: randomUUID(),
      itemId: randomUUID(),
      fundingOriginId: randomUUID(),
    });
    updated.externalEvidence.envelopeId = randomUUID();
    updated.externalEvidence.identity.id = randomUUID();
    updated.resolutionTask.taskId = randomUUID();
    return updated;
  };
  const sameEnvelope = next(),
    sameEconomic = next();
  sameEnvelope.externalEvidence.envelopeId = draft.externalEvidence.envelopeId;
  sameEconomic.externalEvidence.identity = draft.externalEvidence.identity;
  for (const request of [sameEnvelope, sameEconomic])
    await assert.rejects(review(request), /UNCLASSIFIED_MONEY_SOURCE_REQUIRED/);
  const a = next(),
    b = next();
  b.externalEvidence.identity = a.externalEvidence.identity;
  const verifiedA = await review(a),
    verifiedB = await review(b);
  const one = { ...a, sourceSha256: verifiedA.sourceSha256 };
  const posted = await save(one);
  assert.equal(posted.state, 'committed');
  assert.deepEqual(await save(one), posted);
  await assert.rejects(save({ ...b, sourceSha256: verifiedB.sourceSha256 }), { code: '23505' });
  const restored = await record(await prepare('bank_recredit', '100', returned.receipt.returnId));
  assert.equal(restored.state, 'committed');
  for (const event of [initial.receipt.eventId, posted.receipt.eventId])
    await admin.query('SELECT crest_private.verify_unclassified_inflow($1,$2)', [business, event]);
  for (const event of [returned.receipt.eventId, restored.receipt.eventId])
    await admin.query('SELECT crest_private.verify_unclassified_inflow_return($1,$2)', [business, event]);
  const contexts = (
    await admin.query(
      `SELECT review_context->>'identityCheck' AS scope FROM crest.unclassified_money_items WHERE business_id=$1 ORDER BY created_at`,
      [business],
    )
  ).rows;
  assert.deepEqual(contexts, [{ scope: null }, { scope: 'unique_economic_key.v1' }]);
  const proof = await verifyOwnerSource177({ ...ctx, business });
  assert.equal(proof.clearing.returns, 2);
  return true;
}

test(
  'indexed evidence replay spans a historical deposit and return, preserves time-zone grammar and refuses duplicate economic keys',
  { timeout: 420000 },
  async () => {
    assert.equal(
      await exerciseUnclassifiedInflowReturn({
        currentInstallation: stageOwnerOperations177,
        afterDeposit: checkIndexedHistory,
      }),
      true,
    );
  },
);
