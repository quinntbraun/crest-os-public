import { readFile } from 'node:fs/promises';
import { reviewedFunding181 } from './reviewed-funding181.mjs';
import { bookReports181 } from './reviewed-book-reports181.mjs';
import { reviseFunction } from './reviewed-function177.mjs';

const part = (name) =>
  readFile(new URL('../planning/proposals/book_' + name + '181.sql', import.meta.url), 'utf8');

function costDestinations() {
  const guard =
    'EXISTS(SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.cause,d.target_id)=(tenant,cause_key,target))';
  const target =
    "SELECT 'supplier_refund_cost',l.id,b.event_id,NULL,l.account_id,l.fixed_mapping_id,NULL,-b.cents::numeric";
  return [
    reviseFunction('crest_private.clearing_changes177(uuid,date,text)', [
      [
        "'supplier_bill_cost','unclassified_expense_target')",
        "'supplier_bill_cost','unclassified_expense_target','book_cost_to','book_split')",
      ],
      [
        "er.payload->>'vendor','Posted purchase'",
        `er.payload->>'vendor',CASE WHEN l.purpose='book_cost_to' THEN (
           SELECT b.item_reference FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(e.business_id,e.id)
         ) END,'Posted purchase'`,
      ],
      [
        target,
        `${target}
     FROM crest.book_adjustments b
     JOIN crest.journal_lines l ON (l.business_id,l.id)=(b.business_id,b.cost_line_id)
     WHERE b.business_id=tenant AND which='supplier_refund_cost' AND b.cost_line_id IS NOT NULL
   UNION ALL
   ${target}`,
      ],
    ]),
    reviseFunction('crest_private.guard_clearing_schedule177()', [
      [
        guard,
        `(${guard}
      OR (cause_key='supplier_refund_cost' AND EXISTS(SELECT FROM crest.book_adjustments b
        WHERE (b.business_id,b.cost_line_id)=(tenant,target))))`,
      ],
    ]),
  ];
}

function obligations() {
  const debt = "WHERE d.business_id=tenant AND d.cause IN ('debt_principal','borrowing')";
  const tax = "WHERE d.business_id=tenant AND d.cause='tax_payable_settlement'";
  const claim = "WHERE d.business_id=tenant AND d.kind='claim' AND which='supplier_refund_claim'";
  return [
    reviseFunction('crest_private.clearing_debt177(uuid)',[
      [debt,`${debt}
   UNION ALL
   SELECT CASE b.kind WHEN 'borrow' THEN b.id ELSE (b.request#>>'{input,targetId}')::uuid END,
     b.event_id,l.account_id,l.credit_cents::numeric-l.debit_cents,
     CASE WHEN b.kind='borrow' THEN (b.request#>>'{input,detail,lender}')||' · '||(b.request#>>'{input,detail,agreementReference}') END
   FROM crest.book_adjustments b JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(b.business_id,b.event_id)
   JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
   WHERE b.business_id=tenant AND l.purpose='book_principal'`],
    ]),
    reviseFunction('crest_private.clearing_tax177(uuid)',[
      [tax,`${tax}
   UNION ALL
   SELECT b.event_id,l.account_id,coalesce(b.review#>>'{tax,jurisdiction}',b.review#>>'{source,label}'),l.credit_cents::numeric-l.debit_cents
   FROM crest.book_adjustments b JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(b.business_id,b.event_id)
   JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
   WHERE b.business_id=tenant AND l.purpose='book_tax'`],
    ]),
    reviseFunction('crest_private.clearing_changes177(uuid,date,text)',[
      [claim,`${claim}
   UNION ALL
   SELECT 'supplier_refund_claim',CASE WHEN l.debit_cents>0 THEN b.id ELSE (b.request#>>'{input,targetId}')::uuid END,
     b.event_id,CASE WHEN l.debit_cents>0 THEN b.item_reference END,l.account_id,
     l.fixed_mapping_id,NULL,l.debit_cents::numeric-l.credit_cents
   FROM crest.book_adjustments b JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(b.business_id,b.event_id)
   JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
   WHERE b.business_id=tenant AND l.purpose='book_claim' AND which='supplier_refund_claim'`],
    ]),
  ];
}

export async function reviewedBooks181() {
  const anchor =
    "IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template='P16')";
  return [
    await part('sources'),
    ...costDestinations(),
    ...obligations(),
    await part('plan'),
    await part('money'),
    await part('capital'),
    await part('basis'),
    await part('recognition'),
    await part('purchase'),
    await part('counts'),
    await part('owner'),
    ...reviewedFunding181(),
    await part('operations'),
    await part('directory'),
    await part('integrity'),
    ...bookReports181(),
    reviseFunction('crest_private.verify_same_day_expense(uuid,uuid)',[
      ['BEGIN IF EXISTS(SELECT FROM crest.owner_funding_splits',`BEGIN
      IF EXISTS(SELECT FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=( $1,$2))
      THEN PERFORM crest_private.verify_book181($1,$2);RETURN; END IF;
      IF EXISTS(SELECT FROM crest.owner_funding_splits`],
    ]),
    reviseFunction('crest_private.verify_report_expenses179(uuid,date)',[
      ["e.template='P12' AND e.posted_expense_id IS NOT NULL",`e.template='P12' AND e.posted_expense_id IS NOT NULL
       AND NOT EXISTS(SELECT FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(business,e.id))`],
    ]),
    reviseFunction('crest_private.verify_owner_actual_return_report_sources(uuid,date)',[
      ["e.template IS DISTINCT FROM 'P12' OR e.posted_expense_id IS NULL",`e.template IS DISTINCT FROM 'P12' OR e.posted_expense_id IS NULL
      OR EXISTS(SELECT FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(business,e.id))`],
    ]),
    reviseFunction('crest_private.verify_finance_event_posting(uuid,uuid)', [
      [
        anchor,
        `IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template IN ('P36','P29','P30','P28','P37','P38','P22','P23','P24','P26','P13'))
   OR EXISTS(SELECT FROM crest.book_adjustments WHERE business_id=$1 AND event_id=$2)
 THEN PERFORM crest_private.verify_book181($1,$2);RETURN;END IF;
 ${anchor}`,
      ],
    ]),
  ].join('\n');
}
