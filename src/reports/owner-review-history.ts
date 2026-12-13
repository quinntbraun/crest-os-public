import 'server-only';
import { clearingHistory, check, field, json, type History } from '../bookkeeping/clearing-history.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { parseReviewReceipt, parseReviewResult, parseReviewSave, type Receipt } from './owner-review.ts';
import { fields } from './history-csv.ts';

const commands = {
  cost: 'owner.cost.review',
  duplicate: 'owner.lead.review',
  stage: 'owner.history.stage',
  decide: 'owner.history.decide',
  retire: 'owner.review.retire',
} as const;
const names = new Set<string>(Object.values(commands));

// Derive the submitted command from the saved receipt. Retained names, totals
// and duplicate classifications are evidence, never inputs to the write.
function original(saved: Receipt) {
  const { kind, previous, reason } = saved;
  const target = kind === 'retire' || kind === 'stage' ? null : saved.target;
  let data: unknown = saved.data;
  if (kind === 'cost')
    data = {
      complete: saved.data.complete,
      travelCents: saved.data.travelCents,
      parts: saved.data.parts.map(({ line, cents }) => ({ line, cents })),
    };
  if (kind === 'decide') data = { decision: saved.data.decision };
  if (kind === 'stage') {
    const { source, fileSha256, mapping, amountUnit, rows } = saved.data;
    data = {
      source,
      fileSha256,
      mapping,
      amountUnit,
      rows: rows.map((row) => Object.fromEntries(['row' as const, ...fields].map((key) => [key, row[key]]))),
    };
  }
  return parseReviewSave({
    operationId: saved.operationId,
    reviewEpoch: saved.recoveryEpoch,
    body: { kind, target, previous, reason, data },
  });
}

function cost(
  h: History,
  saved: Receipt & { kind: 'cost' },
  allocated: Map<string, bigint>,
  prior: Receipt | undefined,
) {
  h.get('jobs', saved.target);
  if (prior?.kind === 'cost') {
    for (const part of prior.data.parts)
      allocated.set(part.line, (allocated.get(part.line) ?? 0n) - BigInt(part.cents));
  }
  for (const part of saved.data.parts) {
    const line = h.get('journal_lines', part.line),
      account = h.get('accounts', line.account_id);
    const event = h.get('financial_events', h.get('journal_entries', line.entry_id).event_id);
    const available = BigInt(field(line, 'debit_cents')) - BigInt(field(line, 'credit_cents'));
    const used = (allocated.get(part.line) ?? 0n) + BigInt(part.cents);
    check(
      account.account_type === 'expense' &&
        event.template !== 'P27' &&
        event.id === part.event &&
        event.effective_on === part.date &&
        account.code === part.account &&
        String(available) === part.amount &&
        (available > 0n
          ? BigInt(part.cents) > 0n && used <= available
          : BigInt(part.cents) < 0n && used >= available),
    );
    allocated.set(part.line, used);
  }
}

export function verifyOwnerReviews(capture: CurrentBusinessRows) {
  const h = clearingHistory(capture);
  const heads = new Map<string, Receipt>(),
    stages = new Map<string, Receipt>(),
    allocated = new Map<string, bigint>();
  const decided = new Set<string>(),
    external = new Set<string>(),
    lines = new Set<string>();
  const ordered = h
    .rows('crest_private.operations')
    .filter((op) => names.has(op.command_type ?? ''))
    .map((op) => ({
      op,
      saved: parseReviewReceipt(json(op, 'result'), capture.businessId),
    }))
    .sort(
      (a, b) =>
        field(a.op, 'committed_at').localeCompare(field(b.op, 'committed_at')) ||
        a.saved.operationId.localeCompare(b.saved.operationId),
    );
  for (const { op, saved } of ordered) {
    const { kind, target, operationId } = saved;
    const request = original(saved);
    check(
      op.operation_id === operationId &&
        op.recovery_epoch === saved.recoveryEpoch &&
        parseReviewResult({ state: 'committed', receipt: saved }, h.business, request).state ===
          'committed' &&
        h.linked('atomic_finance_groups', 'operation_id', operationId).length === 0,
    );
    h.operation(
      operationId,
      commands[kind],
      saved.actorId,
      request.body,
      saved,
      'owner_reviews',
      operationId,
      kind,
      saved.reason,
    );
    check(h.linked('crest_private.audit_events', 'operation_id', operationId)[0]?.id === saved.auditEventId);
    const key = kind + ':' + target,
      prior = heads.get(key);
    check(
      saved.previous === (prior?.operationId ?? null) &&
        BigInt(saved.sequence) === BigInt(prior?.sequence ?? '0') + 1n,
    );
    if (kind === 'cost') cost(h, saved, allocated, prior);
    if (kind === 'duplicate') {
      h.get('leads', target);
      if (saved.data.original !== null) h.get('leads', saved.data.original);
      else check(prior?.kind === 'duplicate' && prior.data.original !== null);
    }
    if (kind === 'stage') stages.set(operationId, saved);
    if (kind === 'decide') {
      const stage = stages.get(target);
      check(
        stage?.kind === 'stage' && !decided.has(target) && stage.data.fileSha256 === saved.data.fileSha256,
      );
      decided.add(target);
      const accepted =
        saved.data.decision === 'discard'
          ? []
          : stage.data.rows.filter((row) => row.result === 'create' || row.result === 'similar');
      check(accepted.length === saved.data.accepted);
      for (const row of accepted) {
        const name = stage.data.source.toLowerCase(),
          key = JSON.stringify([name, stage.data.fileSha256, row.row]);
        check(!lines.has(key));
        lines.add(key);
        if (row.externalId) {
          const identity = JSON.stringify([name, row.externalId.toLowerCase()]);
          check(!external.has(identity));
          external.add(identity);
        }
      }
    }
    heads.set(key, saved);
  }
  for (const audit of h.rows('crest_private.audit_events')) {
    if (audit.entity_kind === 'owner_reviews') check(h.checked.has(field(audit, 'operation_id')));
  }
  return Object.freeze({
    reviews: ordered.length,
    batches: stages.size,
    decided: decided.size,
    accepted: lines.size,
  });
}
