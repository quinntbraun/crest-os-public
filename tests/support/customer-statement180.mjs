import { randomUUID } from 'node:crypto';
import { committed, issue } from './invoice-outstanding-fixture.mjs';

// Keep the same fees, invoice amount and AR as the dedicated-bank statement
// fixture. The check is still held until its physical movements are confirmed.
export async function payByCheck(finance, { owner, today, invoice, mutate }, cents) {
  const accountId = randomUUID(),
    channel = randomUUID(),
    payment = randomUUID();
  await committed(finance, 'save_finance_account', [
    ...mutate(),
    1,
    accountId,
    '0',
    {
      identity: {
        code: '1020',
        accountType: 'asset',
        normalSide: 'debit',
        controlKind: 'checks',
        reportRole: 'money',
      },
      name: 'Checks in hand',
      active: true,
      reason: null,
    },
  ]);
  await committed(finance, 'save_money_channel', [
    ...mutate(),
    channel,
    '0',
    {
      identity: {
        accountId,
        kind: 'checks',
        ownershipScope: 'check_custody',
        providerNamespace: null,
        maskedSuffix: null,
      },
      label: 'Synthetic checks in hand',
      effectiveFrom: '2026-01-01',
      ownershipEvidence: 'Fictional check custody',
      openingState: 'verified_zero',
      openingOn: '2026-01-01',
      openingCents: '0',
      openingEvidence: 'Synthetic opening count',
      active: true,
      reason: 'Synthetic review',
    },
  ]);
  const rawReference = JSON.stringify({
    payer: 'Fictional wash club',
    bank: 'Fictional credit union',
    number: '0182',
    reference: 'Synthetic handover envelope',
    datedOn: today,
  });
  await committed(finance, 'record_direct_fictional_receipt', [
    ...mutate(),
    payment,
    owner.customer,
    channel,
    '1',
    today,
    cents,
    'Reviewed paper payment',
    null,
    { namespace: 'held_check_v1', id: payment, rawReference },
    { [invoice.receivableId]: cents },
  ]);
}

export async function seedBookAccounts(finance, owner) {
  for (const [code, accountType, normalSide, reportRole] of [
    ['3300', 'equity', 'credit', 'prior_equity'],
    ['6100', 'expense', 'debit', 'expense'],
  ])
    await committed(finance, 'save_finance_account', [
      ...owner.auth(),
      owner.epoch,
      randomUUID(),
      1,
      randomUUID(),
      '0',
      {
        identity: { code, accountType, normalSide, controlKind: null, reportRole },
        name: 'Synthetic book ' + code,
        active: true,
        reason: 'Synthetic approved setup',
      },
    ]);
}

export async function seedStatement({ admin, web, finance, createOwner }, principal, discount = false) {
  const service = randomUUID();
  const owner = await createOwner(principal, {
    ...(discount
      ? {
          paidLineDiscount: { kind: 'fixed', cents: '25000' },
          paidLineComplimentaryReason: 'Approved complimentary detail',
        }
      : {}),
    serviceVersionFor: async (principal, auth) => {
      await committed(web, 'save_service', [
        ...auth(),
        principal.epoch,
        randomUUID(),
        1,
        service,
        '0',
        {
          code: 'fictional-balance-service',
          active: true,
          definition: {
            name: 'Fictional balance service',
            inclusions: 'Interior',
            exclusions: '',
            internalGuidance: null,
            rangeLowCents: null,
            rangeHighCents: null,
            estimatedSeconds: null,
          },
        },
      ]);
      return (
        await admin.query('SELECT id FROM crest.service_versions WHERE business_id=$1 AND service_id=$2', [
          principal.business,
          service,
        ])
      ).rows[0].id;
    },
  });
  const today = (
    await admin.query(
      'SELECT (statement_timestamp() AT TIME ZONE timezone)::date::text AS value FROM crest.businesses WHERE id=$1',
      [owner.business],
    )
  ).rows[0].value;
  const invoice = await issue({ admin, web, finance, owner, service, today });
  const mutate = () => [...owner.auth(), owner.epoch, randomUUID()],
    bank = randomUUID(),
    channel = randomUUID();
  await committed(finance, 'save_finance_account', [
    ...mutate(),
    1,
    bank,
    '0',
    {
      identity: {
        code: '1000',
        accountType: 'asset',
        normalSide: 'debit',
        controlKind: 'bank',
        reportRole: 'money',
      },
      name: 'Fictional balance bank',
      active: true,
      reason: null,
    },
  ]);
  await committed(finance, 'save_money_channel', [
    ...mutate(),
    channel,
    '0',
    {
      identity: {
        accountId: bank,
        kind: 'bank',
        ownershipScope: 'dedicated_business',
        providerNamespace: 'fictional-bank',
        maskedSuffix: '9182',
      },
      label: 'Fictional balance bank',
      effectiveFrom: '2026-01-01',
      ownershipEvidence: 'Fictional ownership',
      openingState: 'verified_zero',
      openingOn: '2026-01-01',
      openingCents: '0',
      openingEvidence: 'Fictional opening',
      active: true,
      reason: 'Fictional review',
    },
  ]);
  const pay = (cents) =>
    committed(finance, 'record_direct_fictional_receipt', [
      ...mutate(),
      randomUUID(),
      owner.customer,
      channel,
      '1',
      today,
      cents,
      'Fictional settled receipt',
      null,
      { namespace: 'ledger', id: randomUUID(), rawReference: 'Fictional original inflow' },
      { [invoice.receivableId]: cents },
    ]);
  return { owner, today, invoice, pay, mutate, bank, channel, service };
}
