import type { Books } from './store.ts';
import { dataset } from './model.ts';

const latest = (head: string, table: string, key: string, version: string) => `NOT EXISTS(
 SELECT 1 FROM ${table} next WHERE next.${key}=${head}.${key} AND cast(next.${version} AS INTEGER)>cast(${head}.${version} AS INTEGER))`;
export const unbilled = `SELECT w.job_id, w.id outcome_id,j.customer_id,business_day(j.completed_at) completed_on,
 w.completed_cents,w.scope_description,w.completion_part_id
 FROM work_scope_outcomes w JOIN jobs j ON j.id=w.job_id WHERE w.outcome='completed' AND business_day(j.completed_at)<=:asOf
 AND NOT EXISTS(SELECT 1 FROM invoice_items x JOIN invoices i ON i.id=x.invoice_id WHERE x.outcome_id=w.id AND i.issued_on<=:asOf)`;
export const drafts = `SELECT h.id,h.draft_id,h.revision,h.job_id,h.customer_id,h.due_on,h.created_at
 FROM invoice_draft_revisions h WHERE h.state='draft' AND ${latest('h', 'invoice_draft_revisions', 'draft_id', 'revision')}
 AND NOT EXISTS(SELECT 1 FROM invoices i WHERE i.draft_id=h.draft_id)`;
export const unposted = `SELECT d.expense_id,d.revision,d.recorded_at,json_extract(d.payload,'$.vendor') vendor,
 cast(json_extract(d.payload,'$.amountCents') AS TEXT) amount_cents FROM expense_revisions d
 WHERE ${latest('d', 'expense_revisions', 'expense_id', 'revision')} AND coalesce(json_extract(d.payload,'$.voided'),0)=0
 AND NOT EXISTS (SELECT 1 FROM posted_expenses p WHERE p.expense_id=d.expense_id)`;

export const unpostedBills = `SELECT d.bill_id,d.revision,d.recorded_at,json_extract(d.payload,'$.vendor') vendor,
 cast(json_extract(d.payload,'$.grossCents') AS TEXT) gross_cents FROM supplier_bill_draft_revisions d
 WHERE ${latest('d', 'supplier_bill_draft_revisions', 'bill_id', 'revision')}
 AND NOT EXISTS(SELECT 1 FROM supplier_payables p WHERE p.bill_id=d.bill_id)
 AND NOT EXISTS(SELECT 1 FROM operations c WHERE c.command_type='finance.supplier_draft.cancel' AND json_extract(c.result,'$.billId')=d.bill_id)`;
export const reconciliations = `WITH removed AS (
 SELECT json_extract(x.value,'$.reconciliationId') id FROM accounting_period_reopenings r,
 json_each(r.invalidated_reconciliations) x
)
SELECT s.id statement_id,a.code account_code,s.account_id,s.starts_on,s.ends_on,s.opening_cents,s.signed_rows_cents,
 s.closing_cents,s.statement_difference_cents,s.row_count,r.id reconciliation_id,r.approved_at,r.approved_by,r.generation,
 CASE WHEN r.id IS NULL THEN 'Unreviewed' WHEN t.id IS NOT NULL THEN 'Invalidated'
 WHEN ${latest('r', 'statement_reconciliations', 'statement_id', 'generation')} THEN 'Approved' ELSE 'Superseded' END status
 FROM statement_imports s JOIN accounts a ON a.id=s.account_id
 LEFT JOIN statement_reconciliations r ON r.statement_id=s.id LEFT JOIN removed t ON t.id=r.id
 WHERE s.starts_on<=:asOf ORDER BY a.code,s.starts_on,s.id,cast(r.generation AS INTEGER)`;

export const lockHistory = `SELECT p.starts_on,p.through_on,p.id period_id,p.time_zone,coalesce(l.state,'open') status,
 l.generation,l.created_at,l.created_by,l.id lock_id,c.kind,c.reason,c.exception_register
 FROM accounting_periods p LEFT JOIN accounting_period_locks l ON l.period_id=p.id AND ${latest('l', 'accounting_period_locks', 'period_id', 'generation')}
 LEFT JOIN accounting_period_closes c ON c.lock_id=l.id WHERE p.starts_on<=:asOf ORDER BY p.starts_on,p.id`;

export const assetEntries = `SELECT e.effective_on,e.template,a.code account_code,l.purpose,l.debit_cents,l.credit_cents,
 coalesce(json_extract(u.schedule,'$.subjectId'),json_extract(o.basis,'$.source.assetId'),json_extract(o.basis,'$.source.detail.assetId'),
          json_extract(b.review,'$.capital.subjectId'),json_extract(b.review,'$.source.subjectId')) asset_id,
 coalesce(json_extract(u.schedule,'$.label'),u.description,json_extract(o.basis,'$.source.description'),
          json_extract(b.request,'$.input.detail.label'),json_extract(b.review,'$.source.label')) description,
 coalesce(u.vendor,json_extract(b.request,'$.input.detail.vendor'),json_extract(orig.request,'$.input.detail.vendor')) vendor,
 coalesce(u.incurred_on,json_extract(b.review,'$.capital.acquiredOn'),json_extract(b.review,'$.source.acquiredOn')) incurred_on,
 coalesce(json_extract(u.schedule,'$.placedInServiceOn'),json_extract(b.request,'$.input.detail.placedInServiceOn'),json_extract(b.review,'$.source.placedInServiceOn')) in_service_on,
 coalesce(json_extract(u.schedule,'$.method'),json_extract(b.request,'$.input.detail.method'),json_extract(b.review,'$.source.method')) method,
 cast(coalesce(json_extract(u.schedule,'$.usefulLifeMonths'),json_extract(b.request,'$.input.detail.usefulLifeMonths'),json_extract(b.review,'$.source.usefulLifeMonths')) AS TEXT) life_months,
 coalesce(json_extract(u.schedule,'$.approvedBasisCents'),json_extract(b.review,'$.capital.basisCents'),json_extract(b.review,'$.source.basisCents')) basis_cents,
 coalesce(h.starts_on,json_extract(b.request,'$.input.detail.startsOn'),json_extract(b.request,'$.input.detail.benefitStartsOn')) starts_on,
 coalesce(h.through_on,json_extract(b.request,'$.input.detail.throughOn'),json_extract(b.request,'$.input.detail.benefitThroughOn')) through_on,
 coalesce(u.capital_schedule_id,b.id) capital_schedule_id,
 coalesce(h.origin_id,CASE WHEN b.kind IN ('asset_purchase','prepayment','capitalize') THEN b.id ELSE json_extract(b.request,'$.input.targetId') END) origin_id,
 coalesce(h.id,CASE WHEN b.kind IN ('depreciation','release','recognition_reversal') THEN b.id END) recognition_id,
 o.source_item_id,l.id line_id,e.id event_id
 FROM accounts a JOIN journal_lines l ON l.account_id=a.id JOIN journal_entries j ON j.id=l.entry_id
 JOIN financial_events e ON e.id=j.event_id
 LEFT JOIN capital_recognition_events h ON h.event_id=e.id
 LEFT JOIN unclassified_outflow_resolutions s ON s.event_id=e.id
 LEFT JOIN unclassified_capital_resolutions u ON u.id=coalesce(h.origin_id,s.reverses_id,s.id)
 LEFT JOIN opening_posted_components o ON o.id=l.opening_component_id
 LEFT JOIN book_adjustments b ON b.event_id=e.id
 LEFT JOIN book_adjustments orig ON orig.id=json_extract(b.request,'$.input.targetId')
 WHERE a.control_kind IN ('fixed_asset','prepaid','accumulated_depreciation') AND e.effective_on<=:asOf
 ORDER BY e.effective_on,e.id,l.id`;

export const trips = `WITH current AS (
 SELECT business_day(l.departed_at) trip_on,l.logical_id leg_id,l.id leg_version_id,l.job_context_id job_id,l.driven_vehicle_id vehicle_id,
 l.purpose,l.departed_at,l.arrived_at,l.state,m.movement_kind,m.source,m.id evidence_id,
 CASE WHEN l.state='open' THEN 'Open' WHEN m.id IS NULL THEN 'Missing'
 WHEN l.id<>m.leg_version_id THEN 'Review' WHEN m.actual_miles IS NOT NULL THEN 'Actual' ELSE 'Estimated' END status,
 m.actual_miles,m.estimate_miles,m.estimate_source,m.odometer_start,m.odometer_end,m.allocation_state,
 (SELECT json_group_array(json_object('job',s.job_id,'fraction',s.fraction) ORDER BY s.job_id) FROM leg_job_allocations s WHERE s.evidence_id=m.id) shares
 FROM travel_legs l LEFT JOIN mileage_evidence m ON m.leg_id=l.logical_id
 AND NOT EXISTS(SELECT 1 FROM mileage_evidence n WHERE n.replaces_id=m.id)
 WHERE l.state<>'cancelled' AND NOT EXISTS(SELECT 1 FROM travel_legs v WHERE v.replaces_id=l.id)
)
SELECT trip_on,purpose,movement_kind,status,CASE WHEN status='Actual' THEN actual_miles END actual_miles,
 CASE WHEN status='Estimated' THEN estimate_miles END estimate_miles,source,estimate_source,odometer_start,odometer_end,
 departed_at,arrived_at,job_id,vehicle_id,leg_id,leg_version_id,evidence_id,allocation_state,shares
 FROM current WHERE trip_on BETWEEN :from AND :through ORDER BY departed_at,leg_id`;

export function scheduleTables(books: Books) {
  const list = (
    key: string,
    title: string,
    keys: string,
    sql: string,
    basis = 'Source history through ' + books.dates.asOf,
  ) => dataset(key, title, basis, keys, books.dated(sql));
  return [
    list(
      'reconciliation',
      'Reconciliation',
      'account_code starts_on ends_on status generation opening_cents signed_rows_cents closing_cents statement_difference_cents row_count approved_at approved_by statement_id account_id reconciliation_id',
      reconciliations,
      'All statements starting by cutoff. Later invalidation is visible. Match equations are included with the evidence.',
    ),
    list(
      'periods',
      'Periods',
      'starts_on through_on time_zone status kind generation reason exception_register period_id lock_id created_at created_by',
      lockHistory,
      'Current generation of each recorded period starting by cutoff. An open or missing month is never certified.',
    ),
    list(
      'opening',
      'Opening',
      'cutover_on account_code source_kind debit_cents credit_cents account_id source_id source_item_id customer_id receivable_id fund_lot_id supplier_payable_id cutover_id approval_id',
      `SELECT c.cutover_on,c.approval_id,a.code account_code,p.* FROM opening_posted_components p
 JOIN opening_cutovers c ON c.id=p.cutover_id JOIN accounts a ON a.id=p.account_id
 WHERE c.cutover_on<=:asOf ORDER BY c.cutover_on,cast(p.plan_sequence AS integer),cast(p.component_sequence AS integer),p.id`,
    ),
    list(
      'mileage',
      'Mileage',
      'trip_on purpose movement_kind status actual_miles estimate_miles source estimate_source odometer_start odometer_end departed_at arrived_at vehicle_id job_id leg_id leg_version_id evidence_id allocation_state shares',
      trips,
      'Latest trip versions by local departure date. Estimates stay separate. No deduction is calculated.',
    ),
    list(
      'assets',
      'Assets',
      'effective_on account_code purpose debit_cents credit_cents asset_id description vendor incurred_on in_service_on method life_months basis_cents starts_on through_on template capital_schedule_id origin_id recognition_id source_item_id line_id event_id',
      assetEntries,
      'Recorded cost, accumulated depreciation and prepaid movements only. Missing valuations require adviser review.',
    ),
    ...(books.sources.has('book_adjustments')
      ? [
          list(
            'reviewed_entries',
            'Reviewed entries',
            'effective_on kind template amount_cents item_reference policy_version schedule approval reason source_id cost_line_id reverses_id schedule_sha256 approval_sha256 review_sha256 source_sha256 event_id operation_id id created_by created_at',
            `SELECT b.*, e.template, b.cents amount_cents,json_extract(b.request,'$.input.reason') reason,
       json_extract(b.request,'$.input.targetId') source_id,
       json_extract(b.request,'$.input.policyVersion') policy_version,json_extract(b.request,'$.input.schedule.reference') schedule,
       json_extract(b.request,'$.input.approval.reference') approval,json_extract(b.request,'$.input.approval.sha256') approval_sha256,
       json_extract(b.request,'$.reviewSha256') review_sha256
       FROM book_adjustments b JOIN financial_events e ON e.id=b.event_id JOIN atomic_finance_groups g ON e.group_id=g.id
       WHERE b.effective_on<=:asOf ORDER BY b.effective_on,length(g.commit_sequence),g.commit_sequence,b.id`,
            'Reviewed entries through the cutoff. Amount is the plan principal or basis, not a column to sum. See the GL for posted amounts.',
          ),
        ]
      : []),
    list(
      'policies',
      'Policies',
      'effective_from purpose version account_code account_id reason created_at created_by id audit_event_id',
      `SELECT m.*,a.code account_code FROM account_mapping_versions m LEFT JOIN accounts a ON a.id=m.account_id
 WHERE m.effective_from<=:asOf ORDER BY m.purpose,m.effective_from,length(m.version),m.version`,
    ),
    list(
      'tax',
      'Tax Profiles',
      'effective_from jurisdiction applicability version rate treatment synthetic reason verification_evidence id audit_event_id',
      'SELECT * FROM tax_profiles WHERE effective_from<=:asOf ORDER BY jurisdiction,effective_from,id',
    ),
    list(
      'unbilled',
      'Unbilled',
      'completed_on scope_description completed_cents job_id customer_id outcome_id completion_part_id',
      unbilled + ' ORDER BY completed_on,w.id',
      'Completed scope still unbilled at cutoff. These amounts are excluded from booked revenue.',
    ),
    list(
      'invoice_drafts',
      'Draft invoices',
      'created_at due_on job_id customer_id draft_id revision id',
      drafts + ' ORDER BY h.draft_id',
      'Current unissued drafts at snapshot. No postings.',
    ),
    list(
      'bill_drafts',
      'Draft bills',
      'recorded_at vendor gross_cents bill_id revision',
      unpostedBills + ' ORDER BY d.bill_id',
      'Current unposted supplier drafts, excluding cancellations.',
    ),
    list(
      'expense_drafts',
      'Draft expenses',
      'recorded_at vendor amount_cents expense_id revision',
      unposted + ' ORDER BY d.expense_id',
      'Current unposted expenses at snapshot. No postings.',
    ),
  ];
}
