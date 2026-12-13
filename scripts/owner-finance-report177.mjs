import {readFile} from 'node:fs/promises';
import {reviseFunction} from './reviewed-function177.mjs';

export async function ownerControlReports177() {
  const support = await readFile(new URL('../planning/proposals/owner_suspense177.sql',import.meta.url),'utf8');
  const context = reviseFunction('crest_private.unclassified_report_context176(uuid,date,text)',[
    ["(e.template='P33' AND e.template_version=1 AND EXISTS",`(e.template IN ('P16','P35') AND e.template_version=1 AND EXISTS(
      SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.event_id)=(e.business_id,e.id)
        AND ((d.kind='inflow' AND e.template='P35' AND d.item_id=e.unclassified_money_item_id)
          OR (d.kind='claim' AND e.template='P16'))))
    OR (e.template='P35' AND e.template_version=1 AND EXISTS(
      SELECT FROM crest.unclassified_money_items i WHERE (i.business_id,i.id,i.kind)=(e.business_id,e.unclassified_money_item_id,'inflow')
        AND (i.event_id=e.id OR EXISTS(SELECT FROM crest.unclassified_inflow_returns x
             WHERE (x.business_id,x.item_id,x.event_id)=(e.business_id,i.id,e.id)))))
    OR (e.template='P33' AND e.template_version=1 AND EXISTS`],
    ["suspense:=jsonb_build_object('unresolvedOutflowCount',unresolved_count::text,'unresolvedOutflowCents',unresolved_cents::text);",
      `suspense:=crest_private.owner_suspense177(requested_business,through_on);
 IF (suspense->>'unresolvedOutflowCount',suspense->>'unresolvedOutflowCents')
   IS DISTINCT FROM (unresolved_count::text,unresolved_cents::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_SUSPENSE_CONTROL_FAILED';END IF;`],
    ["'P33','P34','P27'","'P33','P34','P35','P27'"],
    ["jsonb_build_array('P14','P15','P17'","jsonb_build_array('P14','P15','P16','P17'"],
    ["'payable_settlement','transfer_dispatch')","'payable_settlement','transfer_dispatch','debt_principal','tax_payable_settlement')"],
    ["AND ((a.fund_application_id IS NOT NULL",`AND ((a.clearing_decision_id IS NOT NULL AND EXISTS(
       SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.id,d.event_id)=(a.business_id,a.clearing_decision_id,applied.id)))
      OR (a.fund_application_id IS NOT NULL`],
    ["(e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id",`((l.clearing_decision_id IS NOT NULL AND EXISTS(
       SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.id,d.event_id)=(l.business_id,l.clearing_decision_id,e.id)))
      OR e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id`],
    ["SELECT component.account_id,sum(component.credit_cents::numeric-component.debit_cents::numeric) AS cents",
      `SELECT m.account_id,sum(CASE d.action WHEN 'classify' THEN -d.cents::numeric ELSE d.cents::numeric END) AS cents
    FROM crest.clearing_decisions d JOIN crest.tax_payable_mapping_versions m
      ON (m.business_id,m.id)=(d.business_id,d.jurisdiction_mapping_id)
    WHERE d.business_id=requested_business AND d.cause='tax_payable_settlement' AND d.effective_on<=through_on GROUP BY m.account_id
    UNION ALL
    SELECT component.account_id,sum(component.credit_cents::numeric-component.debit_cents::numeric) AS cents`],
    ["PERFORM crest_private.verify_transfer_report_sources(requested_business,through_on);",
      `PERFORM crest_private.verify_transfer_report_sources(requested_business,through_on);
 PERFORM crest_private.clearing_report177(requested_business,through_on);`],
  ]);
  const journal = reviseFunction('crest_private.fictional_journal_body_v21(uuid,date,uuid,uuid,integer,text)',[
    ["CASE WHEN event.template='P33' THEN 'unclassified_outflow'",
      `CASE WHEN line.clearing_decision_id IS NOT NULL THEN 'clearing_decision'
        WHEN bank_ret.id IS NOT NULL THEN 'unclassified_inflow_return'
        WHEN event.template='P35' THEN 'unclassified_inflow' WHEN event.template='P33' THEN 'unclassified_outflow'`],
    ["'id',coalesce(event.unclassified_money_item_id,resolution.id","'id',coalesce(line.clearing_decision_id,bank_ret.id,event.unclassified_money_item_id,resolution.id"],
    ['LEFT JOIN crest.unclassified_outflow_resolutions resolution ON',`LEFT JOIN crest.unclassified_inflow_returns bank_ret
    ON (bank_ret.business_id,bank_ret.event_id)=(event.business_id,event.id)
  LEFT JOIN crest.unclassified_outflow_resolutions resolution ON`],
    ["('unclassified_outflow',coalesce(event.unclassified_money_item_id,resolution.item_id,capital_origin.item_id))",
      `('unclassified_outflow',CASE WHEN event.template<>'P35' THEN coalesce(event.unclassified_money_item_id,resolution.item_id,capital_origin.item_id) END),
    ('unclassified_inflow',CASE WHEN event.template='P35' THEN event.unclassified_money_item_id END),
    ('unclassified_inflow_return',bank_ret.id),('clearing_decision',line.clearing_decision_id)`],
  ]);
  return [support,context,journal].join('\n');
}
