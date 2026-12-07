-- Held167: explicit posted tax decisions, never inferred taxability or legal advice.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_SOURCE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_tax_classifications(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;as_of_on date;profiles jsonb;costs jsonb;body jsonb;invoice_count bigint;tip_count bigint;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 as_of_on:=least(period.through_on,(clock_timestamp() AT TIME ZONE period.time_zone)::date);
 IF as_of_on<period.starts_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_FUTURE_PERIOD_REQUIRED';END IF;
 -- Classifications are frozen on their original issued/realized source. Later
 -- unused profile versions do not retroactively replace those decisions.
 WITH invoice_uses AS MATERIALIZED(
  SELECT item.id,item.tax_profile_id AS profile_id,i.issued_on AS used_on,'invoice'::text AS kind,
   (p.applicability<>'service' OR p.service_id IS DISTINCT FROM v.service_id OR p.effective_from>i.issued_on) AS scope_issue,
   (p.treatment='exempt' AND (ex.id IS NULL OR ex.customer_id<>i.customer_id OR ex.draft_id<>i.draft_id OR ex.draft_revision<>i.draft_revision OR ex.outcome_id<>item.outcome_id OR ex.profile_id<>p.id OR ex.jurisdiction<>p.jurisdiction OR i.issued_on NOT BETWEEN ex.valid_from AND ex.valid_through)) AS exemption_issue
  FROM crest.invoice_items item JOIN crest.invoices i ON(i.business_id,i.id)=(item.business_id,item.invoice_id)
  JOIN crest.tax_profiles p ON(p.business_id,p.id)=(item.business_id,item.tax_profile_id)
  JOIN crest.service_versions v ON(v.business_id,v.id)=(item.business_id,item.service_version_id)
  LEFT JOIN crest.invoice_exemption_evidence ex ON(ex.business_id,ex.id)=(item.business_id,item.exemption_evidence_id)
  WHERE item.business_id=business AND i.issued_on<=as_of_on
 ),tip_uses AS MATERIALIZED(
  SELECT t.id,t.tax_profile_id AS profile_id,min(e.effective_on) AS used_on,'tip'::text AS kind,
   bool_or(p.applicability<>'tip' OR p.service_id IS NOT NULL OR p.jurisdiction<>t.jurisdiction OR p.effective_from>e.effective_on) AS scope_issue,
   p.treatment='exempt' AS exemption_issue
  FROM crest.tip_realizations t JOIN crest.atomic_finance_groups g ON(g.business_id,g.operation_id)=(t.business_id,t.operation_id)
  JOIN crest.financial_events e ON(e.business_id,e.group_id,e.tip_realization_id)=(g.business_id,g.id,t.id)
  JOIN crest.tax_profiles p ON(p.business_id,p.id)=(t.business_id,t.tax_profile_id)
  WHERE t.business_id=business AND e.effective_on<=as_of_on GROUP BY t.id,t.tax_profile_id,p.treatment
 ),uses AS MATERIALIZED(SELECT * FROM invoice_uses UNION ALL SELECT * FROM tip_uses),grouped AS(
  SELECT profile_id,min(used_on) AS first_use,max(used_on) AS last_use,count(*) FILTER(WHERE kind='invoice') AS invoice_count,count(*) FILTER(WHERE kind='tip') AS tip_count,count(*) FILTER(WHERE scope_issue) AS scope_issues,count(*) FILTER(WHERE exemption_issue) AS exemption_issues FROM uses GROUP BY profile_id
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'version',p.version::text,'effectiveFrom',p.effective_from,'jurisdiction',p.jurisdiction,'applicability',p.applicability,'serviceId',p.service_id,'treatment',p.treatment,'rate',p.rate::text,'synthetic',p.synthetic,'verificationEvidence',p.verification_evidence,'firstUseOn',u.first_use,'lastUseOn',u.last_use,'invoiceItemCount',u.invoice_count::text,'tipCount',u.tip_count::text,'scopeIssueCount',u.scope_issues::text,'exemptionIssueCount',u.exemption_issues::text) ORDER BY p.id),'[]'::jsonb),(SELECT count(*) FROM invoice_uses),(SELECT count(*) FROM tip_uses) INTO profiles,invoice_count,tip_count FROM grouped u JOIN crest.tax_profiles p ON(p.business_id,p.id)=(business,u.profile_id);
 IF invoice_count<>(SELECT count(*) FROM crest.invoice_items item JOIN crest.invoices i ON(i.business_id,i.id)=(item.business_id,item.invoice_id) WHERE item.business_id=business AND i.issued_on<=as_of_on) OR EXISTS(SELECT FROM crest.tip_realizations t WHERE t.business_id=business AND NOT EXISTS(SELECT FROM crest.atomic_finance_groups g JOIN crest.financial_events e ON(e.business_id,e.group_id,e.tip_realization_id)=(g.business_id,g.id,t.id) WHERE(g.business_id,g.operation_id)=(t.business_id,t.operation_id))) OR tip_count<>(SELECT count(DISTINCT t.id) FROM crest.tip_realizations t JOIN crest.atomic_finance_groups g ON(g.business_id,g.operation_id)=(t.business_id,t.operation_id) JOIN crest.financial_events e ON(e.business_id,e.group_id,e.tip_realization_id)=(g.business_id,g.id,t.id) WHERE t.business_id=business AND e.effective_on<=as_of_on) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_SOURCE_REFERENCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.supplier_payables s WHERE s.business_id=business AND s.opening_cutover_id IS NULL AND s.review->>'incurredOn' IS NULL) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_COST_DATE_REQUIRED';END IF;
 -- Opening debts retain the cutover's original source evidence; they are not
 -- new expense purchases and do not contribute purchase-tax cents a second time.
 IF EXISTS(SELECT FROM crest.supplier_payables s WHERE s.business_id=business AND s.opening_cutover_id IS NOT NULL AND NOT EXISTS(SELECT FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id) WHERE(c.business_id,c.supplier_payable_id,c.cutover_id,c.source_item_id,c.source_kind)=(s.business_id,s.id,s.opening_cutover_id,s.opening_bill_id,'supplier_payable'))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_OPENING_SOURCE_REQUIRED';END IF;
 WITH records AS MATERIALIZED(
  SELECT e.id,'expense'::text AS kind,e.incurred_on AS on_date,e.purchase_tax_cents::numeric AS tax,
   ((e.purchase_tax_treatment='none' AND e.purchase_tax_cents=0 OR e.purchase_tax_treatment='verified_nonrecoverable' AND e.purchase_tax_cents>0) AND e.purchase_tax_cents<=e.gross_cents AND length(btrim(e.review_reason))>0) AS reviewed
  FROM crest.posted_expenses e WHERE e.business_id=business AND e.incurred_on<=as_of_on
  UNION ALL
  SELECT s.id,'supplier_bill', (s.review->>'incurredOn')::date,(s.review->>'includedPurchaseTaxCents')::numeric,
   coalesce((s.review->>'purchaseTaxTreatment'='none' AND (s.review->>'includedPurchaseTaxCents')::numeric=0 OR s.review->>'purchaseTaxTreatment'='verified_nonrecoverable' AND (s.review->>'includedPurchaseTaxCents')::numeric>0) AND (s.review->>'includedPurchaseTaxCents')::numeric<=s.gross_cents AND length(btrim(s.review->>'reviewReason'))>0,false)
  FROM crest.supplier_payables s WHERE s.business_id=business AND s.opening_cutover_id IS NULL AND (s.review->>'incurredOn')::date<=as_of_on
  UNION ALL
  SELECT s.id,'opening_payable',o.cutover_on,0::numeric,
   coalesce(c.basis#>>'{source,taxState}'='source_recorded' AND jsonb_typeof(c.basis#>'{source,taxEvidence}')='object',false)
  FROM crest.supplier_payables s JOIN crest.opening_posted_components c ON(c.business_id,c.supplier_payable_id,c.cutover_id,c.source_item_id,c.source_kind)=(s.business_id,s.id,s.opening_cutover_id,s.opening_bill_id,'supplier_payable')
  JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE s.business_id=business AND o.cutover_on<=as_of_on
 ) SELECT jsonb_build_object('postedExpenseCount',count(*) FILTER(WHERE kind='expense')::text,'supplierBillCount',count(*) FILTER(WHERE kind='supplier_bill')::text,'openingPayableCount',count(*) FILTER(WHERE kind='opening_payable')::text,'reviewedCostCount',count(*) FILTER(WHERE reviewed)::text,'purchaseTaxCents',coalesce(sum(tax),0)::text,'issues',coalesce(jsonb_agg(jsonb_build_object('sourceId',id,'sourceKind',kind,'effectiveOn',on_date,'code',CASE WHEN kind='opening_payable' THEN 'opening_tax_evidence_required' ELSE 'purchase_tax_review_required' END) ORDER BY id) FILTER(WHERE NOT reviewed),'[]'::jsonb)) INTO costs FROM records;
 IF jsonb_array_length(profiles)>1000 OR jsonb_array_length(costs->'issues')>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_TAX_SOURCE_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-tax-classifications.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'asOfOn',as_of_on,'profiles',profiles,'invoiceItemCount',invoice_count::text,'tipCount',tip_count::text,'costs',costs,'postedClassificationReferencesRead',true,'missingTaxSourcesVerified',false,'sourceCompletenessVerified',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>2097152 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_TAX_SOURCE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_tax_classifications(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
