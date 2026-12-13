import { readFileSync } from 'node:fs';
import { reviseFunction } from './reviewed-function177.mjs';

const signature = '(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)';
const auth = '$1,$2,$3,$4,$5,$6,$7,$8';
const args = auth + ',$9,$10';
const readers = {
  workflow: 'read_fictional_period_close_workflow_inventory',
  reconciliations: 'read_fictional_period_close_reconciliation_inventory',
  balances: 'read_fictional_period_close_balance_controls_v6',
  physicalCounts: 'read_fictional_period_close_physical_counts_v167',
  balanceReviews: 'read_fictional_period_close_balance_reviews_v167',
  outstanding: 'read_fictional_period_close_outstanding_inventory',
  workDisclosures: 'read_fictional_period_close_work_disclosures',
  costs: 'read_fictional_period_close_cost_inventory_v3',
  costReviews: 'read_fictional_close_cost_reviews',
  costDuplicates: 'read_fictional_period_close_cost_duplicates',
  duplicateReviews: 'read_fictional_close_duplicate_reviews',
  documentDuplicates: 'read_fictional_period_close_document_duplicates',
  documentReviews: 'read_fictional_close_document_duplicate_reviews',
  ownership: 'read_fictional_period_close_owner_ownership_inventory',
  custodyReviews: 'read_fictional_period_close_custody_reviews_v2',
  ownerMatching: 'read_fictional_period_close_owner_matching',
  taxClassifications: 'read_fictional_period_close_tax_classifications',
  suspense: 'read_fictional_period_close_suspense_inventory',
  costGroups: 'read_fictional_period_close_cost_duplicate_groups',
  documentGroups: 'read_fictional_period_close_document_duplicate_groups',
};
const dependencies = {
  balances: ['report'],
  physicalCounts: ['balances'],
  balanceReviews: ['balances'],
  costReviews: ['costs'],
  costDuplicates: ['costs'],
  costGroups: ['costs', 'costDuplicates'],
  duplicateReviews: ['costGroups'],
  documentDuplicates: ['costs', 'costDuplicates'],
  documentGroups: ['documentDuplicates'],
  documentReviews: ['documentGroups'],
};
const original = (key) => 'crest_commands.' + readers[key] + '(' + args + ')';
const internal = (key) => 'crest_private.close_' + key.toLowerCase() + '183';
const call = (key) => (dependencies[key] ? internal(key) + '(' + args + ',bundle)' : original(key));

// Move each validated implementation to an owner-only function. The public
// entry point still accepts only the original scope and period arguments, and
// calls that same implementation with no prior reads. A bundle can be passed
// only by the account owner while collecting one locked period. Never use a
// client argument, session variable or persistent cache for verified facts.
function shareReader(key) {
  const base = 'crest_commands.' + readers[key];
  const name = internal(key);
  const privateSignature = name + signature.slice(0, -1) + ',jsonb)';
  const edits = dependencies[key].map((input) => {
    const before =
      input === 'report'
        ? 'crest_private.unclassified_report_context176(business,as_of,period.time_zone)'
        : original(input);
    const after =
      input === 'report'
        ? "(CASE WHEN ($11->>'asOf')::date=as_of THEN $11->'report' ELSE " + before + ' END)'
        : '(CASE WHEN $11 IS NULL THEN ' + before + " ELSE $11->'" + input + "' END)";
    return `  anchor:=$old$${before}$old$;
  IF length(source)-length(replace(source,anchor,''))<>length(anchor) THEN
    RAISE EXCEPTION 'CLOSE_DEPENDENCY_REQUIRED %',target;
  END IF;
  source:=replace(source,anchor,$new$${after}$new$);`;
  });
  return `
DO $share$
DECLARE target constant regprocedure := '${base}${signature}'::regprocedure;
  predecessor pg_proc;
  source text:=pg_get_functiondef(target);
  anchor text;
  header text:=split_part(source,'AS $function$',1);
BEGIN
  SELECT * INTO STRICT predecessor FROM pg_proc WHERE oid=target;
  IF NOT predecessor.prosecdef OR predecessor.proowner<>current_user::regrole
   OR split_part(source,'AS $function$',2)='' OR position(' bigint)' in header)=0
   OR position('$11' in source)>0 THEN RAISE EXCEPTION 'CLOSE_PREDECESSOR_REQUIRED %',target;END IF;
${edits.join('\n')}
  source:=replace(source,header,replace(replace(header,
    'CREATE OR REPLACE FUNCTION ${base}(', 'CREATE FUNCTION ${name}('),
    ' bigint)', ' bigint, jsonb)'));
  EXECUTE source;
  EXECUTE header||'AS $function$ BEGIN RETURN ${name}(${args},NULL); END $function$';
  IF NOT EXISTS (SELECT FROM pg_proc p WHERE p.oid=target AND p.proowner=predecessor.proowner
    AND p.proacl IS NOT DISTINCT FROM predecessor.proacl AND p.prosecdef
    AND p.proconfig IS NOT DISTINCT FROM predecessor.proconfig) THEN
    RAISE EXCEPTION 'CLOSE_READER_REQUIRED %',target;
  END IF;
END $share$;
REVOKE ALL ON FUNCTION ${privateSignature} FROM PUBLIC;
`;
}
const publicReader = 'crest_commands.read_period_close_batch183';
const keys = Object.keys(readers).filter((key) => !key.endsWith('Groups'));
const capture = keys
  .map((key) => " components:=components||jsonb_build_object('" + key + "'," + original(key) + ');')
  .join('\n');

function collector() {
  const sequence = [];
  for (const key of keys) {
    if (key === 'duplicateReviews') sequence.push('costGroups');
    if (key === 'documentReviews') sequence.push('documentGroups');
    sequence.push(key);
  }
  const calls = sequence
    .map((key) => " bundle:=bundle||jsonb_build_object('" + key + "'," + call(key) + ');')
    .join('\n');
  return `
CREATE FUNCTION ${publicReader}(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,
 valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET row_security=on SET TimeZone='UTC' SET DateStyle='ISO,YMD'
AS $batch$
DECLARE auth jsonb; period crest.accounting_periods; generation bigint; as_of date; bundle jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';
 END IF;
 auth:=crest_commands.read_authorized_business_context(${auth});
 PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';
 END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l
 WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 as_of:=least((clock_timestamp() AT TIME ZONE period.time_zone)::date,period.through_on);
 IF as_of<period.starts_on THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_NOT_STARTED';END IF;
 bundle:=jsonb_build_object('asOf',as_of,'report',crest_commands.read_fictional_trial_balance_v16(${auth},as_of));
${calls}
 IF (bundle#>>'{balances,asOfOn}')::date IS DISTINCT FROM as_of THEN
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_DAY_CHANGED';
 END IF;
 IF auth IS DISTINCT FROM crest_commands.read_authorized_business_context(${auth}) THEN
   RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';
 END IF;
 RETURN jsonb_build_object('components',bundle-ARRAY['asOf','report','costGroups','documentGroups'],'trialBalance',bundle->'report');
END $batch$;
REVOKE ALL ON FUNCTION ${publicReader}${signature} FROM PUBLIC;
GRANT EXECUTE ON FUNCTION ${publicReader}${signature} TO crest_finance_preview;
`;
}
const priorEvents = ` SELECT coalesce(jsonb_agg(jsonb_build_object('eventId',e.id,'effectiveOn',e.effective_on,'sourceSha256',encode(sha256(convert_to(jsonb_build_array(to_jsonb(e)||coalesce((SELECT jsonb_build_object('bookSourceSha256',b.source_sha256)
        FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(e.business_id,e.id)),'{}'::jsonb),
  coalesce((SELECT jsonb_agg(to_jsonb(j) ORDER BY j.id) FROM crest.journal_entries j WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb),
  coalesce((SELECT jsonb_agg(CASE WHEN l.clearing_decision_id IS NULL
     THEN to_jsonb(l)-'clearing_decision_id' ELSE to_jsonb(l) END ORDER BY l.id) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb))::text,'UTF8')),'hex')) ORDER BY e.effective_on,e.id),'[]'::jsonb) INTO posted_events
 FROM(SELECT * FROM crest.financial_events WHERE business_id=business AND effective_on<=period.through_on ORDER BY effective_on,id LIMIT 10001)e;
 IF jsonb_array_length(posted_events)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_SOURCE_CAPACITY_REQUIRED';END IF;`;
const fullEvents = String.raw`
 IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=business AND effective_on<=period.through_on OFFSET 10000) THEN
  WITH fingerprints AS (
    SELECT e.effective_on, e.id,
      e.effective_on::text||':'||e.id::text||':'||encode(sha256(convert_to(jsonb_build_array(to_jsonb(e)||coalesce((SELECT jsonb_build_object('bookSourceSha256',b.source_sha256)
        FROM crest.book_adjustments b WHERE (b.business_id,b.event_id)=(e.business_id,e.id)),'{}'::jsonb),
  coalesce((SELECT jsonb_agg(to_jsonb(j) ORDER BY j.id) FROM crest.journal_entries j WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb),
  coalesce((SELECT jsonb_agg(CASE WHEN l.clearing_decision_id IS NULL
     THEN to_jsonb(l)-'clearing_decision_id' ELSE to_jsonb(l) END ORDER BY l.id) FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) WHERE(j.business_id,j.event_id)=(e.business_id,e.id)),'[]'::jsonb))::text,'UTF8')),'hex') AS fingerprint
    FROM crest.financial_events e
    WHERE e.business_id=business AND e.effective_on<=period.through_on
  ), numbered AS (
    SELECT row_number() OVER (ORDER BY effective_on,id) AS n, fingerprint
    FROM fingerprints
  ), pages AS (
    SELECT (n-1)/1024 AS page_number, count(*) AS items,
      encode(sha256(convert_to(string_agg(fingerprint,E'\n' ORDER BY n),'UTF8')),'hex') AS digest
    FROM numbered GROUP BY 1
  )
  SELECT jsonb_build_object(
    'profile','crest.period-close-posted-events.v1',
    'count',coalesce(sum(items),0)::text,
    'sha256',encode(sha256(convert_to(coalesce(string_agg(digest,E'\n' ORDER BY page_number),''),'UTF8')),'hex')
  ) INTO posted_events FROM pages;
 ELSE
${priorEvents.split('\n').slice(0, -1).join('\n')}
 END IF;`;

const priorRoots = ` WITH expense_roots AS MATERIALIZED (
  SELECT DISTINCT r.expense_id FROM crest.expense_revisions r WHERE r.business_id=business AND ((r.payload->>'paidOn')::date<=period.through_on OR EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=business AND p.expense_id=r.expense_id AND p.incurred_on<=period.through_on))
 ),bill_roots AS MATERIALIZED (`;
function costInventory(projection) {
  const setup = `
 IF EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=business
         AND p.paid_on<=period.through_on OFFSET 127) THEN
  SELECT min(p.starts_on) INTO cutover FROM crest.accounting_periods p WHERE p.business_id=business AND p.opening_boundary;
  IF cutover IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_OPENING_REQUIRED'; END IF;
  ${projection}
 ELSE
  SELECT ARRAY(
    SELECT r.expense_id FROM crest.expense_revisions r WHERE r.business_id=business AND (r.payload->>'paidOn')::date<=period.through_on
    UNION SELECT p.expense_id FROM crest.posted_expenses p WHERE p.business_id=business AND p.incurred_on<=period.through_on
    ORDER BY expense_id LIMIT 10001
  ) INTO detailed;
 END IF;
 IF cardinality(detailed)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COST_CAPACITY_REQUIRED';END IF;
 WITH expense_roots AS MATERIALIZED (
  SELECT unnest(detailed) AS expense_id
 ),bill_roots AS MATERIALIZED (`;
  return [
    reviseFunction('crest_commands.read_fictional_period_close_cost_inventory' + signature, [
      ['body jsonb;', 'body jsonb;proof jsonb;detailed uuid[];cutover date;'],
      [priorRoots, setup],
      [
        " RETURN body||jsonb_build_object('sourceSha256'",
        ` IF proof IS NOT NULL THEN body:=body||jsonb_build_object('postedCostProof',proof,'proofFrom',cutover); END IF;
 RETURN body||jsonb_build_object('sourceSha256'`,
      ],
    ]),
    reviseFunction('crest_commands.read_fictional_period_close_cost_inventory_v2' + signature, [
      [
        "IF (receipt->>'cutoverOn')",
        "IF (inventory?'postedCostProof' AND inventory->>'proofFrom' IS DISTINCT FROM receipt->>'cutoverOn') OR (receipt->>'cutoverOn')",
      ],
    ]),
  ].join('\n');
}

export function monthReview183() {
  const projection = readFileSync(
    new URL('../planning/proposals/month_costs183.sql', import.meta.url),
    'utf8',
  );
  return [
    costInventory(projection),
    reviseFunction('crest_commands.' + readers.balances + signature, [
      [
        ' PERFORM crest_private.verify_owner_report_sources(business,as_of);',
        ' -- The verified context already checks every expense, owner movement and journal.',
      ],
    ]),
    'RESET ROLE;\nGRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;\nSET LOCAL ROLE crest_finance_account_owner;',
    ...Object.keys(dependencies).map(shareReader),
    collector(),
    'RESET ROLE;\nREVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;',
    reviseFunction('crest_commands.read_fictional_period_close_sources_v168' + signature, [
      ['posted_events jsonb;', 'posted_events jsonb; batch jsonb;'],
      [capture, ' batch:=' + publicReader + '(' + args + ");\n components:=batch->'components';"],
      [
        priorEvents,
        fullEvents.replaceAll(
          "to_jsonb(e)||coalesce((SELECT jsonb_build_object('bookSourceSha256'",
          `to_jsonb(e)||coalesce((SELECT jsonb_build_object('legacySourceSha256',s.source_sha256)
        FROM crest.legacy_settlements s WHERE (s.business_id,s.event_id)=(e.business_id,e.id)),'{}'::jsonb)
        ||coalesce((SELECT jsonb_build_object('bookSourceSha256'`,
        ),
      ],
      [
        'report:=crest_commands.read_fictional_trial_balance_v16(' + auth + ',period.through_on);',
        "report:=batch->'trialBalance';",
      ],
    ]),
  ].join('\n');
}
