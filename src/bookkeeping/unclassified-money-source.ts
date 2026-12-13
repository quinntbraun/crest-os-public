import { moneyEvidenceContext, indexedIdentityCheck } from './money-evidence-context.ts';
import 'server-only';
import { createHash } from 'node:crypto';
import { customerDate, customerUuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { prepareUnclassifiedMoney } from './unclassified-money-plan.ts';
type Query = (sql: string, args: unknown[]) => Promise<unknown>;
function require(value: unknown): asserts value {
  if (!value) throw Error('UNCLASSIFIED_MONEY_SOURCE_REQUIRED');
}
function frozen<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) frozen(child);
    Object.freeze(value);
  }
  return value;
}
// The caller owns an acknowledged finance transaction. This returns a review,
// never authority to insert an item or post a journal.
export async function reviewUnclassifiedMoney(
  query: Query,
  args: unknown[],
  businessId: string,
  epoch: string,
  input: unknown,
) {
  require(
    customerUuid(businessId) &&
      customerUuid(epoch) &&
      args.length === 8 &&
      args[7] === businessId &&
      customerUuid(args[2]),
  );
  require(input && typeof input === 'object' && !Array.isArray(input));
  const serialized = JSON.stringify(input);
  require(Buffer.byteLength(serialized) <= 131072);
  const draft = frozen(JSON.parse(serialized) as Record<string, unknown>);
  require(
    !Object.hasOwn(draft, 'sourceSha256') &&
      draft.businessId === businessId &&
      (draft.kind === 'outflow' || draft.kind === 'inflow') &&
      customerDate(draft.actualOn) &&
      exact(draft.channel, ['channelId', 'version']) &&
      customerUuid(draft.channel.channelId),
  );
  const raw = await query(
    'SELECT crest_commands.read_fictional_unclassified_money_context($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::text,$11::uuid,$12::date) AS result',
    [...args, epoch, draft.kind, draft.channel.channelId, draft.actualOn],
  );
  require(
    moneyEvidenceContext(raw) &&
      raw.businessId === businessId &&
      raw.recoveryEpoch === epoch &&
      raw.ownerActorId === args[2] &&
      typeof raw.sourceSha256 === 'string' &&
      /^[a-f0-9]{64}$/.test(raw.sourceSha256),
  );
  const { sourceSha256, ...material } = raw,
    content = postgresJsonb(material);
  require(
    Buffer.byteLength(content) <= 16777216 &&
      createHash('sha256').update(content).digest('hex') === sourceSha256,
  );
  // Detach retained review values from a mutable database adapter result.
  const context = frozen(JSON.parse(JSON.stringify(raw)) as typeof raw);
  const plan = prepareUnclassifiedMoney({ ...draft, sourceSha256 }, context);
  if (raw.identityCheck === indexedIdentityCheck) {
    const { identity, envelopeId } = plan.externalEvidence;
    const available = await query(
      `SELECT crest_commands.unclassified_identity_available(
   $1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,
   $9::uuid,$10::text,$11::uuid,$12::date,$13::text,$14::uuid,$15::text,$16::text) AS result`,
      [
        ...args,
        epoch,
        draft.kind,
        draft.channel.channelId,
        draft.actualOn,
        sourceSha256,
        envelopeId,
        identity.namespace,
        identity.id,
      ],
    );
    require(available === true);
  }
  return plan;
}
