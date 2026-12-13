import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {reviseFunction} from './reviewed-function177.mjs';
import {customerReturns177} from './customer-returns177.mjs';
import {customerReapplication177} from './customer-reapplication177.mjs';

const proposal = name => readFile(new URL('../planning/proposals/'+name+'.sql', import.meta.url),'utf8');
const privateEdit = (signature, ...edits) => reviseFunction('crest_private.'+signature,edits);
const commandEdit = (signature, ...edits) => reviseFunction('crest_commands.'+signature,edits);

// P33 already replays the period, account status, provider and mapping as
// they were at the posting group's commit. Use the same proof for P35. A
// return has its own operation, channel, mapping, date and owner review.
function bankingHistory() {
  return privateEdit('unclassified_outflow_historical_context(uuid,uuid)',
    ['DECLARE i crest.unclassified_money_items;', 'DECLARE i record;clearing_kind text;'],
    ['SELECT * INTO STRICT i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,e.unclassified_money_item_id);',
     `SELECT * INTO STRICT i FROM (
   SELECT x.kind,x.actual_on,x.created_by,x.operation_id,x.channel_version_id,x.clearing_mapping_id,x.review_context
   FROM crest.unclassified_money_items x WHERE(x.business_id,x.event_id,x.id)=(business,event,e.unclassified_money_item_id)
   UNION ALL
   SELECT 'inflow',r.effective_on,r.created_by,r.operation_id,r.channel_version_id,r.clearing_mapping_id,r.review_context
   FROM crest.unclassified_inflow_returns r WHERE(r.business_id,r.event_id,r.item_id)=(business,event,e.unclassified_money_item_id)
 ) movement;
 clearing_kind:=CASE i.kind WHEN 'outflow' THEN 'suspense_outflow' WHEN 'inflow' THEN 'unidentified_inflow' END;`],
    ["m.purpose<>'suspense_outflow'",'m.purpose IS DISTINCT FROM clearing_kind'],
    ["fixed_finance_mapping_matches('suspense_outflow',a)",'fixed_finance_mapping_matches(clearing_kind,a)'],
    ["c.purpose='suspense_outflow' AND c.created_at",'c.purpose=clearing_kind AND c.created_at'],
    ["c.purpose='suspense_outflow' AND c.version",'c.purpose=clearing_kind AND c.version']);
}

async function sharedDepositHistory() {
  // The lifecycle predecessor is byte-pinned in owner-inflows177. Its
  // projection now includes every disposition and uses one global revision.
  const sql = await proposal('unclassified_inflow_return');
  const begin = sql.indexOf(' IF(SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,item))');
  const end = sql.indexOf('  eligible:=available-later_restored;',begin);
  assert(begin>0 && end>begin);
  const shared = ` SELECT f.history,f.available,f.eligible,f.unidentified
 INTO history,available,eligible,unidentified FROM crest_private.clearing_inflow177(i,on_date,before_sequence) f;
 revision:=jsonb_array_length(history);
 IF action_kind='return' THEN
  IF requested_cents>unidentified THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_RETURN_CAPACITY_REQUIRED';END IF;`;
  return [
    bankingHistory(),
    privateEdit('unclassified_inflow_return_context(uuid,uuid,uuid,uuid,uuid,date,text,bigint,uuid,text,bigint,date)',
      ["banking:=crest_private.unclassified_money_source_context(business,actor,epoch,'inflow',channel,on_date,zone);",
        `IF before_sequence IS NULL THEN
  banking:=crest_private.unclassified_money_source_context(business,actor,epoch,'inflow',channel,on_date,zone);
 ELSE
  SELECT crest_private.unclassified_outflow_historical_context(business,r.event_id) INTO STRICT banking
  FROM crest.unclassified_inflow_returns r
  JOIN crest.financial_events e ON (e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE(r.business_id,r.item_id,g.commit_sequence)=(business,item,before_sequence);
 END IF;`],
      ['(f.business_id,f.origin_id)=(business,i.funding_origin_id))',
        '(f.business_id,f.origin_id)=(business,i.funding_origin_id) AND crest_private.identified_ancestor177(f) IS NULL)'],
      [sql.slice(begin,end+'  eligible:=available-later_restored;'.length),shared]),
    privateEdit('verify_unclassified_inflow(uuid,uuid)',
      ["fresh:=crest_private.unclassified_money_source_context(business,i.created_by,o.recovery_epoch,'inflow',v.channel_id,i.actual_on,e.time_zone);",
       'fresh:=crest_private.unclassified_outflow_historical_context(business,event);'],
      ['(l.business_id,l.origin_id)=(business,i.funding_origin_id))',
        '(l.business_id,l.origin_id)=(business,i.funding_origin_id) AND crest_private.identified_ancestor177(l) IS NULL)']),
    commandEdit('record_fictional_unclassified_inflow_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
      ["(SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,(body->>'itemId')::uuid))",
        `((SELECT count(*) FROM crest.unclassified_inflow_returns WHERE(business_id,item_id)=(business,(body->>'itemId')::uuid))
          +(SELECT count(*) FROM crest.clearing_decisions WHERE(business_id,item_id)=(business,(body->>'itemId')::uuid)))`]),
  ].join('\n');
}

function lotSources() {
  return [
    privateEdit('customer_fund_lot_origin(crest.customer_fund_lots)',
      ['p.last_cent-p.first_cent+1=l.original_cents;',`p.last_cent-p.first_cent+1=l.original_cents
  UNION ALL
  SELECT d.event_id,1::bigint,l.original_cents
  FROM crest.clearing_decisions d JOIN crest.unclassified_money_items i
    ON (i.business_id,i.id,i.funding_origin_id)=(d.business_id,d.item_id,l.origin_id)
  WHERE (d.business_id,d.id,d.target_id,d.cause,d.action,d.cents)=
    (l.business_id,l.clearing_decision_id,l.customer_id,'customer_payment','classify',l.original_cents);`]),
    privateEdit('verify_fictional_unapplication_row()',
      ['IF NEW.opening_cutover_id IS NOT NULL THEN',`IF NEW.clearing_decision_id IS NOT NULL THEN
    PERFORM crest_private.verify_clearing177(NEW.business_id,
      (SELECT d.event_id FROM crest.clearing_decisions d WHERE (d.business_id,d.id)=(NEW.business_id,NEW.clearing_decision_id)));
    RETURN NULL;
   END IF;
   IF NEW.opening_cutover_id IS NOT NULL THEN`]),
    privateEdit('verify_owner_funding_row()',
      ["IF TG_TABLE_NAME='owner_obligations' AND",`IF TG_TABLE_NAME='owner_contribution_lots' AND to_jsonb(NEW)->>'clearing_decision_id' IS NOT NULL THEN
    PERFORM crest_private.verify_clearing177(NEW.business_id,NEW.event_id);RETURN NULL;
  END IF;
  IF TG_TABLE_NAME='owner_obligations' AND`]),
    privateEdit('owner_contribution_original_mapping(uuid,uuid)',
      ['SELECT CASE WHEN l.source_funding_split_id', 'SELECT CASE WHEN d.id IS NOT NULL THEN d.target_mapping_id WHEN l.source_funding_split_id'],
      ['WHERE(l.business_id,l.id)=(business,lot) AND((',`LEFT JOIN crest.clearing_decisions d ON (d.business_id,d.id,d.event_id,d.cause,d.action,d.target_id,d.cents)=
     (l.business_id,l.clearing_decision_id,l.event_id,'owner_contribution','classify',l.owner_actor_id,l.cents)
    WHERE(l.business_id,l.id)=(business,lot) AND(d.id IS NOT NULL OR (`]),
    privateEdit('verify_owner_contribution_movements(uuid)',
      ["movement.kind IN('capital_return','conversion')","movement.kind IN('capital_return','conversion','identification_reverse')"]),
  ].join('\n');
}

export async function clearing177() {
  return [
    await proposal('clearing_sources177'),
    await proposal('clearing_ranges177'),
    await proposal('clearing_targets177'),
    await proposal('clearing_prepare177'),
    await proposal('clearing_operations177'),
    await proposal('clearing_directory177'),
    await proposal('clearing_integrity177'),
    await proposal('clearing_transfers177'),
    await proposal('customer_reapplication177'),
    // Old embedded-fee fingerprints hash the exact historical projection.
    // An appended NULL identifier must not rewrite that projection on read.
    privateEdit('embedded_fee_line(uuid,uuid,uuid)',
      ["to_jsonb(l)-'custody_movement_id'", "to_jsonb(l)-'clearing_decision_id'-'custody_movement_id'"]),
    commandEdit('read_fictional_period_close_sources_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
      ['jsonb_agg(to_jsonb(l) ORDER BY l.id)',`jsonb_agg(CASE WHEN l.clearing_decision_id IS NULL
     THEN to_jsonb(l)-'clearing_decision_id' ELSE to_jsonb(l) END ORDER BY l.id)`]),
    privateEdit('canonical_fixed_finance_mapping_matches(text,crest.accounts)',
      ["('service_revenue','4000'",`('debt','2300','liability','credit','debt'),
   ('other_income','4200','revenue','credit',NULL),
   ('service_revenue','4000'`]),
    lotSources(), await sharedDepositHistory(), transferSources(), customerDispositions(),
    customerReapplication177(),await proposal('customer_returns177'),customerReturns177(),
    privateEdit('verify_finance_event_posting(uuid,uuid)',
      ['BEGIN IF EXISTS(SELECT FROM crest.unclassified_inflow_returns',`BEGIN
 IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template='P16')
   OR EXISTS(SELECT FROM crest.clearing_decisions WHERE business_id=$1 AND event_id=$2)
 THEN PERFORM crest_private.verify_clearing177($1,$2);RETURN;END IF;
 IF EXISTS(SELECT FROM crest.unclassified_inflow_returns`]),
    privateEdit('verify_unclassified_resolution_event(uuid,uuid)',
      ["IF cause='owner_distribution' THEN",`IF cause IN ('tax_payable_settlement','debt_principal') THEN
   PERFORM crest_private.verify_clearing177(business,event);
 ELSIF cause='owner_distribution' THEN`]),
    privateEdit('unclassified_resolution_history_v7(uuid,uuid,uuid,date)',
      ["'payable_settlement','transfer_dispatch')","'payable_settlement','transfer_dispatch','debt_principal','tax_payable_settlement')"]),
  ].join('\n');
}

function transferSources() {
  const authority = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
  const principal = params => {
    const original = 'crest_private.business_transfer_principal_cents('+params+')-coalesce(';
    return [original,original.replace('-coalesce(', '-crest_private.clearing_arrivals177('+params+')-coalesce(')];
  };
  return [
    privateEdit('verify_business_transfer_principal(uuid,uuid)',
      ['IF principal<0 OR principal>t.gross_cents OR settled>principal',
       'settled:=settled+crest_private.clearing_arrivals177(business,transfer,NULL);IF principal<0 OR principal>t.gross_cents OR settled>principal']),
    privateEdit('business_transfer_receipt(crest.business_transfer_legs)',
      principal('leg.business_id,leg.transfer_id,g.commit_sequence')),
    commandEdit('record_fictional_business_transfer('+authority+',uuid,uuid,jsonb)',principal('business,transfer,NULL')),
    commandEdit('read_fictional_business_transfer_directory('+authority+',text,bigint)',principal('business,t.id,NULL')),
    privateEdit('read_business_transfer_history_before_adjustments('+authority+',uuid)',
      principal('business,transfer,NULL'),
      ['IF octet_length(result::text)>16777216 THEN',
        `IF EXISTS(SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.cause,d.target_id)=(business,'transfer_arrival',transfer)) THEN
    result:=result||jsonb_build_object('identifiedArrivals',(SELECT jsonb_agg(entry ORDER BY sequence)
      FROM crest_private.clearing_arrival_rows177(business,transfer)));
  END IF;
  IF octet_length(result::text)>16777216 THEN`]),
    privateEdit('unclassified_transfer_capacity_context(uuid,uuid,uuid,date)',
      ["AND l.kind IN('arrival','return'))x;",
        "AND l.kind IN('arrival','return') UNION ALL SELECT sequence,entry FROM crest_private.clearing_arrival_rows177(business,transfer))x;"]),
    privateEdit('transfer_transit_source_components(uuid,date)',
      ["UNION ALL SELECT 'opening_transfer_settlement'",`UNION ALL
 SELECT 'identified_arrival',d.id,d.event_id,m.account_id,d.effective_on,
    CASE d.action WHEN 'classify' THEN -d.cents::numeric ELSE d.cents::numeric END
 FROM crest.clearing_decisions d JOIN crest.account_mapping_versions m
   ON (m.business_id,m.id)=(d.business_id,d.target_mapping_id)
 WHERE d.business_id=business AND d.cause='transfer_arrival' AND d.effective_on<=through_on
 UNION ALL SELECT 'opening_transfer_settlement'`]),
    privateEdit('transfer_transit_ledger_components(uuid,date)',
      ["THEN 'existing_withdrawal_transfer' END,","THEN 'existing_withdrawal_transfer' WHEN l.clearing_decision_id IS NOT NULL THEN 'identified_arrival' END,"],
      ["THEN d.id END,e.id,l.account_id","THEN d.id WHEN l.clearing_decision_id IS NOT NULL THEN l.clearing_decision_id END,e.id,l.account_id"]),
  ].join('\n');
}

function customerDispositions() {
  const authority='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
  const localLot = [
    ['u crest.allocation_unapplications;', 'u record;'],
    [`SELECT * INTO STRICT u FROM crest.allocation_unapplications WHERE business_id=requested_business AND id=l.unapplication_id;
 SELECT * INTO STRICT held FROM crest.financial_events WHERE business_id=requested_business AND unapplication_id=u.id;`,
     `SELECT * INTO STRICT u FROM crest_private.customer_fund_lot_origin(l);
 SELECT * INTO STRICT held FROM crest.financial_events WHERE business_id=requested_business AND id=u.event_id;`],
  ];
  return [
    // Applying an identified deposit reduces funds held and AR only. Preserve
    // the original neutral receipt and name both ends of this application.
    privateEdit('fictional_fund_application_receipt(crest.customer_fund_applications,crest.customer_fund_lots,crest.financial_events,crest.receivable_items)',
      ['IF l.opening_cutover_id IS NULL AND r.opening_origin_id IS NULL THEN',
       'IF l.opening_cutover_id IS NULL AND r.opening_origin_id IS NULL AND l.clearing_decision_id IS NULL THEN'],
      ['IF l.opening_cutover_id IS NOT NULL THEN',
       `IF l.clearing_decision_id IS NOT NULL THEN
   fund_source:=jsonb_build_object('kind','identified_inflow','decisionId',l.clearing_decision_id,'eventId',stock.event_id);
 ELSIF l.opening_cutover_id IS NOT NULL THEN`],
      ["'schemaVersion',5,'businessId',a.business_id",
       "'schemaVersion',CASE WHEN l.clearing_decision_id IS NULL THEN 5 ELSE 6 END,'businessId',a.business_id"]),
    privateEdit('verify_fictional_fund_application(uuid,uuid)',
      ["IF e.template<>'P04'",`IF EXISTS(SELECT FROM crest.allocation_events other WHERE (other.business_id,other.id)=(a.business_id,a.id))
   OR e.template<>'P04'`],
      ["held.template IN('P03','P05') OR",
       `held.template IN('P03','P05') OR (held.template='P35' AND l.clearing_decision_id=l.id
     AND EXISTS(SELECT FROM crest.clearing_decisions d WHERE
       (d.business_id,d.id,d.item_id,d.event_id,d.action,d.cause,d.target_id,d.cents)=
       (l.business_id,l.id,held.unclassified_money_item_id,held.id,'classify','customer_payment',l.customer_id,l.original_cents))) OR`]),
    commandEdit('read_fictional_held_tip_options('+authority+',uuid,text,date)',
      [`JOIN crest.allocation_unapplications u ON u.business_id=l.business_id AND u.id=l.unapplication_id
  JOIN crest.financial_events e ON e.business_id=u.business_id AND e.unapplication_id=u.id AND e.template='P05'`,
       `CROSS JOIN LATERAL crest_private.customer_fund_lot_origin(l) u
  JOIN crest.financial_events e ON e.business_id=l.business_id AND e.id=u.event_id AND e.template IN ('P03','P05','P11','P27','P35')`]),
    commandEdit('realize_fictional_held_tip('+authority+',uuid,uuid,uuid,uuid,uuid,date,bigint,bigint,text,uuid,uuid,uuid,text,text)',...localLot,
      ['NOT FOUND OR num_nonnulls(l.collection_failure_recredit_event_id,l.collection_failure_settlement_component_id)>0',
       'NOT FOUND OR NOT EXISTS(SELECT FROM crest_private.customer_fund_lot_origin(l))'],
      ['result_schema_version=1,result=receipt',"result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt"]),
    privateEdit('verify_fictional_tip_realization(uuid,uuid)',...localLot,
      ["held.template<>'P05'","held.template NOT IN ('P03','P05','P11','P27','P35')"]),
    privateEdit('fictional_tip_realization_receipt(crest.tip_realizations,crest.customer_fund_lots,crest.financial_events)',
      ["'reason',t.reason);",`'reason',t.reason)
     || CASE WHEN l.unapplication_id IS NOT NULL THEN '{}'::jsonb ELSE
       (SELECT jsonb_build_object('schemaVersion',2,'fundingEventId',original.id,'fundingTemplate',original.template)
        FROM crest_private.customer_fund_lot_origin(l) source
        JOIN crest.financial_events original ON (original.business_id,original.id)=(l.business_id,source.event_id)) END;`]),
  ].join('\n');
}
