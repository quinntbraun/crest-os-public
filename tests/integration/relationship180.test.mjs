import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { withFieldFixture } from '../support/field-record-fixture.mjs';
import { relationshipQuery, relationships } from '../../src/operations/relationship-contract.ts';

test('customer and vehicle histories retain the original parties', { timeout: 300000 }, async (t) =>
  withFieldFixture(async (f) => {
    const { owner, web, worker, auth, business, call, epoch, createOwner } = f;
    const target = (kind) => (kind === 'vehicle' ? owner.vehicle : owner.customer);
    const load = async (kind, section, before = null, viewer = f, c = web) => {
      const query = relationshipQuery({ kind, section, target: target(kind), before });
      const data = await call(c, 'read_relationships180', [
        ...viewer.auth(),
        kind,
        query.target,
        section,
        before?.at ?? null,
        before?.id ?? null,
      ]);
      const page = relationships(data, viewer.business, query);
      return { page, query, data };
    };
    await t.test('quote, conversion and exact saved vehicle records', async () => {
      const left = await load('customer', 'quotes'),
        right = await load('vehicle', 'quotes');
      assert.deepEqual(left.page.items, right.page.items);
      assert.equal(left.page.more, false);
      assert.equal(left.page.items.length, 1);
      const [quote] = left.page.items;
      assert.equal(quote.familyId, owner.familyId);
      const [accepted] = await f.rows(
        'SELECT id FROM crest.quote_acceptances WHERE business_id=$1 AND family_id=$2',
        [business, owner.familyId],
      );
      assert.equal(quote.id, accepted.id);
      assert.equal(quote.leadId, owner.leadId);
      assert.equal(quote.customerId, owner.customer);
      assert.equal(quote.totalCents, '25000');
      for (const change of [
        { contentHash: null },
        { totalCents: '1.25' },
        { customerId: randomUUID() },
        { id: 'bad' },
        { hiddenNote: 'private' },
      ]) {
        assert.throws(() =>
          relationships(
            { ...left.data, items: [{ ...left.data.items[0], ...change }] },
            business,
            left.query,
          ),
        );
      }
      const { page } = await load('customer', 'inquiries');
      assert.equal(page.items[0].id, owner.leadId);
      assert.equal(page.items[0].state, 'won');
      assert.equal((await load('vehicle', 'inquiries')).page.items.length, 0);
    });
    await t.test(
      'existing customer inquiries with retained vehicle reports paginate exactly once',
      async () => {
        const ids = [];
        for (let i = 0; i < 13; i++) {
          const lead = randomUUID(),
            vehicle = randomUUID();
          ids.push(lead);
          const inquiry = {
            label: 'Fresh inquiry ' + i,
            customerId: owner.customer,
            sourceId: null,
            referralText: null,
            phone: null,
            email: null,
            requestedScope: null,
            availability: null,
            estimatedCents: null,
            followUpAt: null,
            notes: 'private detail',
          };
          assert.equal(
            (await call(web, 'save_lead', [...auth(), epoch, randomUUID(), 1, lead, 0, inquiry])).state,
            'committed',
          );
          const payload = {
            vehicleId: owner.vehicle,
            reportedVehicle: {
              schemaVersion: 1,
              label: 'Test car',
              year: null,
              make: null,
              model: null,
              color: null,
              vin: null,
              plate: null,
              notes: null,
            },
            requestedServices: { schemaVersion: 1, text: null },
            conditionNotes: null,
            archived: false,
            archiveReason: null,
          };
          assert.equal(
            (
              await call(web, 'save_lead_vehicle', [
                ...auth(),
                epoch,
                randomUUID(),
                1,
                lead,
                vehicle,
                0,
                payload,
              ])
            ).state,
            'committed',
          );
          if (i === 0) {
            assert.equal(
              (
                await call(web, 'save_lead_vehicle', [
                  ...auth(),
                  epoch,
                  randomUUID(),
                  1,
                  lead,
                  vehicle,
                  1,
                  { ...payload, archived: true, archiveReason: 'Historic link' },
                ])
              ).state,
              'committed',
            );
          }
        }
        for (const kind of ['customer', 'vehicle']) {
          const { page: first, data, query } = await load(kind, 'inquiries');
          assert.equal(first.items.length, 10);
          assert(first.more);
          const { id, at } = first.items.at(-1);
          const { page: last } = await load(kind, 'inquiries', { id, at });
          assert(!last.more);
          assert.deepEqual(
            first.items.concat(last.items).map((item) => item.id),
            [...ids].reverse().concat(kind === 'customer' ? [owner.leadId] : []),
          );
          assert.equal(last.items.filter((item) => item.retained).length, kind === 'vehicle' ? 1 : 0);
          assert(!JSON.stringify(data).includes('private detail'));
          assert.throws(() => relationships({ ...data, items: [...data.items].reverse() }, business, query));
          assert.throws(() => relationships(data, business, { ...query, before: { id, at } }));
        }
      },
    );
    await t.test(
      'latest reminder due dates and terminal states are scoped to the recorded customer and vehicle',
      async () => {
        const association = {
          action: 'open',
          associationId: randomUUID(),
          customerId: owner.customer,
          vehicleId: owner.vehicle,
          effectiveAt: new Date(Date.now() - 10000).toISOString().replace('Z', '000Z'),
          relationship: 'owner',
          isBilling: true,
          evidence: null,
          reason: null,
          nextAssociationId: null,
        };
        assert.equal(
          (await call(web, 'change_vehicle_association', [...auth(), epoch, randomUUID(), 1, 0, association]))
            .state,
          'committed',
        );
        const task = randomUUID(),
          dueAt = '2098-03-12T15:00:00.000000Z',
          snoozedUntil = '2098-03-16T15:00:00.000000Z';
        const save = async (version, body) =>
          assert.equal(
            (
              await call(web, 'save_maintenance_follow_up', [
                ...auth(),
                epoch,
                randomUUID(),
                1,
                task,
                version,
                body,
              ])
            ).state,
            'committed',
          );
        await save(0, {
          kind: 'created',
          customerId: owner.customer,
          vehicleId: owner.vehicle,
          sourceJobId: null,
          dueAt,
          reason: null,
        });
        await save(1, { kind: 'snoozed', snoozedUntil, rebookingJobId: null, reason: null });
        const { page } = await load('vehicle', 'maintenance');
        assert.equal(page.items[0].state, 'snoozed');
        assert.equal(Date.parse(page.items[0].dueAt), Date.parse(snoozedUntil));
        assert.deepEqual((await load('customer', 'maintenance')).page.items, page.items);
        await save(2, {
          kind: 'dismissed',
          snoozedUntil: null,
          rebookingJobId: null,
          reason: 'No longer due',
        });
        assert.equal((await load('vehicle', 'maintenance')).page.items[0].state, 'dismissed');
      },
    );
    await t.test('scope and role isolation on every history', async () => {
      const other = await createOwner();
      for (const section of ['quotes', 'inquiries', 'maintenance']) {
        for (const kind of ['customer', 'vehicle']) {
          await assert.rejects(load(kind, section, null, other), { code: '22023' });
          await assert.rejects(load(kind, section, null, f, worker), { code: '42501' });
        }
      }
      await assert.rejects(web.query('SELECT * FROM crest.quote_acceptances'), { code: '42501' });
    });
  }),
);
