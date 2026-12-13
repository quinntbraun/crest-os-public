import 'server-only';
import { isDeepStrictEqual } from 'node:util';
import { customerInstant, customerUuid } from '../customer/customer-contract.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { parseClearingInput, type ClearingAccount } from './clearing-contract.ts';
import { verifyClearingReview } from './clearing-command.ts';
import { mapUnclassifiedCustomerOriginRanges } from './unclassified-inflow-customer-lineage.ts';
import { verifyIdentifiedInflows } from './identified-inflow-history.ts';
import { verifyClearingCapacity } from './clearing-capacity-history.ts';
import { verifyApplicationHistory } from './application-history.ts';
import {
  check,
  clearingHistory,
  field,
  hash,
  json,
  object,
  type Row,
  type History,
} from './clearing-history.ts';

function decisionDigest(d: Row) {
  const contents = Object.fromEntries(
    Object.entries(d).filter(([key]) => key !== 'source_sha256' && key !== 'created_at'),
  );
  return hash([
    'crest.clearing.v1',
    {
      ...contents,
      revision: BigInt(field(d, 'revision')),
      cents: BigInt(field(d, 'cents')),
      ranges: json(d, 'ranges'),
      lot_ranges: json(d, 'lot_ranges'),
      request: json(d, 'request'),
      review: json(d, 'review'),
    },
  ]);
}

function accountAtPosting(h: History, d: Row, account: ClearingAccount, holding: boolean) {
  const tax = !holding && d.cause === 'tax_payable_settlement';
  const mapping = h.get(tax ? 'tax_payable_mapping_versions' : 'account_mapping_versions', account.mappingId);
  const item = h.get('accounts', account.id);
  check(
    item.code === account.code &&
      item.currency === 'USD' &&
      mapping.account_id === account.id &&
      account.mappingId ===
        (holding ? d.holding_mapping_id : tax ? d.jurisdiction_mapping_id : d.target_mapping_id) &&
      field(mapping, 'created_at') <= field(d, 'created_at') &&
      field(mapping, 'effective_from') <= field(d, 'effective_on'),
  );
  const latest = h
    .linked('account_versions', 'account_id', account.id)
    .filter((v) => field(v, 'created_at') <= field(d, 'created_at'))
    .sort((a, b) => (BigInt(field(b, 'version')) > BigInt(field(a, 'version')) ? 1 : -1))[0];
  check(
    latest && latest.active === 'true' && latest.version === account.version && latest.name === account.name,
  );
}

function verifyLots(h: History, d: Row, account: string, root: Row | null, parent: Row | null) {
  const customers = h.linked('customer_fund_lots', 'clearing_decision_id', d.id);
  const contributors = h.linked('owner_contribution_lots', 'clearing_decision_id', d.id);
  const consumed = h.linked('fund_lot_range_consumptions', 'clearing_decision_id', d.id);
  const refunded = h.linked('owner_contribution_movements', 'clearing_decision_id', d.id);
  const customer = d.cause === 'customer_payment',
    owner = d.cause === 'owner_contribution';
  check(
    customers.length === (customer && !parent ? 1 : 0) &&
      contributors.length === (owner && !parent ? 1 : 0) &&
      consumed.length > 0 === (customer && !!parent) &&
      refunded.length > 0 === (owner && !!parent),
  );
  if (!customer && !owner) {
    check(d.lot_ranges === '[]');
    return;
  }
  check(root);
  if (!parent) {
    const lot = (customer ? customers : contributors)[0]!;
    check(lot.id === d.id && lot.account_id === account && d.lot_ranges === '[]');
    if (customer) {
      const partition = h.get('funding_partitions', lot.parent_partition_id);
      check(
        lot.origin_id === root.funding_origin_id &&
          partition.origin_id === lot.origin_id &&
          lot.customer_id === d.target_id &&
          lot.original_cents === d.cents &&
          lot.mapping_id === d.target_mapping_id &&
          lot.receipt_event_id === null &&
          lot.unapplication_id === null &&
          lot.opening_item_id === null &&
          lot.collection_failure_recredit_event_id === null &&
          lot.collection_failure_settlement_component_id === null,
      );
      h.get('customers', lot.customer_id);
      let last = 0n;
      const parts = h
        .linked('fund_lot_range_consumptions', 'fund_lot_id', lot.id)
        .slice()
        .sort((a, b) => (BigInt(field(a, 'first_cent')) > BigInt(field(b, 'first_cent')) ? 1 : -1));
      for (const use of parts) {
        const start = BigInt(field(use, 'first_cent')),
          end = BigInt(field(use, 'last_cent'));
        check(start > last && start <= end && end <= BigInt(field(d, 'cents')));
        last = end;
      }
    } else
      check(
        lot.owner_actor_id === d.target_id &&
          lot.cents === d.cents &&
          lot.event_id === d.event_id &&
          lot.source_correction_id === null &&
          lot.source_actual_return_id === null &&
          lot.source_funding_split_id === null,
      );
    return;
  }
  const slices = customer
    ? consumed.map((x) => {
        check(
          x.fund_lot_id === parent.id &&
            x.tip_realization_id === null &&
            x.fund_application_id === null &&
            x.excess_return_id === null &&
            x.collection_failure_component_id === null &&
            x.service_refund_id === null,
        );
        const offset = BigInt(field(x, 'first_cent')) - 1n;
        return { offsetCents: String(offset), cents: String(BigInt(field(x, 'last_cent')) - offset) };
      })
    : refunded.map((x) => {
        check(
          x.kind === 'identification_reverse' &&
            x.contribution_lot_id === parent.id &&
            x.event_id === d.event_id &&
            x.account_id === account &&
            x.owner_actor_id === d.target_id,
        );
        return { offsetCents: field(x, 'offset_cents'), cents: field(x, 'cents') };
      });
  slices.sort((a, b) => (BigInt(a.offsetCents) > BigInt(b.offsetCents) ? 1 : -1));
  check(
    isDeepStrictEqual(slices, json(d, 'lot_ranges')) &&
      isDeepStrictEqual(
        mapUnclassifiedCustomerOriginRanges(
          field(root, 'cents'),
          json(parent, 'ranges'),
          slices.map(({ offsetCents, cents }) => ({
            firstCent: String(BigInt(offsetCents) + 1n),
            lastCent: String(BigInt(offsetCents) + BigInt(cents)),
          })),
        ),
        json(d, 'ranges'),
      ),
  );
}

function verifyDecision(h: History, d: Row) {
  const id = field(d, 'id'),
    request = object(json(d, 'request')),
    actor = field(d, 'created_by');
  const raw = object(json(d, 'review')),
    input = parseClearingInput(request.input);
  const epoch = field(h.get('crest_private.operations', d.operation_id), 'recovery_epoch');
  const reviewed = verifyClearingReview(raw, input, h.business, actor, epoch);
  check(
    customerInstant(d.created_at) &&
      decisionDigest(d) === d.source_sha256 &&
      isDeepStrictEqual(request, {
        schemaVersion: 1,
        id,
        businessId: h.business,
        mode: 'post',
        approvedBy: actor,
        input,
        reviewSha256: reviewed.sha256,
      }),
  );
  check(
    input.kind === d.kind &&
      input.action === d.action &&
      input.cause === d.cause &&
      input.itemId === d.item_id &&
      input.targetId === d.target_id &&
      input.reversesId === d.reverses_id &&
      input.cents === d.cents &&
      input.effectiveOn === d.effective_on &&
      raw.itemRevision === String(BigInt(field(d, 'revision')) - 1n) &&
      isDeepStrictEqual(raw.ranges, json(d, 'ranges')) &&
      isDeepStrictEqual(raw.lotRanges, json(d, 'lot_ranges')) &&
      (d.cause === 'tax_payable_settlement') === (d.target_mapping_id === null) &&
      (d.cause === 'tax_payable_settlement') === (d.jurisdiction_mapping_id !== null),
  );
  const op = h.operation(
    d.operation_id,
    'finance.clearing.resolve',
    actor,
    request,
    {
      schemaVersion: 1,
      id,
      state: 'posted',
      actorId: actor,
      businessId: h.business,
      recoveryEpoch: epoch,
      operationId: d.operation_id,
      eventId: d.event_id,
      kind: d.kind,
      action: d.action,
      cause: d.cause,
      itemId: d.item_id,
      targetId: d.target_id,
      reversesId: d.reverses_id,
      cents: d.cents,
      effectiveOn: d.effective_on,
      remainingCents: reviewed.remainingCents,
      sourceSha256: d.source_sha256,
    },
    'clearing_decisions',
    id,
    input.action,
    input.reason,
  );

  const parent = input.reversesId ? h.get('clearing_decisions', input.reversesId) : null;
  if (parent) {
    check(
      parent.action === 'classify' &&
        parent.cause === d.cause &&
        parent.kind === d.kind &&
        parent.item_id === d.item_id &&
        parent.target_id === d.target_id &&
        parent.source_sha256 === raw.originalSourceSha256 &&
        parent.target_mapping_id === d.target_mapping_id &&
        parent.holding_mapping_id === d.holding_mapping_id &&
        parent.jurisdiction_mapping_id === d.jurisdiction_mapping_id &&
        field(parent, 'effective_on') <= input.effectiveOn &&
        h.sequence(parent.event_id) < h.sequence(d.event_id),
    );
  } else {
    check(raw.originalSourceSha256 === null);
    const reversed = h
      .linked('clearing_decisions', 'reverses_id', id)
      .reduce((sum, r) => sum + BigInt(field(r, 'cents')), 0n);
    check(reversed <= BigInt(input.cents));
  }
  accountAtPosting(h, d, reviewed.target, false);
  accountAtPosting(h, d, reviewed.holding, true);
  const holdingDebit = (d.kind !== 'outflow') === (d.action === 'classify');
  const { event } = h.posting(
    d,
    op,
    d.kind === 'inflow' ? 'P35' : d.kind === 'claim' ? 'P16' : 'P34',
    input.kind === 'inflow' ? input.itemId : null,
    reviewed.businessOn,
    [
      {
        purpose: 'clearing_holding',
        account: reviewed.holding.id,
        mapping: reviewed.holding.mappingId,
        debit: holdingDebit,
      },
      {
        purpose: 'clearing_target',
        account: reviewed.target.id,
        mapping: d.target_mapping_id ?? null,
        debit: !holdingDebit,
        ...(d.cause === 'customer_payment' ? { lot: input.reversesId ?? id } : {}),
      },
    ],
  );
  check(
    raw.periodId === event.period_id &&
      raw.generation === event.period_generation &&
      raw.timeZone === event.time_zone,
  );
  const root = input.itemId ? h.get('unclassified_money_items', input.itemId) : null;
  if (root) {
    check(
      d.kind === root.kind &&
        root.actual_on === raw.actualOn &&
        root.funding_origin_id === raw.fundingOriginId &&
        root.evidence_reference === raw.sourceLabel &&
        h.sequence(root.event_id) < h.sequence(d.event_id) &&
        h.get('account_mapping_versions', root.clearing_mapping_id).account_id === reviewed.holding.id,
    );
  } else check(d.kind === 'claim' && raw.historySha256 === null && d.revision === '1');
  if (d.kind === 'outflow') {
    const r = h.get('unclassified_outflow_resolutions', id);
    for (const key of [
      'event_id',
      'operation_id',
      'created_by',
      'revision',
      'item_id',
      'cause',
      'action',
      'cents',
      'reverses_id',
      'source_sha256',
    ])
      check(d[key] === r[key]);
    check(
      r.economic_on === raw.actualOn &&
        r.component_sequence === '1' &&
        r.money_movement_id === null &&
        r.external_evidence_id === null &&
        r.previous_history_sha256 === raw.historySha256 &&
        r.original_source_sha256 === raw.originalSourceSha256 &&
        r.unresolved_after === raw.remainingCents,
    );
  }
  verifyLots(h, d, reviewed.target.id, root, parent);
}

function retiredDecision(h: History, op: Row) {
  const r = object(json(op, 'result')),
    actor = field(op, 'actor_id');
  check(
    customerUuid(r.id) &&
      customerUuid(r.recoveryEpoch) &&
      r.id !== op.operation_id &&
      !h.index('clearing_decisions').has(r.id) &&
      !h.linked('atomic_finance_groups', 'operation_id', op.operation_id).length,
  );
  const audit = h.linked('crest_private.audit_events', 'operation_id', op.operation_id);
  check(audit.length === 1);
  const reason = field(audit[0]!, 'reason');
  h.operation(
    op.operation_id,
    'finance.clearing.retire',
    actor,
    {
      schemaVersion: 1,
      businessId: h.business,
      approvedBy: actor,
      id: r.id,
      mode: 'retire',
      originalEpoch: r.recoveryEpoch,
      reason,
    },
    {
      schemaVersion: 1,
      businessId: h.business,
      state: 'retired',
      actorId: actor,
      id: r.id,
      operationId: op.operation_id,
      recoveryEpoch: r.recoveryEpoch,
      reviewEpoch: op.recovery_epoch,
    },
    'clearing_decisions',
    r.id,
    'retire',
    reason,
  );
}

export function verifyClearingSource(capture: CurrentBusinessRows) {
  const history = clearingHistory(capture);
  for (const d of history.index('clearing_decisions').values()) verifyDecision(history, d);
  const deposits = verifyIdentifiedInflows(history);
  verifyApplicationHistory(history);
  verifyClearingCapacity(history);
  let retired = 0;
  for (const op of history.rows('crest_private.operations')) {
    if (op.command_type === 'finance.clearing.retire') {
      retiredDecision(history, op);
      retired++;
    }
    if (
      op.command_type?.startsWith('finance.clearing.') ||
      op.command_type === 'finance.unclassified_inflow.return'
    )
      check(history.checked.has(field(op, 'operation_id')));
  }
  for (const name of [
    'customer_fund_lots',
    'fund_lot_range_consumptions',
    'owner_contribution_lots',
    'owner_contribution_movements',
    'journal_lines',
  ]) {
    for (const row of history.rows(name)) {
      if (row.clearing_decision_id === null) continue;
      const d = history.get('clearing_decisions', row.clearing_decision_id);
      if (name === 'journal_lines')
        check(history.get('journal_entries', row.entry_id).event_id === d.event_id);
    }
  }
  return Object.freeze({ ...deposits, decisions: history.index('clearing_decisions').size, retired });
}
