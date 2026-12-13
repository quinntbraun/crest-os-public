import {readFile} from 'node:fs/promises';
import {reviseFunction} from './reviewed-function177.mjs';

const auth='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,';
const command=(name,types,...changes)=>reviseFunction('crest_commands.'+name+'('+auth+types+')',changes);
const internal=(signature,...edits)=>reviseFunction('crest_private.'+signature,edits);
const kernel=['crest_private.owner_actual_return_report_context(','crest_private.unclassified_report_context176('];

function accountReports() {
  return [
    command('read_fictional_customer_funds_v157','date',kernel,
      ['(e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id',`((l.clearing_decision_id IS NOT NULL AND EXISTS(
         SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.id,d.event_id)=(l.business_id,l.clearing_decision_id,e.id)))
       OR e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id`]),
    command('read_fictional_receivable_aging_v157','date',kernel),
    command('read_fictional_reconciliation_workspace','uuid',kernel,
      ["WHEN 'P15' THEN 'Supplier payment' ELSE 'Recorded bank movement'",`WHEN 'P15' THEN 'Supplier payment'
      WHEN 'P33' THEN 'Unclassified withdrawal' WHEN 'P34' THEN 'Bank correction'
      WHEN 'P35' THEN 'Deposit or bank adjustment' ELSE 'Recorded bank movement'`]),
    command('read_fictional_statement_match_review_v2','uuid,date',kernel),
    command('review_fictional_opening_statement_reconciliation','uuid,bigint,jsonb,jsonb',kernel),
    internal('statement_plan_v3(uuid,uuid,bigint,uuid,jsonb,jsonb,text)',kernel),
    internal('initial_statement_plan_v2(uuid,uuid,bigint,jsonb,jsonb,text)',kernel),
  ].join('\n');
}

function balances() {
  return command('read_fictional_period_close_balance_controls_v6','uuid,bigint',kernel,
    ["'crest.period-close-balance-control-inventory.v3'","'crest.period-close-balance-control-inventory.v4'"],
    ['WITH owner_activity AS MATERIALIZED (',`WITH classified AS MATERIALIZED(
    SELECT * FROM crest_private.clearing_balances177(business,as_of)
   ),classified_totals AS (
    SELECT account_id,sum(cents) AS cents,count(*) AS n FROM classified GROUP BY account_id
   ),owner_activity AS MATERIALIZED (`],
    ["(l.purpose='transfer_transit' AND EXISTS",`EXISTS(SELECT FROM classified x
      WHERE (x.event_id,x.account_id,x.purpose,x.cents)=(e.id,l.account_id,l.purpose,l.debit_cents::numeric-l.credit_cents)) OR
    (l.purpose='transfer_transit' AND EXISTS`],
    ["'fixed_asset','accumulated_depreciation','prepaid','debt','due_owner'", "'fixed_asset','accumulated_depreciation','prepaid','debt','due_owner','other_receivable'"],
    ['coalesce(t.n,0) AS transfer_count,','coalesce(t.n,0) AS transfer_count,coalesce(cl.cents,0) AS classified_cents,coalesce(cl.n,0) AS classified_count,'],
    ['LEFT JOIN transfers t ON t.account_id=a.id','LEFT JOIN transfers t ON t.account_id=a.id LEFT JOIN classified_totals cl ON cl.account_id=a.id'],
    ["'transferLegCount',x.transfer_count::text,","'transferLegCount',x.transfer_count::text,'classifiedCents',x.classified_cents::text,'classificationCount',x.classified_count::text,"],
    ['x.transfer_cents+x.owner_cents)::text','x.transfer_cents+x.owner_cents+x.classified_cents)::text'],
    ['x.transfer_cents+x.owner_cents THEN','x.transfer_cents+x.owner_cents+x.classified_cents THEN']);
}

// Receipt validation runs as the integrity owner. Keep it a pure check of
// retained evidence without invoking readers owned by the posting role.
const unresolved=(components,report)=>`${components}#>'{suspense,openItems}' IS DISTINCT FROM '[]'::jsonb
    OR ${report}->'suspense' IS DISTINCT FROM jsonb_build_object('unresolvedOutflowCount','0','unresolvedOutflowCents','0',
       'unresolvedInflowCount','0','unresolvedInflowCents','0')
    OR EXISTS(SELECT FROM jsonb_array_elements(${components}#>'{suspense,rows}')s WHERE s->>'netDebitCents' IS DISTINCT FROM '0')`;

function monthEnd() {
  // The old suspense inventory could only distinguish presence or absence of
  // activity. For new snapshots, keep every line and validate each open item.
  return [
    command('read_fictional_period_close_suspense_inventory','uuid,bigint',
      ['rows jsonb;body jsonb;', 'rows jsonb;body jsonb;items jsonb;'],
      ["body:=jsonb_build_object('profile','crest.period-close-suspense-inventory.v1'",`PERFORM crest_private.owner_suspense177(business,period.through_on);
 SELECT coalesce(jsonb_agg(jsonb_build_object('itemId',item_id,'accountId',account,'kind',kind,'remainingCents',cents::text)
   ORDER BY item_id),'[]'::jsonb) INTO items FROM crest_private.owner_positions177(business,period.through_on) WHERE cents>0;
 body:=jsonb_build_object('profile','crest.period-close-suspense-inventory.v2','openItems',items`],
      ["'typedResolutionSupported',false","'typedResolutionSupported',true"]),
    command('read_fictional_period_close_sources_v168','uuid,bigint',
      ['crest_commands.read_fictional_trial_balance_v15(','crest_commands.read_fictional_trial_balance_v16(']),
    internal('period_closing_receipt(uuid,uuid)',
      ["saved.report_original->>'schemaVersion' IS DISTINCT FROM '15'",`(CASE body#>>'{components,suspense,profile}'
       WHEN 'crest.period-close-suspense-inventory.v1' THEN saved.report_original->'schemaVersion' IS DISTINCT FROM '15'::jsonb
       WHEN 'crest.period-close-suspense-inventory.v2' THEN saved.report_original->'schemaVersion' IS DISTINCT FROM '16'::jsonb
         OR body#>'{components,suspense,typedResolutionSupported}' IS DISTINCT FROM 'true'::jsonb
         OR saved.report_original#>'{controls,unclassifiedSourcesTie}' IS DISTINCT FROM 'true'::jsonb
         OR saved.report_original#>'{controls,capitalRecognitionSourcesTie}' IS DISTINCT FROM 'true'::jsonb
         OR ${unresolved("(body->'components')",'saved.report_original')}
       ELSE true END)`]),
    internal('period_close_plan_report_v168(jsonb)',
      ["original->'schemaVersion' IS DISTINCT FROM '15'::jsonb", "coalesce(original->'schemaVersion','null') NOT IN ('15'::jsonb,'16'::jsonb)"]),
    internal('period_close_source_policy_v168(jsonb,jsonb)',
      ["report->>'schemaVersion' IS DISTINCT FROM '15'",`(CASE WHEN c#>>'{suspense,profile}'='crest.period-close-suspense-inventory.v2' THEN
      report->'schemaVersion' IS DISTINCT FROM '16'::jsonb OR c#>>'{balances,profile}' IS DISTINCT FROM 'crest.period-close-balance-control-inventory.v4'
      OR c#>'{suspense,typedResolutionSupported}' IS DISTINCT FROM 'true'::jsonb
      OR report#>'{controls,unclassifiedSourcesTie}' IS DISTINCT FROM 'true'::jsonb
      OR report#>'{controls,capitalRecognitionSourcesTie}' IS DISTINCT FROM 'true'::jsonb
    ELSE report->>'schemaVersion' IS DISTINCT FROM '15' END)`],
      ["IF EXISTS(SELECT FROM jsonb_array_elements(c#>'{suspense,rows}')s WHERE jsonb_array_length(s->'lines')>0) THEN",`IF (CASE WHEN c#>>'{suspense,profile}'='crest.period-close-suspense-inventory.v2' THEN
    ${unresolved('c','report')}
  ELSE EXISTS(SELECT FROM jsonb_array_elements(c#>'{suspense,rows}')s WHERE jsonb_array_length(s->'lines')>0) END) THEN`]),
  ].join('\n');
}

export async function ownerClosing177() {
  const sources=await readFile(new URL('../planning/proposals/clearing_balances177.sql',import.meta.url),'utf8');
  return [sources,accountReports(),balances(),monthEnd()].join('\n');
}
