import { reviseFunction } from './reviewed-function177.mjs';

const auth = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,';
const command = (name, tail, edits) => reviseFunction('crest_commands.'+name+'('+auth+tail+')',edits);
const lotJoin = ['AND ((l.clearing_decision_id IS NOT NULL AND EXISTS(',
  `AND ((e.id=l.id AND EXISTS(SELECT FROM crest.legacy_settlements s
       WHERE (s.business_id,s.event_id)=(l.business_id,l.id)))
      OR (l.clearing_decision_id IS NOT NULL AND EXISTS(`];
const includeFailure = (key,output) => [
  `IF ${key}.source_kind='opening' THEN ${output}:=`,
  `IF ${key}.source_kind='legacy_collection_failure' THEN ${output}:=jsonb_build_object(
    'kind','legacy_collection_failure','originId',${key}.event_id,'cutoverId',${key}.cutover_id,
    'reference',${key}.legacy_reference,'effectiveOn',to_char(${key}.effective_on,'YYYY-MM-DD'));
 ELSIF ${key}.source_kind='opening' THEN ${output}:=`,
];

export default function legacyReports183() {
  return [
    reviseFunction('crest_private.unclassified_report_context176(uuid,date,text)', [
      lotJoin,
      ['AND ((a.clearing_decision_id IS NOT NULL AND EXISTS(',
       `AND ((applied.id=a.id AND EXISTS(SELECT FROM crest.legacy_settlements s
       WHERE (s.business_id,s.event_id)=(a.business_id,a.id)))
      OR (a.clearing_decision_id IS NOT NULL AND EXISTS(`],
      ["AND p->>'purpose'='book_tax'",`AND p->>'purpose'='book_tax'
    GROUP BY 1
    UNION ALL
    SELECT (p->>'accountId')::uuid,sum((p->>'creditCents')::numeric-(p->>'debitCents')::numeric)
    FROM crest.legacy_settlements b CROSS JOIN LATERAL jsonb_array_elements(b.review->'lines') p
    WHERE b.business_id=requested_business AND b.effective_on<=through_on AND p->>'purpose'='legacy_tax'`],
    ]),
    command('read_fictional_customer_funds_v157','date',[lotJoin]),
    command('read_fictional_receivable_aging_v157','date',[
      ["issue.source_kind='opening'", "issue.source_kind<>'invoice'"],
      ["'schemaVersion',CASE WHEN EXISTS(SELECT FROM outstanding",`'schemaVersion',CASE WHEN EXISTS(
      SELECT FROM outstanding WHERE invoice_id IS NULL AND opening_origin_id IS NULL) THEN 3
      WHEN EXISTS(SELECT FROM outstanding`],
      ['FROM outstanding WHERE opening_origin_id IS NOT NULL','FROM outstanding WHERE cutover_id IS NOT NULL',2],
      ['CASE WHEN p.opening_origin_id IS NULL THEN',
       `CASE WHEN p.opening_origin_id IS NULL AND p.cutover_id IS NOT NULL THEN jsonb_build_object('failure',jsonb_build_object(
         'originId',p.id,'cutoverId',p.cutover_id,'reference',p.legacy_reference,'openedOn',to_char(p.opened_on,'YYYY-MM-DD')))
       WHEN p.opening_origin_id IS NULL THEN`],
    ]),
    command('read_direct_fictional_receipt_options','uuid,date',[
      ['CASE WHEN x.opening IS NOT NULL THEN',`CASE WHEN x.failure IS NOT NULL THEN jsonb_build_object('failure',x.failure)
    WHEN x.opening IS NOT NULL THEN`],
      ['END AS opening,r.original_cents+',`END AS opening,
   CASE WHEN i.source_kind='legacy_collection_failure' THEN jsonb_build_object('originId',i.event_id,'cutoverId',i.cutover_id,
    'legacyReference',i.legacy_reference,'openedOn',to_char(i.effective_on,'YYYY-MM-DD')) END AS failure,r.original_cents+`],
    ]),
    command('read_fictional_receivable_funds_application_options','uuid,uuid,date',[includeFailure('source_ar','origin')]),
    reviseFunction('crest_private.owner_charges180(uuid,text,uuid)',[
      ['AND r.opening_origin_id IS NOT NULL',`AND r.opening_origin_id IS NOT NULL
 UNION ALL
 SELECT 'legacy_collection_failure',s.id,NULL,s.customer_id,NULL,s.effective_on,r.due_on,s.cents,r.id,
   s.id=r.id AND s.cents=r.original_cents AND r.invoice_id IS NULL AND r.opening_origin_id IS NULL
 FROM crest.legacy_settlements s JOIN crest.receivable_items r
    ON (r.business_id,r.id,r.customer_id)=(s.business_id,s.id,s.customer_id)
 WHERE $2='customer' AND s.business_id=tenant AND s.customer_id=target AND s.kind='charge_failure'`],
    ]),
    reviseFunction('crest_private.owner_charge_events180(uuid,uuid,date)',[
      ["WHEN e.collection_failure_settlement_id IS NOT NULL THEN 'settled'",
        `WHEN e.collection_failure_settlement_id IS NOT NULL OR EXISTS(
         SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id,s.kind)=(tenant,e.id,'charge_recovery'))
         THEN 'settled'`],
    ]),
    reviseFunction('crest_private.fictional_journal_body_v21(uuid,date,uuid,uuid,integer,text)',[
      ['CASE WHEN book.id IS NOT NULL', "CASE WHEN legacy.id IS NOT NULL THEN 'legacy_settlement' WHEN book.id IS NOT NULL"],
      ['coalesce(book.id,line.clearing_decision_id','coalesce(legacy.id,book.id,line.clearing_decision_id'],
      ['LEFT JOIN crest.book_adjustments book',`LEFT JOIN crest.legacy_settlements legacy ON(legacy.business_id,legacy.event_id)=(event.business_id,event.id)
  LEFT JOIN crest.book_adjustments book`],
      ["('book_adjustment',book.id)",`('legacy_settlement',legacy.id),('funding_origin',legacy.root_id),
    ('funding_partition',(legacy.review->>'partitionId')::uuid),('legacy_target',legacy.target_id),
    ('book_adjustment',book.id)`],
    ]),
    reviseFunction('crest_private.fictional_fund_application_receipt(crest.customer_fund_applications,crest.customer_fund_lots,crest.financial_events,crest.receivable_items)',[
      ['AND r.opening_origin_id IS NULL AND l.clearing_decision_id IS NULL THEN',
       `AND r.invoice_id IS NOT NULL AND l.clearing_decision_id IS NULL AND NOT EXISTS(
   SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id)=(l.business_id,l.id)) THEN`],
      ['IF l.clearing_decision_id IS NOT NULL THEN',`IF stock.event_id=l.id AND EXISTS(SELECT FROM crest.legacy_settlements s WHERE
    (s.business_id,s.event_id)=(l.business_id,l.id)) THEN
   fund_source:=jsonb_build_object('kind','legacy_settlement','eventId',stock.event_id);
 ELSIF l.clearing_decision_id IS NOT NULL THEN`],
      includeFailure('charge','receivable_source'),
      ['CASE WHEN l.clearing_decision_id IS NULL THEN 5 ELSE 6 END',
        `CASE WHEN charge.source_kind='legacy_collection_failure' OR fund_source->>'kind'='legacy_settlement'
    THEN 7 WHEN l.clearing_decision_id IS NULL THEN 5 ELSE 6 END`],
    ]),
    reviseFunction('crest_private.verify_fictional_fund_application(uuid,uuid)',[
      ["held.template IN('P03','P05')",`held.template IN('P03','P05') OR EXISTS(
       SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id,s.id)=(l.business_id,held.id,l.id)
         AND s.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery'))`],
      ["issued.template NOT IN('P01','P02','P27')",`(issued.template NOT IN('P01','P02','P27') AND NOT EXISTS(
       SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id,s.id,s.kind)=(r.business_id,issued.id,r.id,'charge_failure')))`],
    ]),
    reviseFunction('crest_private.verify_fictional_tip_realization(uuid,uuid)',[
      ["held.template NOT IN ('P03','P05','P11','P27','P35')",`(held.template NOT IN ('P03','P05','P11','P27','P35') AND NOT EXISTS(
       SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id,s.id)=(l.business_id,held.id,l.id)
         AND s.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery')))`],
    ]),
  ].join('\n');
}
