import { reviseFunction } from './reviewed-function177.mjs';

const command = (signature, ...edits) => reviseFunction('crest_commands.' + signature, edits);
const internal = (signature, ...edits) => reviseFunction('crest_private.' + signature, edits);
const credentials = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,';

// P03 retains its original receipt and option shapes. For P04 the origin
// identifies the actual money, even when there was no payment record.
function directory() {
  return [
    command(
      'list_fictional_invoice_payment_allocations(' + credentials + 'uuid,uuid)',
      [
        `  SELECT a.id,e.payment_id,e.effective_on,a.cents,a.cents-coalesce((SELECT sum(u.last_cent-u.first_cent+1)
   FROM crest.allocation_unapplications u WHERE u.business_id=a.business_id AND u.allocation_id=a.id),0) AS available
  FROM crest.receivable_items item
  JOIN crest.allocation_events a ON a.business_id=item.business_id AND a.receivable_id=item.id
  JOIN crest.financial_events e ON e.business_id=a.business_id AND e.id=a.event_id AND e.template='P03'`,
        `  SELECT a.id,a.payment_id,a.source_kind,a.origin_id,e.effective_on,a.cents,
     crest_private.clearing_size177(crest_private.available_application177(
      a.business_id,a.id,a.source_kind,a.first_cent,a.last_cent)) AS available
  FROM crest.receivable_items item
  JOIN LATERAL crest_private.applied_funds177(item.business_id,NULL,item.id) a ON a.customer_id=item.customer_id
  JOIN crest.financial_events e ON e.business_id=a.business_id AND e.id=a.event_id`,
      ],
      [
        "'availableCents',r.available::text)",
        `'availableCents',r.available::text)
   || CASE WHEN r.source_kind='application' THEN jsonb_build_object('fundingOriginId',r.origin_id) ELSE '{}'::jsonb END`,
      ],
    ),
    command(
      'read_fictional_allocation_unapplication_options(' + credentials + 'uuid,uuid,date)',
      [
        ` SELECT a.id,e.effective_on,e.payment_id,r.id AS receivable_id,i.invoice_number,
  p.first_cent,p.last_cent INTO source
 FROM crest.allocation_events a
 JOIN crest.financial_events e ON e.business_id=a.business_id AND e.id=a.event_id AND e.template='P03'
 JOIN crest.receivable_items r ON r.business_id=a.business_id AND r.id=a.receivable_id
 JOIN crest.invoices i ON i.business_id=r.business_id AND i.id=r.invoice_id
 JOIN crest.funding_partitions p ON p.business_id=a.business_id AND p.id=a.partition_id
 JOIN crest.funding_origins f ON f.business_id=p.business_id AND f.id=p.origin_id
 WHERE a.business_id=requested_business AND a.id=requested_allocation AND r.customer_id=requested_customer
  AND f.customer_id=requested_customer;`,
        ` SELECT a.id,e.effective_on,a.payment_id,r.id AS receivable_id,i.invoice_number,
  a.first_cent,a.last_cent,a.origin_id,a.source_kind INTO source
 FROM crest_private.applied_funds177(requested_business,requested_allocation,NULL) a
 JOIN crest.financial_events e ON e.business_id=a.business_id AND e.id=a.event_id
 JOIN crest.receivable_items r ON r.business_id=a.business_id AND r.id=a.receivable_id
 JOIN crest.invoices i ON i.business_id=r.business_id AND i.id=r.invoice_id
 WHERE r.customer_id=requested_customer AND a.customer_id=requested_customer;`,
      ],
      [
        `  SELECT spans.previous_end+1 AS first_cent,spans.next_start-1 AS last_cent
  FROM (
   SELECT lag(boundary.last_cent,1,source.first_cent::numeric-1) OVER(ORDER BY boundary.first_cent) AS previous_end,
    boundary.first_cent AS next_start
   FROM (
    SELECT u.first_cent::numeric,u.last_cent::numeric FROM crest.allocation_unapplications u
    WHERE u.business_id=requested_business AND u.allocation_id=source.id
    UNION ALL SELECT source.last_cent::numeric+1,NULL::numeric
   ) boundary
  ) spans WHERE spans.previous_end+1<spans.next_start ORDER BY spans.previous_end LIMIT 181`,
        `  SELECT lower(span) AS first_cent,upper(span)-1 AS last_cent
  FROM unnest(crest_private.available_application177(requested_business,source.id,source.source_kind,
    source.first_cent,source.last_cent)) span ORDER BY lower(span) LIMIT 181`,
      ],
      [
        "'availableRanges',ranges);",
        `'availableRanges',ranges)
  || CASE WHEN source.source_kind='application' THEN jsonb_build_object('fundingOriginId',source.origin_id) ELSE '{}'::jsonb END;`,
      ],
    ),
    command('read_fictional_paired_invoice_credit_options(' + credentials + 'uuid,uuid,uuid,date)', [
      'FROM crest.allocation_events a WHERE a.business_id=requested_business',
      'FROM crest_private.applied_funds177(requested_business,requested_allocation,r.id) a WHERE a.business_id=requested_business',
    ]),
  ];
}

const record = ['a crest.allocation_events;', 'a record;'];

function release(paired) {
  const prefix = paired ? 'release' : 'requested';
  const prior = paired ? 'original_payment' : 'source_event';
  const signature = paired
    ? 'credit_fictional_paid_invoice_line(' +
      credentials +
      'uuid,uuid,uuid,uuid,uuid,date,bigint,bigint,uuid,uuid,uuid,bigint,bigint,uuid,bigint,text)'
    : 'unapply_fictional_payment_allocation(' +
      credentials +
      'uuid,uuid,uuid,uuid,uuid,uuid,date,bigint,bigint,text)';
  return command(
    signature,
    ...(paired
      ? []
      : [
          [
            'result_schema_version=1,result=receipt',
            "result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt",
          ],
        ]),
    record,
    [
      'SELECT * INTO a FROM crest.allocation_events WHERE business_id=requested_business AND id=requested_allocation',
      'SELECT * INTO a FROM crest_private.applied_funds177(requested_business,requested_allocation,NULL) WHERE id=requested_allocation',
    ],
    [prior + ".template<>'P03'", prior + ".template NOT IN ('P03','P04')"],
    ['root.customer_id<>', 'a.customer_id IS DISTINCT FROM '],
    [
      prefix +
        '_first_cent<parent.first_cent OR ' +
        prefix +
        '_last_cent>parent.last_cent OR EXISTS(\n' +
        (paired ? '  ' : '   ') +
        'SELECT FROM crest.allocation_unapplications taken WHERE taken.business_id=requested_business AND taken.allocation_id=a.id\n' +
        (paired ? '   ' : '    ') +
        'AND taken.first_cent<=' +
        prefix +
        '_last_cent AND taken.last_cent>=' +
        prefix +
        '_first_cent)',
      `NOT (crest_private.available_application177(requested_business,a.id,a.source_kind,a.first_cent,a.last_cent)
        @> numrange(${prefix}_first_cent::numeric,${prefix}_last_cent::numeric+1,'[)'))`,
    ],
    [
      '(id,business_id,allocation_id,first_cent,last_cent,reason,operation_id,created_by)',
      '(id,business_id,allocation_id,fund_application_id,first_cent,last_cent,reason,operation_id,created_by)',
    ],
    [
      'VALUES(requested_unapplication,requested_business,a.id,',
      `VALUES(requested_unapplication,requested_business,
   CASE WHEN a.source_kind='allocation' THEN a.id END,CASE WHEN a.source_kind='application' THEN a.id END,`,
    ],
  );
}

function verification() {
  const original = (tenant) => [
    'SELECT * INTO STRICT a FROM crest.allocation_events WHERE business_id=' +
      tenant +
      ' AND id=u.allocation_id;',
    `SELECT * INTO STRICT a FROM crest_private.applied_funds177(${tenant},coalesce(u.allocation_id,u.fund_application_id),NULL)
   WHERE (source_kind='allocation' AND id=u.allocation_id) OR (source_kind='application' AND id=u.fund_application_id);`,
  ];
  return [
    internal(
      'verify_fictional_unapplication(uuid,uuid)',
      record,
      original('requested_business'),
      ["original.template<>'P03'", "original.template NOT IN ('P03','P04')"],
      [
        'u.first_cent<parent.first_cent OR u.last_cent>parent.last_cent',
        'u.first_cent<a.first_cent OR u.last_cent>a.last_cent',
      ],
      ['root.customer_id<>r.customer_id', 'a.customer_id IS DISTINCT FROM r.customer_id'],
    ),
    internal('verify_paired_invoice_credit_release()', record, original('NEW.business_id')),
    internal(
      'fictional_unapplication_receipt(crest.allocation_unapplications,crest.customer_fund_lots,crest.financial_events,crest.receivable_items)',
      ["'schemaVersion',1", "'schemaVersion',CASE WHEN u.fund_application_id IS NULL THEN 1 ELSE 2 END"],
      [
        "'allocationId',u.allocation_id",
        "CASE WHEN u.fund_application_id IS NULL THEN 'allocationId' ELSE 'fundApplicationId' END,coalesce(u.allocation_id,u.fund_application_id)",
      ],
    ),
    internal(
      'receivable_posted_deltas(uuid,uuid)',
      [
        'JOIN crest.allocation_events a ON a.business_id=u.business_id AND a.id=u.allocation_id',
        `LEFT JOIN crest.allocation_events a ON a.business_id=u.business_id AND a.id=u.allocation_id
 LEFT JOIN crest.customer_fund_applications f ON (f.business_id,f.id)=(u.business_id,u.fund_application_id)`,
      ],
      [
        'WHERE u.business_id=requested_business AND a.receivable_id=requested_receivable',
        'WHERE u.business_id=requested_business AND coalesce(a.receivable_id,f.receivable_id)=requested_receivable',
      ],
    ),
  ];
}

function failures() {
  return [
    internal('reject_failed_allocation_unapplication()', [
      'x.allocation_id=NEW.allocation_id',
      '(x.allocation_id=NEW.allocation_id OR x.fund_application_id=NEW.fund_application_id)',
    ]),
    internal('collection_failure_component_source(uuid,uuid,text,uuid,bigint,bigint)', [
      "WHERE component_kind='application' AND a.id=requested_source",
      `WHERE component_kind='application' AND NOT EXISTS(
  SELECT FROM crest.allocation_unapplications u WHERE (u.business_id,u.fund_application_id)=(a.business_id,a.id)
   AND u.first_cent<=requested_last AND u.last_cent>=requested_first) AND a.id=requested_source`,
    ]),
    command(
      'read_fictional_collection_failure_options(' + credentials + 'uuid,uuid,date)',
      [
        `  SELECT 'allocation' AS kind,u.allocation_id AS source_id,u.first_cent,u.last_cent
  FROM crest.allocation_unapplications u WHERE u.business_id=requested_business
   AND u.allocation_id IN (SELECT source_id FROM eligible WHERE kind='allocation')`,
        `  SELECT CASE WHEN u.allocation_id IS NOT NULL THEN 'allocation' ELSE 'application' END AS kind,
   coalesce(u.allocation_id,u.fund_application_id) AS source_id,u.first_cent,u.last_cent
  FROM crest.allocation_unapplications u WHERE u.business_id=requested_business AND
   coalesce(u.allocation_id,u.fund_application_id) IN (SELECT source_id FROM eligible WHERE kind IN ('allocation','application'))`,
      ],
      [
        `  SELECT lot.id,coalesce(u.first_cent,p.first_cent) AS first_cent,coalesce(u.last_cent,p.last_cent) AS last_cent
  FROM crest.customer_fund_lots lot
  JOIN crest.funding_partitions p ON p.business_id=lot.business_id AND p.id=lot.parent_partition_id AND p.origin_id=root_id
  LEFT JOIN crest.allocation_unapplications u ON u.business_id=lot.business_id AND u.id=lot.unapplication_id
  LEFT JOIN crest.financial_events released ON released.business_id=lot.business_id AND released.unapplication_id=u.id
  WHERE lot.business_id=requested_business AND lot.origin_id=root_id AND lot.customer_id=requested_customer
   AND (u.id IS NULL OR released.effective_on<=reviewed_on)`,
        `  SELECT lot.id,bounds.first_cent,bounds.last_cent
  FROM crest.customer_fund_lots lot
  CROSS JOIN LATERAL (
    SELECT * FROM crest_private.customer_fund_lot_origin(lot)
    UNION ALL
    -- A direct P03 tip has an anchor for failure selection, never spendable funds.
    SELECT lot.receipt_tip_event_id,p.first_cent,p.last_cent FROM crest.funding_partitions p
     WHERE lot.receipt_tip_event_id=source_event AND
      (p.business_id,p.origin_id,p.id)=(lot.business_id,root_id,lot.parent_partition_id)
  ) bounds
  JOIN crest.financial_events held ON (held.business_id,held.id)=(lot.business_id,bounds.event_id)
  WHERE lot.business_id=requested_business AND lot.origin_id=root_id AND lot.customer_id=requested_customer
   AND held.effective_on<=reviewed_on`,
      ],
    ),
  ];
}

export function customerReapplication177() {
  return [...directory(), release(false), release(true), ...verification(), ...failures()].join('\n');
}
