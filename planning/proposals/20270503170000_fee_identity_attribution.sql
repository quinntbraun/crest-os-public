-- HELD150. Append-only explicit attribution of already posted embedded fees.
-- No P20 posting, web execution, production activation or root registration.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.fee_components (
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),
 event_id uuid NOT NULL,journal_line_id uuid NOT NULL,cents bigint NOT NULL CHECK(cents>0),
 mode text NOT NULL CHECK(mode='embedded'),
 provider_namespace text COLLATE "C" NOT NULL CHECK(provider_namespace~'^[a-z][a-z0-9_-]{0,63}$'),
 economic_account_id uuid NOT NULL,id_namespace text COLLATE "C" NOT NULL CHECK(id_namespace~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'),
 external_id text COLLATE "C" NOT NULL CHECK(char_length(external_id)>=1 AND char_length(external_id)<=200 AND external_id=btrim(external_id) AND external_id!~'[[:cntrl:]]'),
 normalization_rule text NOT NULL CHECK(normalization_rule='exact_case_v1'),
 source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 evidence_reference text NOT NULL CHECK(char_length(evidence_reference)>=1 AND char_length(evidence_reference)<=200 AND evidence_reference=btrim(evidence_reference) AND evidence_reference!~'[[:cntrl:]]'),
 evidence_sha256 text NOT NULL CHECK(evidence_sha256~'^[a-f0-9]{64}$'),
 reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 expected_remaining_cents bigint,
 CONSTRAINT fee_component_remaining_mode CHECK((mode='embedded' AND expected_remaining_cents IS NOT NULL AND expected_remaining_cents>=cents) OR(mode='standalone' AND expected_remaining_cents IS NULL)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),
 UNIQUE(business_id,provider_namespace,economic_account_id,id_namespace,external_id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),
 FOREIGN KEY(business_id,journal_line_id) REFERENCES crest.journal_lines(business_id,id),
 FOREIGN KEY(business_id,economic_account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
ALTER TABLE crest.fee_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.fee_components FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.fee_components FROM PUBLIC;
GRANT SELECT,INSERT ON crest.fee_components TO crest_finance_account_owner;
GRANT SELECT ON crest.fee_components TO crest_finance_integrity_owner;
CREATE POLICY fee_component_read ON crest.fee_components FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY fee_component_integrity_read ON crest.fee_components FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY fee_component_append ON crest.fee_components FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=fee_components.business_id AND o.operation_id=fee_components.operation_id AND o.actor_id=fee_components.created_by AND o.command_type='finance.fee.attribute' AND o.state='pending'));
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.fee_components FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.fee_components FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.fee_components FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE POLICY fee_attribution_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.fee.attribute' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY fee_attribution_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.fee.attribute' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY fee_attribution_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.fee.attribute' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.fee.attribute' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY fee_attribution_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.fee.attribute');
CREATE POLICY fee_attribution_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='fee_components');
CREATE POLICY fee_attribution_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='fee_components' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.fee_economic_account_matches(business uuid,event uuid,account uuid,provider text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $account$
 SELECT EXISTS(SELECT FROM crest.money_movements m JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(m.business_id,m.evidence_id) WHERE(m.business_id,m.event_id,m.account_id)=( $1,$2,$3) AND(x.external_account_id,x.provider_namespace)=($3,$4))
 OR EXISTS(SELECT FROM crest.financial_events e JOIN crest.payments p ON(p.business_id,p.id)=(e.business_id,e.payment_id) JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(p.business_id,p.channel_version_id) WHERE(e.business_id,e.id,e.template)=($1,$2,'P03') AND(v.account_id,v.provider_namespace)=($3,$4))
 OR EXISTS(SELECT FROM crest.financial_events e JOIN crest.business_transfer_legs l ON(l.business_id,l.id)=(e.business_id,e.business_transfer_leg_id) JOIN crest.money_channel_versions v ON v.business_id=l.business_id AND v.id IN(l.origin_version_id,l.destination_version_id) WHERE(e.business_id,e.id)=($1,$2) AND(v.account_id,v.provider_namespace)=($3,$4))
 OR EXISTS(SELECT FROM crest.financial_events e JOIN crest.opening_transfer_settlements s ON(s.business_id,s.id)=(e.business_id,e.opening_transfer_settlement_id) JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(s.business_id,s.target_version_id) WHERE(e.business_id,e.id)=($1,$2) AND(v.account_id,v.provider_namespace)=($3,$4));
$account$;
REVOKE ALL ON FUNCTION crest_private.fee_economic_account_matches(uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fee_economic_account_matches(uuid,uuid,uuid,text) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.embedded_fee_line(business uuid,event uuid,line uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET extra_float_digits=3 AS $line$
 SELECT jsonb_build_object('eventId',e.id,'journalLineId',l.id,'cents',l.debit_cents::text,'sourceSha256',encode(sha256(convert_to(jsonb_build_array(to_jsonb(e),to_jsonb(j),to_jsonb(l),to_jsonb(m))::text,'UTF8')),'hex'))
 FROM crest.financial_events e JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id)
 JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id)
 JOIN crest.account_mapping_versions m ON(m.business_id,m.id,m.account_id)=(l.business_id,l.fixed_mapping_id,l.account_id)
 JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 JOIN crest_private.operations o ON(o.business_id,o.operation_id)=(g.business_id,g.operation_id)
 WHERE e.business_id=$1 AND e.id=$2 AND l.id=$3 AND e.template<>'P20' AND o.state='committed'
 AND m.purpose='fee' AND a.code='5300' AND a.account_type='expense' AND a.normal_side='debit' AND a.currency='USD'
 AND l.debit_cents>0 AND l.credit_cents=0;
$line$;
REVOKE ALL ON FUNCTION crest_private.embedded_fee_line(uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.embedded_fee_line(uuid,uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.fee_component_receipt(component crest.fee_components) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',component.business_id,'componentId',component.id,'eventId',component.event_id,'journalLineId',component.journal_line_id,'operationId',component.operation_id,'mode',component.mode,'cents',component.cents::text,'sourceSha256',component.source_sha256,'economicFee',jsonb_build_object('businessId',component.business_id,'providerNamespace',component.provider_namespace,'externalAccountId',component.economic_account_id,'namespace',component.id_namespace,'id',component.external_id,'normalizationRule',component.normalization_rule),'feeEvidence',jsonb_build_object('reference',component.evidence_reference,'sha256',component.evidence_sha256),'reason',component.reason);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.fee_component_receipt(crest.fee_components) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fee_component_receipt(crest.fee_components) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.fee_component_body(component crest.fee_components) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $body$
 SELECT jsonb_build_object('componentId',component.id,'eventId',component.event_id,'journalLineId',component.journal_line_id,'expectedRemainingCents',component.expected_remaining_cents::text,'cents',component.cents::text,'economicFee',crest_private.fee_component_receipt(component)->'economicFee','feeEvidence',jsonb_build_object('reference',component.evidence_reference,'sha256',component.evidence_sha256),'reason',component.reason);
$body$;
REVOKE ALL ON FUNCTION crest_private.fee_component_body(crest.fee_components) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_fee_component() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE source jsonb;receipt jsonb;total numeric;
BEGIN
 IF NEW.mode='standalone' THEN PERFORM crest_private.verify_money_account_fee(NEW.business_id,NEW.event_id);RETURN NULL;END IF;
 source:=crest_private.embedded_fee_line(NEW.business_id,NEW.event_id,NEW.journal_line_id);
 SELECT sum(cents::numeric) INTO total FROM crest.fee_components WHERE(business_id,journal_line_id)=(NEW.business_id,NEW.journal_line_id);
 receipt:=crest_private.fee_component_receipt(NEW);
 IF source IS NULL OR source->>'sourceSha256' IS DISTINCT FROM NEW.source_sha256 OR total>(source->>'cents')::numeric
 OR NEW.expected_remaining_cents>(source->>'cents')::numeric
 OR EXISTS(WITH sequence AS(SELECT expected_remaining_cents,lag(expected_remaining_cents-cents) OVER(ORDER BY expected_remaining_cents DESC) AS previous_remaining FROM crest.fee_components WHERE(business_id,journal_line_id,mode)=(NEW.business_id,NEW.journal_line_id,'embedded')) SELECT FROM sequence WHERE expected_remaining_cents IS DISTINCT FROM coalesce(previous_remaining,(source->>'cents')::bigint))
 OR NOT crest_private.fee_economic_account_matches(NEW.business_id,NEW.event_id,NEW.economic_account_id,NEW.provider_namespace)
 OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(NEW.business_id,NEW.operation_id,NEW.created_by) AND o.command_type='finance.fee.attribute' AND o.state='committed' AND o.result_schema_version=1 AND o.result=receipt AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.fee.attribute',1,NEW.business_id,NEW.created_by,o.recovery_epoch,crest_private.fee_component_body(NEW))::text,'UTF8')),'hex'))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(NEW.business_id,NEW.operation_id,NEW.created_by) AND a.entity_kind='fee_components' AND a.entity_id=NEW.id AND a.entity_version=1 AND a.action='record' AND a.reason=NEW.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_COMPONENT_SOURCE_REQUIRED';END IF;
 RETURN NULL;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_fee_component() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_fee_component() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER fee_component_source AFTER INSERT ON crest.fee_components DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_fee_component();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.attribute_fictional_embedded_fee(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $attribute$
DECLARE auth jsonb;digest text;claimed uuid;saved crest_private.operations;key text;fee jsonb;source jsonb;remaining numeric;cents bigint;component crest.fee_components;receipt jsonb;
BEGIN
 IF body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>12000 OR operation IS NULL
 OR NOT(body ?& ARRAY['componentId','eventId','journalLineId','expectedRemainingCents','cents','economicFee','feeEvidence','reason']) OR(body-ARRAY['componentId','eventId','journalLineId','expectedRemainingCents','cents','economicFee','feeEvidence','reason'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'reason',1000)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_ATTRIBUTION_INPUT_REQUIRED';END IF;
 FOREACH key IN ARRAY ARRAY['componentId','eventId','journalLineId'] LOOP IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_ATTRIBUTION_INPUT_REQUIRED';END IF;END LOOP;
 FOREACH key IN ARRAY ARRAY['cents','expectedRemainingCents'] LOOP IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[1-9][0-9]{0,18}$' OR(body->>key)::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_ATTRIBUTION_INPUT_REQUIRED';END IF;END LOOP;
 fee:=body->'economicFee';
 IF jsonb_typeof(fee) IS DISTINCT FROM 'object' OR NOT(fee ?& ARRAY['businessId','providerNamespace','externalAccountId','namespace','id','normalizationRule']) OR(fee-ARRAY['businessId','providerNamespace','externalAccountId','namespace','id','normalizationRule'])<>'{}'::jsonb
 OR fee->>'businessId' IS DISTINCT FROM business::text OR jsonb_typeof(fee->'providerNamespace') IS DISTINCT FROM 'string' OR(fee->>'providerNamespace')!~'^[a-z][a-z0-9_-]{0,63}$'
 OR jsonb_typeof(fee->'externalAccountId') IS DISTINCT FROM 'string' OR(fee->>'externalAccountId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR jsonb_typeof(fee->'namespace') IS DISTINCT FROM 'string' OR(fee->>'namespace')!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' OR NOT crest_private.business_transfer_text(fee->'id',200) OR fee->>'normalizationRule' IS DISTINCT FROM 'exact_case_v1'
 OR jsonb_typeof(body->'feeEvidence') IS DISTINCT FROM 'object' OR NOT(body->'feeEvidence' ?& ARRAY['reference','sha256']) OR((body->'feeEvidence')-ARRAY['reference','sha256'])<>'{}'::jsonb OR NOT crest_private.business_transfer_text(body->'feeEvidence'->'reference',200)
 OR jsonb_typeof(body->'feeEvidence'->'sha256') IS DISTINCT FROM 'string' OR(body->'feeEvidence'->>'sha256')!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_ATTRIBUTION_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.fee.attribute',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.fee.attribute',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.fee.attribute' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 source:=crest_private.embedded_fee_line(business,(body->>'eventId')::uuid,(body->>'journalLineId')::uuid);
 IF source IS NULL OR NOT crest_private.fee_economic_account_matches(business,(body->>'eventId')::uuid,(fee->>'externalAccountId')::uuid,fee->>'providerNamespace') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_ATTRIBUTION_SOURCE_REQUIRED';END IF;
 SELECT(source->>'cents')::numeric-coalesce(sum(c.cents::numeric),0) INTO remaining FROM crest.fee_components c WHERE(c.business_id,c.journal_line_id)=(business,(body->>'journalLineId')::uuid);
 cents:=(body->>'cents')::bigint;
 IF remaining::text IS DISTINCT FROM body->>'expectedRemainingCents' OR cents>remaining THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='FEE_ATTRIBUTION_BALANCE_CONFLICT';END IF;
 INSERT INTO crest.fee_components(id,business_id,event_id,journal_line_id,cents,mode,provider_namespace,economic_account_id,id_namespace,external_id,normalization_rule,source_sha256,evidence_reference,evidence_sha256,reason,operation_id,created_by,expected_remaining_cents)
 VALUES((body->>'componentId')::uuid,business,(body->>'eventId')::uuid,(body->>'journalLineId')::uuid,cents,'embedded',fee->>'providerNamespace',(fee->>'externalAccountId')::uuid,fee->>'namespace',fee->>'id','exact_case_v1',source->>'sourceSha256',body->'feeEvidence'->>'reference',body->'feeEvidence'->>'sha256',body->>'reason',operation,actor,remaining::bigint) RETURNING * INTO component;
 receipt:=crest_private.fee_component_receipt(component);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'fee_components',component.id,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $attribute$;
REVOKE ALL ON FUNCTION crest_commands.attribute_fictional_embedded_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
