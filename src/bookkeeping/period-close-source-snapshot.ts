import 'server-only';
import { eventProofProfile, validCloseProof } from './period-close-proof.ts';
import { createHash } from 'node:crypto';
import {
  customerUuid,
  customerDate,
  customerInstant,
  customerVersion,
  exactCustomerObject as exact,
} from '../customer/customer-contract.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { readPeriodCloseOwnerWorkspace } from './period-close-owner-workspace.ts';
export const periodCloseSourceReaders = {
  workflow: 'read_fictional_period_close_workflow_inventory',
  reconciliations: 'read_fictional_period_close_reconciliation_inventory',
  balances: 'read_fictional_period_close_balance_controls_v6',
  physicalCounts: 'read_fictional_period_close_physical_counts_v167',
  balanceReviews: 'read_fictional_period_close_balance_reviews_v167',
  outstanding: 'read_fictional_period_close_outstanding_inventory',
  workDisclosures: 'read_fictional_period_close_work_disclosures',
  costs: 'read_fictional_period_close_cost_inventory_v3',
  costReviews: 'read_fictional_close_cost_reviews',
  costDuplicates: 'read_fictional_period_close_cost_duplicates',
  duplicateReviews: 'read_fictional_close_duplicate_reviews',
  documentDuplicates: 'read_fictional_period_close_document_duplicates',
  documentReviews: 'read_fictional_close_document_duplicate_reviews',
  ownership: 'read_fictional_period_close_owner_ownership_inventory',
  custodyReviews: 'read_fictional_period_close_custody_reviews_v2',
  ownerMatching: 'read_fictional_period_close_owner_matching',
  taxClassifications: 'read_fictional_period_close_tax_classifications',
  suspense: 'read_fictional_period_close_suspense_inventory',
} as const;
type Binding = Readonly<{
  businessId: string;
  periodId: string;
  generation: string;
  startsOn: string;
  throughOn: string;
  timeZone: string;
  state: 'open' | 'locked';
}>;
type SnapshotResult = Readonly<{
  profile: 'crest.verified-period-close-source-snapshot.v1';
  sourceSha256: string;
  workspace: Awaited<ReturnType<typeof readPeriodCloseOwnerWorkspace>>;
  knownSourcesCaptured: true;
  completeExceptionInventory: false;
  lockAuthorized: false;
  lockPerformed: false;
}>;
const verifiedSnapshots = new WeakMap<
  object,
  Readonly<{
    binding: Binding;
    result: SnapshotResult;
    raw: Readonly<Record<string, unknown>>;
    observedAt: string;
  }>
>();
export function verifiedPeriodCloseSourceSnapshot(value: unknown) {
  require(value && typeof value === 'object' && verifiedSnapshots.has(value));
  return verifiedSnapshots.get(value)!;
}
function require(value: unknown): asserts value {
  if (!value) throw Error('PERIOD_CLOSE_SOURCE_SNAPSHOT_REQUIRED');
}
function object(value: unknown): asserts value is Record<string, unknown> {
  require(value && typeof value === 'object' && !Array.isArray(value));
}
function freezeJson<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeJson(child);
    Object.freeze(value);
  }
  return value;
}
export async function parsePeriodCloseSourceSnapshot(input: unknown, binding: Binding) {
  require(
    customerUuid(binding.businessId) &&
      customerUuid(binding.periodId) &&
      customerVersion(binding.generation, true) &&
      customerDate(binding.startsOn) &&
      customerDate(binding.throughOn),
  );
  require(
    exact(input, ['snapshot', 'observedAt', 'sourceSha256']) &&
      customerInstant(input.observedAt) &&
      typeof input.sourceSha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(input.sourceSha256),
  );
  const sourceSha256 = input.sourceSha256;
  const body = input.snapshot;
  require(
    exact(body, [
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
    ]) &&
      body.profile === 'crest.period-close-source-snapshot.v1' &&
      body.baseSourceVersion === 167 &&
      body.businessId === binding.businessId &&
      body.periodId === binding.periodId &&
      body.periodGeneration === binding.generation &&
      body.periodState === binding.state &&
      body.startsOn === binding.startsOn &&
      body.throughOn === binding.throughOn &&
      body.timeZone === binding.timeZone &&
      body.completeExceptionInventory === false &&
      body.lockAuthorized === false &&
      body.lockPerformed === false,
  );
  const content = postgresJsonb(body);
  require(
    Buffer.byteLength(content) <= 7340032 &&
      createHash('sha256').update(content).digest('hex') === input.sourceSha256,
  );
  require(exact(body.components, Object.keys(periodCloseSourceReaders)));
  object(body.trialBalance);
  require(!Object.hasOwn(body.trialBalance, 'observedAt'));
  object(body.setup);
  object(body.opening);
  if (!Array.isArray(body.postedEvents)) {
    require(
      validCloseProof(body.postedEvents, eventProofProfile) && BigInt(body.postedEvents.count) > 10000n,
    );
  } else {
    require(body.postedEvents.length <= 10000);
    let previous = '';
    const ids = new Set<string>();
    for (const event of body.postedEvents) {
      require(
        exact(event, ['eventId', 'effectiveOn', 'sourceSha256']) &&
          customerUuid(event.eventId) &&
          !ids.has(event.eventId) &&
          customerDate(event.effectiveOn) &&
          event.effectiveOn <= binding.throughOn &&
          typeof event.sourceSha256 === 'string' &&
          /^[a-f0-9]{64}$/.test(event.sourceSha256),
      );
      const order = event.effectiveOn + ':' + event.eventId;
      require(order > previous);
      previous = order;
      ids.add(event.eventId);
    }
  }
  // Snapshot synchronously before any await; caller mutation cannot replace a
  // component between existing independent domain validations.
  const snapshot = freezeJson(JSON.parse(JSON.stringify(body)) as Record<string, unknown>),
    components = snapshot.components as Record<string, unknown>,
    responses: Record<string, unknown> = {
      read_fictional_invoice_setup: snapshot.setup,
      read_fictional_opening_journal_status: snapshot.opening,
      [body.trialBalance.schemaVersion === 16
        ? 'read_fictional_trial_balance_v16'
        : 'read_fictional_trial_balance_v15']: {
        ...(snapshot.trialBalance as Record<string, unknown>),
        observedAt: input.observedAt,
      },
    },
    observedAt = input.observedAt;
  for (const [key, name] of Object.entries(periodCloseSourceReaders)) responses[name] = components[key];
  const query = async (sql: string, args: unknown[]) => {
    const match = /^SELECT crest_commands\.([a-z0-9_]+)\(/.exec(sql),
      name = match?.[1];
    require(name && Object.hasOwn(responses, name) && args[7] === binding.businessId);
    return responses[name];
  };
  const workspace = await readPeriodCloseOwnerWorkspace(
    query,
    [null, null, null, null, null, null, null, binding.businessId],
    binding.businessId,
    binding.startsOn,
    true,
    true,
    'actualReturn',
    true,
    true,
    true,
    {
      taxClassifications: true,
      ownerPersonalBoundaries: true,
      ownerMatching: true,
      ownerBalances: true,
      custodyReviews: true,
      orderedCustodyReviews: true,
      ownership: true,
      suspense: true,
      costDuplicates: true,
      duplicateReviews: true,
      cancelledCosts: true,
      documentDuplicates: true,
      documentReviews: true,
    },
  );
  require(
    workspace.state === 'review' &&
      workspace.businessId === binding.businessId &&
      workspace.period.id === binding.periodId &&
      workspace.period.generation === binding.generation &&
      workspace.period.state === binding.state &&
      workspace.period.startsOn === binding.startsOn &&
      workspace.period.throughOn === binding.throughOn &&
      workspace.period.timeZone === binding.timeZone,
  );
  const result = Object.freeze({
    profile: 'crest.verified-period-close-source-snapshot.v1' as const,
    sourceSha256,
    workspace,
    knownSourcesCaptured: true as const,
    completeExceptionInventory: false as const,
    lockAuthorized: false as const,
    lockPerformed: false as const,
  });
  verifiedSnapshots.set(
    result,
    Object.freeze({ binding: Object.freeze({ ...binding }), result, raw: snapshot, observedAt }),
  );
  return result;
}
