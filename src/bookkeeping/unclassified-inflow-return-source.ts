import { moneyEvidenceContext } from './money-evidence-context.ts';
import 'server-only';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { customerDate, customerUuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { isFinanceCents } from './finance-inclusive-charge.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import {
  planUnclassifiedInflowReturnRanges,
  replayUnclassifiedInflowRanges,
} from './unclassified-inflow-ranges.ts';
import { allocateCreditRanges } from './credit-ranges.ts';

type Query = (sql: string, args: unknown[]) => Promise<unknown>;
function require(value: unknown): asserts value {
  if (!value) throw Error('UNCLASSIFIED_INFLOW_RETURN_SOURCE_REQUIRED');
}
const hash = (value: unknown) => createHash('sha256').update(postgresJsonb(value)).digest('hex');
function frozen<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) frozen(child);
    Object.freeze(value);
  }
  return value;
}
function returnSelection(input: unknown) {
  require(
    exact(input, [
      'itemId',
      'fundingOriginId',
      'channelId',
      'effectiveOn',
      'action',
      'cents',
      'reversesId',
    ]) &&
      customerUuid(input.itemId) &&
      customerUuid(input.fundingOriginId) &&
      customerUuid(input.channelId) &&
      customerDate(input.effectiveOn) &&
      (input.action === 'return' || input.action === 'bank_recredit') &&
      isFinanceCents(input.cents) &&
      input.cents !== '0' &&
      (input.action === 'return' ? input.reversesId === null : customerUuid(input.reversesId)),
  );
  return Object.freeze({
    itemId: input.itemId as string,
    fundingOriginId: input.fundingOriginId as string,
    channelId: input.channelId as string,
    effectiveOn: input.effectiveOn as string,
    action: input.action as 'return' | 'bank_recredit',
    cents: input.cents,
    reversesId: input.reversesId as string | null,
  });
}
// Review only. The posting command independently re-reads authority and sources.
export async function readUnclassifiedInflowReturnPreparation(
  query: Query,
  args: unknown[],
  business: string,
  epoch: string,
  input: unknown,
) {
  require(
    customerUuid(business) &&
      customerUuid(epoch) &&
      args.length === 8 &&
      args[7] === business &&
      customerUuid(args[2]),
  );
  const selection = returnSelection(input);
  const raw = await query(
    'SELECT crest_commands.read_fictional_unclassified_inflow_return_context($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::date,$13::text,$14::bigint,$15::uuid) AS result',
    [
      ...args,
      epoch,
      selection.itemId,
      selection.channelId,
      selection.effectiveOn,
      selection.action,
      selection.cents,
      selection.reversesId,
    ],
  );
  return verifyInflowReturnPreparation(raw, business, epoch, args[2], selection);
}

// Replay the same evidence contract on a restricted export without a live query.
export function verifyInflowReturnPreparation(
  raw: unknown,
  business: string,
  epoch: string,
  actor: string,
  input: unknown,
) {
  require(customerUuid(actor) && customerUuid(business) && customerUuid(epoch));
  const selection = returnSelection(input);
  require(
    exact(raw, [
      'profile',
      'businessId',
      'ownerActorId',
      'recoveryEpoch',
      'businessOn',
      'root',
      'action',
      'cents',
      'effectiveOn',
      'banking',
      'history',
      'revision',
      'unidentifiedCents',
      'availableRanges',
      'parent',
      'selection',
      'sourceSha256',
    ]) &&
      raw.profile === 'crest.unclassified-inflow-return-context.v1' &&
      raw.businessId === business &&
      raw.ownerActorId === actor &&
      raw.recoveryEpoch === epoch &&
      raw.action === selection.action &&
      raw.cents === selection.cents &&
      raw.effectiveOn === selection.effectiveOn &&
      customerDate(raw.businessOn) &&
      raw.businessOn >= selection.effectiveOn,
  );
  const { sourceSha256, ...material } = raw;
  require(Buffer.byteLength(postgresJsonb(material)) <= 16777216 && hash(material) === sourceSha256);
  require(
    exact(raw.root, [
      'itemId',
      'fundingOriginId',
      'originalCents',
      'actualOn',
      'initialEventId',
      'groupSequence',
      'originalEvidenceSha256',
    ]) &&
      raw.root.itemId === selection.itemId &&
      raw.root.fundingOriginId === selection.fundingOriginId &&
      customerUuid(raw.root.initialEventId) &&
      typeof raw.root.originalCents === 'string' &&
      typeof raw.root.actualOn === 'string' &&
      typeof raw.root.groupSequence === 'string' &&
      Array.isArray(raw.history) &&
      raw.revision === String(raw.history.length),
  );
  require(
    moneyEvidenceContext(raw.banking) &&
      raw.banking.businessId === business &&
      raw.banking.recoveryEpoch === epoch &&
      raw.banking.ownerActorId === actor &&
      raw.banking.businessOn === raw.businessOn,
  );
  const { sourceSha256: bankHash, ...banking } = raw.banking;
  require(
    hash(banking) === bankHash &&
      exact(raw.banking.channel, ['versionId', 'effectiveUntil', 'channel']) &&
      raw.banking.channel.channel &&
      typeof raw.banking.channel.channel === 'object' &&
      !Array.isArray(raw.banking.channel.channel) &&
      'channelId' in raw.banking.channel.channel &&
      raw.banking.channel.channel.channelId === selection.channelId,
  );
  const binding = {
    businessId: business,
    itemId: selection.itemId,
    fundingOriginId: selection.fundingOriginId,
    originalCents: raw.root.originalCents,
    actualOn: raw.root.actualOn,
    groupSequence: raw.root.groupSequence,
    asOfOn: raw.businessOn,
  };
  const replay = replayUnclassifiedInflowRanges(binding, raw.history);
  require(replay.unidentifiedCents === raw.unidentifiedCents);
  const geometry = (value: readonly { offsetCents: string; cents: string }[]) =>
    value.map((range) => ({ offsetCents: range.offsetCents, cents: range.cents }));
  // Availability dates are retained by replay; SQL's compact union omits dates.
  require(
    exact(raw.selection, ['cents', 'ranges', 'sha256']) &&
      raw.selection.cents === selection.cents &&
      Array.isArray(raw.selection.ranges) &&
      hash(raw.selection.ranges) === raw.selection.sha256,
  );
  if (selection.action === 'return') {
    require(raw.parent === null);
    const planned = planUnclassifiedInflowReturnRanges(
      binding,
      raw.history,
      selection.cents,
      selection.effectiveOn,
    );
    require(isDeepStrictEqual(geometry(planned.ranges), raw.selection.ranges));
  } else {
    require(
      exact(raw.parent, ['returnId', 'effectiveOn', 'sourceSha256']) &&
        raw.parent.returnId === selection.reversesId &&
        customerDate(raw.parent.effectiveOn) &&
        raw.parent.effectiveOn <= selection.effectiveOn,
    );
    const parent = replay.claims.find((claim) => claim.id === selection.reversesId),
      source = raw.history.find((row) => row.id === selection.reversesId);
    require(parent?.cause === 'mistaken_return' && source?.sourceSha256 === raw.parent.sourceSha256);
    const original = BigInt(binding.originalCents),
      planned = allocateCreditRanges(
        { inclusiveCents: original, netCents: original, taxCents: 0n, discountCents: 0n },
        parent.remainingRanges.map((range) => ({
          first: BigInt(range.offsetCents) + 1n,
          last: BigInt(range.offsetCents) + BigInt(range.cents),
        })),
        BigInt(selection.cents),
      );
    require(
      isDeepStrictEqual(
        planned.ranges.map((range) => ({
          offsetCents: (range.first - 1n).toString(),
          cents: (range.last - range.first + 1n).toString(),
        })),
        raw.selection.ranges,
      ),
    );
  }
  return frozen(
    JSON.parse(JSON.stringify({ ...raw, postingAuthorized: false })) as typeof raw & {
      postingAuthorized: false;
    },
  );
}
