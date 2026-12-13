import 'server-only';
import { customerDate, customerUuid, customerVersion } from '../customer/customer-contract.ts';
import type { BusinessStreamRow as Row } from '../security/business-source-stream.ts';
import { physicalOrder } from './physical-source-columns.ts';
import { physicalKind, indexDepositItems } from './physical-source-evidence.ts';
import { check, key, replayPhysical, type Book, type Source } from './physical-postings.ts';

function put<T>(map: Map<string, T>, id: string, item: T) {
  check(!map.has(id));
  map.set(id, item);
}

// The channel, instrument and transfer metadata precede the large ledgers.
// Keep only rows for those operations, including their audit trail. Exact
// replay runs on both a portable export and an independently restored DB.
export function physicalMoneyHistory(business: string) {
  check(customerUuid(business));
  const channels = new Map<string, Row>(),
    accounts = new Map<string, Row>();
  const operations = new Map<string, Source>(),
    payments = new Map<string, Source>(),
    failures = new Map<string, Source>();
  const evidence = new Map<string, Row>(),
    expectedEvidence = new Set<string>(),
    transfers = new Map<string, Row>();
  const groups = new Map<string, Source>(),
    events = new Map<string, Source>(),
    entries = new Map<string, Source>();
  const openings = new Map<string, Row>(),
    cutovers = new Map<string, Row>(),
    initial = new Map<string, bigint>();
  const legs = new Set<string>(),
    physicalChannels = new Set<string>(),
    links: Row[] = [];
  const order = new Map<string, number>(physicalOrder.map((name, i) => [name, i]));
  let index = -1;
  function add(kind: Source['kind'], row: Row) {
    const source: Source = { kind, row, lines: [], moves: [], lots: [], components: [] };
    put(operations, key(row, 'operation_id'), source);
    return source;
  }
  function take(name: string, r: Row) {
    check(r.business_id === business);
    const operation = r.operation_id ? operations.get(r.operation_id) : undefined;
    switch (name) {
      case 'crest.deposit_check_items':
        links.push(r);
        break;
      case 'crest.money_channel_versions':
        put(channels, key(r), r);
        if (physicalKind(r)) physicalChannels.add(key(r, 'channel_id'));
        break;
      case 'crest.business_money_transfers':
        if (
          physicalChannels.has(key(r, 'origin_channel_id')) ||
          physicalChannels.has(key(r, 'destination_channel_id'))
        )
          put(transfers, key(r), r);
        break;
      case 'crest.business_transfer_legs':
        if (transfers.has(key(r, 'transfer_id'))) {
          check(!legs.has(key(r)));
          legs.add(key(r));
          add('transfer', r);
        }
        break;
      case 'crest.payments': {
        const c = channels.get(key(r, 'channel_version_id'));
        check(c);
        if (physicalKind(c)) put(payments, key(r), add('payment', r));
        break;
      }
      case 'crest.collection_failures':
        if (payments.has(key(r, 'payment_id'))) put(failures, key(r), add('failure', r));
        break;
      case 'crest.opening_cutovers':
        put(cutovers, key(r), r);
        break;
      case 'crest.opening_posted_components':
        if (r.source_kind === 'checks' && r.debit_cents !== '0') put(openings, key(r), r);
        break;
      case 'crest_private.audit_events':
        if (operation) {
          check(!operation.audit);
          operation.audit = r;
        }
        break;
      case 'crest_private.operations':
        if (operation) {
          check(!operation.op);
          operation.op = r;
        }
        break;
      case 'crest.accounts':
        put(accounts, key(r), r);
        break;
      case 'crest.atomic_finance_groups':
        if (operation) {
          check(!operation.group);
          operation.group = r;
          put(groups, key(r), operation);
        }
        if (cutoverGroups.has(key(r))) {
          check(customerVersion(r.commit_sequence));
          put(initial, key(r), BigInt(r.commit_sequence));
        }
        break;
      case 'crest.financial_events': {
        const source = groups.get(key(r, 'group_id'));
        if (source) {
          check(!source.event);
          source.event = r;
          put(events, key(r), source);
        }
        break;
      }
      case 'crest.journal_entries': {
        const source = events.get(key(r, 'event_id'));
        if (source) {
          check(!source.entry && r.entry_sequence === '1');
          source.entry = key(r);
          put(entries, key(r), source);
        }
        break;
      }
      case 'crest.journal_lines':
        entries.get(key(r, 'entry_id'))?.lines.push(r);
        break;
      case 'crest.money_movements': {
        const source = events.get(key(r, 'event_id'));
        if (source) {
          source.moves.push(r);
          if (r.evidence_id !== null) {
            const id = key(r, 'evidence_id');
            check(!expectedEvidence.has(id));
            expectedEvidence.add(id);
          }
        }
        break;
      }
      case 'crest.external_money_evidence':
        if (expectedEvidence.has(key(r))) put(evidence, key(r), r);
        break;
      case 'crest.customer_fund_lots': {
        const id = r.receipt_event_id ?? r.receipt_tip_event_id;
        if (id) events.get(id)?.lots.push(r);
        break;
      }
      case 'crest.collection_failure_components':
        failures.get(key(r, 'collection_failure_id'))?.components.push(r);
        break;
    }
  }
  const cutoverGroups = new Set<string>();
  return {
    batch(table: string, rows: readonly Row[]) {
      const n = order.get(table);
      if (n === undefined) return;
      check(n >= index);
      index = n;
      for (const r of rows) {
        take(table, r);
        if (table === 'crest.opening_cutovers') cutoverGroups.add(key(r, 'group_id'));
      }
    },
    hasEvents: () => operations.size > 0 || openings.size > 0,
    finish() {
      const book: Book = {
        business,
        channels,
        accounts,
        evidence,
        payments,
        items: new Map(),
        identities: new Set(),
        transfers,
        remaining: new Map(),
        links: indexDepositItems(business, links),
      };
      for (const id of book.links.keys()) check(legs.has(id));
      for (const [id, r] of openings) {
        const cutover = cutovers.get(key(r, 'cutover_id'));
        check(
          cutover &&
            customerDate(cutover.cutover_on) &&
            r.credit_cents === '0' &&
            customerVersion(r.debit_cents),
        );
        const sequence = initial.get(key(cutover, 'group_id'));
        const detail = JSON.parse(r.basis!).source.detail;
        check(
          sequence &&
            customerDate(detail.datedOn) &&
            accounts.get(key(r, 'account_id'))?.control_kind === 'checks',
        );
        put(book.items, id, {
          source: 'opening',
          account: key(r, 'account_id'),
          available: cutover.cutover_on,
          issued: detail.datedOn,
          cents: BigInt(r.debit_cents),
          failed: 0n,
          state: 'held',
          sequence,
        });
      }
      check(expectedEvidence.size === evidence.size);
      replayPhysical(book, [...operations.values()]);
      check(book.remaining.size === transfers.size);
      let held = 0n,
        transit = 0n;
      for (const item of book.items.values()) {
        if (item.state === 'held') held += item.cents;
        if (item.state === 'transit') transit += item.cents;
      }
      return Object.freeze({
        checks: book.items.size,
        heldCents: String(held),
        inTransitCents: String(transit),
        instrumentsMoved: links.length,
        receipts: payments.size,
        failures: failures.size,
        transfers: transfers.size,
      });
    },
  };
}
