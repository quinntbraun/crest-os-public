import { indexedIdentityCheck } from './money-evidence-context.ts';
import 'server-only';
import { isDeepStrictEqual } from 'node:util';
import { customerDate } from '../customer/customer-contract.ts';
import { sourceTimestamp } from './fee-source-hashes.ts';
import { check, field, hash, json, object, type History, type Row } from './clearing-history.ts';
import { parseUnclassifiedInflowReturnRequest } from './unclassified-inflow-return-contract.ts';
import { verifyInflowReturnPreparation } from './unclassified-inflow-return-source.ts';
import {
  replayUnclassifiedInflowRanges,
  planUnclassifiedInflowReturnRanges,
} from './unclassified-inflow-ranges.ts';

type Slice = Readonly<{ offsetCents: string; cents: string }>;

// PostgreSQL stores the union as a multirange. The independent replay also
// retains availability dates, which may split two adjacent free portions.
function union(parts: readonly Slice[]) {
  const ranges: Slice[] = [];
  for (const part of parts) {
    const last = ranges.at(-1);
    if (last && BigInt(last.offsetCents) + BigInt(last.cents) === BigInt(part.offsetCents)) {
      ranges[ranges.length - 1] = {
        offsetCents: last.offsetCents,
        cents: String(BigInt(last.cents) + BigInt(part.cents)),
      };
    } else ranges.push(part);
  }
  return ranges;
}

function disposition(h: History, r: Row) {
  const bank = r.kind === undefined;
  return {
    id: r.id,
    businessId: h.business,
    itemId: r.item_id,
    fundingOriginId: bank ? r.funding_origin_id : object(json(r, 'review')).fundingOriginId,
    operationId: r.operation_id,
    eventId: r.event_id,
    groupSequence: String(h.sequence(r.event_id)),
    eventSequence: 1,
    componentSequence: 1,
    action: bank ? (r.action === 'return' ? 'classify' : 'reverse') : r.action,
    cause: bank ? 'mistaken_return' : r.cause,
    cents: r.cents,
    effectiveOn: r.effective_on,
    ranges: json(r, 'ranges'),
    reversesId: r.reverses_id,
    originalSourceSha256: bank ? r.original_source_sha256 : object(json(r, 'review')).originalSourceSha256,
    sourceSha256: r.source_sha256,
  };
}

function bankReturn(
  h: History,
  root: Row,
  r: Row,
  history: ReturnType<typeof disposition>[],
  prior: ReturnType<typeof replayUnclassifiedInflowRanges>,
) {
  const actor = field(r, 'created_by'),
    id = field(r, 'id'),
    itemId = field(root, 'id'),
    originId = field(root, 'funding_origin_id');
  const body = parseUnclassifiedInflowReturnRequest(json(r, 'request'), h.business, actor);
  const ref = body.reference,
    review = object(json(r, 'review_context')),
    ranges = json(r, 'ranges');
  check(
    body.action === r.action &&
      body.itemId === itemId &&
      body.fundingOriginId === originId &&
      r.funding_origin_id === originId &&
      ref.returnId === id &&
      ref.operationId === r.operation_id &&
      ref.moneyMovementId === r.money_movement_id &&
      body.reversesId === r.reverses_id &&
      body.originalSourceSha256 === r.original_source_sha256 &&
      body.cents === r.cents &&
      body.effectiveOn === r.effective_on &&
      body.sourceSha256 === review.sourceSha256 &&
      body.expectedRevision === String(history.length) &&
      r.source_version === '1' &&
      review.unidentifiedCents === prior.unidentifiedCents &&
      r.unidentified_after ===
        String(BigInt(prior.unidentifiedCents) + (r.action === 'return' ? -1n : 1n) * BigInt(body.cents)),
  );
  const digest = hash([
    'crest.unclassified-inflow-return-source.v1',
    1,
    h.business,
    id,
    itemId,
    originId,
    r.action,
    r.cents,
    r.effective_on,
    ranges,
    r.event_id,
    r.money_movement_id,
    r.evidence_id,
    r.channel_version_id,
    r.clearing_mapping_id,
    r.reverses_id,
    r.original_source_sha256,
    r.revision,
    r.unidentified_after,
    r.operation_id,
    actor,
    sourceTimestamp(field(r, 'created_at')),
    body,
    review,
  ]);
  check(r.source_sha256 === digest && body.rangeSelectionSha256 === hash(ranges));
  const receipt = {
    schemaVersion: 1,
    businessId: h.business,
    returnId: id,
    itemId,
    fundingOriginId: originId,
    operationId: r.operation_id,
    eventId: r.event_id,
    moneyMovementId: r.money_movement_id,
    externalEvidenceId: r.evidence_id,
    body,
    ranges,
    revision: r.revision,
    unidentifiedCents: r.unidentified_after,
    sourceSha256: digest,
  };
  const op = h.operation(
    r.operation_id,
    'finance.unclassified_inflow.return',
    actor,
    body,
    receipt,
    'unclassified_inflow_returns',
    id,
    'record',
    body.reason,
  );
  check(op.recovery_epoch === ref.recoveryEpoch);

  const { banking, selection, historyCount, externalEvidenceCount, ...common } = review;
  const bank = object(banking);
  const externalEvidence =
    bank.identityCheck === indexedIdentityCheck ? [] : h.identities(h.sequence(r.event_id));
  check(
    historyCount === history.length &&
      externalEvidenceCount === externalEvidence.length &&
      isDeepStrictEqual(common.root, {
        itemId,
        fundingOriginId: originId,
        originalCents: root.cents,
        actualOn: root.actual_on,
        initialEventId: root.event_id,
        groupSequence: String(h.sequence(root.event_id)),
        originalEvidenceSha256: root.evidence_sha256,
      }),
  );
  const context = verifyInflowReturnPreparation(
    {
      ...common,
      history,
      banking: { ...bank, externalEvidence },
      selection: { ...object(selection), ranges },
      availableRanges: union(prior.availableRanges),
    },
    h.business,
    ref.recoveryEpoch,
    actor,
    {
      itemId,
      fundingOriginId: originId,
      channelId: body.channel.channelId,
      effectiveOn: r.effective_on,
      action: r.action,
      cents: r.cents,
      reversesId: r.reverses_id,
    },
  );
  check(object(context.selection).sha256 === body.rangeSelectionSha256);
  const channel = h.get('money_channel_versions', r.channel_version_id),
    mapping = h.get('account_mapping_versions', r.clearing_mapping_id);
  const evidence = h.get('external_money_evidence', r.evidence_id),
    movement = h.get('money_movements', r.money_movement_id);
  const identity = body.externalEvidence,
    channelReview = object(bank.channel),
    mappingReview = object(bank.clearingMapping);
  check(
    channel.id === channelReview.versionId &&
      channel.channel_id === body.channel.channelId &&
      channel.version === body.channel.version &&
      channel.active === 'true' &&
      channel.ownership_scope === 'dedicated_business' &&
      field(channel, 'effective_from') <= body.effectiveOn &&
      channel.account_id === object(channelReview.channel).accountId &&
      channel.provider_namespace === object(channelReview.channel).providerNamespace &&
      mappingReview.id === mapping.id &&
      mappingReview.accountId === mapping.account_id &&
      mapping.purpose === 'unidentified_inflow' &&
      mapping.account_id === h.get('account_mapping_versions', root.clearing_mapping_id).account_id,
  );
  check(
    identity.envelopeId === evidence.id &&
      evidence.provider_namespace === channel.provider_namespace &&
      evidence.external_account_id === channel.account_id &&
      evidence.id_namespace === identity.identity.namespace &&
      evidence.external_id === identity.identity.id &&
      evidence.raw_reference === identity.rawReference &&
      evidence.normalization_rule === 'exact_case_v1' &&
      evidence.confirmed_on === body.effectiveOn &&
      evidence.currency === 'USD' &&
      evidence.signed_cents === identity.signedCents &&
      movement.signed_cents === identity.signedCents &&
      movement.evidence_id === evidence.id &&
      movement.account_id === channel.account_id &&
      movement.event_id === r.event_id &&
      movement.unclassified_money_item_id === itemId,
  );
  const debit = r.action === 'return';
  const { event } = h.posting(r, op, 'P35', itemId, review.businessOn, [
    {
      purpose: 'unclassified_inflow_return_clearing',
      account: field(mapping, 'account_id'),
      mapping: field(mapping, 'id'),
      debit,
    },
    {
      purpose: 'unclassified_inflow_return_money',
      account: field(channel, 'account_id'),
      mapping: null,
      debit: !debit,
      movement: ref.moneyMovementId,
    },
  ]);
  check(
    event.period_id === object(bank.period).id && event.period_generation === object(bank.period).generation,
  );
}

// Match each original deposit to its complete ordered history. Return and
// identification share one revision counter, including partial corrections.
export function verifyIdentifiedInflows(h: History) {
  let returns = 0,
    identified = 0,
    open = 0n;
  for (const root of h.rows('unclassified_money_items')) {
    if (root.kind !== 'inflow') continue;
    const id = field(root, 'id');
    const changes = [
      ...h.linked('unclassified_inflow_returns', 'item_id', id),
      ...h.linked('clearing_decisions', 'item_id', id),
    ].sort((a, b) => (h.sequence(a.event_id) < h.sequence(b.event_id) ? -1 : 1));
    const history: ReturnType<typeof disposition>[] = [];
    const binding = {
      businessId: h.business,
      itemId: id,
      fundingOriginId: field(root, 'funding_origin_id'),
      originalCents: field(root, 'cents'),
      actualOn: field(root, 'actual_on'),
      groupSequence: String(h.sequence(root.event_id)),
      asOfOn: field(root, 'actual_on'),
    };
    let remaining = BigInt(binding.originalCents);
    for (const r of changes) {
      const bank = r.kind === undefined,
        review = object(json(r, bank ? 'review_context' : 'review'));
      check(customerDate(review.businessOn) && r.revision === String(history.length + 1));
      binding.asOfOn = review.businessOn;
      if (bank) {
        bankReturn(h, root, r, history, replayUnclassifiedInflowRanges(binding, history));
        returns++;
      } else {
        check(
          r.kind === 'inflow' &&
            review.historySha256 ===
              hash([id, root.evidence_sha256, root.cents, root.funding_origin_id, history]) &&
            review.fundingOriginId === root.funding_origin_id &&
            review.unresolvedCents === String(remaining),
        );
        if (r.action === 'classify') {
          const selected = planUnclassifiedInflowReturnRanges(
            binding,
            history,
            field(r, 'cents'),
            field(r, 'effective_on'),
          );
          check(isDeepStrictEqual(union(selected.ranges), json(r, 'ranges')));
        }
        identified++;
      }
      const change = disposition(h, r);
      remaining += (change.action === 'classify' ? -1n : 1n) * BigInt(field(r, 'cents'));
      check(
        remaining >= 0n &&
          remaining <= BigInt(binding.originalCents) &&
          (bank ? r.unidentified_after : review.remainingCents) === String(remaining),
      );
      history.push(change);
    }
    check(replayUnclassifiedInflowRanges(binding, history).unidentifiedCents === String(remaining));
    open += remaining;
  }
  check(
    returns === h.rows('unclassified_inflow_returns').length &&
      identified === h.rows('clearing_decisions').filter((d) => d.kind === 'inflow').length,
  );
  return { returns, identified, unidentifiedCents: String(open) };
}
