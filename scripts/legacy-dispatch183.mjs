import { reviseFunction } from './reviewed-function177.mjs';

// The empty invoice, payment and application branches have one possible
// additional source. Resolve it by business and immutable record identity.
const after = (anchor, guard) => [anchor, anchor + '\n' + guard];
const verify = key => `PERFORM crest_private.verify_legacy183(NEW.business_id,NEW.${key});RETURN NULL;`;

export default function legacyDispatch183() {
  return [
    reviseFunction('crest_private.verify_direct_receipt_rows()', [
      after('IF NEW.payment_id IS NULL AND NEW.opening_root_id IS NULL AND NEW.opening_cutover_id IS NULL THEN',
        `   IF NEW.customer_id IS NOT NULL THEN ${verify('id')}END IF;`),
      after("ELSIF TG_TABLE_NAME='funding_partitions' THEN\n  IF EXISTS(SELECT FROM crest.funding_origins f WHERE(f.business_id,f.id)=(NEW.business_id,NEW.origin_id) AND f.payment_id IS NULL AND f.opening_root_id IS NULL AND f.opening_cutover_id IS NULL) THEN",
        `   IF EXISTS(SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.id,s.kind)=(NEW.business_id,NEW.origin_id,'register'))
    THEN ${verify('origin_id')}END IF;`),
      after("IF TG_TABLE_NAME='external_money_evidence' THEN",
        `  IF EXISTS(SELECT FROM crest.legacy_settlements s WHERE s.business_id=NEW.business_id AND s.kind='register'
      AND lower(s.request#>>'{input,detail,receipt}')=lower(NEW.external_id)
      AND lower(s.request#>>'{input,detail,source}') IN (lower(NEW.provider_namespace),lower(NEW.id_namespace)))
    THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_RECEIPT_OVERLAP'; END IF;`),
    ]),
    reviseFunction('crest_private.verify_finance_posting_rows()', [
      after("IF TG_TABLE_NAME='receivable_items' THEN",
        `  IF NEW.invoice_id IS NULL AND NEW.opening_origin_id IS NULL THEN ${verify('id')}END IF;`),
    ]),
    reviseFunction('crest_private.verify_fictional_unapplication_row()', [
      after("IF TG_TABLE_NAME='customer_fund_lots' THEN",
        `  IF num_nonnulls(NEW.unapplication_id,NEW.receipt_event_id,NEW.receipt_tip_event_id,
    NEW.collection_failure_recredit_event_id,NEW.collection_failure_settlement_component_id,
    NEW.opening_cutover_id,NEW.clearing_decision_id)=0 THEN ${verify('id')}END IF;`),
    ]),
    reviseFunction('crest_private.verify_finance_event_posting(uuid,uuid)', [
      after('BEGIN',` IF EXISTS(SELECT FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id)=($1,$2))
 THEN PERFORM crest_private.verify_legacy183($1,$2);RETURN;END IF;`),
    ]),
    reviseFunction('crest_private.customer_fund_lot_origin(crest.customer_fund_lots)', [
      ["(l.business_id,l.clearing_decision_id,l.customer_id,'customer_payment','classify',l.original_cents);",
       `(l.business_id,l.clearing_decision_id,l.customer_id,'customer_payment','classify',l.original_cents)
  UNION ALL
  SELECT s.event_id,s.first_cent,s.last_cent FROM crest.legacy_settlements s
   WHERE (s.business_id,s.id,s.root_id,s.customer_id,s.cents)=(l.business_id,l.id,l.origin_id,l.customer_id,l.original_cents)
    AND s.kind IN ('service_credit','tip_to_funds','payout_failed','fund_recovery');`],
    ]),
    reviseFunction('crest_private.receivable_origin(crest.receivable_items)', [
      after('AND p.receivable_id=r.id AND p.account_id=r.account_id',
        ` UNION ALL
 SELECT s.event_id,s.effective_on,'legacy_collection_failure'::text,NULL::text,NULL::uuid,s.cutover_id,s.review->>'invoice'
 FROM crest.legacy_settlements s
 WHERE (s.business_id,s.id,s.customer_id,s.kind,s.cents)=(r.business_id,r.id,r.customer_id,'charge_failure',r.original_cents)
  AND r.invoice_id IS NULL AND r.opening_origin_id IS NULL`),
    ]),
    reviseFunction('crest_private.receivable_posted_deltas(uuid,uuid)', [
      ['GROUP BY e.id,g.id;',`GROUP BY e.id,g.id
 UNION ALL
 SELECT e.effective_on,g.commit_sequence,e.event_sequence,-s.cents::numeric FROM crest.legacy_settlements s
 JOIN crest.financial_events e ON (e.business_id,e.id)=(s.business_id,s.event_id)
 JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE (s.business_id,s.target_id,s.kind)=(requested_business,requested_receivable,'charge_recovery');`],
    ]),
  ].join('\n');
}
