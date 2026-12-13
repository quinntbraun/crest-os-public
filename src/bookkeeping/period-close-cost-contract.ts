import {
  parseSupplierCancellationOutcome,
  parseSupplierCancellationReference,
} from './expenses/supplier-draft-cancellation-contract.ts';
import {
  customerDate,
  customerUuid,
  customerVersion,
  exactCustomerObject as exact,
} from '../customer/customer-contract.ts';
import { expenseHistory } from './expenses/expense-contract.ts';
import { parseSupplierBillDraftRevision } from './expenses/supplier-bill-draft-contract.ts';
export type PeriodCloseCostBinding = Readonly<{
  businessId: string;
  periodId: string;
  generation: string;
  state: 'open' | 'locked';
  startsOn: string;
  throughOn: string;
  timeZone: string;
  openingBoundary: boolean;
}>;
function require(value: unknown): asserts value {
  if (!value) throw Error('PERIOD_CLOSE_COST_REVIEW_REQUIRED');
}
const hash = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export function parsePeriodCloseCostInventoryWire(value: unknown, binding: PeriodCloseCostBinding) {
  require(
    customerUuid(binding.businessId) &&
      customerUuid(binding.periodId) &&
      customerVersion(binding.generation, true) &&
      customerDate(binding.startsOn) &&
      customerDate(binding.throughOn) &&
      binding.startsOn <= binding.throughOn &&
      typeof binding.openingBoundary === 'boolean' &&
      (binding.state === 'open' || binding.state === 'locked') &&
      (BigInt(binding.generation) % 2n === 1n) === (binding.state === 'locked'),
  );
  const hasProof = value !== null && typeof value === 'object' && Object.hasOwn(value, 'postedCostProof');
  const v3 =
    value !== null &&
    typeof value === 'object' &&
    'profile' in value &&
    value.profile === 'crest.period-close-cost-inventory.v3';
  const v2 =
    v3 ||
    (value !== null &&
      typeof value === 'object' &&
      'profile' in value &&
      value.profile === 'crest.period-close-cost-inventory.v2');
  require(
    exact(value, [
      'profile',
      'businessId',
      'periodId',
      'periodGeneration',
      'periodState',
      'startsOn',
      'throughOn',
      'timeZone',
      'openingBoundary',
      'expenseRevisions',
      'billRevisions',
      'postedExpenses',
      'postedBills',
      'knownCostSourcesRead',
      'completeExceptionInventory',
      'lockAuthorized',
      'lockPerformed',
      'sourceSha256',
      ...(v2 ? ['approvedCutover'] : []),
      ...(v3 ? ['supplierCancellations'] : []),
      ...(hasProof ? ['postedCostProof', 'proofFrom'] : []),
    ]) &&
      value.profile ===
        (v3
          ? 'crest.period-close-cost-inventory.v3'
          : v2
            ? 'crest.period-close-cost-inventory.v2'
            : 'crest.period-close-cost-inventory.v1') &&
      value.businessId === binding.businessId &&
      value.periodId === binding.periodId &&
      value.periodGeneration === binding.generation &&
      value.periodState === binding.state &&
      value.startsOn === binding.startsOn &&
      value.throughOn === binding.throughOn &&
      value.timeZone === binding.timeZone &&
      value.openingBoundary === binding.openingBoundary &&
      value.knownCostSourcesRead === true &&
      value.completeExceptionInventory === false &&
      value.lockAuthorized === false &&
      value.lockPerformed === false &&
      hash(value.sourceSha256),
  );
  for (const key of ['expenseRevisions', 'billRevisions', 'postedExpenses', 'postedBills'] as const)
    require(Array.isArray(value[key]) && value[key].length <= 10000);
  const sourceSha256 = value.sourceSha256;
  const cutover = v2 ? value.approvedCutover : null;
  require(!v2 || cutover !== null);
  if (cutover !== null)
    require(
      exact(cutover, ['cutoverId', 'approvalId', 'cutoverOn', 'timeZone']) &&
        customerUuid(cutover.cutoverId) &&
        customerUuid(cutover.approvalId) &&
        customerDate(cutover.cutoverOn) &&
        cutover.cutoverOn <= binding.startsOn &&
        cutover.timeZone === binding.timeZone &&
        (!binding.openingBoundary || cutover.cutoverOn === binding.startsOn),
    );
  const approvedCutover =
    cutover === null
      ? null
      : Object.freeze({
          cutoverId: cutover.cutoverId as string,
          approvalId: cutover.approvalId as string,
          cutoverOn: cutover.cutoverOn as string,
          timeZone: cutover.timeZone as string,
        });
  let proof;
  if (hasProof) {
    const p = value.postedCostProof;
    require(
      exact(p, ['profile', 'count', 'sha256']) &&
        p.profile === 'crest.period-close-posted-costs.v1' &&
        customerVersion(p.count) &&
        hash(p.sha256),
    );
    require(
      customerDate(value.proofFrom) &&
        value.proofFrom <= binding.startsOn &&
        (!approvedCutover || approvedCutover.cutoverOn === value.proofFrom) &&
        (!binding.openingBoundary || value.proofFrom === binding.startsOn),
    );
    proof = Object.freeze({ profile: p.profile, count: p.count, sha256: p.sha256 });
  }
  const expenses = expenseHistory(value.expenseRevisions, binding.businessId),
    operations = new Set(expenses.rows.map((row) => row.operationId));
  const bills = (value.billRevisions as unknown[])
      .map((row) => parseSupplierBillDraftRevision(row, binding.businessId))
      .sort((a, b) =>
        a.billId < b.billId ? -1 : a.billId > b.billId ? 1 : BigInt(a.revision) < BigInt(b.revision) ? -1 : 1,
      ),
    latestBills = new Map<string, (typeof bills)[number]>();
  for (const row of bills) {
    const prior = latestBills.get(row.billId);
    require(
      !operations.has(row.operationId) &&
        BigInt(row.revision) === BigInt(prior?.revision ?? '0') + 1n &&
        (!prior || prior.recordedAt <= row.recordedAt),
    );
    operations.add(row.operationId);
    latestBills.set(row.billId, row);
  }
  const expenseVersions = new Map(expenses.rows.map((row) => [row.expenseId + ':' + row.revision, row]));
  const billVersions = new Map(bills.map((row) => [row.billId + ':' + row.revision, row]));
  const postIds = new Set<string>(),
    postedExpenses = (value.postedExpenses as unknown[]).map((row) => {
      require(
        exact(row, ['id', 'expenseId', 'revision', 'incurredOn', 'paidOn', 'grossCents', 'sourceSha256']) &&
          customerUuid(row.id) &&
          customerUuid(row.expenseId) &&
          customerVersion(row.revision) &&
          customerDate(row.incurredOn) &&
          customerDate(row.paidOn) &&
          row.incurredOn <= row.paidOn &&
          customerVersion(row.grossCents) &&
          hash(row.sourceSha256) &&
          !postIds.has(row.id),
      );
      postIds.add(row.id);
      const original = expenseVersions.get(row.expenseId + ':' + row.revision);
      require(
        original &&
          !original.payload.voided &&
          original.payload.paidOn === row.paidOn &&
          original.payload.amountCents === row.grossCents,
      );
      return Object.freeze({
        id: row.id,
        expenseId: row.expenseId,
        revision: row.revision,
        incurredOn: row.incurredOn,
        paidOn: row.paidOn,
        grossCents: row.grossCents,
        sourceSha256: row.sourceSha256,
      });
    }),
    postedBills = (value.postedBills as unknown[]).map((row) => {
      require(
        exact(row, ['id', 'billId', 'revision', 'incurredOn', 'grossCents', 'sourceSha256']) &&
          customerUuid(row.id) &&
          customerUuid(row.billId) &&
          customerVersion(row.revision) &&
          customerDate(row.incurredOn) &&
          customerVersion(row.grossCents) &&
          hash(row.sourceSha256) &&
          !postIds.has(row.id),
      );
      postIds.add(row.id);
      const original = billVersions.get(row.billId + ':' + row.revision);
      require(
        original &&
          original.payload.incurredOn === row.incurredOn &&
          original.payload.grossCents === row.grossCents,
      );
      return Object.freeze({
        id: row.id,
        billId: row.billId,
        revision: row.revision,
        incurredOn: row.incurredOn,
        grossCents: row.grossCents,
        sourceSha256: row.sourceSha256,
      });
    });
  const expensePosts = new Map(postedExpenses.map((row) => [row.expenseId, row]));
  const billPosts = new Map(postedBills.map((row) => [row.billId, row]));
  require(expensePosts.size === postedExpenses.length && billPosts.size === postedBills.length);
  const expenseRoots = new Set(
    expenses.rows.filter((row) => row.payload.paidOn <= binding.throughOn).map((row) => row.expenseId),
  );
  const billRoots = new Set(
    bills.filter((row) => row.payload.incurredOn <= binding.throughOn).map((row) => row.billId),
  );
  for (const row of postedExpenses) if (row.incurredOn <= binding.throughOn) expenseRoots.add(row.expenseId);
  for (const row of postedBills) if (row.incurredOn <= binding.throughOn) billRoots.add(row.billId);
  require(
    expenses.latest.every((row) => expenseRoots.has(row.expenseId)) &&
      bills.every((row) => billRoots.has(row.billId)),
  );
  const cancelledBillIds = new Set<string>();
  let previousCancellation = '';
  require(!v3 || (Array.isArray(value.supplierCancellations) && value.supplierCancellations.length <= 10000));
  const supplierCancellations = Object.freeze(
    (v3 ? (value.supplierCancellations as unknown[]) : []).map((raw) => {
      require(raw !== null && typeof raw === 'object' && !Array.isArray(raw));
      const r = raw as Record<string, unknown>,
        reference = parseSupplierCancellationReference({
          operationId: r.operationId,
          recoveryEpoch: r.recoveryEpoch,
          billId: r.billId,
          revision: r.revision,
        }),
        outcome = parseSupplierCancellationOutcome(
          { state: 'committed', receipt: raw },
          binding.businessId,
          reference,
        );
      require(outcome.state === 'committed');
      const receipt = outcome.receipt,
        latest = latestBills.get(receipt.billId),
        retained =
          receipt.profile === 'crest.supplier-bill-duplicate-cancellation.v1'
            ? billVersions.get(receipt.retainedBillId + ':' + receipt.retainedRevision)
            : expenseVersions.get(receipt.retainedExpenseId + ':' + receipt.retainedRevision);
      require(
        receipt.billId > previousCancellation &&
          latest &&
          latest.revision === receipt.revision &&
          JSON.stringify(latest) === JSON.stringify(receipt.draft) &&
          !billPosts.has(receipt.billId) &&
          !operations.has(receipt.operationId) &&
          ((receipt.profile === 'crest.supplier-bill-duplicate-cancellation.v1'
            ? receipt.retainedDraft.payload.incurredOn
            : receipt.retainedExpense.payload.paidOn) > binding.throughOn ||
            (receipt.profile === 'crest.supplier-bill-duplicate-cancellation.v1'
              ? latestBills.has(receipt.retainedBillId)
              : expenseRoots.has(receipt.retainedExpenseId))) &&
          (!(receipt.profile === 'crest.supplier-bill-duplicate-cancellation.v1'
            ? latestBills.has(receipt.retainedBillId)
            : expenseRoots.has(receipt.retainedExpenseId)) ||
            (retained &&
              JSON.stringify(retained) ===
                JSON.stringify(
                  receipt.profile === 'crest.supplier-bill-duplicate-cancellation.v1'
                    ? receipt.retainedDraft
                    : receipt.retainedExpense,
                ))),
      );
      previousCancellation = receipt.billId;
      operations.add(receipt.operationId);
      cancelledBillIds.add(receipt.billId);
      return receipt;
    }),
  );
  const cancellationEdges = new Map(
      supplierCancellations.map((row) => [
        row.billId,
        row.profile === 'crest.supplier-bill-duplicate-cancellation.v1' ? row.retainedBillId : undefined,
      ]),
    ),
    checked = new Set<string>();
  for (const start of cancelledBillIds) {
    if (checked.has(start)) continue;
    const path = new Set<string>();
    let current: string | undefined = start;
    while (current && cancellationEdges.has(current) && !checked.has(current)) {
      require(!path.has(current));
      path.add(current);
      current = cancellationEdges.get(current);
    }
    for (const id of path) checked.add(id);
  }
  const beforeCutover = (date: string) =>
    approvedCutover ? date < approvedCutover.cutoverOn : binding.openingBoundary && date < binding.startsOn;
  const paidExpenses = new Set(
    postedExpenses.filter((p) => p.paidOn <= binding.throughOn).map((p) => p.expenseId),
  );
  const incurredBills = new Set(
    postedBills.filter((p) => p.incurredOn <= binding.throughOn).map((p) => p.billId),
  );
  const pendingExpenses = expenses.latest.filter(
    (row) =>
      !row.payload.voided &&
      row.payload.paidOn <= binding.throughOn &&
      !beforeCutover(row.payload.paidOn) &&
      !paidExpenses.has(row.expenseId),
  );
  const pendingBills = [...latestBills.values()].filter(
    (row) =>
      !cancelledBillIds.has(row.billId) &&
      row.payload.incurredOn <= binding.throughOn &&
      !beforeCutover(row.payload.incurredOn) &&
      !incurredBills.has(row.billId),
  );
  const movedOutsidePeriod = [
    ...expenses.latest
      .filter((row) => !row.payload.voided && row.payload.paidOn > binding.throughOn)
      .map((row) => ({
        kind: 'expense' as const,
        sourceId: row.expenseId,
        revision: row.revision,
        operationId: row.operationId,
        latestOn: row.payload.paidOn,
      })),
    ...[...latestBills.values()]
      .filter((row) => !cancelledBillIds.has(row.billId) && row.payload.incurredOn > binding.throughOn)
      .map((row) => ({
        kind: 'supplier_bill' as const,
        sourceId: row.billId,
        revision: row.revision,
        operationId: row.operationId,
        latestOn: row.payload.incurredOn,
      })),
  ];
  const preCutoverSources = [
    ...expenses.latest
      .filter((row) => !row.payload.voided && beforeCutover(row.payload.paidOn))
      .map((row) => ({ kind: 'expense' as const, sourceId: row.expenseId, operationId: row.operationId })),
    ...[...latestBills.values()]
      .filter((row) => !cancelledBillIds.has(row.billId) && beforeCutover(row.payload.incurredOn))
      .map((row) => ({ kind: 'supplier_bill' as const, sourceId: row.billId, operationId: row.operationId })),
  ];
  return Object.freeze({
    ...(proof ? { postedCostProof: proof, proofFrom: value.proofFrom } : {}),
    profile: v3
      ? ('crest.period-close-cost-inventory.v3' as const)
      : v2
        ? ('crest.period-close-cost-inventory.v2' as const)
        : ('crest.period-close-cost-inventory.v1' as const),
    approvedCutover,
    supplierCancellations,
    ...binding,
    sourceSha256,
    expenseRevisions: expenses.rows,
    billRevisions: Object.freeze(bills),
    postedExpenses: Object.freeze(postedExpenses),
    postedBills: Object.freeze(postedBills),
    pendingExpenses: Object.freeze(pendingExpenses),
    pendingBills: Object.freeze(pendingBills),
    movedOutsidePeriod: Object.freeze(movedOutsidePeriod),
    preCutoverSources: Object.freeze(preCutoverSources),
    knownCostSourcesRead: true as const,
    completeExceptionInventory: false as const,
    lockAuthorized: false as const,
    lockPerformed: false as const,
  });
}
