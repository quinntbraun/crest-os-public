import { customerDate } from '../../customer/customer-contract.ts';
import type { Books } from './store.ts';
import type { Statements } from './books.ts';
import { dataset, requireHandoff as check, cents } from './model.ts';
import type { Row } from './model.ts';

export function agingBucket(asOf: string, due: string) {
  check(customerDate(asOf) && customerDate(due));
  const days = Math.max(0, (Date.parse(asOf) - Date.parse(due)) / 86400000);
  return {
    days_overdue: String(days),
    bucket:
      days === 0 ? 'Current' : days <= 30 ? '1–30' : days <= 60 ? '31–60' : days <= 90 ? '61–90' : '91+',
  };
}
const ar = `WITH activity AS (
 SELECT l.receivable_id, l.account_id,min(e.effective_on) first_on,
 add_cents(l.debit_cents) debits,add_cents(l.credit_cents) credits
 FROM accounts a JOIN journal_lines l ON l.account_id=a.id
 JOIN journal_entries j ON j.id=l.entry_id JOIN financial_events e ON e.id=j.event_id
 WHERE a.control_kind='ar' AND e.effective_on<=:asOf
 GROUP BY l.receivable_id,l.account_id
)
SELECT x.*,r.original_cents,r.customer_id,c.display_name customer,r.due_on,r.invoice_id,coalesce(i.invoice_number,json_extract(d.review,'$.invoice')) invoice_number,r.opening_origin_id,
 json_extract(d.request,'$.input.caseReference') earlier_case,d.root_id earlier_receipt_id,
 r.account_id source_account_id FROM activity x
 LEFT JOIN receivable_items r ON r.id=x.receivable_id LEFT JOIN invoices i ON i.id=r.invoice_id LEFT JOIN legacy_settlements d ON d.id=r.id
 LEFT JOIN customers c ON c.id=r.customer_id ORDER BY r.due_on,r.id`;
const funds = `WITH activity AS (
 SELECT l.fund_lot_id, l.account_id,min(e.effective_on) first_on,
 add_cents(l.debit_cents) debits,add_cents(l.credit_cents) credits
 FROM accounts a JOIN journal_lines l ON l.account_id=a.id
 JOIN journal_entries j ON j.id=l.entry_id JOIN financial_events e ON e.id=j.event_id
 WHERE a.control_kind='customer_funds' AND e.effective_on<=:asOf
 GROUP BY l.fund_lot_id,l.account_id
)
SELECT x.*,f.original_cents,f.customer_id,c.display_name customer,f.origin_id,f.opening_item_id,
 f.clearing_decision_id,f.account_id source_account_id, json_extract(d.request,'$.input.caseReference') earlier_case
 FROM activity x LEFT JOIN customer_fund_lots f ON f.id=x.fund_lot_id LEFT JOIN legacy_settlements d ON d.id=f.id
 LEFT JOIN customers c ON c.id=f.customer_id ORDER BY f.customer_id,f.id`;
const payables = `WITH items AS (
 SELECT coalesce(l.supplier_payable_id,o.supplier_payable_id,s.payable_id,u.payable_id,json_extract(b.request,'$.input.targetId')) payable_id,
 l.account_id,e.effective_on,l.debit_cents,l.credit_cents
 FROM accounts a JOIN journal_lines l ON l.account_id=a.id
 JOIN journal_entries j ON j.id=l.entry_id JOIN financial_events e ON e.id=j.event_id
 LEFT JOIN opening_posted_components o ON o.id=l.opening_component_id
 LEFT JOIN supplier_payable_settlements s ON s.id=l.supplier_payable_settlement_id
 LEFT JOIN unclassified_payable_resolutions u ON u.event_id=e.id
 LEFT JOIN book_adjustments b ON b.event_id=e.id AND b.kind IN ('owner_ap_payment','reduce_supplier_bill')
 WHERE a.control_kind='payable' AND e.effective_on<=:asOf
), activity AS (
 SELECT payable_id, account_id,min(effective_on) first_on,add_cents(debit_cents) debits,add_cents(credit_cents) credits
 FROM items GROUP BY payable_id,account_id
)
SELECT x.*,p.gross_cents original_cents,p.payable_account_id source_account_id,p.bill_id,p.opening_bill_id,
 coalesce(json_extract(p.review,'$.vendor'),json_extract(o.basis,'$.source.vendor')) vendor,
 coalesce(json_extract(p.review,'$.dueOn'),json_extract(o.basis,'$.source.originalDueOn')) due_on,
 coalesce(json_extract(p.review,'$.unknownDueReason'),json_extract(o.basis,'$.source.unknownDueReason')) unknown_due_reason
 FROM activity x LEFT JOIN supplier_payables p ON p.id=x.payable_id
 LEFT JOIN opening_posted_components o ON o.supplier_payable_id=p.id AND o.source_kind='supplier_payable'
 ORDER BY due_on,p.id`;
export function positions(books: Books, statement: Statements) {
  const asOf = books.dates.asOf;
  const aging = new Map(['Current', '1–30', '31–60', '61–90', '91+'].map((k) => [k, 0n]));
  function read(kind: 'ar' | 'customer_funds' | 'payable', sql: string) {
    let total = 0n;
    const records: Row[] = [];
    for (const row of books.dated(sql)) {
      check(
        row.account_id && row.source_account_id === row.account_id && row.original_cents,
        'HANDOFF_POSITION_SOURCE_REQUIRED',
      );
      const amount = (cents(row.debits) - cents(row.credits)) * (kind === 'ar' ? 1n : -1n);
      check(amount >= 0n && amount <= cents(row.original_cents), 'HANDOFF_ITEM_BALANCE_REQUIRED');
      if (amount === 0n) continue;
      const age = row.due_on ? agingBucket(asOf, row.due_on) : { bucket: 'Unknown', days_overdue: null };
      if (kind === 'ar') {
        check(row.due_on && row.customer_id && row.receivable_id && aging.has(age.bucket));
        aging.set(age.bucket, aging.get(age.bucket)! + amount);
      }
      if (kind === 'customer_funds') check(row.customer_id && row.fund_lot_id);
      if (kind === 'payable') check(row.vendor && row.payable_id);
      total += amount;
      records.push({ ...row, ...age, balance_cents: String(amount) });
    }
    check(
      (statement.controls.get(kind) ?? 0n) === (kind === 'ar' ? total : -total),
      'HANDOFF_POSITION_MISMATCH',
    );
    return { records, total };
  }
  const receivable = read('ar', ar),
    held = read('customer_funds', funds),
    ap = read('payable', payables);
  const lists = [
    dataset(
      'ar_aging',
      'AR Aging',
      'Outstanding receivables by due date at ' + asOf + '. Customer money is never netted.',
      'customer invoice_number due_on days_overdue bucket original_cents balance_cents first_on receivable_id account_id customer_id invoice_id opening_origin_id earlier_case earlier_receipt_id',
      receivable.records,
    ),
    dataset(
      'customer_funds',
      'Customer Funds',
      'Unspent customer money by originating lot at ' + asOf,
      'customer first_on original_cents balance_cents customer_id fund_lot_id origin_id opening_item_id clearing_decision_id account_id earlier_case',
      held.records,
    ),
    dataset(
      'payables',
      'Payables',
      'Supplier balances at ' + asOf + '. Unknown opening due dates remain unknown.',
      'vendor due_on days_overdue bucket original_cents balance_cents first_on unknown_due_reason payable_id bill_id opening_bill_id account_id',
      ap.records,
    ),
  ];
  return {
    lists,
    aging,
    ar: receivable.total,
    funds: held.total,
    ap: ap.total,
    counts: [receivable.records.length, held.records.length, ap.records.length],
  };
}
export type Positions = ReturnType<typeof positions>;
