import { reviseFunction } from './reviewed-function177.mjs';

function ownerMapping(contribution) {
  const alias = contribution ? 'l' : 'o';
  const source = contribution ? 'owner_contribution_lots' : 'owner_obligations';
  const oldBranch = contribution
    ? 'WHEN d.id IS NOT NULL THEN d.target_mapping_id'
    : 'WHEN o.source_funding_split_id IS NOT NULL THEN f.mapping_id';
  const filter = contribution
    ? 'AND(d.id IS NOT NULL OR'
    : 'AND((f.personal_kind,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents)';
  const purpose = contribution ? 'contribution' : 'reimbursement_due';
  const routine = contribution ? 'owner_contribution_original_mapping' : 'owner_obligation_original_mapping';
  const from = 'FROM crest.' + source + ' ' + alias + ' LEFT JOIN crest.owner_funding_splits';
  return reviseFunction('crest_private.' + routine + '(uuid,uuid)', [
    [oldBranch, `WHEN book.id IS NOT NULL THEN (book.review#>>'{lines,1,mappingId}')::uuid ${oldBranch}`],
    [
      from,
      `FROM crest.${source} ${alias}
     LEFT JOIN crest.book_adjustments book ON
       (book.business_id,book.event_id,book.event_id,book.created_by,book.cents,book.review->>'funding',book.review#>>'{lines,1,accountId}')=
       (${alias}.business_id,${alias}.id,${alias}.event_id,${alias}.owner_actor_id,${alias}.cents,'${purpose}',${alias}.account_id::text)
     LEFT JOIN crest.owner_funding_splits`,
    ],
    [filter, filter.replace('AND(', 'AND(book.id IS NOT NULL OR ')],
  ]);
}
export function reviewedFunding181() {
  const original =
    "IF TG_TABLE_NAME='owner_contribution_lots' AND to_jsonb(NEW)->>'clearing_decision_id' IS NOT NULL THEN";
  const ending = 'WHERE(d.business_id,d.payable_id)=(business,payable);';
  const settled = 'WHERE s.business_id=requested_business AND s.actual_on<=through_on';
  return [
    ownerMapping(true),
    ownerMapping(false),
    reviseFunction('crest_private.owner_money_directory_v2(uuid,text,date,uuid)', [
      [
        'c.cents,c.event_id,CASE WHEN c.source_actual_return_id',
        `c.cents,c.event_id,CASE
        WHEN c.clearing_decision_id IS NOT NULL THEN 'identified_inflow'
        WHEN c.id=c.event_id AND c.source_funding_split_id IS NULL AND c.source_correction_id IS NULL AND c.source_actual_return_id IS NULL
          THEN 'reviewed_book'
        WHEN c.source_actual_return_id`,
      ],
      [
        'o.cents,o.event_id,CASE WHEN o.source_opening_component_id',
        `o.cents,o.event_id,CASE
        WHEN o.id=o.event_id AND o.source_funding_split_id IS NULL AND o.source_correction_id IS NULL AND o.source_opening_component_id IS NULL
          THEN 'reviewed_book'
        WHEN o.source_opening_component_id`,
      ],
    ]),
    reviseFunction('crest_private.verify_owner_funding_row()', [
      [
        original,
        `IF TG_TABLE_NAME IN ('owner_obligations','owner_contribution_lots') AND NEW.id=NEW.event_id
       AND EXISTS(SELECT FROM crest.book_adjustments WHERE (business_id,event_id)=(NEW.business_id,NEW.event_id))
     THEN PERFORM crest_private.verify_book181(NEW.business_id,NEW.event_id);RETURN NULL;END IF;
     ${original}`,
      ],
    ]),
    reviseFunction('crest_private.supplier_payable_settlement_deltas(uuid,uuid)', [
      [
        ending,
        `${ending.slice(0, -1)}
     UNION ALL SELECT b.id,b.event_id,b.effective_on,g.commit_sequence,b.cents::numeric
       FROM crest.book_adjustments b JOIN crest.financial_events e ON (e.business_id,e.id)=(b.business_id,b.event_id)
       JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
       WHERE b.business_id=business AND (b.request#>>'{input,targetId}')::uuid=payable
         AND b.kind IN ('owner_ap_payment','reduce_supplier_bill');`,
      ],
    ]),
    reviseFunction('crest_private.verify_supplier_payables_report(uuid,date)', [
      [
        settled,
        `${settled}
    UNION ALL SELECT b.id,p.id,p.payable_account_id,b.effective_on,-b.cents::numeric
    FROM crest.book_adjustments b JOIN crest.supplier_payables p
      ON (p.business_id,p.id)=(b.business_id,(b.request#>>'{input,targetId}')::uuid)
    WHERE b.business_id=requested_business AND b.effective_on<=through_on
      AND b.kind IN ('owner_ap_payment','reduce_supplier_bill')`,
      ],
      ['coalesce(resolved.id,e.supplier_payable_id', 'coalesce(book.id,resolved.id,e.supplier_payable_id'],
      [
        'coalesce(resolved.payable_id,e.supplier_payable_id',
        "coalesce((book.request#>>'{input,targetId}')::uuid,resolved.payable_id,e.supplier_payable_id",
      ],
      [
        'LEFT JOIN crest.unclassified_payable_resolutions resolved',
        `LEFT JOIN crest.book_adjustments book ON (book.business_id,book.event_id)=(e.business_id,e.id)
       AND book.kind IN ('owner_ap_payment','reduce_supplier_bill')
     LEFT JOIN crest.unclassified_payable_resolutions resolved`,
      ],
    ]),
    reviseFunction(
      'crest_commands.read_fictional_period_close_balance_controls_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
      [["l.purpose IN('expense_owner_funding',", "l.purpose IN('book_obligation','expense_owner_funding',"]],
    ),
  ];
}
