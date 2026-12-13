-- Held shared P15/P34 per-payable source and capacity. No runtime admission.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='read_fictional_supplier_payables' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='89a9074d299fcf298aab751a2689183fed86ff959ba71fd8539ee8866ce71ce5')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='read_fictional_supplier_settlement_options' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='0d4b2424462d078eea83e2419c3ea240587041a422caa96b2955957fdc9d13dd')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='settle_fictional_supplier_payable' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='b34ba8de8544fa7e06f76a53d1496c2227777180de0b7320e83f9ad2821e2666')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_supplier_payable_settlement' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='b8a868004536f47ba60a073dd3aa8dc2678ee48eaf78e50a61663f1edf8c0e02')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
 IF (SELECT count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('crest_commands','crest_private') AND p.proname='verify_supplier_payables_report' AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='4d085d467f450d5c3eb86c809d9e6b4085b9ee48160af153b7a0b686d81749e4')<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_BASELINE_REQUIRED';END IF;
END $baseline$;

CREATE TABLE crest.unclassified_payable_resolutions(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,payable_id uuid NOT NULL,event_id uuid NOT NULL,
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),
 UNIQUE(business_id,id),UNIQUE(business_id,event_id),
 FOREIGN KEY(business_id,id) REFERENCES crest.unclassified_outflow_resolutions(business_id,id),
 FOREIGN KEY(business_id,payable_id) REFERENCES crest.supplier_payables(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX unclassified_payable_history ON crest.unclassified_payable_resolutions(business_id,payable_id,id);
ALTER TABLE crest.unclassified_payable_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_payable_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_payable_resolutions FROM PUBLIC;
GRANT SELECT ON crest.unclassified_payable_resolutions TO crest_finance_account_owner,crest_finance_integrity_owner;
CREATE POLICY unclassified_payable_read ON crest.unclassified_payable_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY unclassified_payable_integrity ON crest.unclassified_payable_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_payable_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_payable_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_payable_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.supplier_payable_settlement_deltas(business uuid,payable uuid)
RETURNS TABLE(source_id uuid,event_id uuid,effective_on date,commit_sequence bigint,signed_paid numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $deltas$
 SELECT s.id,e.id,e.effective_on,g.commit_sequence,s.paid_cents::numeric FROM crest.supplier_payable_settlements s JOIN crest.financial_events e ON(e.business_id,e.supplier_payable_settlement_id)=(s.business_id,s.id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(s.business_id,s.payable_id)=(business,payable)
 UNION ALL SELECT r.id,e.id,e.effective_on,g.commit_sequence,CASE WHEN r.action='classify' THEN r.cents::numeric ELSE -r.cents::numeric END FROM crest.unclassified_payable_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(d.business_id,d.payable_id)=(business,payable);
$deltas$;
CREATE FUNCTION crest_private.supplier_payable_settled_cents(business uuid,payable uuid,before_sequence bigint) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $paid$
 SELECT coalesce(sum(d.signed_paid),0) FROM crest_private.supplier_payable_settlement_deltas(business,payable)d WHERE before_sequence IS NULL OR d.commit_sequence<before_sequence;
$paid$;
CREATE FUNCTION crest_private.verify_supplier_payable_capacity(business uuid,payable uuid) RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE p crest.supplier_payables;origin record;root_sequence bigint;total integer;seen integer:=0;dates date[];positions jsonb;size integer:=1;sums numeric[];minimum numeric[];maximum numeric[];node integer;a integer;b integer;remaining numeric;previous_group bigint;entry record;
BEGIN
 SELECT * INTO p FROM crest.supplier_payables WHERE(business_id,id)=(business,payable);IF p.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_PAYABLE_CAPACITY_SCOPE_REQUIRED';END IF;SELECT * INTO STRICT origin FROM crest_private.supplier_payable_origin(p);SELECT g.commit_sequence INTO STRICT root_sequence FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(e.business_id,e.id)=(business,origin.event_id);
 IF EXISTS(SELECT FROM crest.unclassified_payable_resolutions d LEFT JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) WHERE(d.business_id,d.payable_id)=(business,payable) AND(r.id IS NULL OR r.cause<>'payable_settlement' OR r.event_id<>d.event_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_TYPED_SETTLEMENT_REQUIRED';END IF;
 SELECT count(*) INTO total FROM(SELECT 1 FROM crest_private.supplier_payable_settlement_deltas(business,payable) LIMIT 10001)x;IF total>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_PAYABLE_CAPACITY_LIMIT_REQUIRED';END IF;
 SELECT array_agg(day ORDER BY day) INTO dates FROM(SELECT origin.effective_on AS day UNION SELECT effective_on FROM crest_private.supplier_payable_settlement_deltas(business,payable))x;SELECT jsonb_object_agg(to_char(d.day,'YYYY-MM-DD'),d.position) INTO positions FROM unnest(dates) WITH ORDINALITY d(day,position);WHILE size<cardinality(dates) LOOP size:=size*2;END LOOP;sums:=array_fill(0::numeric,ARRAY[size*2]);minimum:=sums;maximum:=sums;remaining:=p.gross_cents;
 FOR entry IN SELECT * FROM crest_private.supplier_payable_settlement_deltas(business,payable) ORDER BY commit_sequence,event_id LOOP
  IF entry.commit_sequence<=root_sequence OR entry.effective_on<origin.effective_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_SETTLEMENT_ORDER_REQUIRED';END IF;
  IF previous_group IS DISTINCT FROM entry.commit_sequence AND previous_group IS NOT NULL AND(minimum[1]<-p.gross_cents::numeric OR maximum[1]>0) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_DATED_CAPACITY_REQUIRED';END IF;previous_group:=entry.commit_sequence;
  remaining:=remaining-entry.signed_paid;IF remaining<0 OR remaining>p.gross_cents::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_SETTLEMENT_CAPACITY_REQUIRED';END IF;
  node:=size+(positions->>to_char(entry.effective_on,'YYYY-MM-DD'))::integer-1;sums[node]:=sums[node]-entry.signed_paid;minimum[node]:=least(0,sums[node]);maximum[node]:=greatest(0,sums[node]);WHILE node>1 LOOP node:=node/2;a:=node*2;b:=a+1;sums[node]:=sums[a]+sums[b];minimum[node]:=least(minimum[a],sums[a]+minimum[b]);maximum[node]:=greatest(maximum[a],sums[a]+maximum[b]);END LOOP;seen:=seen+1;
 END LOOP;
 IF seen<>total OR minimum[1]<-p.gross_cents::numeric OR maximum[1]>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_PAYABLE_DATED_CAPACITY_REQUIRED';END IF;RETURN remaining::bigint;
END $capacity$;
REVOKE ALL ON FUNCTION crest_private.supplier_payable_settlement_deltas(uuid,uuid),crest_private.supplier_payable_settled_cents(uuid,uuid,bigint),crest_private.verify_supplier_payable_capacity(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.supplier_payable_settlement_deltas(uuid,uuid),crest_private.supplier_payable_settled_cents(uuid,uuid,bigint),crest_private.verify_supplier_payable_capacity(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.supplier_payable_capacity_context(business uuid,payable uuid,before_sequence bigint) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $context$
DECLARE p crest.supplier_payables;origin record;entries jsonb;body jsonb;remaining numeric;
BEGIN
 SELECT * INTO p FROM crest.supplier_payables WHERE(business_id,id)=(business,payable);IF p.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_PAYABLE_CAPACITY_SCOPE_REQUIRED';END IF;SELECT * INTO STRICT origin FROM crest_private.supplier_payable_origin(p);PERFORM crest_private.verify_supplier_payable_capacity(business,payable);
 SELECT coalesce(jsonb_agg(jsonb_build_object('sourceId',d.source_id,'eventId',d.event_id,'effectiveOn',to_char(d.effective_on,'YYYY-MM-DD'),'groupSequence',d.commit_sequence::text,'signedPaidCents',d.signed_paid::text) ORDER BY d.commit_sequence,d.event_id),'[]'::jsonb) INTO entries FROM crest_private.supplier_payable_settlement_deltas(business,payable)d WHERE before_sequence IS NULL OR d.commit_sequence<before_sequence;
 remaining:=p.gross_cents::numeric-crest_private.supplier_payable_settled_cents(business,payable,before_sequence);
 body:=jsonb_build_object('profile','crest.supplier-payable-capacity.v1','businessId',business,'payableId',payable,'originalCents',p.gross_cents::text,'remainingCents',remaining::text,'payableMappingId',p.payable_mapping_id,'payableAccountId',p.payable_account_id,'originEventId',origin.event_id,'originEffectiveOn',to_char(origin.effective_on,'YYYY-MM-DD'),'originIncurredOn',to_char(origin.incurred_on,'YYYY-MM-DD'),'sourceOperationId',p.operation_id,'sourceReview',p.review,'entries',entries,'postingAuthorized',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_PAYABLE_CAPACITY_LIMIT_REQUIRED';END IF;RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $context$;
REVOKE ALL ON FUNCTION crest_private.supplier_payable_capacity_context(uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.supplier_payable_capacity_context(uuid,uuid,bigint) TO crest_finance_account_owner;
DO $proof$ DECLARE definition text;needle text;first_at integer;last_at integer;ending text:='AND prior.commit_sequence<g.commit_sequence;';BEGIN
 SELECT pg_get_functiondef('crest_private.verify_supplier_payable_settlement(uuid,uuid)'::regprocedure) INTO definition;
 first_at:=strpos(definition,'SELECT coalesce(sum(earlier.paid_cents),0) INTO previous_total');last_at:=strpos(definition,ending);IF first_at=0 OR last_at<=first_at THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_P15_PROOF_BASE_REQUIRED';END IF;
 needle:=substring(definition FROM first_at FOR last_at-first_at+length(ending));IF strpos(needle,'FROM crest.supplier_payable_settlements earlier')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_P15_PROOF_BASE_REQUIRED';END IF;
 definition:=replace(definition,needle,'previous_total:=crest_private.supplier_payable_settled_cents(requested_business,s.payable_id,g.commit_sequence);');IF strpos(definition,'END $function$')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_P15_PROOF_BASE_REQUIRED';END IF;definition:=replace(definition,'END $function$',E'PERFORM crest_private.verify_supplier_payable_capacity(requested_business,s.payable_id);\nEND $function$');EXECUTE definition;
END $proof$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_supplier_payable_capacity(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,payable uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE body jsonb;BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;body:=crest_private.supplier_payable_capacity_context(business,payable,NULL);PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);RETURN body;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_supplier_payable_capacity(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
DO $commands$ DECLARE definition text;needle text;first_at integer;last_at integer;signature text;BEGIN
 SELECT pg_get_functiondef('crest_commands.settle_fictional_supplier_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,bigint,text,text,text,text)'::regprocedure) INTO definition;
 first_at:=strpos(definition,'SELECT p.gross_cents-coalesce(sum(s.paid_cents),0) INTO remaining FROM crest.supplier_payable_settlements s');needle:='WHERE (s.business_id,s.payable_id)=(requested_business,requested_payable);';last_at:=strpos(definition,needle);IF first_at=0 OR last_at<=first_at THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_P15_COMMAND_BASE_REQUIRED';END IF;needle:=substring(definition FROM first_at FOR last_at-first_at+length(needle));EXECUTE replace(definition,needle,'remaining:=(p.gross_cents-crest_private.supplier_payable_settled_cents(requested_business,requested_payable,NULL))::bigint;');
 SELECT pg_get_functiondef('crest_commands.read_fictional_supplier_settlement_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)'::regprocedure) INTO definition;
 first_at:=strpos(definition,'SELECT p.gross_cents::numeric-coalesce(sum(s.paid_cents::numeric),0) INTO remaining');needle:='WHERE s.business_id=requested_business AND s.payable_id=p.id;';last_at:=strpos(definition,needle);IF first_at=0 OR last_at<=first_at THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_OPTIONS_BASE_REQUIRED';END IF;needle:=substring(definition FROM first_at FOR last_at-first_at+length(needle));EXECUTE replace(definition,needle,'remaining:=p.gross_cents::numeric-crest_private.supplier_payable_settled_cents(requested_business,p.id,NULL);');
 SELECT pg_get_functiondef('crest_commands.read_fictional_supplier_payables(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid)'::regprocedure) INTO definition;
 first_at:=strpos(definition,'SELECT s.payable_id,sum(s.paid_cents) AS paid');needle:='GROUP BY s.payable_id';last_at:=strpos(definition,needle);IF first_at=0 OR last_at<=first_at THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_REGISTER_BASE_REQUIRED';END IF;needle:=substring(definition FROM first_at FOR last_at-first_at+length(needle));EXECUTE replace(definition,needle,'SELECT p.id AS payable_id,sum(d.signed_paid) AS paid FROM crest.supplier_payables p CROSS JOIN LATERAL crest_private.supplier_payable_settlement_deltas(requested_business,p.id)d WHERE p.business_id=requested_business AND d.effective_on<=effective_date GROUP BY p.id');
END $commands$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
DO $control$ DECLARE definition text;needle text:=E'  ), ledger AS (';BEGIN
 SELECT pg_get_functiondef('crest_private.verify_supplier_payables_report(uuid,date)'::regprocedure) INTO definition;
 IF strpos(definition,'coalesce(e.supplier_payable_id,e.supplier_payable_settlement_id,l.supplier_payable_id)')=0 OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PAYABLE_CAPACITY_CONTROL_BASE_REQUIRED';END IF;
 definition:=replace(definition,needle,E'   UNION ALL SELECT r.id,d.payable_id,p.payable_account_id,e.effective_on,CASE WHEN r.action=''classify'' THEN -r.cents::numeric ELSE r.cents::numeric END FROM crest.unclassified_payable_resolutions d JOIN crest.unclassified_outflow_resolutions r ON(r.business_id,r.id)=(d.business_id,d.id) JOIN crest.supplier_payables p ON(p.business_id,p.id)=(d.business_id,d.payable_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(d.business_id,d.event_id) WHERE d.business_id=requested_business AND e.effective_on<=through_on\n  ), ledger AS (');
 definition:=replace(definition,'coalesce(e.supplier_payable_id,e.supplier_payable_settlement_id,l.supplier_payable_id)','coalesce(resolved.id,e.supplier_payable_id,e.supplier_payable_settlement_id,l.supplier_payable_id)');definition:=replace(definition,'coalesce(e.supplier_payable_id,s.payable_id,l.supplier_payable_id)','coalesce(resolved.payable_id,e.supplier_payable_id,s.payable_id,l.supplier_payable_id)');definition:=replace(definition,'LEFT JOIN crest.supplier_payable_settlements s ON','LEFT JOIN crest.unclassified_payable_resolutions resolved ON(resolved.business_id,resolved.event_id)=(e.business_id,e.id) LEFT JOIN crest.supplier_payable_settlements s ON');EXECUTE definition;
END $control$;
RESET ROLE;
