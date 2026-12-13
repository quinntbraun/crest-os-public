import { reviseFunction } from './reviewed-function177.mjs';

// Keep retained report fingerprints intact until a reviewed source is in scope.
export function bookReports181() {
  const oldBranches = "(e.template IN ('P16','P35') AND e.template_version=1 AND EXISTS(";
  const tax =
    "WHERE d.business_id=requested_business AND d.cause='tax_payable_settlement' AND d.effective_on<=through_on GROUP BY m.account_id";
  const coverage = "'P34','P35','P27') ELSE '[]'::jsonb END)";
  const balances =
    "AND (d.kind='claim' OR d.cause IN ('borrowing','debt_principal','transfer_arrival','supplier_refund_claim'))";
  const reference = "('clearing_decision',line.clearing_decision_id)";
  const position = 'WHERE i.business_id=tenant AND e.effective_on<=last_on';
  const totals =
    "WHERE i.business_id=requested_business AND i.kind='outflow' AND original.effective_on<=through_on GROUP BY i.id,i.cents";
  const tasks = 'FROM suspense s JOIN crest.unclassified_money_items u ON (u.business_id,u.id)=(tenant,s.id)';
  return [
    reviseFunction(
      'crest_commands.read_fictional_period_close_suspense_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
      [
        [
          "'remainingCents',cents::text)",
          `'remainingCents',cents::text)||CASE WHEN EXISTS(
        SELECT FROM crest.book_adjustments ba WHERE (ba.business_id,ba.id)=(business,item_id) AND ba.kind IN ('excess_count','short_count'))
        THEN jsonb_build_object('physicalCashCount',true) ELSE '{}'::jsonb END`,
        ],
      ],
    ),
    reviseFunction('crest_private.owner_positions177(uuid,date)', [
      [
        position,
        `${position}
    UNION ALL SELECT x.id,x.kind,x.account_id,x.as_of FROM crest_private.book_variances181(tenant,last_on) x`,
      ],
    ]),
    reviseFunction('crest_private.owner_book177(uuid,date,date)', [
      [
        tasks,
        `${tasks}
    UNION ALL SELECT 'suspense',u.id,u.effective_on,CASE u.kind WHEN 'short_count' THEN 'outflow' ELSE 'inflow' END,
      jsonb_build_object('due',u.request#>>'{input,detail,dueOn}','event',u.event_id,'classification','cash_count'),
      jsonb_build_object(CASE u.kind WHEN 'short_count' THEN 'unknownOutCents' ELSE 'unknownInCents' END,s.cents,'unclassifiedItems',1)
    FROM suspense s JOIN crest.book_adjustments u ON (u.business_id,u.id)=(tenant,s.id)
    WHERE u.kind IN ('short_count','excess_count')`,
      ],
    ]),
    reviseFunction('crest_private.unclassified_report_context176(uuid,date,text)', [
      [
        totals,
        `${totals}
      UNION ALL SELECT c.id,c.as_of FROM crest_private.book_variances181(requested_business,through_on) c WHERE c.kind='outflow'`,
      ],
      [
        oldBranches,
        `(e.template_version=1 AND EXISTS(SELECT FROM crest.book_adjustments b
          WHERE (b.business_id,b.event_id,b.review->>'template')=(e.business_id,e.id,e.template)))
    OR ${oldBranches}`,
      ],
      [
        tax,
        `${tax}
    UNION ALL
    SELECT (p->>'accountId')::uuid,sum((p->>'creditCents')::numeric-(p->>'debitCents')::numeric)
    FROM crest.book_adjustments b CROSS JOIN LATERAL jsonb_array_elements(b.review->'lines') p
    WHERE b.business_id=requested_business AND b.effective_on<=through_on AND p->>'purpose'='book_tax'
    GROUP BY 1`,
      ],
      [
        coverage,
        `'P34','P35','P27') ELSE '[]'::jsonb END||
      CASE WHEN EXISTS(SELECT FROM crest.book_adjustments b WHERE b.business_id=requested_business AND b.effective_on<=through_on)
       THEN jsonb_build_array('P13','P22','P23','P24','P26','P28','P29','P30','P36','P37','P38') ELSE '[]'::jsonb END)`,
      ],
    ]),
    reviseFunction('crest_private.clearing_balances177(uuid,date)', [
      [
        balances,
        `${balances}
  UNION ALL
  SELECT b.event_id,(p->>'accountId')::uuid,p->>'purpose',(p->>'debitCents')::numeric-(p->>'creditCents')::numeric
  FROM crest.book_adjustments b CROSS JOIN LATERAL jsonb_array_elements(b.review->'lines') p
  WHERE b.business_id=tenant AND b.effective_on<=as_of AND p->>'purpose' IN
    ('book_basis','book_prepaid','book_accumulated','book_tax_asset','book_claim','book_principal')`,
      ],
    ]),
    reviseFunction('crest_private.fictional_journal_body_v21(uuid,date,uuid,uuid,integer,text)', [
      [
        'CASE WHEN line.clearing_decision_id IS NOT NULL',
        "CASE WHEN book.id IS NOT NULL THEN 'book_adjustment' WHEN line.clearing_decision_id IS NOT NULL",
      ],
      [
        'coalesce(line.clearing_decision_id,bank_ret.id',
        'coalesce(book.id,line.clearing_decision_id,bank_ret.id',
      ],
      [
        'LEFT JOIN crest.capital_recognition_events recognition',
        `LEFT JOIN crest.book_adjustments book ON(book.business_id,book.event_id)=(event.business_id,event.id)
  LEFT JOIN crest.capital_recognition_events recognition`,
      ],
      [
        reference,
        `${reference},('book_adjustment',book.id),('book_origin',(book.review#>>'{source,id}')::uuid)`,
      ],
    ]),
    reviseFunction(
      'crest_commands.read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
      [
        [
          'jsonb_build_array(to_jsonb(e),',
          `jsonb_build_array(to_jsonb(e)||coalesce((SELECT jsonb_build_object('bookSourceSha256',b.source_sha256)
        FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(e.business_id,e.id)),'{}'::jsonb),`,
        ],
      ],
    ),
  ];
}
