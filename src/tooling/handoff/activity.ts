import type { Books } from './store.ts';
import type { Statements } from './books.ts';
import { cents, dataset, requireHandoff as check } from './model.ts';
import type { Row } from './model.ts';

const within = 'e.effective_on BETWEEN :from AND :through';
const posted = ' ORDER BY e.effective_on,length(g.commit_sequence),g.commit_sequence,e.event_sequence,e.id';
const events = ' FROM financial_events e JOIN atomic_finance_groups g ON e.group_id=g.id ';
const lines =
  events +
  'JOIN journal_entries j ON j.event_id=e.id JOIN journal_lines l ON l.entry_id=j.id JOIN accounts a ON a.id=l.account_id ';
const detail = `e.effective_on,e.template,a.code account_code,l.purpose,l.debit_cents,l.credit_cents,
 l.fixed_mapping_id,l.id line_id,e.id event_id,l.account_id,g.operation_id`;
const review = `e.template IN ('P05','P07','P08','P09','P10','P11','P16','P24','P34','P35','P36','P38')
 OR e.owner_funding_correction_id IS NOT NULL OR e.owner_capital_return_reversal_id IS NOT NULL`;

function incomeRows(books: Books, report: Statements, expenses: boolean) {
  const query = expenses
    ? `SELECT ${detail},e.posted_expense_id,e.supplier_payable_id,l.clearing_decision_id,
 coalesce(json_extract(d.payload,'$.vendor'),json_extract(p.review,'$.vendor'),u.vendor,json_extract(b.request,'$.input.detail.vendor'),json_extract(b.request,'$.input.detail.supplier')) vendor,
 coalesce(json_extract(d.payload,'$.description'),u.description,json_extract(b.request,'$.input.detail.description'),json_extract(b.request,'$.input.reason')) description,
 coalesce(x.incurred_on,json_extract(p.review,'$.incurredOn'),u.incurred_on) incurred_on,
 x.paid_on,x.missing_receipt_reason,x.receipt_id
 ${lines}
 LEFT JOIN posted_expenses x ON x.id=e.posted_expense_id
 LEFT JOIN book_adjustments b ON b.event_id=e.id
 LEFT JOIN expense_revisions d ON d.expense_id=x.expense_id AND d.revision=x.expense_revision
 LEFT JOIN supplier_payables p ON p.id=e.supplier_payable_id
 LEFT JOIN unclassified_outflow_resolutions s ON s.event_id=e.id
 LEFT JOIN unclassified_expense_resolutions u ON u.id=s.id
 WHERE ${within} AND a.account_type='expense' ${posted},l.id`
    : `SELECT ${detail},i.id invoice_id,i.invoice_number,i.job_id,i.customer_id,t.id invoice_item_id,
 t.service_version_id,t.agreement_id,t.description,e.invoice_credit_id
 ${lines}
 LEFT JOIN invoice_credits c ON c.id=e.invoice_credit_id
 LEFT JOIN invoice_items t ON t.id=coalesce(l.invoice_item_id,c.invoice_item_id)
 LEFT JOIN invoices i ON i.id=coalesce(t.invoice_id,e.invoice_id)
 WHERE ${within} AND a.account_type IN ('revenue','contra_revenue') ${posted},l.id`;
  function* read(): IterableIterator<Row> {
    let total = 0n;
    for (const row of books.dated(query)) {
      const amount = (cents(row.debit_cents) - cents(row.credit_cents)) * (expenses ? 1n : -1n);
      total += amount;
      yield {
        ...row,
        amount_cents: String(amount),
        account_name: report.accounts.get(row.account_id!)!.name,
      };
    }
    check(total === (expenses ? report.totals.expenses : report.totals.revenue), 'HANDOFF_INCOME_MISMATCH');
  }
  const common =
    'effective_on account_code account_name purpose amount_cents template line_id event_id account_id fixed_mapping_id operation_id';
  return expenses
    ? dataset(
        'expenses',
        'Expenses',
        'Selected expense debits less credits, including noncash postings. No draft costs.',
        common +
          ' vendor description incurred_on paid_on posted_expense_id supplier_payable_id receipt_id missing_receipt_reason clearing_decision_id',
        read(),
      )
    : dataset(
        'revenue',
        'Revenue',
        'Selected revenue less reductions, including tips and other income. IDs link invoice dimensions where applicable.',
        common +
          ' invoice_id invoice_number job_id customer_id invoice_item_id service_version_id agreement_id description invoice_credit_id',
        read(),
      );
}

export function activityTables(books: Books, statements: Statements) {
  const activity = (
    key: string,
    title: string,
    keys: string,
    query: string,
    basis = 'Effective accounting date within the selected period',
  ) => dataset(key, title, basis, keys, books.dated(query));
  return [
    incomeRows(books, statements, false),
    incomeRows(books, statements, true),
    activity(
      'invoices',
      'Invoices',
      'issued_on invoice_number customer due_on total_cents invoice_id customer_id job_id draft_id',
      `SELECT i.issued_on,i.invoice_number,c.display_name customer,i.due_on,i.total_cents,i.id invoice_id,i.customer_id,i.job_id,i.draft_id
    FROM invoices i JOIN customers c ON c.id=i.customer_id WHERE i.issued_on BETWEEN :from AND :through ORDER BY i.issued_on,i.invoice_number,i.id`,
    ),
    activity(
      'invoice_items',
      'Invoice Items',
      'invoice_number position description gross_inclusive_cents discount_inclusive_cents gross_net_cents discount_net_cents net_cents tax_cents total_cents invoice_id id outcome_id agreement_id partition_id completion_part_id entitlement_version_id service_version_id tax_profile_id',
      `SELECT i.invoice_number,x.* FROM invoice_items x JOIN invoices i ON i.id=x.invoice_id
    WHERE i.issued_on BETWEEN :from AND :through ORDER BY i.issued_on,i.id,length(x.position),x.position`,
    ),
    activity(
      'credits',
      'Credits',
      'effective_on invoice_number inclusive_cents net_cents tax_cents discount_cents returns_cents first_cent last_cent reason id invoice_item_id receivable_id event_id',
      `SELECT e.effective_on,i.invoice_number,c.*,e.id event_id ${events} JOIN invoice_credits c ON c.id=e.invoice_credit_id
    JOIN invoice_items t ON t.id=c.invoice_item_id JOIN invoices i ON i.id=t.invoice_id WHERE ${within}${posted}`,
    ),
    activity(
      'receipts',
      'Receipts',
      'actual_on customer source gross_cents fee_cents net_cents account_id channel_version_id payment_id classification_id customer_id operation_id',
      `WITH reversals AS (
 SELECT reverses_id,add_cents(cents) cents FROM clearing_decisions
 WHERE cause='customer_payment' AND action='reverse' AND effective_on<=:through GROUP BY reverses_id
), identified AS (
 SELECT i.actual_on,c.display_name customer,subtract_cents(d.cents,coalesce(r.cents,'0')) received,
 m.account_id,i.channel_version_id,d.id,d.target_id customer_id,d.operation_id
 FROM clearing_decisions d JOIN unclassified_money_items i ON i.id=d.item_id
 JOIN money_movements m ON m.id=i.money_movement_id JOIN customers c ON c.id=d.target_id
 LEFT JOIN reversals r ON r.reverses_id=d.id
 WHERE d.cause='customer_payment' AND d.action='classify' AND d.effective_on<=:through AND i.actual_on BETWEEN :from AND :through
)
SELECT p.actual_on,c.display_name customer,'Receipt' source,p.gross_cents,
 coalesce(f.cents,'0') fee_cents,coalesce(f.net_cents,p.gross_cents) net_cents,p.account_id,p.channel_version_id,
 p.id payment_id,NULL classification_id,p.customer_id,p.operation_id
 FROM payments p JOIN customers c ON c.id=p.customer_id LEFT JOIN receipt_embedded_fees f ON f.payment_id=p.id
 WHERE p.actual_on BETWEEN :from AND :through
 UNION ALL SELECT actual_on,customer,'Identified deposit',received,'0',received,account_id,channel_version_id,
 NULL,id,customer_id,operation_id FROM identified WHERE received<>'0'
 ORDER BY actual_on,payment_id,classification_id`,
      'Receipt dates including attributable deposits, net of classification reversals through the period end. Returns and failures remain separate.',
    ),
    activity(
      'allocations',
      'Allocations',
      'effective_on purpose debit_cents credit_cents template receivable_id fund_lot_id allocation_event_id unapplication_id fund_application_id opening_component_id line_id event_id operation_id',
      `SELECT ${detail},l.receivable_id,l.fund_lot_id,l.allocation_event_id,l.unapplication_id,l.fund_application_id,l.opening_component_id
    ${lines} WHERE ${within} AND a.control_kind IN ('ar','customer_funds') ${posted},l.id`,
      'All movements on customer AR and funds, including releases, credits, opening positions and corrections.',
    ),
    activity(
      'tips',
      'Tips',
      'effective_on purpose debit_cents credit_cents template tip_realization_id tip_return_id payment_id collection_failure_id line_id event_id operation_id',
      `SELECT ${detail},e.payment_id,e.tip_realization_id,e.tip_return_id,e.collection_failure_id
    ${lines} WHERE ${within} AND (a.report_role='tips_revenue' OR a.code='4100' OR l.purpose IN ('tip_revenue','tip_return_revenue'))${posted},l.id`,
      'Net tip revenue postings and reversals. Tax and unspent funds are separate.',
    ),
    activity(
      'refunds',
      'Refunds',
      'effective_on template signed_cents account_id service_refund_id excess_return_id tip_return_id refund_transfer_adjustment_id movement_id evidence_id event_id operation_id',
      `SELECT e.effective_on,e.template,m.signed_cents,m.account_id,e.service_refund_id,e.excess_return_id,e.tip_return_id,e.refund_transfer_adjustment_id,
    m.id movement_id,m.evidence_id,e.id event_id,g.operation_id ${events} JOIN money_movements m ON m.event_id=e.id
    WHERE ${within} AND e.template IN ('P08','P09','P10')${posted},m.id`,
      'Actual signed money movements including failed or retried customer refunds.',
    ),
    activity(
      'transfers',
      'Transfers',
      'actual_on kind gross_cents net_cents fee_state fee_cents origin_account_id destination_account_id id transfer_id reason',
      `SELECT x.*,t.origin_account_id,t.destination_account_id FROM business_transfer_legs x JOIN business_money_transfers t ON t.id=x.transfer_id
    WHERE x.actual_on BETWEEN :from AND :through ORDER BY x.actual_on,x.id`,
    ),
    ...(books.sources.has('legacy_settlements')
      ? [
          activity(
            'earlier_payments',
            'Earlier payments',
            'effective_on kind customer case_reference source_ledger receipt_reference original_date invoice_number line_reference part amount_cents original_net_cents original_discount_cents original_tax_cents fee_cents id root_id target_id event_id customer_id operation_id source_sha256',
            `SELECT d.effective_on,d.kind,c.display_name customer,json_extract(d.request,'$.input.caseReference') case_reference,
    json_extract(o.request,'$.input.detail.source') source_ledger,json_extract(o.request,'$.input.detail.receipt') receipt_reference,
    o.effective_on original_date,json_extract(d.review,'$.invoice') invoice_number,json_extract(d.review,'$.line') line_reference,
    d.part,d.cents amount_cents,json_extract(d.review,'$.netCents') original_net_cents,
    json_extract(d.review,'$.discountCents') original_discount_cents,json_extract(d.review,'$.taxCents') original_tax_cents,
    json_extract(d.request,'$.input.feeCents') fee_cents,d.id,d.root_id,d.target_id,d.event_id,d.customer_id,d.operation_id,d.source_sha256
    FROM legacy_settlements d JOIN legacy_settlements o ON o.id=d.root_id JOIN customers c ON c.id=d.customer_id
    WHERE d.effective_on BETWEEN :from AND :through ORDER BY d.effective_on,d.created_at,d.id`,
            'Original receipts are evidence only. Use journal events for the financial effect of later credits, failures, payouts and recoveries.',
          ),
        ]
      : []),
    ...(books.sources.has('deposit_check_items')
      ? [
          activity(
            'check_deposits',
            'Check deposits',
            'actual_on kind source item_id check_number payer amount_cents transfer_id leg_id sequence',
            `SELECT l.actual_on,l.kind,CASE WHEN d.payment_id IS NULL THEN 'Opening' ELSE 'Receipt' END source,
        coalesce(d.payment_id,d.opening_component_id) item_id,
        coalesce(json_extract(x.raw_reference,'$.number'),json_extract(o.basis,'$.source.detail.checkReference')) check_number,
        coalesce(json_extract(x.raw_reference,'$.payer'),json_extract(o.basis,'$.source.detail.payer')) payer,
        coalesce(p.gross_cents,o.debit_cents) amount_cents,l.transfer_id,l.id leg_id,d.sequence
       FROM deposit_check_items d JOIN business_transfer_legs l ON l.id=d.leg_id
       LEFT JOIN opening_posted_components o ON o.id=d.opening_component_id
       LEFT JOIN payments p ON p.id=d.payment_id
       LEFT JOIN financial_events e ON e.payment_id=d.payment_id AND e.template='P03'
       LEFT JOIN money_movements m ON m.event_id=e.id
       LEFT JOIN external_money_evidence x ON x.id=m.evidence_id AND x.provider_namespace='physical_checks'
       WHERE l.actual_on BETWEEN :from AND :through ORDER BY l.actual_on,l.id,CAST(d.sequence AS INTEGER)`,
            'Each row traces one check through one deposit step. Use the ledger to total money movements.',
          ),
          activity(
            'cash_vouchers',
            'Cash vouchers',
            'confirmed_on voucher_id reference signed_cents account_id evidence_id',
            `SELECT x.confirmed_on,x.external_id voucher_id,x.raw_reference reference,x.signed_cents,x.external_account_id account_id,x.id evidence_id
          FROM external_money_evidence x WHERE x.provider_namespace='physical_cash' AND x.id_namespace='cash_voucher'
           AND x.confirmed_on BETWEEN :from AND :through ORDER BY x.confirmed_on,x.id`,
            'Signed amounts from the cash voucher register on the date of the payment or return.',
          ),
        ]
      : []),
    activity(
      'corrections',
      'Corrections',
      'effective_on template purpose account_code debit_cents credit_cents line_id event_id operation_id group_id',
      `SELECT ${detail},e.group_id ${lines} WHERE ${within} AND (${review}) ${posted},l.id`,
      'Unapplications, credits, refunds, failures and reviewed classifications. Use source references to distinguish corrections from new events.',
    ),
  ];
}
