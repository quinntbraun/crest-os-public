import 'server-only';
import { closeProof, eventProofProfile } from './period-close-proof.ts';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { customerUuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { parseRecoveryJson, parseRetainedPeriodCloseJson } from '../tooling/recovery-json.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { feeSourceSqlRow } from './fee-source-hashes.ts';
import { unclassifiedSourceContext, unclassifiedSourceRow } from './unclassified-source-context.ts';
import {
  periodClosingSource,
  periodClosingBusinessSourceInventory,
  periodClosingSourceTypes,
} from './period-closing-source-columns.ts';
import {
  parsePeriodClosingBody,
  parsePeriodClosingReference,
  parsePeriodClosingResultWire,
} from './period-closing-contract.ts';
import { parsePeriodCloseSourceSnapshot } from './period-close-source-snapshot.ts';
import { preparePeriodClosingPlan, verifiedPeriodClosingPlan } from './period-closing-plan.ts';
import { verifyOwnerWorkspace167Source } from './owner-workspace167-source.ts';
import { verifyRetainedFinancialSourceAudit } from './retained-financial-source-audit.ts';
import { verifyPeriodClosingComponentReceipts } from './period-closing-component-history.ts';
import { verifyPeriodClosingCostHistory } from './period-closing-cost-history.ts';
import { verifyPeriodClosingReviewHistory } from './period-closing-review-history.ts';
import { verifyPeriodClosingEvidenceHistory } from './period-closing-evidence-history.ts';
import { verifyPeriodClosingWorkflowHistory } from './period-closing-workflow-history.ts';
import { verifyPeriodClosingBalanceHistory } from './period-closing-balance-history.ts';
import { verifyPeriodClosingRefundHistory } from './period-closing-refund-history.ts';
import { verifyPeriodClosingReconciliationHistory } from './period-closing-reconciliation-history.ts';
import { verifyPeriodClosingStatementPlanHistory } from './period-closing-statement-plan-history.ts';
import { verifyPeriodClosingClassificationHistory } from './period-closing-classification-history.ts';
import { verifyPeriodClosingOwnerHistory } from './period-closing-owner-history.ts';
import { verifyPeriodClosingCustodyStatusHistory } from './period-closing-custody-status-history.ts';
import { verifyPeriodClosingSetupHistory } from './period-closing-setup-history.ts';
import { verifyPeriodClosingComponentFingerprints } from './period-closing-component-fingerprints.ts';
import { verifyPeriodClosingCustodyOriginalHistory } from './period-closing-custody-original-history.ts';
import { captureHeldOwnerCandidateSource, formatHeldOwnerCandidateSource } from './held-owner-source.ts';
type Row = CurrentBusinessRows['sources'][number]['rows'][number];
function require(value: unknown): asserts value {
  if (!value) throw Error('PERIOD_CLOSING_SOURCE_REQUIRED');
}
function text(row: Row, key: string) {
  const value = row[key];
  require(typeof value === 'string');
  return value;
}
const closeJsonFields = new Set([
  'source_snapshot',
  'plan_material',
  'report_original',
  'reconciliation_ids',
  'exception_register',
  'source_confirmation',
]);
const json = (row: Row, key: string) =>
  closeJsonFields.has(key) ? parseRetainedPeriodCloseJson(text(row, key)) : parseRecoveryJson(text(row, key));
const digest = (value: unknown) => createHash('sha256').update(postgresJsonb(value)).digest('hex');
export async function verifyPeriodClosingCandidateSource(
  capture: CurrentBusinessRows,
  stream?: Readonly<{
    rows: AsyncIterable<Row>;
    onVerifiedRow: (row: Row, ordinal: number) => Promise<void>;
  }>,
) {
  require(
    capture.profile === 'crest.period-closing-business-candidate.v1' &&
      customerUuid(capture.businessId) &&
      capture.sources.length === 221,
  );
  require(
    isDeepStrictEqual(
      capture.sources.map((s) => ({ source: s.source, columns: s.columns })),
      periodClosingBusinessSourceInventory,
    ),
  );
  const source = (name: string) => {
    const result = capture.sources.find((s) => s.source === name);
    require(result);
    return result;
  };
  const added = source(periodClosingSource.source),
    priorSources = capture.sources.filter((s) => s !== added);
  require(
    isDeepStrictEqual(added.primaryKey, ['id']) && isDeepStrictEqual(added.types, periodClosingSourceTypes),
  );
  const prior = verifyOwnerWorkspace167Source({
    ...capture,
    profile: 'crest.current-business-rows.v25',
    sources: priorSources,
    recordCount: priorSources.reduce((n, s) => n + s.rows.length, 0),
  });
  require(capture.recordCount === capture.sources.reduce((n, s) => n + s.rows.length, 0));
  const index = (name: string, key = 'id') => {
    const rows = source(name).rows,
      map = new Map(rows.map((row) => [text(row, key), row]));
    require(map.size === rows.length);
    return map;
  };
  const operations = index('crest_private.operations', 'operation_id'),
    periods = index('crest.accounting_periods'),
    locks = index('crest.accounting_period_locks'),
    events = index('crest.financial_events'),
    reconciliations = index('crest.statement_reconciliations'),
    audits = source('crest_private.audit_events').rows,
    groups = source('crest.atomic_finance_groups').rows;
  const originalCustodyHistory = verifyPeriodClosingCustodyOriginalHistory(capture, operations);
  const groupRows = (rows: readonly Row[], key: string) => {
    const groups = new Map<string, Row[]>();
    for (const row of rows) {
      const id = text(row, key),
        group = groups.get(id) ?? [];
      group.push(row);
      groups.set(id, group);
    }
    return groups;
  };
  const entriesByEvent = groupRows(source('crest.journal_entries').rows, 'event_id'),
    linesByEntry = groupRows(source('crest.journal_lines').rows, 'entry_id'),
    eventHashes = new Map<string, { current: string; prior: string | undefined }>();
  // Edition 181 binds the immutable plan and evidence on every new book event.
  // The historical projection deliberately retains the same event columns.
  const bookSources = new Map<string, string>();
  const retained = unclassifiedSourceContext(capture);
  const plans = retained?.sources.find((s) => s.source === 'crest.book_adjustments');
  for (const plan of plans?.rows ?? []) {
    const id = text(plan, 'event_id'),
      hash = text(plan, 'source_sha256');
    require(events.has(id) && !bookSources.has(id) && /^[a-f0-9]{64}$/.test(hash));
    bookSources.set(id, hash);
  }
  const legacySources = new Map<string, string>();
  const references = retained?.sources.find((s) => s.source === 'crest.legacy_settlements');
  for (const reference of references?.rows ?? []) {
    if (reference.kind === 'register') {
      require(reference.event_id === null);
      continue;
    }
    const id = text(reference, 'event_id');
    const hash = text(reference, 'source_sha256');
    require(events.has(id) && !legacySources.has(id) && !bookSources.has(id) && /^[a-f0-9]{64}$/.test(hash));
    legacySources.set(id, hash);
  }
  // Closing evidence is versioned. Rebuild it from the complete physical rows.
  // Appended nullable fields must never rewrite a previously signed digest.
  function physical(name: string, row: Row) {
    const retained = unclassifiedSourceRow(capture, name, row);
    const value = retained
      ? feeSourceSqlRow(retained.source, retained.row)
      : feeSourceSqlRow(source(name), row);
    if (name === 'crest.journal_lines' && value.clearing_decision_id === null)
      delete value.clearing_decision_id;
    return value;
  }
  function eventHash(event: Row) {
    const id = text(event, 'id'),
      saved = eventHashes.get(id);
    if (saved) return saved;
    const order = (a: Row, b: Row) => text(a, 'id').localeCompare(text(b, 'id'));
    const entries = [...(entriesByEvent.get(id) ?? [])].sort(order);
    const lines = entries.flatMap((entry) => linesByEntry.get(text(entry, 'id')) ?? []).sort(order);
    const e = physical('crest.financial_events', event);
    const journals = entries.map((j) => physical('crest.journal_entries', j));
    const postings = lines.map((l) => physical('crest.journal_lines', l));
    const bookSourceSha256 = bookSources.get(id);
    const legacySourceSha256 = legacySources.get(id);
    const source = legacySourceSha256
      ? { ...e, legacySourceSha256 }
      : bookSourceSha256 ? { ...e, bookSourceSha256 } : e;
    const current = digest([source, journals, postings]);
    let prior: string | undefined;
    if (
      !bookSourceSha256 && !legacySourceSha256 &&
      e.unclassified_money_item_id === null &&
      postings.every(
        (p) => p.unclassified_money_item_id === null && !Object.hasOwn(p, 'clearing_decision_id'),
      )
    ) {
      delete e.unclassified_money_item_id;
      for (const p of postings) delete p.unclassified_money_item_id;
      prior = digest([e, journals, postings]);
    }
    const result = { current, prior };
    eventHashes.set(id, result);
    return result;
  }
  const seen = new Set<string>(),
    closingIds = new Set<string>(),
    lockIds = new Set<string>(),
    retiredIds = new Set<string>();
  let retirements = 0,
    postedOriginals = 0,
    componentReceipts = 0,
    componentOperationReferences = 0,
    projectedReviewRows = 0,
    selectedOriginalReviews = 0;
  require(!stream || added.rows.length === 0);
  for await (const row of stream?.rows ?? added.rows) {
    require(
      exact(row, added.columns) &&
        Object.values(row).every(
          (v) => typeof v === 'string' && !v.includes('\0') && Buffer.from(v).toString('utf8') === v,
        ) &&
        row.business_id === capture.businessId &&
        customerUuid(row.id) &&
        !closingIds.has(row.id),
    );
    const p = periods.get(text(row, 'period_id')),
      op = operations.get(text(row, 'operation_id')),
      lock = locks.get(text(row, 'lock_id'));
    require(p && op && lock && !seen.has(text(op, 'operation_id')) && !lockIds.has(text(lock, 'id')));
    const reference = parsePeriodClosingReference({
        operationId: row.operation_id,
        recoveryEpoch: row.recovery_epoch,
        closingId: row.id,
      }),
      body = parsePeriodClosingBody({
        reference,
        periodId: row.period_id,
        expectedGeneration: row.expected_generation,
        sourceSha256: row.source_snapshot_sha256,
        planSha256: row.plan_sha256,
        confirmation: json(row, 'source_confirmation'),
      });
    const wire = json(row, 'source_snapshot');
    require(exact(wire, ['snapshot', 'observedAt', 'sourceSha256']));
    const snapshot = wire.snapshot;
    require(
      exact(snapshot, [
        'profile',
        'baseSourceVersion',
        'businessId',
        'periodId',
        'periodGeneration',
        'periodState',
        'startsOn',
        'throughOn',
        'timeZone',
        'setup',
        'opening',
        'trialBalance',
        'postedEvents',
        'components',
        'completeExceptionInventory',
        'lockAuthorized',
        'lockPerformed',
      ]),
    );
    const binding = {
        businessId: capture.businessId,
        periodId: text(row, 'period_id'),
        generation: text(row, 'expected_generation'),
        startsOn: text(p, 'starts_on'),
        throughOn: text(p, 'through_on'),
        timeZone: text(p, 'time_zone'),
        state: 'open' as const,
      },
      parsed = await parsePeriodCloseSourceSnapshot(wire, binding),
      plan = verifiedPeriodClosingPlan(preparePeriodClosingPlan(parsed, body.confirmation));
    require(
      plan.evidence.state === 'ready' &&
        plan.planSha256 === row.plan_sha256 &&
        wire.sourceSha256 === row.source_snapshot_sha256 &&
        isDeepStrictEqual(json(row, 'plan_material'), plan.material) &&
        isDeepStrictEqual(json(row, 'report_original'), snapshot.trialBalance) &&
        digest(snapshot.trialBalance) === row.report_sha256 &&
        isDeepStrictEqual(json(row, 'exception_register'), plan.evidence.review.basis.exceptions),
    );
    const checked = parsePeriodClosingResultWire(
      { state: 'committed', receipt: json(op, 'result') },
      capture.businessId,
      reference,
      body,
    );
    require(checked.state === 'committed');
    const r = checked.receipt;
    require(
      row.locked_generation === r.lockedGeneration &&
        row.kind === r.kind &&
        row.created_by === r.actorId &&
        row.created_at === r.recordedAt &&
        row.reason === r.reason &&
        row.lock_id === r.lockId &&
        r.scope.startsOn === p.starts_on &&
        r.scope.throughOn === p.through_on &&
        r.scope.timeZone === p.time_zone &&
        String(r.scope.openingBoundary) === p.opening_boundary &&
        r.reportSha256 === row.report_sha256,
    );
    require(
      lock.period_id === r.periodId &&
        lock.generation === r.lockedGeneration &&
        lock.previous_generation === (r.previousGeneration === '0' ? null : r.previousGeneration) &&
        lock.state === 'locked' &&
        lock.created_by === r.actorId &&
        lock.operation_id === r.operationId &&
        lock.evidence_ref === 'crest.period-close:' + r.closingId,
    );
    require(
      exact(snapshot.components, [
        'workflow',
        'reconciliations',
        'balances',
        'physicalCounts',
        'balanceReviews',
        'outstanding',
        'workDisclosures',
        'costs',
        'costReviews',
        'costDuplicates',
        'duplicateReviews',
        'documentDuplicates',
        'documentReviews',
        'ownership',
        'custodyReviews',
        'ownerMatching',
        'taxClassifications',
        'suspense',
      ]),
    );
    verifyPeriodClosingComponentFingerprints(snapshot);
    const componentHistory = verifyPeriodClosingComponentReceipts(
      snapshot.components,
      capture.businessId,
      text(row, 'created_at'),
      operations,
    );
    componentReceipts += componentHistory.embeddedReceiptCount;
    componentOperationReferences += componentHistory.operationReferenceCount;
    verifyPeriodClosingCostHistory(
      capture,
      snapshot.components.costs as Record<string, unknown>,
      text(row, 'created_at'),
      operations,
    );
    const reviewHistory = verifyPeriodClosingReviewHistory(snapshot, text(row, 'created_at'), operations);
    projectedReviewRows += reviewHistory.projectedReviewRows;
    selectedOriginalReviews += reviewHistory.selectedOriginalReviews;
    verifyPeriodClosingEvidenceHistory(capture, snapshot, text(row, 'created_at'), operations);
    verifyPeriodClosingWorkflowHistory(capture, snapshot, text(row, 'created_at'), operations);
    verifyPeriodClosingBalanceHistory(capture, snapshot, text(row, 'created_at'), operations);
    verifyPeriodClosingRefundHistory(capture, snapshot, text(row, 'created_at'), operations);
    verifyPeriodClosingReconciliationHistory(capture, snapshot, text(row, 'created_at'), operations);
    verifyPeriodClosingStatementPlanHistory(capture, snapshot, text(row, 'created_at'), operations);
    verifyPeriodClosingClassificationHistory(capture, snapshot, text(row, 'created_at'), operations);
    verifyPeriodClosingOwnerHistory(capture, snapshot, text(row, 'created_at'), operations);
    verifyPeriodClosingCustodyStatusHistory(capture, snapshot, text(row, 'created_at'), operations);
    verifyPeriodClosingSetupHistory(
      capture,
      snapshot,
      text(row, 'created_at'),
      text(row, 'recovery_epoch'),
      operations,
    );
    const inventory = snapshot.components.reconciliations;
    require(
      inventory &&
        typeof inventory === 'object' &&
        'statements' in inventory &&
        Array.isArray(inventory.statements),
    );
    const ids: string[] = [];
    for (const statement of inventory.statements) {
      require(statement && typeof statement === 'object' && 'verification' in statement);
      const verification = statement.verification;
      require(verification && typeof verification === 'object' && 'state' in verification);
      if (verification.state !== 'current') continue;
      require(
        'receipt' in verification &&
          verification.receipt &&
          typeof verification.receipt === 'object' &&
          'reconciliationId' in verification.receipt &&
          customerUuid(verification.receipt.reconciliationId),
      );
      const id = verification.receipt.reconciliationId,
        rec = reconciliations.get(id);
      require(rec);
      const recOp = operations.get(text(rec, 'operation_id'));
      require(recOp && isDeepStrictEqual(json(recOp, 'result'), verification.receipt));
      ids.push(id);
    }
    const reconciliationIds = [...new Set(ids)].sort();
    require(
      isDeepStrictEqual(json(row, 'reconciliation_ids'), reconciliationIds) &&
        r.reconciliationCount === String(reconciliationIds.length) &&
        r.reconciliationIdsSha256 === digest(reconciliationIds) &&
        r.exceptionRegisterSha256 === digest(json(row, 'exception_register')) &&
        r.exceptionCount === String(plan.evidence.review.basis.exceptions.length),
    );
    const expected = [...events.values()]
      .filter(
        (e) =>
          text(e, 'effective_on') <= binding.throughOn && text(e, 'posted_at') <= text(row, 'created_at'),
      )
      .sort((a, b) =>
        (text(a, 'effective_on') + ':' + text(a, 'id')).localeCompare(
          text(b, 'effective_on') + ':' + text(b, 'id'),
        ),
      );
    if (expected.length > 10000) {
      function* postedFingerprints() {
        for (const event of expected) {
          yield text(event, 'effective_on') + ':' + text(event, 'id') + ':' + eventHash(event).current;
        }
      }
      require(isDeepStrictEqual(snapshot.postedEvents, closeProof(eventProofProfile, postedFingerprints())));
      postedOriginals += expected.length;
    } else {
      require(Array.isArray(snapshot.postedEvents));
      require(
        isDeepStrictEqual(
          snapshot.postedEvents.map((e) => {
            require(exact(e, ['eventId', 'effectiveOn', 'sourceSha256']));
            return e.eventId;
          }),
          expected.map((e) => e.id),
        ),
      );
      for (let i = 0; i < expected.length; i++) {
        const event = expected[i]!,
          original = snapshot.postedEvents[i],
          hash = eventHash(event);
        require(
          exact(original, ['eventId', 'effectiveOn', 'sourceSha256']) &&
            original.effectiveOn === event.effective_on &&
            (original.sourceSha256 === hash.current ||
              (hash.prior !== undefined &&
                !!snapshot.trialBalance &&
                typeof snapshot.trialBalance === 'object' &&
                'schemaVersion' in snapshot.trialBalance &&
                snapshot.trialBalance.schemaVersion === 15 &&
                original.sourceSha256 === hash.prior)),
        );
        postedOriginals++;
      }
    }
    require(
      op.command_type === 'finance.period.close' &&
        op.state === 'committed' &&
        op.schema_version === '1' &&
        op.result_schema_version === '1' &&
        op.actor_id === r.actorId &&
        op.created_by === r.actorId &&
        op.recovery_epoch === r.recoveryEpoch &&
        op.origin === 'manual' &&
        op.import_row_id === null &&
        op.payload_hash ===
          digest([op.command_type, 1, capture.businessId, r.actorId, r.recoveryEpoch, body]) &&
        !groups.some((g) => g.operation_id === r.operationId),
    );
    verifyRetainedFinancialSourceAudit(
      audits,
      op,
      'accounting_period_closes',
      r.closingId,
      'close',
      r.reason,
      r,
    );
    seen.add(r.operationId);
    closingIds.add(r.closingId);
    lockIds.add(r.lockId);
    if (stream) await stream.onVerifiedRow(row, closingIds.size);
  }
  for (const op of operations.values())
    if (op.command_type === 'finance.period.close.retire') {
      const value = json(op, 'result');
      require(value && typeof value === 'object' && !Array.isArray(value));
      const raw = value as Record<string, unknown>,
        reference = parsePeriodClosingReference({
          operationId: op.operation_id,
          recoveryEpoch: raw.originalEpoch,
          closingId: raw.closingId,
        }),
        checked = parsePeriodClosingResultWire(
          { state: 'retired', receipt: value },
          capture.businessId,
          reference,
        );
      require(checked.state === 'retired');
      const r = checked.receipt;
      require(
        !seen.has(r.operationId) &&
          !closingIds.has(r.closingId) &&
          !retiredIds.has(r.closingId) &&
          op.state === 'committed' &&
          op.schema_version === '1' &&
          op.result_schema_version === '1' &&
          op.actor_id === op.created_by &&
          op.recovery_epoch === r.reviewEpoch &&
          op.origin === 'manual' &&
          op.import_row_id === null &&
          !groups.some((g) => g.operation_id === r.operationId) &&
          ![...locks.values()].some((l) => l.operation_id === r.operationId) &&
          op.payload_hash ===
            digest([
              op.command_type,
              1,
              capture.businessId,
              op.actor_id,
              r.reviewEpoch,
              r.originalEpoch,
              r.operationId,
              r.closingId,
              r.reason,
            ]),
      );
      const audit = verifyRetainedFinancialSourceAudit(
        audits,
        op,
        'accounting_period_closes',
        r.closingId,
        'retire',
        r.reason,
        r,
      );
      require(audit.id === r.auditEventId);
      seen.add(r.operationId);
      retiredIds.add(r.closingId);
      retirements++;
    }
  for (const op of operations.values())
    if (op.command_type?.startsWith('finance.period.close')) require(seen.has(text(op, 'operation_id')));
  for (const audit of audits)
    if (audit.entity_kind === 'accounting_period_closes') require(seen.has(text(audit, 'operation_id')));
  for (const lock of locks.values())
    if (lock.evidence_ref?.startsWith('crest.period-close:')) require(lockIds.has(text(lock, 'id')));
  return Object.freeze({
    profile: 'crest.supplied-period-closing-records.v1' as const,
    closes: closingIds.size,
    retirements,
    postedOriginals,
    componentReceipts,
    componentOperationReferences,
    projectedReviewRows,
    selectedOriginalReviews,
    originalCustodyHistory,
    prior,
    all221DeclaredBusinessSourcesRetained: true as const,
    retainedReportPlanAndAuditVerified: true as const,
    postedEventOriginalsVerified: true as const,
    embeddedComponentReceiptsLinkedToOriginals: true as const,
    retainedCostInventoryMembershipVerified: true as const,
    retainedReviewSelectionsVerified: true as const,
    sourceComponentHistoryLinksVerified: true as const,
    normalRecoveryAdmission: false as const,
    completeBackup: false as const,
    realUseReady: false as const,
  });
}
export async function capturePeriodClosingCandidateSource(
  businessId: string,
  query: (sql: string, args: unknown[]) => Promise<unknown[]>,
  check: () => void,
) {
  const envelope = await captureHeldOwnerCandidateSource('closing', businessId, query, check);
  await verifyPeriodClosingCandidateSource(envelope.forRecoveryTools());
  return envelope;
}
export async function formatPeriodClosingCandidateSource(
  envelope: Awaited<ReturnType<typeof capturePeriodClosingCandidateSource>>,
  release: string,
) {
  await verifyPeriodClosingCandidateSource(envelope.forRecoveryTools());
  return formatHeldOwnerCandidateSource('closing', envelope, release);
}
