import 'server-only';
import { customerUuid, customerVersion, exactCustomerObject } from '../customer/customer-contract.ts';
import { periodCloseSourceReaders } from './period-close-source-snapshot.ts';

type Query = (text: string, values: unknown[]) => Promise<unknown>;
const fields = Object.keys(periodCloseSourceReaders);
const keys = new Map<string, string>(
  Object.entries(periodCloseSourceReaders).map(([key, name]) => [name, key]),
);
const read =
  'SELECT crest_commands.read_period_close_batch183($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::bigint) AS result';

function require(value: unknown): asserts value {
  if (!value) throw new Error('PERIOD_CLOSE_BATCH_REQUIRED');
}

// Instantiate for one invocation of the month workspace inside one finance
// transaction. Setup and opening status retain their own live checks. All
// existing component parsers run on the exact values produced under the fence.
export function periodCloseBatch(query: Query): Query {
  let captured: { args: unknown[]; components: Record<string, unknown>; trialBalance: unknown } | undefined;
  return async (sql, args) => {
    const name = /^SELECT crest_commands\.([a-z0-9_]+)\(/.exec(sql)?.[1];
    const key = name && keys.get(name);
    const trial = name === 'read_fictional_trial_balance_v16';
    if (!key && !trial) return query(sql, args);
    if (!captured) {
      require(
        !trial &&
          args.length === 10 &&
          customerUuid(args[7]) &&
          customerUuid(args[8]) &&
          customerVersion(args[9], true),
      );
      const scope = args.slice();
      const bundle = await query(read, scope);
      require(
        exactCustomerObject(bundle, ['components', 'trialBalance']) &&
          exactCustomerObject(bundle.components, fields),
      );
      captured = { args: scope, components: bundle.components, trialBalance: bundle.trialBalance };
    }
    const { args: scope, components, trialBalance } = captured;
    require(args.slice(0, 8).every((value, i) => value === scope[i]));
    if (trial) {
      const balances = components.balances;
      require(
        args.length === 9 &&
          balances &&
          typeof balances === 'object' &&
          'throughOn' in balances &&
          'asOfOn' in balances &&
          args[8] === balances.throughOn &&
          args[8] === balances.asOfOn,
      );
      return trialBalance;
    }
    require(key && args.length === 10 && args[8] === scope[8] && args[9] === scope[9]);
    return components[key];
  };
}
