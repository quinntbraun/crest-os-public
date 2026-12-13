import type { CurrentBusinessRows } from '../security/current-business-source.ts';

type Row = CurrentBusinessRows['sources'][number]['rows'][number];
type Read = (table: string) => readonly Row[];

function require(value: unknown): asserts value {
  if (!value) throw Error('PRIOR_ECONOMIC_IDENTITY_SOURCE_REQUIRED');
}

// A prior review includes posted identities from every money family, including
// zero-net receipts for which there is no cash movement. Index each posting
// once. The resulting list is already in the database's UUID sort order.
function historicalReviews(rows: Read, events: ReadonlyMap<string, Row>, groups: ReadonlyMap<string, Row>) {
  const byEvidence = new Map<string, bigint>();
  const byPayment = new Map<string, bigint>();
  function earlier(map: Map<string, bigint>, id: string, sequence: bigint) {
    const current = map.get(id);
    if (current === undefined || sequence < current) map.set(id, sequence);
  }
  function sequence(event: Row | undefined) {
    const n = event && groups.get(event.group_id ?? '')?.commit_sequence;
    require(n && /^[1-9][0-9]*$/.test(n));
    return BigInt(n);
  }
  for (const event of events.values()) {
    if (event.payment_id) earlier(byPayment, event.payment_id, sequence(event));
  }
  for (const movement of rows('crest.money_movements')) {
    if (movement.evidence_id)
      earlier(byEvidence, movement.evidence_id, sequence(events.get(movement.event_id ?? '')));
  }
  const zeroReceipts = new Map<string, string>();
  for (const fee of rows('crest.receipt_embedded_fees')) {
    if (fee.payment_id && fee.net_cents === '0' && fee.zero_net_evidence_id)
      zeroReceipts.set(fee.zero_net_evidence_id, fee.payment_id);
  }
  const prior = rows('crest.external_money_evidence')
    .map((row) => {
      require(row.id);
      const payment = zeroReceipts.get(row.id);
      const committed =
        row.signed_cents === '0' && payment && payment === row.zero_net_receipt_payment_id
          ? byPayment.get(payment)
          : byEvidence.get(row.id);
      return {
        committed,
        value: {
          businessId: row.business_id,
          providerNamespace: row.provider_namespace,
          accountId: row.external_account_id,
          envelopeId: row.id,
          identity: { namespace: row.id_namespace, id: row.external_id },
        },
      };
    })
    .sort((a, b) =>
      a.value.envelopeId < b.value.envelopeId ? -1 : a.value.envelopeId > b.value.envelopeId ? 1 : 0,
    );
  return (before: bigint) =>
    prior.filter((item) => item.committed !== undefined && item.committed < before).map((item) => item.value);
}

type Input = Parameters<typeof historicalReviews>;

// This check is independent of the application and the unique constraints on
// the restored database. It runs even when no historic list needs replaying.
function verifyUniqueKeys(evidence: readonly Row[]) {
  const envelopes = new Set<string>(),
    keys = new Set<string>();
  for (const row of evidence) {
    require(
      row.id &&
        row.business_id &&
        row.provider_namespace &&
        row.external_account_id &&
        row.id_namespace &&
        row.external_id,
    );
    const key = JSON.stringify([
      row.business_id,
      row.provider_namespace,
      row.external_account_id,
      row.id_namespace,
      row.external_id,
    ]);
    require(!keys.has(key) && !envelopes.has(row.id));
    keys.add(key);
    envelopes.add(row.id);
  }
}

export function economicIdentitiesBefore(...args: Input) {
  verifyUniqueKeys(args[0]('crest.external_money_evidence'));
  let prior: ReturnType<typeof historicalReviews> | undefined;
  return (before: bigint) => (prior ??= historicalReviews(...args))(before);
}
