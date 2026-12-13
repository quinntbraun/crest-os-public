-- HELD ACCOUNTING12/26.3a: correct selected unpaid opening owner obligations.
-- Original opening account provenance replaces no historical mapping. No money.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.journal_lines ADD COLUMN owner_opening_obligation_id uuid;
ALTER TABLE crest.journal_lines ADD FOREIGN KEY(business_id,owner_opening_obligation_id) REFERENCES crest.owner_obligations(business_id,id);
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_correction_payable')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_CORRECTION_JOURNAL_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','owner_opening_obligation_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((((%s) AND owner_opening_obligation_id IS NULL) OR(purpose=''owner_correction_payable_opening'' AND owner_opening_obligation_id IS NOT NULL AND num_nonnulls(%s)=0 AND debit_cents>0 AND credit_cents=0)) IS TRUE)',expression,ids);
END $typed$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $fee$ DECLARE definition text;needle text:='(to_jsonb(l)-''custody_movement_id'')';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.embedded_fee_line(uuid,uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_CORRECTION_FEE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'(to_jsonb(l)-''custody_movement_id''-''owner_opening_obligation_id'')');
END $fee$;
CREATE FUNCTION crest_private.owner_restoration_debit_sources(business uuid,correction uuid)
RETURNS TABLE(mapping_id uuid,opening_obligation_id uuid,account_id uuid,cents bigint)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $debits$
 SELECT CASE WHEN o.source_opening_component_id IS NULL THEN crest_private.owner_obligation_original_mapping(business,o.id) END,
 CASE WHEN o.source_opening_component_id IS NOT NULL THEN o.id END,o.account_id,sum(x.cents::numeric)::bigint
 FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id)
 WHERE(x.business_id,x.source_correction_id)=(business,correction) GROUP BY 1,2,3;
$debits$;
-- Every substitution is exact, single and owned; all unrelated source, audit,
-- receipt, retained-period and authorization checks remain in their old bodies.
DO $credit$ DECLARE definition text;needle text:='AND o.source_funding_split_id IS NOT NULL';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.owner_restoration_credit_sources(uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR(length(definition)-length(replace(definition,needle,'')))/length(needle)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_CORRECTION_CREDIT_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'AND(o.source_funding_split_id IS NOT NULL OR o.source_opening_component_id IS NOT NULL)');
END $credit$;
DO $verify$ DECLARE definition text;patch record;BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_funding_restoration(uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_CORRECTION_SOURCE_BASELINE_REQUIRED';END IF;
 FOR patch IN SELECT * FROM(VALUES
 ($old$SELECT coalesce(sum(x.cents::numeric),0)::bigint INTO direct FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) WHERE(x.business_id,x.source_correction_id)=(business,c.id) AND o.source_funding_split_id IS NOT NULL;$old$,
  $new$PERFORM crest_private.verify_owner_opening_obligations(business);
 SELECT coalesce(sum(x.cents::numeric),0)::bigint INTO direct FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) WHERE(x.business_id,x.source_correction_id)=(business,c.id) AND(o.source_funding_split_id IS NOT NULL OR o.source_opening_component_id IS NOT NULL);$new$),
 ($old$LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(business,crest_private.owner_obligation_original_mapping(business,o.id)) LEFT JOIN crest.accounts a ON(a.business_id,a.id)=(o.business_id,o.account_id)$old$,
  $new$LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(business,crest_private.owner_obligation_original_mapping(business,o.id)) LEFT JOIN LATERAL crest_private.owner_opening_obligation_basis(business,o.source_opening_component_id) opening ON true LEFT JOIN crest.accounts a ON(a.business_id,a.id)=(o.business_id,o.account_id)$new$),
 ($old$WHERE o.id IS NULL OR m.id IS NULL OR a.id IS NULL OR oe.id IS NULL OR og.id IS NULL OR(o.owner_actor_id,o.account_id) IS DISTINCT FROM(c.owner_actor_id,c.payable_account_id) OR(m.purpose,m.account_id) IS DISTINCT FROM('due_owner'::text,o.account_id) OR NOT crest_private.fixed_finance_mapping_matches('due_owner',a)$old$,
  $new$WHERE o.id IS NULL OR a.id IS NULL OR oe.id IS NULL OR og.id IS NULL OR(o.owner_actor_id,o.account_id) IS DISTINCT FROM(c.owner_actor_id,c.payable_account_id)
 OR(o.source_opening_component_id IS NULL AND(m.id IS NULL OR(m.purpose,m.account_id) IS DISTINCT FROM('due_owner'::text,o.account_id)))
 OR(o.source_opening_component_id IS NOT NULL AND(opening.event_id IS NULL OR(opening.event_id,opening.owner_actor_id,opening.account_id,opening.cents) IS DISTINCT FROM(o.event_id,o.owner_actor_id,o.account_id,o.cents)))
 OR NOT crest_private.fixed_finance_mapping_matches('due_owner',a)$new$),
 ($old$OR s.offset_cents::numeric+s.cents::numeric>o.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)$old$,
  $new$OR s.offset_cents::numeric+s.cents::numeric>o.cents OR(oe.effective_on,CASE WHEN oe.template='P27' THEN 0 ELSE 1 END,og.commit_sequence,oe.event_sequence)>=(e.effective_on,1,g.commit_sequence,e.event_sequence)$new$),
 ($old$(SELECT count(DISTINCT crest_private.owner_obligation_original_mapping(business,x.obligation_id)) FROM crest.owner_funding_correction_consumptions x WHERE x.business_id=business AND x.source_correction_id=c.id)$old$,
  $new$(SELECT count(*) FROM crest_private.owner_restoration_debit_sources(business,c.id))$new$),
 ($old$OR EXISTS(SELECT FROM(SELECT crest_private.owner_obligation_original_mapping(business,x.obligation_id) AS mapping_id,sum(x.cents::numeric) AS amount FROM crest.owner_funding_correction_consumptions x WHERE x.business_id=business AND x.source_correction_id=c.id GROUP BY 1) expected WHERE NOT EXISTS(SELECT FROM crest.journal_lines j WHERE(j.business_id,j.entry_id,j.account_id,j.fixed_mapping_id,j.purpose)=(business,journal,c.payable_account_id,expected.mapping_id,'owner_correction_payable') AND j.debit_cents=expected.amount AND j.credit_cents=0))$old$,
  $new$OR EXISTS(SELECT FROM crest_private.owner_restoration_debit_sources(business,c.id) expected WHERE NOT EXISTS(SELECT FROM crest.journal_lines j
 WHERE(j.business_id,j.entry_id,j.account_id)=(business,journal,expected.account_id)
 AND(j.fixed_mapping_id,j.owner_opening_obligation_id) IS NOT DISTINCT FROM(expected.mapping_id,expected.opening_obligation_id)
 AND j.purpose=CASE WHEN expected.opening_obligation_id IS NULL THEN 'owner_correction_payable' ELSE 'owner_correction_payable_opening' END AND j.debit_cents=expected.cents AND j.credit_cents=0))$new$)
 ) AS v(needle,replacement) LOOP
  IF(length(definition)-length(replace(definition,patch.needle,'')))/length(patch.needle)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_CORRECTION_SOURCE_BASELINE_REQUIRED';END IF;
  definition:=replace(definition,patch.needle,patch.replacement);
 END LOOP;
 EXECUTE definition;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.owner_restoration_debit_sources(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_restoration_debit_sources(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
DO $post$ DECLARE definition text;patch record;BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_commands.correct_fictional_owner_payable_to_contribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)'::regprocedure AND p.proowner='crest_finance_account_owner'::regrole;
 IF definition IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_CORRECTION_COMMAND_BASELINE_REQUIRED';END IF;
 FOR patch IN SELECT * FROM(VALUES
 ($old$FILTER(WHERE o.source_funding_split_id IS NOT NULL)$old$,$new$FILTER(WHERE o.source_funding_split_id IS NOT NULL OR o.source_opening_component_id IS NOT NULL)$new$),
 ($old$INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 SELECT requested_business,journal,payable_account,crest_private.owner_obligation_original_mapping(requested_business,x.obligation_id),'owner_correction_payable',sum(x.cents::numeric)::bigint,0 FROM crest.owner_funding_correction_consumptions x WHERE(x.business_id,x.source_correction_id)=(requested_business,c.id) GROUP BY 4;$old$,
  $new$INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,owner_opening_obligation_id,purpose,debit_cents,credit_cents)
 SELECT requested_business,journal,s.account_id,s.mapping_id,s.opening_obligation_id,CASE WHEN s.opening_obligation_id IS NULL THEN 'owner_correction_payable' ELSE 'owner_correction_payable_opening' END,s.cents,0 FROM crest_private.owner_restoration_debit_sources(requested_business,c.id) s;$new$)
 ) AS v(needle,replacement) LOOP
  IF(length(definition)-length(replace(definition,patch.needle,'')))/length(patch.needle)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_CORRECTION_COMMAND_BASELINE_REQUIRED';END IF;
  definition:=replace(definition,patch.needle,patch.replacement);
 END LOOP;
 EXECUTE definition;
END $post$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
