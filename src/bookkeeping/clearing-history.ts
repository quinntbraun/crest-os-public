import { includesOwnerRecords } from './book-source-columns.ts';
import 'server-only';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { customerDate, customerInstant, customerUuid } from '../customer/customer-contract.ts';
import type { CurrentBusinessRows } from '../security/current-business-source.ts';
import { parseRecoveryJson } from '../tooling/recovery-json.ts';
import { economicIdentitiesBefore } from './economic-identities-before.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import { verifyRetainedFinancialSourceAudit } from './retained-financial-source-audit.ts';

export type Row = CurrentBusinessRows['sources'][number]['rows'][number];
export type History = ReturnType<typeof clearingHistory>;

export function check(value: unknown): asserts value {
  if (!value) throw Error('CLEARING_HISTORY_REQUIRED');
}

export function field(row: Row, name: string) {
  const value = row[name];
  check(typeof value === 'string');
  return value;
}

export function object(value: unknown) {
  check(value && typeof value === 'object' && !Array.isArray(value));
  return value as Record<string, unknown>;
}

export function json(row: Row, name: string) {
  return parseRecoveryJson(field(row, name));
}

export const hash = (value: unknown) => createHash('sha256').update(postgresJsonb(value)).digest('hex');

type Leg = Readonly<{
  account: string;
  purpose: string;
  mapping: string | null;
  debit: boolean;
  movement?: string;
  lot?: string;
}>;

// Private indices exist only during this business's export or restore. Source
// rows are canonical text, so comparisons never use floating point amounts.
export function clearingHistory(capture: CurrentBusinessRows) {
  const business = capture.businessId;
  check(includesOwnerRecords(capture.profile) && customerUuid(business));
  const sources = new Map(capture.sources.map((source) => [source.source, source.rows]));
  check(sources.size === (capture.profile==='crest.settlement-close-business.v1'?235:capture.profile==='crest.physical-money-business.v1'?234:capture.profile==='crest.reviewed-books-business.v1'?233:232) && sources.size === capture.sources.length);
  function rows(name: string) {
    const values = sources.get(name.startsWith('crest') ? name : 'crest.' + name);
    check(values);
    return values;
  }
  const indices = new Map<string, Map<string, Row>>();
  function index(name: string) {
    const known = indices.get(name);
    if (known) return known;
    const result = new Map<string, Row>();
    for (const row of rows(name)) {
      const id = name === 'crest_private.operations' ? row.operation_id : row.id;
      check(customerUuid(id) && row.business_id === business && !result.has(id));
      result.set(id, row);
    }
    indices.set(name, result);
    return result;
  }
  function get(name: string, id: unknown) {
    check(customerUuid(id));
    const row = index(name).get(id);
    check(row);
    return row;
  }
  const groups = new Map<string, Map<string, Row[]>>();
  function linked(name: string, key: string, id: unknown) {
    check(customerUuid(id));
    const k = name + '.' + key;
    let lookup = groups.get(k);
    if (!lookup) {
      lookup = new Map<string, Row[]>();
      for (const row of rows(name)) {
        if (row[key] === null) continue;
        const target = field(row, key),
          list = lookup.get(target) ?? [];
        list.push(row);
        lookup.set(target, list);
      }
      groups.set(k, lookup);
    }
    return lookup.get(id) ?? [];
  }
  const events = index('financial_events'),
    bundles = index('atomic_finance_groups');
  const identities = economicIdentitiesBefore(rows, events, bundles);
  function sequence(eventId: unknown) {
    return BigInt(
      field(get('atomic_finance_groups', get('financial_events', eventId).group_id), 'commit_sequence'),
    );
  }
  const checked = new Set<string>();
  function operation(
    id: unknown,
    command: string,
    actor: unknown,
    body: unknown,
    expected: unknown,
    entity: string,
    key: string,
    action: string,
    reason: string,
  ) {
    const op = get('crest_private.operations', id);
    check(
      customerUuid(id) &&
        customerUuid(actor) &&
        customerUuid(op.recovery_epoch) &&
        op.command_type === command &&
        op.schema_version === '1' &&
        op.result_schema_version === '1' &&
        op.state === 'committed' &&
        op.actor_id === actor &&
        op.created_by === actor &&
        op.origin === 'manual' &&
        op.import_row_id === null &&
        customerInstant(op.created_at) &&
        customerInstant(op.committed_at) &&
        op.created_at <= op.committed_at &&
        isDeepStrictEqual(json(op, 'result'), expected) &&
        op.payload_hash === hash([command, 1, business, actor, op.recovery_epoch, body]) &&
        !checked.has(id),
    );
    verifyRetainedFinancialSourceAudit(
      linked('crest_private.audit_events', 'operation_id', id),
      op,
      entity,
      key,
      action,
      reason,
      expected,
    );
    checked.add(id);
    return op;
  }
  function posting(
    row: Row,
    op: Row,
    template: string,
    itemId: string | null,
    businessOn: unknown,
    legs: readonly [Leg, Leg],
  ) {
    const event = get('financial_events', row.event_id),
      group = get('atomic_finance_groups', event.group_id);
    const period = get('accounting_periods', event.period_id),
      created = field(group, 'created_at');
    check(
      op.operation_id === row.operation_id &&
        group.operation_id === row.operation_id &&
        group.recovery_epoch === op.recovery_epoch &&
        group.created_by === row.created_by &&
        linked('financial_events', 'group_id', group.id).length === 1 &&
        linked('atomic_finance_groups', 'operation_id', op.operation_id).length === 1 &&
        customerInstant(created) &&
        customerInstant(row.created_at) &&
        customerInstant(event.posted_at) &&
        field(op, 'created_at') <= created &&
        created <= event.posted_at &&
        event.posted_at <= field(op, 'committed_at') &&
        field(op, 'created_at') <= row.created_at &&
        row.created_at <= field(op, 'committed_at'),
    );
    check(
      event.template === template &&
        event.template_version === '1' &&
        event.event_sequence === '1' &&
        event.zero_effect_reason === null &&
        event.effective_on === row.effective_on &&
        event.unclassified_money_item_id === itemId &&
        event.time_zone === period.time_zone &&
        customerDate(event.effective_on) &&
        field(period, 'starts_on') <= event.effective_on &&
        event.effective_on <= field(period, 'through_on') &&
        field(period, 'created_at') <= created,
    );
    check(
      customerDate(businessOn) &&
        event.effective_on <= businessOn &&
        businessOn <= businessDay(created, field(event, 'time_zone')),
    );
    const generation = linked('accounting_period_locks', 'period_id', period.id)
      .filter((l) => field(l, 'created_at') <= created)
      .reduce((n, l) => (BigInt(field(l, 'generation')) > n ? BigInt(field(l, 'generation')) : n), 0n);
    check(
      generation % 2n === 0n &&
        event.period_generation === String(generation) &&
        event.reopened_generation === (generation === 0n ? null : String(generation)),
    );
    for (const key of Object.keys(event)) {
      if (
        key.endsWith('_id') &&
        !['business_id', 'group_id', 'period_id', 'unclassified_money_item_id'].includes(key)
      )
        check(event[key] === null);
    }
    const journals = linked('journal_entries', 'event_id', event.id);
    check(journals.length === 1 && journals[0]!.entry_sequence === '1');
    const lines = linked('journal_lines', 'entry_id', journals[0]!.id);
    const movements = linked('money_movements', 'event_id', event.id);
    check(lines.length === 2 && movements.length === legs.filter((l) => l.movement).length);
    for (const leg of legs) {
      const line = lines.find((l) => l.purpose === leg.purpose);
      check(
        line &&
          line.account_id === leg.account &&
          line.fixed_mapping_id === leg.mapping &&
          line.unclassified_money_item_id === itemId &&
          line.clearing_decision_id === (row.kind ? row.id : null) &&
          line.money_movement_id === (leg.movement ?? null) &&
          line.fund_lot_id === (leg.lot ?? null) &&
          line.debit_cents === (leg.debit ? row.cents : '0') &&
          line.credit_cents === (leg.debit ? '0' : row.cents),
      );
      for (const key of Object.keys(line)) {
        if (
          key.endsWith('_id') &&
          ![
            'business_id',
            'entry_id',
            'account_id',
            'fixed_mapping_id',
            'unclassified_money_item_id',
            'clearing_decision_id',
            'fund_lot_id',
            'money_movement_id',
          ].includes(key)
        )
          check(line[key] === null);
      }
    }
    return { event, group, period };
  }
  const dates = new Map<string, Intl.DateTimeFormat>();
  function businessDay(at: string, zone: string) {
    let formatter = dates.get(zone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
      dates.set(zone, formatter);
    }
    return formatter.format(new Date(at));
  }
  const priorPayment=(key:unknown)=>capture.profile==='crest.settlement-close-business.v1'&&typeof key==='string'
    ?index('legacy_settlements').get(key):undefined;
  return { business, priorPayment, rows, get, index, linked, identities, sequence, operation, posting, checked };
}
