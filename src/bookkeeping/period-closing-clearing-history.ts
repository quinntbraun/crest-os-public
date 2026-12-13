import 'server-only';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { unclassifiedSourceContext } from './unclassified-source-context.ts';

type Input = Pick<CurrentBusinessRows, 'businessId' | 'sources'>;
type Row = Input['sources'][number]['rows'][number];
type Activity = { cents: bigint; count: bigint };
type Control = { account: string; purpose: string; cents: bigint };

function require(value: unknown): asserts value {
  if (!value) throw Error('PERIOD_CLOSING_CLASSIFIED_HISTORY_REQUIRED');
}

function text(row: Row, name: string) {
  const value = row[name];
  require(typeof value === 'string');
  return value;
}
function cents(row: Row) {
  const value = text(row, 'cents');
  require(/^[1-9][0-9]*$/.test(value));
  return BigInt(value);
}

// A v4 close includes its prior locked periods. Limit the replay to the events
// effective by month-end and present when this particular close was recorded.
// Derive the expected debit or credit from the economic source, never a line.
export function periodClearingHistory(input: Input, events: ReadonlyMap<string, Row>) {
  const full = unclassifiedSourceContext(input) ?? input;
  const sources = new Map(full.sources.map((s) => [s.source, s.rows]));
  const rows = (table: string) => {
    const source = sources.get('crest.' + table);
    require(source);
    return source;
  };
  const mappings = new Map(
    rows('account_mapping_versions').map((m) => [text(m, 'id'), text(m, 'account_id')]),
  );
  const byEvent = new Map<string, Control>();
  const byAccount = new Map<string, Activity>();
  const positions = new Map<string, bigint>();

  function post(row: Row, mapping: string, purpose: string, debit: boolean) {
    const event = text(row, 'event_id');
    if (!events.has(event)) return;
    const account = mappings.get(mapping);
    require(account && !byEvent.has(event));
    const signed = debit ? cents(row) : -cents(row);
    byEvent.set(event, { account, purpose, cents: signed });
    const total = byAccount.get(account) ?? { cents: 0n, count: 0n };
    total.cents += signed;
    total.count++;
    byAccount.set(account, total);
  }

  for (const item of rows('unclassified_money_items')) {
    if (events.has(text(item, 'event_id'))) positions.set(text(item, 'id'), cents(item));
  }
  function applyChange(row: Row, consume: boolean) {
    if (!events.has(text(row, 'event_id'))) return;
    const id = text(row, 'item_id'),
      prior = positions.get(id);
    require(prior !== undefined);
    positions.set(id, prior + (consume ? -cents(row) : cents(row)));
  }
  const outflows = new Map<string, Row>();
  for (const resolution of rows('unclassified_outflow_resolutions')) {
    outflows.set(text(resolution, 'id'), resolution);
    applyChange(resolution, resolution.action === 'classify');
  }
  for (const bank of rows('unclassified_inflow_returns')) applyChange(bank, bank.action === 'return');

  for (const [name, field, purpose] of [
    ['unclassified_capital_resolutions', 'mapping_id', 'unclassified_capital_target'],
    ['unclassified_transfer_dispatch_resolutions', 'transit_mapping_id', 'unclassified_transfer_target'],
  ] as const) {
    for (const detail of rows(name)) {
      const owner = outflows.get(text(detail, 'id'));
      require(owner);
      post(owner, text(detail, field), purpose, owner.action === 'classify');
    }
  }
  for (const item of rows('capital_recognition_events')) {
    post(item, text(item, 'control_mapping_id'), 'capital_recognition_control', item.action !== 'post');
  }
  const controlCauses = new Set(['borrowing', 'debt_principal', 'transfer_arrival', 'supplier_refund_claim']);
  for (const item of rows('clearing_decisions')) {
    const inflow = item.kind === 'inflow',
      issued = item.action === 'classify';
    if (inflow) applyChange(item, issued);
    if (item.kind === 'claim') {
      post(item, text(item, 'holding_mapping_id'), 'clearing_holding', issued);
    } else if (controlCauses.has(text(item, 'cause'))) {
      post(item, text(item, 'target_mapping_id'), 'clearing_target', inflow !== issued);
    }
  }

  // A locked month can contain settled suspense activity. Netting different
  // items, even within the same account, cannot clear an open position.
  for (const remaining of positions.values()) require(remaining === 0n);
  return {
    byAccount,
    covers(event: string, account: string, purpose: string, net: bigint) {
      const entry = byEvent.get(event);
      return entry?.account === account && entry.purpose === purpose && entry.cents === net;
    },
  };
}
