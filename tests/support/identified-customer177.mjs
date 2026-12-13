import assert from 'node:assert/strict';
import {parsePairedInvoiceCreditOptions,parsePairedInvoiceCreditResolution} from '../../src/bookkeeping/paired-invoice-credit-contract.ts';
import {parseServiceRefundOptions,parseServiceRefundResult,parseServiceRefundCredits} from '../../src/bookkeeping/service-refund-contract.ts';
import {
  parseExcessReturnOptions,
  parseExcessReturnResult,
} from '../../src/bookkeeping/excess-return-contract.ts';
import { parseTipReturnOptions, parseTipReturnResult } from '../../src/bookkeeping/tip-return-contract.ts';
import { randomUUID } from 'node:crypto';
import { createConfirmedBookingFixture } from './confirmed-booking-fixture.mjs';
import { issueInvoice } from './finance-tip-invoice-fixture.mjs';
import {
  parseFundApplicationOptions,
  parseFundApplicationResult,
} from '../../src/bookkeeping/fund-application-contract.ts';
import {
  parseInvoicePaymentAllocations,
  parseAllocationUnapplicationOptions,
  parseAllocationUnapplicationResult,
} from '../../src/bookkeeping/allocation-unapplication-contract.ts';

// Use the ordinary quote, booking, field and invoice commands so this
// exercises live customer and receivable relationships rather than seeded AR.
async function invoiceFor({ admin, web, finance, save, auth, owner }) {
  const service = randomUUID();
  const { bootstrap, today } = (
    await admin.query(
      `SELECT a.id AS bootstrap,
   (clock_timestamp() AT TIME ZONE b.timezone)::date::text AS today
   FROM crest_private.actors a CROSS JOIN crest.businesses b
   WHERE a.system_key='security_bootstrap' AND b.id=$1`,
      [owner.business],
    )
  ).rows[0];
  const makeOwner = createConfirmedBookingFixture({ client: admin, web, bootstrap });
  const person = await makeOwner(owner, {
    customerId: owner.customer,
    serviceVersionFor: async () => {
      const response = await web.query(
        'SELECT crest_commands.save_service($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,1,$11,0,$12) AS result',
        [
          ...auth(),
          randomUUID(),
          service,
          {
            code: 'reviewed-interior',
            active: true,
            definition: {
              name: 'Fictional interior',
              inclusions: 'Interior',
              exclusions: '',
              internalGuidance: null,
              rangeLowCents: null,
              rangeHighCents: null,
              estimatedSeconds: null,
            },
          },
        ],
      );
      assert.equal(response.rows[0].result.state, 'committed');
      return (
        await admin.query('SELECT id FROM crest.service_versions WHERE business_id=$1 AND service_id=$2', [
          owner.business,
          service,
        ])
      ).rows[0].id;
    },
  });
  await save('configure_fictional_invoice_setup', [
    ...auth(),
    randomUUID(),
    { kind: 'accounting_period', startsOn: today.slice(0, 8) + '01', reason: 'Current synthetic period' },
  ]);
  const { invoice } = await issueInvoice({ admin, web, finance, owner: person, service, today });
  return { invoice, today };
}

export async function exerciseIdentifiedCustomer(ctx) {
  const { owner, admin, call, auth, tx } = ctx;
  const { invoice, today } = await invoiceFor(ctx);
  const { lot, origin } = (
    await admin.query(
      `SELECT l.id AS lot,l.origin_id AS origin FROM crest.customer_fund_lots l
 WHERE l.business_id=$1 AND l.customer_id=$2 AND l.clearing_decision_id IS NOT NULL`,
      [owner.business, owner.customer],
    )
  ).rows[0];
  const options = async () =>
    parseFundApplicationOptions(
      await call('read_fictional_customer_funds_application_options', [
        ...owner.auth(),
        owner.customer,
        invoice.invoiceId,
        today,
      ]),
      owner.business,
      owner.customer,
      invoice.invoiceId,
      today,
    );
  const current = await options();
  assert.equal(current.state, 'review');
  assert.deepEqual(current.lots.find((l) => l.fundLotId === lot).availableRanges, [
    { firstCent: '121', lastCent: '280' },
  ]);
  const ref = { operationId: randomUUID(), fundApplicationId: randomUUID(), recoveryEpoch: owner.epoch };
  const apply = (r, first = '121', last = '170', held = lot) =>
    tx(() =>
      call('apply_fictional_customer_funds', [
        ...auth(),
        r.operationId,
        r.fundApplicationId,
        held,
        invoice.receivableId,
        owner.customer,
        today,
        first,
        last,
        'Customer approved invoice application',
      ]),
    );
  const result = await apply(ref);
  const parsed = parseFundApplicationResult(result, owner.business, ref);
  assert.equal(parsed.state, 'committed');
  assert.equal(parsed.receipt.fundingOriginId, origin);
  assert.equal(parsed.receipt.fundSource.kind, 'identified_inflow');
  assert.equal(parsed.receipt.fundSource.decisionId, lot);
  assert.deepEqual(await apply(ref), result);
  assert.equal((await apply(ref, '122')).state, 'conflict');
  await assert.rejects(apply({ operationId: randomUUID(), fundApplicationId: randomUUID() }), {
    code: '23514',
  });
  const after = await options();
  assert.equal(BigInt(after.availableBalanceCents), BigInt(current.availableBalanceCents) - 50n);
  assert.deepEqual(after.lots.find((l) => l.fundLotId === lot).availableRanges, [
    { firstCent: '171', lastCent: '280' },
  ]);
  const allocations = async () =>
    parseInvoicePaymentAllocations(
      await call('list_fictional_invoice_payment_allocations', [
        ...owner.auth(),
        owner.customer,
        invoice.invoiceId,
      ]),
      owner.business,
      owner.customer,
      invoice.invoiceId,
    );
  const releaseOptions = async (id) =>
    parseAllocationUnapplicationOptions(
      await call('read_fictional_allocation_unapplication_options', [
        ...owner.auth(),
        owner.customer,
        id,
        today,
      ]),
      owner.business,
      owner.customer,
      id,
      today,
    );
  const expected = {
    allocationId: ref.fundApplicationId,
    paymentId: null,
    paidOn: today,
    appliedCents: '50',
    availableCents: '50',
    fundingOriginId: origin,
  };
  assert.deepEqual((await allocations()).allocations, [expected]);
  const selected = await releaseOptions(ref.fundApplicationId);
  assert.equal(selected.fundingOriginId, origin);
  assert.deepEqual(selected.availableRanges, [{ firstCent: '121', lastCent: '170' }]);
  const reference = () => ({
    operationId: randomUUID(),
    unapplicationId: randomUUID(),
    recoveryEpoch: owner.epoch,
  });
  const release = (r, applied, first, last, customer = owner.customer) =>
    tx(() =>
      call('unapply_fictional_payment_allocation', [
        ...auth(),
        r.operationId,
        r.unapplicationId,
        applied,
        customer,
        selected.fundsMappingId,
        today,
        first,
        last,
        'Correct the applied portion',
      ]),
    );
  await assert.rejects(release(reference(), ref.fundApplicationId, '120', '123'), { code: '23514' });
  await assert.rejects(release(reference(), ref.fundApplicationId, '150', '171'), { code: '23514' });
  await assert.rejects(release(reference(), ref.fundApplicationId, '130', '139', randomUUID()), {
    code: '23514',
  });
  const correction = reference();
  const released = await release(correction, ref.fundApplicationId, '130', '139');
  const proof = parseAllocationUnapplicationResult(released, owner.business, correction);
  assert.equal(proof.state, 'committed');
  assert.equal(proof.receipt.allocationId, ref.fundApplicationId);
  assert.equal(proof.receipt.fundingOriginId, origin);
  assert.equal(proof.receipt.cents, '10');
  assert.deepEqual(await release(correction, ref.fundApplicationId, '130', '139'), released);
  await assert.rejects(release(reference(), ref.fundApplicationId, '139', '142'), { code: '23514' });
  assert.deepEqual((await allocations()).allocations, [{ ...expected, availableCents: '40' }]);
  assert.deepEqual((await releaseOptions(ref.fundApplicationId)).availableRanges, [
    { firstCent: '121', lastCent: '129' },
    { firstCent: '140', lastCent: '170' },
  ]);
  const corrected = await options();
  assert.equal(BigInt(corrected.availableBalanceCents), BigInt(current.availableBalanceCents) - 40n);
  assert.deepEqual(corrected.lots.find((l) => l.fundLotId === proof.receipt.fundLotId).availableRanges, [
    { firstCent: '130', lastCent: '139' },
  ]);
  const next = { operationId: randomUUID(), fundApplicationId: randomUUID(), recoveryEpoch: owner.epoch };
  const reapplied = await apply(next, '130', '136', proof.receipt.fundLotId);
  assert.equal(parseFundApplicationResult(reapplied, owner.business, next).receipt.fundingOriginId, origin);
  const final = reference();
  const second = await release(final, next.fundApplicationId, '130', '134');
  assert.equal(
    parseAllocationUnapplicationResult(second, owner.business, final).receipt.fundingOriginId,
    origin,
  );
  assert.equal(BigInt((await options()).availableBalanceCents), BigInt(current.availableBalanceCents) - 42n);
  assert.equal(
    (
      await admin.query('SELECT count(*)::integer AS n FROM crest.allocation_events WHERE business_id=$1', [
        owner.business,
      ])
    ).rows[0].n,
    0,
  );
  assert.equal(
    (
      await admin.query('SELECT count(*)::integer AS n FROM crest.payments WHERE business_id=$1', [
        owner.business,
      ])
    ).rows[0].n,
    0,
  );
  await returnReleasedFunds(ctx, today, lot, second.receipt, origin);
  await creditAndReturn(ctx,today,invoice,ref.fundApplicationId,origin);
  return { invoice, today, lot, origin, ref };
}

async function creditAndReturn({owner,admin,save,call,auth,tx,channelId,month},today,invoice,application,origin){
 const account=randomUUID();
 await save('save_finance_account',[...auth(),randomUUID(),1,account,'0',{
   identity:{code:'4910',accountType:'contra_revenue',normalSide:'debit',controlKind:null,reportRole:'returns'},
   name:'Fictional customer returns',active:true,reason:null}]);
 const mapping=await save('approve_fixed_finance_mapping',[...auth(),randomUUID(),'returns','0',account,month,'Synthetic approval']);
 const paired=parsePairedInvoiceCreditOptions(await call('read_fictional_paired_invoice_credit_options',
    [...owner.auth(),owner.customer,invoice.invoiceId,application,today]),owner.business,owner.customer,invoice.invoiceId,application,today);
 assert.equal(paired.returnsMappingId,mapping.id);
 assert.equal(paired.reviewedArCents,'24958');
 const ref={operationId:randomUUID(),recoveryEpoch:owner.epoch,invoiceCreditId:randomUUID(),unapplicationId:randomUUID()};
 const item=(await admin.query('SELECT id FROM crest.invoice_items WHERE business_id=$1 AND invoice_id=$2',[owner.business,invoice.invoiceId])).rows[0];
 const credit=(through='149')=>tx(()=>call('credit_fictional_paid_invoice_line',
  [...auth(),ref.operationId,ref.invoiceCreditId,item.id,owner.customer,today,'1','24968',mapping.id,ref.unapplicationId,
    application,'140',through,paired.release.fundsMappingId,paired.reviewedArCents,'Reviewed partial concession']));
 await assert.rejects(credit('150'),{code:'23514'});
 const result=await credit();
 assert.deepEqual(await credit(),result);
 const resolution=parsePairedInvoiceCreditResolution(result,owner.business,ref);
 const {release}=resolution.receipt;
 assert.equal(release.cents,'10');
 assert.equal(release.fundingOriginId,origin);
 const credits=async()=>parseServiceRefundCredits(await call('list_fictional_service_refund_credits',
  [...owner.auth(),owner.customer,invoice.invoiceId]),owner.business,owner.customer,invoice.invoiceId);
 assert.equal((await credits())[0].availableCents,'10');
 const options=parseServiceRefundOptions(await call('read_fictional_service_refund_options',
  [...owner.auth(),owner.customer,ref.invoiceCreditId,today]),owner.business,owner.customer,ref.invoiceCreditId,today);
 assert.deepEqual(options.availableRanges,[{firstCent:'140',lastCent:'149'}]);
 const evidence=transaction();
 await assert.rejects(tx(()=>call('record_fictional_excess_return',
  [...auth(),randomUUID(),randomUUID(),null,release.fundLotId,owner.customer,channelId,'1',today,'140','144',
   'Confirmed transaction','Wrong return type',evidence,'5'])),{code:'23514'});
 const refundRef={operationId:randomUUID(),serviceRefundId:randomUUID(),recoveryEpoch:owner.epoch};
 const refund=()=>tx(()=>call('record_fictional_service_refund',[...auth(),refundRef.operationId,refundRef.serviceRefundId,
   ref.invoiceCreditId,release.fundLotId,owner.customer,channelId,'1',today,'140','144','Confirmed transaction','Refund service',evidence]));
 const paid=await refund();
 assert.deepEqual(await refund(),paid);
 assert.equal(parseServiceRefundResult(paid,owner.business,refundRef).receipt.cents,'5');
 assert.equal((await credits())[0].availableCents,'5');
}

const transaction = () => ({
  namespace: 'SyntheticBankTransaction',
  id: randomUUID(),
  rawReference: 'Synthetic bank record',
});

async function returnReleasedFunds({ owner, tx, auth, call, channelId }, today, lot, released, origin) {
  const choices = async () =>
    parseExcessReturnOptions(
      await call('read_fictional_excess_return_options', [...owner.auth(), owner.customer, today]),
      owner.business,
      owner.customer,
      today,
    );
  const target = (await choices()).lots.find((l) => l.fundLotId === released.fundLotId);
  assert.equal(target.identifiedInflowId, lot);
  assert.equal(target.unapplicationId, released.unapplicationId);
  assert.deepEqual(target.availableRanges, [{ firstCent: '130', lastCent: '134' }]);
  const ref = { excessReturnId: randomUUID(), operationId: randomUUID(), recoveryEpoch: owner.epoch };
  const evidence = transaction();
  const refund = (r, start, end) =>
    tx(() =>
      call('record_fictional_excess_return', [
        ...auth(),
        r.operationId,
        r.excessReturnId,
        null,
        target.fundLotId,
        owner.customer,
        channelId,
        '1',
        today,
        start,
        end,
        'Confirmed bank debit',
        'Return to the original customer',
        evidence,
        String(BigInt(end) - BigInt(start) + 1n),
      ]),
    );
  await assert.rejects(refund(ref, '129', '130'), { code: '23514' });
  const response = await refund(ref, '130', '132');
  const result = parseExcessReturnResult(response, owner.business, ref);
  assert.equal(result.receipt.schemaVersion, 4);
  assert.equal(result.receipt.fundingOriginId, origin);
  assert.equal(result.receipt.identifiedInflowId, lot);
  assert.deepEqual(await refund(ref, '130', '132'), response);
  await assert.rejects(refund({ excessReturnId: randomUUID(), operationId: randomUUID() }, '131', '134'), {
    code: '23514',
  });
  assert.deepEqual((await choices()).lots.find((l) => l.fundLotId === target.fundLotId).availableRanges, [
    { firstCent: '133', lastCent: '134' },
  ]);
  const options = parseTipReturnOptions(
    await call('read_fictional_tip_return_options', [...owner.auth(), owner.customer, today]),
    owner.business,
    owner.customer,
    today,
  );
  const tip = options.tips[0];
  const tipRef = { operationId: randomUUID(), tipReturnId: randomUUID(), recoveryEpoch: owner.epoch };
  const paid = await tx(() =>
    call('record_fictional_tip_return', [
      ...auth(),
      tipRef.operationId,
      tipRef.tipReturnId,
      tip.tipRealizationId,
      owner.customer,
      channelId,
      '1',
      today,
      'Confirmed synthetic debit',
      'Customer requested partial tip return',
      transaction(),
      '11',
    ]),
  );
  assert.equal(parseTipReturnResult(paid, owner.business, tipRef).receipt.cents, '11');
}
