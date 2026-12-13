import { reviseFunction } from './reviewed-function177.mjs';

const authority = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,';
const command = (name, args, ...edits) =>
  reviseFunction('crest_commands.' + name + '(' + authority + args + ')', edits);
const internal = (signature, ...edits) => reviseFunction('crest_private.' + signature, edits);

function returnOptions() {
  return [
    command(
      'read_fictional_excess_return_options',
      'uuid,date',
      [
        `  SELECT lot.id,source.payment_id,source.effective_on AS received_on,gaps.ranges
  FROM crest.customer_fund_lots lot
  JOIN crest.financial_events source ON source.business_id=lot.business_id AND source.id=lot.receipt_event_id
  JOIN crest.funding_partitions partition ON partition.business_id=lot.business_id AND partition.id=lot.parent_partition_id`,
        `  SELECT lot.id,partition.payment_id,partition.received_on,partition.decision_id,lot.unapplication_id,gaps.ranges
  FROM crest.customer_fund_lots lot
  CROSS JOIN LATERAL crest_private.unused_payment177(lot) partition`,
      ],
      [
        `  WHERE lot.business_id=requested_business AND lot.customer_id=requested_customer AND lot.unapplication_id IS NULL
   AND source.template='P03' AND source.effective_on<=actual_on AND jsonb_array_length(gaps.ranges)>0
  ORDER BY source.effective_on,lot.id LIMIT 181`,
        `  WHERE lot.business_id=requested_business AND lot.customer_id=requested_customer
   AND partition.opening_cutover_id IS NULL AND partition.held_on<=actual_on AND jsonb_array_length(gaps.ranges)>0
  ORDER BY partition.received_on,lot.id LIMIT 181`,
      ],
      [
        "'availableRanges',available.ranges)",
        `'availableRanges',available.ranges)
    || CASE WHEN available.decision_id IS NOT NULL THEN jsonb_build_object('identifiedInflowId',available.decision_id) ELSE '{}'::jsonb END
    || CASE WHEN available.unapplication_id IS NOT NULL THEN jsonb_build_object('unapplicationId',available.unapplication_id) ELSE '{}'::jsonb END`,
      ],
    ),
    command(
      'read_fictional_opening_excess_return_options',
      'uuid,date',
      [
        `  SELECT lot.id,lot.opening_cutover_id,lot.opening_item_id,original.external_id AS original_reference,capacity.refundable_remaining,source.effective_on AS received_on,gaps.ranges
  FROM crest.customer_fund_lots lot
  JOIN crest.funding_origins funding ON funding.business_id=lot.business_id AND funding.id=lot.origin_id
  JOIN crest.opening_funds_origins original ON original.business_id=funding.business_id AND original.id=funding.opening_root_id
  JOIN LATERAL crest_private.customer_fund_lot_origin(lot) origin_source ON true
  JOIN crest.financial_events source ON source.business_id=lot.business_id AND source.id=origin_source.event_id
  CROSS JOIN LATERAL (SELECT crest_private.opening_fund_refund_remaining(lot) AS refundable_remaining) capacity
  JOIN crest.funding_partitions partition ON partition.business_id=lot.business_id AND partition.id=lot.parent_partition_id`,
        `  SELECT lot.id,partition.opening_cutover_id,partition.opening_item_id,original.external_id AS original_reference,
    capacity.refundable_remaining,partition.received_on,gaps.ranges
  FROM crest.customer_fund_lots lot
  JOIN crest.funding_origins funding ON funding.business_id=lot.business_id AND funding.id=lot.origin_id
  JOIN crest.opening_funds_origins original ON original.business_id=funding.business_id AND original.id=funding.opening_root_id
  CROSS JOIN LATERAL crest_private.unused_payment177(lot) partition
  CROSS JOIN LATERAL (SELECT crest_private.opening_fund_refund_remaining(lot) AS refundable_remaining) capacity`,
      ],
      [
        `  WHERE lot.business_id=requested_business AND lot.customer_id=requested_customer AND lot.unapplication_id IS NULL
   AND source.template='P27' AND source.opening_cutover_id=lot.opening_cutover_id AND capacity.refundable_remaining>0 AND source.effective_on<=actual_on AND jsonb_array_length(gaps.ranges)>0
  ORDER BY source.effective_on,lot.id LIMIT 181`,
        `  WHERE lot.business_id=requested_business AND lot.customer_id=requested_customer
   AND partition.opening_cutover_id IS NOT NULL AND capacity.refundable_remaining>0
   AND partition.held_on<=actual_on AND jsonb_array_length(gaps.ranges)>0
  ORDER BY partition.received_on,lot.id LIMIT 181`,
      ],
    ),
  ];
}

function saveReturn(opening) {
  const checkSource = opening
    ? 'partition.opening_cutover_id IS DISTINCT FROM requested_cutover'
    : 'partition.opening_cutover_id IS NOT NULL OR partition.payment_id IS DISTINCT FROM requested_payment';
  const ordinary = opening
    ? []
    : [
        [
          'requested_return IS NULL OR requested_payment IS NULL OR requested_lot IS NULL',
          'requested_return IS NULL OR requested_lot IS NULL',
        ],
        [
          'result_schema_version=1,result=receipt',
          "result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt",
        ],
      ];
  return command(
    opening ? 'record_fictional_opening_excess_return' : 'record_fictional_excess_return',
    'uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb,bigint',
    ...ordinary,
    ['partition crest.funding_partitions;', 'partition record;'],
    [
      opening
        ? ` SELECT * INTO source FROM crest.financial_events WHERE business_id=requested_business AND opening_cutover_id=requested_cutover AND template='P27';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_ORIGINAL_PAYMENT_REQUIRED';END IF;
 SELECT * INTO l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=requested_lot
  AND opening_cutover_id=source.opening_cutover_id AND opening_item_id IS NOT NULL AND customer_id=requested_customer;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;
 SELECT * INTO STRICT partition FROM crest.funding_partitions WHERE business_id=requested_business AND id=l.parent_partition_id;
 IF NOT EXISTS(SELECT FROM crest_private.customer_fund_lot_origin(l) typed WHERE typed.event_id=source.id
  AND typed.first_cent=partition.first_cent AND typed.last_cent=partition.last_cent) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;`
        : ` SELECT * INTO source FROM crest.financial_events WHERE business_id=requested_business AND payment_id=requested_payment AND template='P03';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_ORIGINAL_PAYMENT_REQUIRED';END IF;
 SELECT * INTO l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=requested_lot
  AND receipt_event_id=source.id AND unapplication_id IS NULL AND customer_id=requested_customer;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;
 SELECT * INTO STRICT partition FROM crest.funding_partitions WHERE business_id=requested_business AND id=l.parent_partition_id;`,
      ` SELECT * INTO l FROM crest.customer_fund_lots WHERE business_id=requested_business AND id=requested_lot AND customer_id=requested_customer;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_LOT_REQUIRED';END IF;
 SELECT * INTO partition FROM crest_private.unused_payment177(l);
 IF NOT FOUND OR ${checkSource}
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EXCESS_RETURN_ORIGINAL_PAYMENT_REQUIRED';END IF;
 SELECT * INTO STRICT source FROM crest.financial_events WHERE business_id=requested_business AND id=partition.receipt_id;`,
    ],
    ['IF actual_on<source.effective_on OR', 'IF actual_on<partition.held_on OR'],
  );
}

function verifyReturn() {
  return internal('verify_fictional_excess_return(uuid,uuid)', [
    `  OR NOT coalesce(((source.template='P03' AND
   (l.receipt_event_id,origin.payment_id,origin.customer_id,partition.origin_id) IS NOT DISTINCT FROM (source.id,source.payment_id,l.customer_id,origin.id)
   AND l.unapplication_id IS NULL AND partition.last_cent=origin.cents AND l.original_cents=partition.last_cent-partition.first_cent+1)
   OR (source.template='P27' AND source.payment_id IS NULL AND origin.payment_id IS NULL
    AND l.opening_cutover_id=source.opening_cutover_id AND origin.opening_cutover_id=l.opening_cutover_id
    AND partition.origin_id=origin.id AND l.original_cents=partition.last_cent-partition.first_cent+1
    AND EXISTS(SELECT FROM crest_private.customer_fund_lot_origin(l) typed WHERE typed.event_id=source.id
     AND typed.first_cent=partition.first_cent AND typed.last_cent=partition.last_cent)
    AND crest_private.opening_fund_refund_remaining(l)>=0)),false)`,
    `  OR NOT EXISTS(
    SELECT FROM crest_private.unused_payment177(l) typed
    JOIN crest.financial_events held ON (held.business_id,held.id)=(l.business_id,typed.held_id)
    JOIN crest.atomic_finance_groups prior ON (prior.business_id,prior.id)=(held.business_id,held.group_id)
    JOIN crest.atomic_finance_groups later ON (later.business_id,later.id)=(e.business_id,e.group_id)
    WHERE typed.receipt_id=source.id AND typed.held_on<=s.actual_on AND prior.commit_sequence<later.commit_sequence
     AND s.first_cent>=typed.first_cent AND s.last_cent<=typed.last_cent
     AND (source.template<>'P27' OR crest_private.opening_fund_refund_remaining(l)>=0))`,
  ]);
}

function refundLimits() {
  return [
    command('list_fictional_service_refund_credits','uuid,uuid',
     ['l.original_cents-coalesce((SELECT sum((taken.last_cent::numeric-taken.first_cent)+1)',
      'least(crest_private.customer_refund_capacity177(l),l.original_cents-coalesce((SELECT sum((taken.last_cent::numeric-taken.first_cent)+1)'],
     ['taken.fund_lot_id=l.id),0) AS available','taken.fund_lot_id=l.id),0)) AS available']),
    internal('opening_fund_refund_remaining(crest.customer_fund_lots)', [
      ` SELECT l.opening_refundable_cents::numeric-coalesce((SELECT sum(returned.cents::numeric)
 FROM crest.excess_receipt_returns returned
 JOIN crest.customer_fund_lots descendant ON descendant.business_id=returned.business_id AND descendant.id=returned.fund_lot_id
 WHERE descendant.business_id=l.business_id AND descendant.origin_id=l.origin_id
  AND descendant.parent_partition_id=l.parent_partition_id),0)
 WHERE l.opening_cutover_id IS NOT NULL AND l.opening_item_id IS NOT NULL;`,
      ` SELECT crest_private.customer_refund_capacity177(l) WHERE EXISTS(SELECT FROM crest.funding_origins f
   WHERE (f.business_id,f.id)=(l.business_id,l.origin_id) AND f.opening_root_id IS NOT NULL);`,
    ]),
    command(
      'read_fictional_service_refund_options',
      'uuid,uuid,date',
      ['range_end bigint;', 'range_end bigint; cap numeric;'],
      [
        'u.last_cent INTO lot,issued,range_start,range_end',
        'u.last_cent,crest_private.customer_refund_capacity177(l) INTO lot,issued,range_start,range_end,cap',
      ],
      ['spans.next_start-1 AS last_cent', 'least(spans.next_start-1,spans.previous_end+cap) AS last_cent'],
      [
        'spans WHERE spans.previous_end+1<spans.next_start',
        'spans WHERE cap>0 AND spans.previous_end+1<spans.next_start',
      ],
    ),
    command(
      'record_fictional_service_refund',
      'uuid,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,jsonb',
      [
        'IF requested_first_cent<u.first_cent',
        `IF coalesce(crest_private.customer_refund_capacity177(l),-1)<requested_last_cent::numeric-requested_first_cent+1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_REFUND_CEILING_EXCEEDED';END IF;
 IF requested_first_cent<u.first_cent`,
      ],
    ),
    command(
      'read_fictional_tip_return_options',
      'uuid,date',
      ['remaining.cents AS remaining', 'least(remaining.cents,capacity.cents) AS remaining'],
      ['AND remaining.cents>0', 'AND remaining.cents>0 AND capacity.cents>0'],
      [
        'CROSS JOIN LATERAL crest_private.tip_generation_posting(tip) event',
        `CROSS JOIN LATERAL crest_private.tip_generation_posting(tip) event
  CROSS JOIN LATERAL (SELECT crest_private.customer_refund_capacity177(lot) AS cents) capacity`,
      ],
    ),
    command(
      'record_fictional_tip_return',
      'uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,text,text,jsonb,bigint',
      [
        'IF actual_on<original.effective_on OR',
        `IF coalesce(crest_private.customer_refund_capacity177(l),-1)<verified_cents
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_REFUND_CEILING_EXCEEDED';END IF;
 IF actual_on<original.effective_on OR`,
      ],
    ),
    ...['service_refund', 'tip_return'].map((kind) =>
      internal('verify_fictional_' + kind + '(uuid,uuid)', [
        'OR e.event_sequence<>1',
        'OR e.event_sequence<>1 OR coalesce(crest_private.customer_refund_capacity177(l),-1)<0',
      ]),
    ),
  ];
}

export function customerReturns177() {
  return [
    ...returnOptions(),
    saveReturn(false),
    saveReturn(true),
    verifyReturn(),
    ...refundLimits(),
    internal(
      'fictional_excess_return_receipt(crest.excess_receipt_returns,crest.financial_events,crest.customer_fund_lots,crest.financial_events,crest.money_movements,crest.money_channel_versions)',
      [
        "CASE WHEN source.template='P27' THEN",
        `CASE WHEN source.template='P35' AND l.unapplication_id IS NOT NULL THEN
      jsonb_build_object('schemaVersion',4,'identifiedInflowId',crest_private.identified_ancestor177(l),'unapplicationId',l.unapplication_id)
    WHEN source.template='P35' THEN jsonb_build_object('schemaVersion',3,'identifiedInflowId',l.clearing_decision_id)
    WHEN source.template='P27' THEN`,
      ],
      [
        "'cutoverId',l.opening_cutover_id,'itemId',l.opening_item_id",
        "'cutoverId',source.opening_cutover_id,'itemId',(SELECT opening_item_id FROM crest_private.unused_payment177(l))",
      ],
    ),
  ].join('\n');
}
