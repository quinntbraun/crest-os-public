-- HELD150: bounded source-backed reference review. Adds no financial postings.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE INDEX fee_component_line_history ON crest.fee_components(business_id,journal_line_id,expected_remaining_cents DESC);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_fee_review_directory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 requested_filter text,before_sequence bigint,before_line uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE auth jsonb;result jsonb;rows jsonb;more boolean;cursor jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF requested_filter IS NULL OR requested_filter NOT IN('needs_reference','all') OR(before_sequence IS NULL)<>(before_line IS NULL) OR(before_sequence IS NOT NULL AND before_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_REVIEW_CURSOR_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 PERFORM crest_private.verify_fee_report_sources(business,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 WITH candidates AS MATERIALIZED(
 SELECT e.id AS event_id,e.effective_on,e.template,g.commit_sequence,l.id AS line_id,l.debit_cents,
  coalesce(c.cents,0) AS matched,l.debit_cents::numeric-coalesce(c.cents,0) AS remaining,
  CASE WHEN e.payment_id IS NOT NULL THEN 'Customer payment' WHEN e.business_transfer_leg_id IS NOT NULL THEN 'Business transfer'
   WHEN e.opening_transfer_settlement_id IS NOT NULL THEN 'Opening transfer settlement'
   WHEN e.service_refund_id IS NOT NULL OR e.excess_return_id IS NOT NULL OR e.tip_return_id IS NOT NULL THEN 'Customer refund' ELSE 'Recorded fee' END AS label
 FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
 JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
 JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id
 JOIN crest.account_mapping_versions m ON m.business_id=l.business_id AND m.id=l.fixed_mapping_id
 LEFT JOIN LATERAL(SELECT sum(x.cents::numeric) AS cents FROM crest.fee_components x WHERE x.business_id=l.business_id AND x.journal_line_id=l.id AND x.mode='embedded')c ON true
 WHERE l.business_id=business AND e.template<>'P20' AND m.purpose='fee' AND l.debit_cents>0 AND l.credit_cents=0
  AND(requested_filter='all' OR l.debit_cents::numeric>coalesce(c.cents,0))
  AND(before_sequence IS NULL OR g.commit_sequence<before_sequence OR(g.commit_sequence=before_sequence AND l.id<before_line))
 ORDER BY g.commit_sequence DESC,l.id DESC LIMIT 26
 ),listed AS MATERIALIZED(SELECT * FROM candidates ORDER BY commit_sequence DESC,line_id DESC LIMIT 25)
 SELECT coalesce(jsonb_agg(jsonb_build_object('eventId',l.event_id,'journalLineId',l.line_id,'commitSequence',l.commit_sequence::text,'actualOn',l.effective_on,
 'sourceLabel',l.label,'feeCents',l.debit_cents::text,'matchedCents',l.matched::text,'remainingCents',l.remaining::text,
 'sourceSha256',crest_private.embedded_fee_line(business,l.event_id,l.line_id)->>'sourceSha256','feeAccounts',(
 SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',v.account_id,'providerNamespace',v.provider_namespace,'accountCode',v.code,'label',v.label) ORDER BY v.account_id,v.provider_namespace COLLATE "C"),'[]'::jsonb)
 FROM(SELECT DISTINCT ON(ch.account_id,ch.provider_namespace)ch.account_id,ch.provider_namespace,a.code,ch.label
 FROM crest.money_channel_versions ch JOIN crest.accounts a ON a.business_id=ch.business_id AND a.id=ch.account_id
 WHERE ch.business_id=business AND ch.provider_namespace IS NOT NULL AND ch.effective_from<=l.effective_on
  AND crest_private.fee_economic_account_matches(business,l.event_id,ch.account_id,ch.provider_namespace)
 ORDER BY ch.account_id,ch.provider_namespace,ch.effective_from DESC,ch.version DESC,ch.id LIMIT 201)v)) ORDER BY l.commit_sequence DESC,l.line_id DESC),'[]'::jsonb),
 (SELECT count(*)>25 FROM candidates),(SELECT jsonb_build_object('commitSequence',commit_sequence::text,'journalLineId',line_id) FROM listed ORDER BY commit_sequence,line_id LIMIT 1)
 INTO rows,more,cursor FROM listed l;
 IF EXISTS(SELECT FROM jsonb_array_elements(rows)r WHERE r->>'sourceSha256' IS NULL OR jsonb_array_length(r->'feeAccounts')>200 OR(r->>'remainingCents')::numeric<0) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_REVIEW_SOURCE_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'filter',requested_filter,'rows',rows,'nextCursor',CASE WHEN more THEN cursor END,
 'hasUnmatchedFees',crest_private.has_unattributed_embedded_fees(business),'recordedReferencesVerified',true,'completeBooks',false);
 IF octet_length(result::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='FEE_REVIEW_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $directory$;
CREATE FUNCTION crest_commands.read_fictional_fee_reference_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 requested_line uuid,before_remaining bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE auth jsonb;event uuid;source jsonb;rows jsonb;total numeric;more boolean;cursor bigint;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF requested_line IS NULL OR(before_remaining IS NOT NULL AND before_remaining<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_REVIEW_CURSOR_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 PERFORM crest_private.verify_fee_report_sources(business,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 SELECT j.event_id INTO event FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id WHERE l.business_id=business AND l.id=requested_line;
 source:=crest_private.embedded_fee_line(business,event,requested_line);
 IF source IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_REVIEW_SOURCE_REQUIRED';END IF;
 IF before_remaining IS NOT NULL AND NOT EXISTS(SELECT FROM crest.fee_components c WHERE c.business_id=business AND c.journal_line_id=requested_line AND c.mode='embedded' AND c.expected_remaining_cents=before_remaining) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_REVIEW_CURSOR_REQUIRED';END IF;
 SELECT coalesce(sum(c.cents::numeric),0) INTO total FROM crest.fee_components c WHERE c.business_id=business AND c.journal_line_id=requested_line AND c.mode='embedded';
 WITH selected AS MATERIALIZED(SELECT c.* FROM crest.fee_components c WHERE c.business_id=business AND c.journal_line_id=requested_line AND c.mode='embedded'
  AND(before_remaining IS NULL OR c.expected_remaining_cents<before_remaining) ORDER BY c.expected_remaining_cents DESC LIMIT 26),
 listed AS MATERIALIZED(SELECT * FROM selected ORDER BY expected_remaining_cents DESC LIMIT 25)
 SELECT coalesce(jsonb_agg(jsonb_build_object('receipt',crest_private.fee_component_receipt(l::crest.fee_components),'expectedRemainingCents',l.expected_remaining_cents::text,
  'recordedAt',to_char(l.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY l.expected_remaining_cents DESC),'[]'::jsonb),
 (SELECT count(*)>25 FROM selected),min(l.expected_remaining_cents) INTO rows,more,cursor FROM listed l;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'eventId',event,'journalLineId',requested_line,'sourceSha256',source->>'sourceSha256','feeCents',source->>'cents',
  'matchedCents',total::text,'remainingCents',((source->>'cents')::numeric-total)::text,'rows',rows,'nextBeforeRemaining',CASE WHEN more THEN cursor::text END,'recordedReferencesVerified',true,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='FEE_REVIEW_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_fee_review_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,bigint,uuid),crest_commands.read_fictional_fee_reference_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
