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

RESET ROLE;
-- HELD150. Explicit original-operation review; no new fee or money.
RESET ROLE;
-- Reviewed retirement claims the original operation UUID. It never removes or
-- changes a fee component, bank movement or posted event. No runtime grant here.
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY fee_attribution_retire_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.fee.attribute_retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY fee_attribution_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.fee.attribute_retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY fee_attribution_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.fee.attribute_retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.fee.attribute_retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY fee_attribution_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id AND o.id=audit_events.entity_id AND o.command_type='finance.fee.attribute_retire' AND o.state='pending'));
CREATE POLICY fee_attribution_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.fee.attribute_retire');
CREATE POLICY fee_attribution_retire_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.id=audit_events.entity_id AND o.command_type='finance.fee.attribute_retire'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.lookup_fictional_fee_attribution_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,component uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;l crest.fee_components;result jsonb;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR component IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_ATTRIBUTION_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN result:=jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 ELSIF saved.command_type='finance.fee.attribute_retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'componentId') IS DISTINCT FROM(original_epoch::text,component::text) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','retired','receipt',saved.result);END IF;
 ELSIF saved.command_type<>'finance.fee.attribute' OR saved.recovery_epoch<>original_epoch THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSE
  SELECT * INTO l FROM crest.fee_components WHERE(business_id,id,operation_id,created_by)=(business,component,operation,actor);
  IF l.id IS NULL OR saved.result IS DISTINCT FROM crest_private.fee_component_receipt(l) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','committed','receipt',saved.result);END IF;
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN result;
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_fee_attribution_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_fee_attribution_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,component uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid;event_id uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR component IS NULL OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FEE_ATTRIBUTION_ORIGINAL_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'componentId',component,'auditEventId',event_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.fee.attribute_retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.fee.attribute_retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_commands.lookup_fictional_fee_attribution_original($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_fee_attribution_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_fee_attribution_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved record;decision jsonb;
BEGIN
 SELECT o.id,o.business_id,o.operation_id,o.actor_id,o.command_type,o.schema_version,o.recovery_epoch,o.payload_hash,o.state,o.result_schema_version,o.result INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.fee.attribute_retire' THEN RETURN NULL;END IF;
 decision:=saved.result;
 IF saved.state<>'committed' OR saved.schema_version<>1 OR saved.result_schema_version<>1
 OR decision->>'originalEpoch' IS NULL OR decision->>'componentId' IS NULL OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'componentId',(decision->>'componentId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR EXISTS(SELECT FROM crest.fee_components l WHERE(l.business_id,l.operation_id)=(saved.business_id,saved.operation_id))
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id) AND a.id::text=decision->>'auditEventId' AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL
  AND char_length(a.reason)>=1 AND char_length(a.reason)<=1000 AND a.reason=btrim(a.reason) AND a.reason!~'[[:cntrl:]]'
  AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision)
  AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.fee.attribute_retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_ATTRIBUTION_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_fee_attribution_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_fee_attribution_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER fee_attribution_retire_operation_proof AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_fee_attribution_retirement();
CREATE CONSTRAINT TRIGGER fee_attribution_retire_audit_proof AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_fee_attribution_retirement();
RESET ROLE;

RESET ROLE;
-- HELD150. Typed standalone P20 fee source; all legacy checks preserved.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.fee_components DROP CONSTRAINT fee_components_mode_check;
ALTER TABLE crest.fee_components ADD CONSTRAINT fee_components_mode_check CHECK(mode IN('embedded','standalone'));
CREATE TABLE crest.money_account_fees (
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),
 actual_on date NOT NULL CHECK(actual_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 channel_version_id uuid NOT NULL,fee_mapping_id uuid NOT NULL,cents bigint NOT NULL CHECK(cents>0),
 debit_evidence_id uuid NOT NULL,fee_component_id uuid NOT NULL,
 debit_confirmation text NOT NULL CHECK(char_length(debit_confirmation)>=1 AND char_length(debit_confirmation)<=1000 AND debit_confirmation=btrim(debit_confirmation) AND debit_confirmation!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,debit_evidence_id),UNIQUE(business_id,fee_component_id),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,fee_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,debit_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,fee_component_id) REFERENCES crest.fee_components(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
ALTER TABLE crest.financial_events ADD COLUMN money_account_fee_id uuid;
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,money_account_fee_id);
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,money_account_fee_id) REFERENCES crest.money_account_fees(business_id,id);
ALTER TABLE crest.journal_lines ADD COLUMN money_account_fee_id uuid;
ALTER TABLE crest.journal_lines ADD FOREIGN KEY(business_id,money_account_fee_id) REFERENCES crest.money_account_fees(business_id,id);
ALTER TABLE crest.money_movements ADD COLUMN money_account_fee_id uuid;
ALTER TABLE crest.money_movements ADD FOREIGN KEY(business_id,money_account_fee_id) REFERENCES crest.money_account_fees(business_id,id);
DO $checks$ DECLARE expression text;digest text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF digest<>'34fd966eb81d3c5f311cba829b440f56f84309230ae5f9a6b2831e749965e233' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='MONEY_FEE_EVENT_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((money_account_fee_id IS NULL AND (%s)) OR(money_account_fee_id IS NOT NULL AND (template=''P20'' AND template_version=1 AND num_nonnulls(opening_transfer_settlement_id,business_transfer_leg_id,opening_cutover_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_id,payment_id,posted_expense_id,unapplication_id,fund_application_id,tip_realization_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id)=0) IS TRUE))',expression);
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'ac78d6f9e3de8a776f240defbddce7a3165fab7291028343e3fd708695c58b21' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='MONEY_FEE_JOURNAL_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((money_account_fee_id IS NULL AND (%s)) OR(money_account_fee_id IS NOT NULL AND (num_nonnulls(opening_transfer_settlement_id,business_transfer_leg_id,opening_component_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_settlement_component_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_item_id,allocation_event_id,unapplication_id,fund_lot_id,receivable_id,fund_application_id,tip_realization_id,tax_payable_movement_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,collection_failure_component_id)=0 AND ((purpose=''money_account_fee_money'' AND money_movement_id IS NOT NULL AND fixed_mapping_id IS NULL AND debit_cents=0 AND credit_cents>0) OR(purpose=''money_account_fee_expense'' AND money_movement_id IS NULL AND fixed_mapping_id IS NOT NULL AND debit_cents>0 AND credit_cents=0))) IS TRUE))',expression);
END $checks$;
ALTER TABLE crest.money_account_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.money_account_fees FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.money_account_fees FROM PUBLIC;
GRANT SELECT,INSERT ON crest.money_account_fees TO crest_finance_account_owner;
GRANT SELECT ON crest.money_account_fees TO crest_finance_integrity_owner;
CREATE POLICY money_fee_read ON crest.money_account_fees FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY money_fee_integrity_read ON crest.money_account_fees FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.money_account_fees FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.money_account_fees FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.money_account_fees FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['money_account_fees','fee_components','external_money_evidence','money_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY money_fee_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.money_account_fee.record'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY money_fee_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.money_account_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY money_fee_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.money_account_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY money_fee_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.money_account_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.money_account_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY money_fee_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.money_account_fee.record');
CREATE POLICY money_fee_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='money_account_fees');
CREATE POLICY money_fee_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='money_account_fees' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
RESET ROLE;

RESET ROLE;
-- HELD150. Independent P20 source, operation, money and journal proof.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.money_account_fee_source_sha(fee crest.money_account_fees,economic jsonb,evidence jsonb,reason text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET extra_float_digits=3 AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.money-account-fee-source.v1',to_jsonb($1),to_jsonb(v),to_jsonb(m),to_jsonb(x),$2,$3,$4)::text,'UTF8')),'hex')
 FROM crest.money_channel_versions v,crest.account_mapping_versions m,crest.external_money_evidence x
 WHERE(v.business_id,v.id)=(fee.business_id,fee.channel_version_id) AND(m.business_id,m.id)=(fee.business_id,fee.fee_mapping_id) AND(x.business_id,x.id)=(fee.business_id,fee.debit_evidence_id);
$sha$;
CREATE FUNCTION crest_private.money_account_fee_body(fee crest.money_account_fees) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $body$
 SELECT jsonb_build_object('feeId',fee.id,'componentId',c.id,'actualOn',fee.actual_on,'channelId',v.channel_id,'channelVersion',v.version::text,'cents',fee.cents::text,'economicFee',crest_private.fee_component_receipt(c)->'economicFee','debitEvidence',jsonb_build_object('namespace',x.id_namespace,'id',x.external_id,'rawReference',x.raw_reference,'confirmation',fee.debit_confirmation),'feeEvidence',jsonb_build_object('reference',c.evidence_reference,'sha256',c.evidence_sha256),'reason',c.reason)
 FROM crest.fee_components c,crest.money_channel_versions v,crest.external_money_evidence x
 WHERE(c.business_id,c.id)=(fee.business_id,fee.fee_component_id) AND(v.business_id,v.id)=(fee.business_id,fee.channel_version_id) AND(x.business_id,x.id)=(fee.business_id,fee.debit_evidence_id);
$body$;
CREATE FUNCTION crest_private.money_account_fee_receipt(fee crest.money_account_fees) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',fee.business_id,'feeId',fee.id,'componentId',c.id,'operationId',fee.operation_id,'eventId',e.id,'actualOn',fee.actual_on,'channelId',v.channel_id,'channelVersion',v.version::text,'cents',fee.cents::text,'sourceSha256',c.source_sha256,'economicFee',crest_private.fee_component_receipt(c)->'economicFee','feeEvidence',jsonb_build_object('reference',c.evidence_reference,'sha256',c.evidence_sha256),'reason',c.reason)
 FROM crest.fee_components c,crest.money_channel_versions v,crest.financial_events e
 WHERE(c.business_id,c.id)=(fee.business_id,fee.fee_component_id) AND(v.business_id,v.id)=(fee.business_id,fee.channel_version_id) AND(e.business_id,e.money_account_fee_id)=(fee.business_id,fee.id);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.money_account_fee_source_sha(crest.money_account_fees,jsonb,jsonb,text),crest_private.money_account_fee_body(crest.money_account_fees),crest_private.money_account_fee_receipt(crest.money_account_fees) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.money_account_fee_source_sha(crest.money_account_fees,jsonb,jsonb,text),crest_private.money_account_fee_receipt(crest.money_account_fees) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.has_unattributed_embedded_fees(business uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $coverage$
 SELECT EXISTS(SELECT FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(l.business_id,l.fixed_mapping_id)
 WHERE l.business_id=$1 AND e.template<>'P20' AND m.purpose='fee' AND l.debit_cents>0 AND l.credit_cents=0 AND l.debit_cents::numeric<>(SELECT coalesce(sum(c.cents::numeric),0) FROM crest.fee_components c WHERE(c.business_id,c.journal_line_id,c.mode)=(l.business_id,l.id,'embedded')));
$coverage$;
REVOKE ALL ON FUNCTION crest_private.has_unattributed_embedded_fees(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.has_unattributed_embedded_fees(uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_money_account_fee(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events;f crest.money_account_fees;c crest.fee_components;v crest.money_channel_versions;m crest.account_mapping_versions;x crest.external_money_evidence;g crest.atomic_finance_groups;o record;journal uuid;movement uuid;body jsonb;receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT f FROM crest.money_account_fees WHERE(business_id,id)=(business,e.money_account_fee_id);
 SELECT * INTO STRICT c FROM crest.fee_components WHERE(business_id,id)=(business,f.fee_component_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,f.channel_version_id);
 SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,f.fee_mapping_id);
 SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,f.debit_evidence_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 SELECT id,business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,state,result_schema_version,result INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,f.operation_id);
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 SELECT id INTO movement FROM crest.money_movements WHERE(business_id,event_id)=(business,event);
 body:=crest_private.money_account_fee_body(f);receipt:=crest_private.money_account_fee_receipt(f);
 IF(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P20',1,1,f.actual_on)
 OR e.posted_at<f.created_at OR f.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(c.mode,c.event_id,c.cents,c.operation_id,c.created_by) IS DISTINCT FROM('standalone',e.id,f.cents,f.operation_id,f.created_by)
 OR(c.provider_namespace,c.economic_account_id) IS DISTINCT FROM(v.provider_namespace,v.account_id)
 OR c.source_sha256 IS DISTINCT FROM crest_private.money_account_fee_source_sha(f,body->'economicFee',body->'feeEvidence',c.reason)
 OR(v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business')
 OR v.id IS DISTINCT FROM crest_private.direct_receipt_channel(business,v.channel_id,f.actual_on,e.time_zone)
 OR m.id IS DISTINCT FROM crest_private.business_transfer_mapping(business,'fee',f.actual_on) OR m.account_id=v.account_id
 OR(x.provider_namespace,x.external_account_id,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,'exact_case_v1',f.actual_on,-f.cents,'USD')
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(f.operation_id,f.created_by,o.recovery_epoch)
 OR o.command_type<>'finance.money_account_fee.record' OR o.actor_id<>f.created_by OR o.state<>'committed' OR o.result_schema_version<>1 OR o.result IS DISTINCT FROM receipt
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.money_account_fee.record',1,business,f.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR movement IS NULL OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1
 OR NOT EXISTS(SELECT FROM crest.money_movements mm WHERE(mm.business_id,mm.id,mm.event_id,mm.account_id,mm.evidence_id,mm.signed_cents,mm.money_account_fee_id)=(business,movement,event,v.account_id,x.id,-f.cents,f.id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,f.operation_id,f.created_by) AND a.entity_kind='money_account_fees' AND a.entity_id=f.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_SOURCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id)=(business,e.period_id) AND p.time_zone=e.time_zone AND f.actual_on BETWEEN p.starts_on AND p.through_on AND e.period_generation%2=0 AND e.period_generation=coalesce((SELECT max(k.generation) FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id)),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_PERIOD_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,money_account_fee_id) AS(
 SELECT v.account_id,'money_account_fee_money'::text,0::bigint,f.cents,NULL::uuid,movement,f.id
 UNION ALL SELECT m.account_id,'money_account_fee_expense',f.cents,0,m.id,NULL,f.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,money_account_fee_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.id,l.entry_id,l.account_id)=(business,c.journal_line_id,journal,m.account_id) AND l.purpose='money_account_fee_expense')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_JOURNAL_REQUIRED';END IF;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_money_account_fee(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_money_account_fee_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;BEGIN SELECT id INTO STRICT event FROM crest.financial_events WHERE(business_id,money_account_fee_id)=(NEW.business_id,NEW.id);PERFORM crest_private.verify_money_account_fee(NEW.business_id,event);RETURN NULL;END $row$;
CREATE FUNCTION crest_private.require_money_account_fee_row_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $owner$
DECLARE expected uuid;BEGIN
 IF TG_TABLE_NAME='money_movements' THEN SELECT money_account_fee_id INTO expected FROM crest.financial_events WHERE(business_id,id)=(NEW.business_id,NEW.event_id);
 ELSE SELECT e.money_account_fee_id INTO expected FROM crest.journal_entries j JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE(j.business_id,j.id)=(NEW.business_id,NEW.entry_id);END IF;
 IF NEW.money_account_fee_id IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_ROW_OWNER_REQUIRED';END IF;RETURN NEW;END $owner$;
REVOKE ALL ON FUNCTION crest_private.verify_money_account_fee_row(),crest_private.require_money_account_fee_row_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_money_account_fee_row(),crest_private.require_money_account_fee_row_owner() TO crest_schema_owner;
DO $dispatch$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'0bdf6eef30d1131d57f271167bd32d0dfa622b526f3d1a58fcd5a685132ebb2d' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='MONEY_ACCOUNT_FEE_DISPATCH_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,' -- BEGIN OPENING DISPATCH',E' IF saved.money_account_fee_id IS NOT NULL THEN\n  PERFORM crest_private.verify_money_account_fee(saved.business_id,saved.id);RETURN;\n END IF;\n -- BEGIN OPENING DISPATCH');
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER money_account_fee_source_posted AFTER INSERT ON crest.money_account_fees DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_money_account_fee_row();
CREATE TRIGGER money_account_fee_row_owner BEFORE INSERT ON crest.money_movements FOR EACH ROW EXECUTE FUNCTION crest_private.require_money_account_fee_row_owner();
CREATE TRIGGER money_account_fee_row_owner BEFORE INSERT ON crest.journal_lines FOR EACH ROW EXECUTE FUNCTION crest_private.require_money_account_fee_row_owner();
RESET ROLE;

RESET ROLE;
-- HELD150. Confirmed separately debited fees; candidate has no runtime grant.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_money_account_fee(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE auth jsonb;digest text;claimed uuid;saved crest_private.operations;key text;fee jsonb;cents bigint;on_date date;v crest.money_channel_versions;m crest.account_mapping_versions;f crest.money_account_fees;period record;evidence uuid;group_id uuid;event_id uuid;journal uuid;movement uuid;line uuid;source_sha text;receipt jsonb;
BEGIN
 IF body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>12000 OR operation IS NULL
 OR NOT(body ?& ARRAY['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason']) OR(body-ARRAY['feeId','componentId','actualOn','channelId','channelVersion','cents','economicFee','debitEvidence','feeEvidence','reason'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'reason',1000) OR NOT crest_private.business_transfer_identity_valid(body->'debitEvidence')
 OR jsonb_typeof(body->'actualOn') IS DISTINCT FROM 'string' OR(body->>'actualOn')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;
 FOREACH key IN ARRAY ARRAY['feeId','componentId','channelId'] LOOP IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;END LOOP;
 FOREACH key IN ARRAY ARRAY['cents','channelVersion'] LOOP IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[1-9][0-9]{0,18}$' OR(body->>key)::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;END LOOP;
 fee:=body->'economicFee';
 IF jsonb_typeof(fee) IS DISTINCT FROM 'object' OR NOT(fee ?& ARRAY['businessId','providerNamespace','externalAccountId','namespace','id','normalizationRule']) OR(fee-ARRAY['businessId','providerNamespace','externalAccountId','namespace','id','normalizationRule'])<>'{}'::jsonb
 OR fee->>'businessId' IS DISTINCT FROM business::text OR jsonb_typeof(fee->'providerNamespace') IS DISTINCT FROM 'string' OR(fee->>'providerNamespace')!~'^[a-z][a-z0-9_-]{0,63}$'
 OR jsonb_typeof(fee->'externalAccountId') IS DISTINCT FROM 'string' OR(fee->>'externalAccountId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR jsonb_typeof(fee->'namespace') IS DISTINCT FROM 'string' OR(fee->>'namespace')!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' OR NOT crest_private.business_transfer_text(fee->'id',200) OR fee->>'normalizationRule' IS DISTINCT FROM 'exact_case_v1'
 OR jsonb_typeof(body->'feeEvidence') IS DISTINCT FROM 'object' OR NOT(body->'feeEvidence' ?& ARRAY['reference','sha256']) OR((body->'feeEvidence')-ARRAY['reference','sha256'])<>'{}'::jsonb OR NOT crest_private.business_transfer_text(body->'feeEvidence'->'reference',200)
 OR jsonb_typeof(body->'feeEvidence'->'sha256') IS DISTINCT FROM 'string' OR(body->'feeEvidence'->>'sha256')!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.money_account_fee.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.money_account_fee.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.money_account_fee.record' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM c.id FROM crest_private.finance_controls c WHERE c.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 on_date:=(body->>'actualOn')::date;cents:=(body->>'cents')::bigint;
 IF on_date<DATE '1900-01-01' OR on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=business AND id=crest_private.direct_receipt_channel(business,(body->>'channelId')::uuid,on_date,auth->>'timezone');
 IF v.id IS NULL OR v.version IS DISTINCT FROM(body->>'channelVersion')::bigint OR v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business' OR(v.provider_namespace,v.account_id::text) IS DISTINCT FROM(fee->>'providerNamespace',fee->>'externalAccountId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_CHANNEL_REQUIRED';END IF;
 SELECT * INTO m FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'fee',on_date);
 IF m.id IS NULL OR m.account_id=v.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_MAPPING_REQUIRED';END IF;
 IF crest_private.has_unattributed_embedded_fees(business) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_EXISTING_IDENTITIES_REQUIRED';END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(business,v.provider_namespace,v.account_id,body->'debitEvidence'->>'namespace',body->'debitEvidence'->>'id',body->'debitEvidence'->>'rawReference','exact_case_v1',on_date,-cents,'USD') RETURNING id INTO evidence;
 INSERT INTO crest.money_account_fees(id,business_id,actual_on,channel_version_id,fee_mapping_id,cents,debit_evidence_id,fee_component_id,debit_confirmation,operation_id,created_by) VALUES((body->>'feeId')::uuid,business,on_date,v.id,m.id,cents,evidence,(body->>'componentId')::uuid,body->'debitEvidence'->>'confirmation',operation,actor) RETURNING * INTO f;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,money_account_fee_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(business,group_id,1,f.id,period.period_id,period.generation,on_date,auth->>'timezone','P20',1) RETURNING id INTO event_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents,money_account_fee_id) VALUES(business,event_id,v.account_id,evidence,-cents,f.id) RETURNING id INTO movement;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,money_account_fee_id) VALUES(business,journal,v.account_id,'money_account_fee_money',0,cents,movement,f.id);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_account_fee_id) VALUES(business,journal,m.account_id,'money_account_fee_expense',cents,0,m.id,f.id) RETURNING id INTO line;
 source_sha:=crest_private.money_account_fee_source_sha(f,fee,body->'feeEvidence',body->>'reason');
 INSERT INTO crest.fee_components(id,business_id,event_id,journal_line_id,cents,mode,provider_namespace,economic_account_id,id_namespace,external_id,normalization_rule,source_sha256,evidence_reference,evidence_sha256,reason,operation_id,created_by) VALUES(f.fee_component_id,business,event_id,line,cents,'standalone',v.provider_namespace,v.account_id,fee->>'namespace',fee->>'id','exact_case_v1',source_sha,body->'feeEvidence'->>'reference',body->'feeEvidence'->>'sha256',body->>'reason',operation,actor);
 receipt:=crest_private.money_account_fee_receipt(f);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'money_account_fees',f.id,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $record$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_money_account_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150. Standalone fee original-operation recovery and explicit retirement.
RESET ROLE;
-- Reviewed retirement claims the original operation UUID. It never removes or
-- changes a fee, bank movement or posted event. No runtime grant here.
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY money_account_fee_retire_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.money_account_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY money_account_fee_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.money_account_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY money_account_fee_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.money_account_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.money_account_fee.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY money_account_fee_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id AND o.id=audit_events.entity_id AND o.command_type='finance.money_account_fee.retire' AND o.state='pending'));
CREATE POLICY money_account_fee_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.money_account_fee.retire');
CREATE POLICY money_account_fee_retire_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.id=audit_events.entity_id AND o.command_type='finance.money_account_fee.retire'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.lookup_fictional_money_account_fee_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,fee uuid,component uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;l crest.money_account_fees;result jsonb;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR fee IS NULL OR component IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN result:=jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 ELSIF saved.command_type='finance.money_account_fee.retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'feeId',saved.result->>'componentId') IS DISTINCT FROM(original_epoch::text,fee::text,component::text) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','retired','receipt',saved.result);END IF;
 ELSIF saved.command_type<>'finance.money_account_fee.record' OR saved.recovery_epoch<>original_epoch THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSE
  SELECT * INTO l FROM crest.money_account_fees WHERE(business_id,id,fee_component_id,operation_id,created_by)=(business,fee,component,operation,actor);
  IF l.id IS NULL OR saved.result IS DISTINCT FROM crest_private.money_account_fee_receipt(l) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','committed','receipt',saved.result);END IF;
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN result;
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_money_account_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_money_account_fee_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,fee uuid,component uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid;event_id uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR fee IS NULL OR component IS NULL OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_ORIGINAL_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'feeId',fee,'componentId',component,'auditEventId',event_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.money_account_fee.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.money_account_fee.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_commands.lookup_fictional_money_account_fee_original($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_money_account_fee_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_money_account_fee_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved record;decision jsonb;
BEGIN
 SELECT o.id,o.business_id,o.operation_id,o.actor_id,o.command_type,o.schema_version,o.recovery_epoch,o.payload_hash,o.state,o.result_schema_version,o.result INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.money_account_fee.retire' THEN RETURN NULL;END IF;
 decision:=saved.result;
 IF saved.state<>'committed' OR saved.schema_version<>1 OR saved.result_schema_version<>1
 OR decision->>'originalEpoch' IS NULL OR decision->>'feeId' IS NULL OR decision->>'componentId' IS NULL OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'feeId',(decision->>'feeId')::uuid,'componentId',(decision->>'componentId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR EXISTS(SELECT FROM crest.money_account_fees l WHERE(l.business_id,l.operation_id)=(saved.business_id,saved.operation_id))
 OR EXISTS(SELECT FROM crest.fee_components c WHERE(c.business_id,c.operation_id)=(saved.business_id,saved.operation_id))
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id) AND a.id::text=decision->>'auditEventId' AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL
  AND char_length(a.reason)>=1 AND char_length(a.reason)<=1000 AND a.reason=btrim(a.reason) AND a.reason!~'[[:cntrl:]]'
  AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision)
  AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.money_account_fee.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_money_account_fee_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_money_account_fee_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER money_account_fee_retire_operation_proof AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_money_account_fee_retirement();
CREATE CONSTRAINT TRIGGER money_account_fee_retire_audit_proof AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_money_account_fee_retirement();
RESET ROLE;

RESET ROLE;
-- HELD150. Every NEW typed fee line must be attributed in the same transaction.
-- Historical rows are not rewritten; their explicit review remains a separate gate.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.require_posted_fee_identity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $gate$
DECLARE purpose text;event uuid;template text;claimed numeric;
BEGIN
 IF NEW.fixed_mapping_id IS NULL OR NEW.debit_cents<=0 OR NEW.credit_cents<>0 THEN RETURN NULL;END IF;
 SELECT m.purpose INTO purpose FROM crest.account_mapping_versions m WHERE(m.business_id,m.id)=(NEW.business_id,NEW.fixed_mapping_id);
 IF purpose IS DISTINCT FROM 'fee' THEN RETURN NULL;END IF;
 SELECT e.id,e.template INTO STRICT event,template FROM crest.journal_entries j JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE(j.business_id,j.id)=(NEW.business_id,NEW.entry_id);
 SELECT coalesce(sum(c.cents::numeric),0) INTO claimed FROM crest.fee_components c WHERE(c.business_id,c.event_id,c.journal_line_id,c.mode)=(NEW.business_id,event,NEW.id,CASE WHEN template='P20' THEN 'standalone' ELSE 'embedded' END);
 IF claimed<>NEW.debit_cents::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EMBEDDED_FEE_IDENTITY_REQUIRED';END IF;
 RETURN NULL;
END $gate$;
REVOKE ALL ON FUNCTION crest_private.require_posted_fee_identity() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.require_posted_fee_identity() TO crest_schema_owner;
CREATE FUNCTION crest_private.embedded_fee_sources(business uuid,event uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sources$
DECLARE lines jsonb;total bigint;
BEGIN
 IF NOT EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id)=(business,event) AND e.template<>'P20') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='EMBEDDED_FEE_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT count(*) INTO total FROM crest.journal_entries j JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id) JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(l.business_id,l.fixed_mapping_id) WHERE(j.business_id,j.event_id)=(business,event) AND m.purpose='fee' AND l.debit_cents>0;
 IF total>64 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='EMBEDDED_FEE_SOURCE_CAPACITY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(crest_private.embedded_fee_line(business,event,l.id) ORDER BY l.id),'[]'::jsonb) INTO lines FROM crest.journal_entries j JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id) JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(l.business_id,l.fixed_mapping_id) WHERE(j.business_id,j.event_id)=(business,event) AND m.purpose='fee' AND l.debit_cents>0;
 IF EXISTS(SELECT FROM jsonb_array_elements(lines) item WHERE item='null'::jsonb) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EMBEDDED_FEE_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'eventId',event,'lines',lines);
END $sources$;
REVOKE ALL ON FUNCTION crest_private.embedded_fee_sources(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.embedded_fee_sources(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER posted_fee_identity_required AFTER INSERT ON crest.journal_lines DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.require_posted_fee_identity();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_embedded_fee_sources(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,event uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF event IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='EMBEDDED_FEE_SOURCE_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.embedded_fee_sources(business,event);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_embedded_fee_sources(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150. Provider-retained P03 fee facts; original gross payment remains intact.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.external_money_evidence ADD COLUMN zero_net_receipt_payment_id uuid;
ALTER TABLE crest.external_money_evidence ADD UNIQUE(business_id,zero_net_receipt_payment_id);
ALTER TABLE crest.external_money_evidence ADD FOREIGN KEY(business_id,zero_net_receipt_payment_id) REFERENCES crest.payments(business_id,id);
CREATE TABLE crest.receipt_embedded_fees (
 business_id uuid NOT NULL,payment_id uuid PRIMARY KEY,cents bigint NOT NULL CHECK(cents>0),net_cents bigint NOT NULL CHECK(net_cents>=0),zero_net_evidence_id uuid,
 mapping_id uuid NOT NULL,base_schema_version integer NOT NULL CHECK(base_schema_version IN(1,2,3)),
 confirmation text NOT NULL CHECK(char_length(confirmation)>=1 AND char_length(confirmation)<=1000 AND confirmation=btrim(confirmation) AND confirmation!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,payment_id),UNIQUE(business_id,operation_id),UNIQUE(business_id,zero_net_evidence_id),
 CHECK(net_cents=0 OR zero_net_evidence_id IS NULL),
 FOREIGN KEY(business_id,zero_net_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,payment_id) REFERENCES crest.payments(business_id,id),
 FOREIGN KEY(business_id,mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
ALTER TABLE crest.receipt_embedded_fees ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.receipt_embedded_fees FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.receipt_embedded_fees FROM PUBLIC;
GRANT SELECT,INSERT ON crest.receipt_embedded_fees TO crest_finance_account_owner;
GRANT SELECT ON crest.receipt_embedded_fees TO crest_finance_integrity_owner;
CREATE POLICY receipt_fee_read ON crest.receipt_embedded_fees FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY receipt_fee_integrity_read ON crest.receipt_embedded_fees FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY receipt_fee_append ON crest.receipt_embedded_fees FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=receipt_embedded_fees.business_id AND o.operation_id=receipt_embedded_fees.operation_id AND o.actor_id=receipt_embedded_fees.created_by AND o.command_type='finance.receipt.record' AND o.state='pending'));
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.receipt_embedded_fees FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.receipt_embedded_fees FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.receipt_embedded_fees FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $checks$ DECLARE expression text;digest text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT expression,digest FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'e54b6e19efecc07d9d0e825552cf0437d23e8d3af729226b252cd23c59b5ea82' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_FEE_JOURNAL_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR(purpose=''receipt_fee'' AND debit_cents>0 AND credit_cents=0 AND fixed_mapping_id IS NOT NULL AND money_movement_id IS NULL AND num_nonnulls(money_account_fee_id,opening_transfer_settlement_id,business_transfer_leg_id,opening_component_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_settlement_component_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_item_id,allocation_event_id,unapplication_id,fund_lot_id,receivable_id,fund_application_id,tip_realization_id,tax_payable_movement_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,collection_failure_component_id)=0) IS TRUE)',expression);
END $checks$;
RESET ROLE;

RESET ROLE;
-- HELD150. Preserve the complete original receipt proof; adjust only net/fee facts.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $baseline$ BEGIN IF encode(sha256(convert_to(pg_get_functiondef('crest_private.verify_direct_receipt(uuid,uuid)'::regprocedure),'UTF8')),'hex')<>'7744d521b2d3e873441bab48a7cd0cbd70afda3fc586b9d80bbac0f8a0958cd5' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_FEE_POSTING_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE OR REPLACE FUNCTION crest_private.verify_direct_receipt_without_fee(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.money_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.payments WHERE business_id=requested_business AND id=e.payment_id;
 SELECT * INTO root FROM crest.funding_origins WHERE business_id=requested_business AND payment_id=p.id;
 SELECT * INTO movement FROM crest.money_movements WHERE business_id=requested_business AND event_id=e.id;
 SELECT * INTO channel FROM crest.money_channel_versions WHERE business_id=requested_business AND id=p.channel_version_id;
 IF movement.evidence_id IS NOT NULL THEN
  SELECT * INTO money FROM crest.external_money_evidence WHERE business_id=requested_business AND id=movement.evidence_id;
 END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=requested_business AND event_id=e.id AND entry_sequence=1;
 IF (e.template,e.event_sequence,e.effective_on) IS DISTINCT FROM ('P03'::text,1,p.actual_on)
  OR e.posted_at<p.created_at OR p.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
   JOIN crest.accounting_periods ap ON ap.business_id=e.business_id AND ap.id=e.period_id
   JOIN crest_private.audit_events a ON a.business_id=o.business_id AND a.operation_id=o.operation_id AND a.actor_id=o.actor_id
   WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=p.operation_id AND g.created_by=p.created_by
    AND g.recovery_epoch=o.recovery_epoch AND o.command_type='finance.receipt.record' AND o.state='committed'
    AND a.entity_kind='payments' AND a.entity_id=p.id AND a.entity_version=1 AND a.action='record'
    AND a.reason=p.confirmation AND a.delta->'after'=o.result AND o.result->>'paymentId'=p.id::text
    AND o.result->>'eventId'=e.id::text AND o.result->>'grossCents'=p.gross_cents::text
    AND e.time_zone=ap.time_zone AND p.actual_on>=ap.starts_on AND p.actual_on<=ap.through_on
    AND e.period_generation=coalesce((SELECT max(l.generation) FROM crest.accounting_period_locks l
     WHERE l.business_id=ap.business_id AND l.period_id=ap.id),0))
  OR root.id IS NULL OR (root.customer_id,root.cents) IS DISTINCT FROM (p.customer_id,p.gross_cents)
  OR movement.id IS NULL OR (movement.account_id,movement.signed_cents) IS DISTINCT FROM (p.account_id,p.gross_cents)
  OR channel.id IS NULL OR channel.account_id<>p.account_id
  OR channel.id IS DISTINCT FROM crest_private.direct_receipt_channel(requested_business,channel.channel_id,p.actual_on,e.time_zone)
  OR movement.evidence_id IS NOT NULL AND (money.provider_namespace,money.external_account_id,money.confirmed_on,money.signed_cents)
   IS DISTINCT FROM (channel.provider_namespace,p.account_id,p.actual_on,p.gross_cents)
  OR p.distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments earlier
   JOIN crest.money_channel_versions channel_before ON channel_before.business_id=earlier.business_id AND channel_before.id=earlier.channel_version_id
   JOIN crest.financial_events e_before ON e_before.business_id=earlier.business_id AND e_before.payment_id=earlier.id
   JOIN crest.atomic_finance_groups group_before ON group_before.business_id=e_before.business_id AND group_before.id=e_before.group_id
   JOIN crest.atomic_finance_groups current_group ON current_group.business_id=e.business_id AND current_group.id=e.group_id
   LEFT JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(earlier.business_id,earlier.id)
   WHERE earlier.business_id=p.business_id AND earlier.customer_id=p.customer_id AND earlier.gross_cents=p.gross_cents
    AND earlier.actual_on BETWEEN p.actual_on-1 AND p.actual_on+1 AND channel_before.kind=channel.kind
    AND group_before.commit_sequence<current_group.commit_sequence
    AND (movement.evidence_id IS NULL OR coalesce(movement_before.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
  OR journal IS NULL OR EXISTS(SELECT FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id AND j.entry_sequence<>1)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements t WHERE t.business_id=e.business_id AND t.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED'; END IF;

 SELECT * INTO held FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_event_id=e.id;
 SELECT * INTO tip_lot FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_tip_event_id=e.id;
 IF (e.tip_realization_id IS NULL)<>(tip_lot.id IS NULL) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  SELECT * INTO STRICT tip FROM crest.tip_realizations WHERE (business_id,id)=(e.business_id,e.tip_realization_id);
  SELECT * INTO basis FROM crest_private.fictional_tip_posting_basis(tip_lot,tip.jurisdiction,e.effective_on);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_BASIS_REQUIRED';END IF;
  charge:=crest_private.finance_tax_charge(tip.inclusive_cents,0,coalesce(basis.rate,0));
  IF (tip.fund_lot_id,tip.operation_id,tip.created_by,tip.reason) IS DISTINCT FROM (tip_lot.id,p.operation_id,p.created_by,p.confirmation)
   OR tip.created_at<e.posted_at
   OR (tip_lot.origin_id,tip_lot.customer_id,tip_lot.original_cents) IS DISTINCT FROM (root.id,p.customer_id,tip.inclusive_cents)
   OR tip_lot.mapping_id IS DISTINCT FROM crest_private.unapplication_funds_mapping(e.business_id,e.effective_on)
   OR (tip.tax_profile_id,tip.revenue_mapping_id,tip.revenue_account_id,tip.tax_mapping_id,tip.tax_account_id,tip.net_cents,tip.tax_cents)
    IS DISTINCT FROM (basis.profile_id,basis.revenue_mapping_id,basis.revenue_account_id,basis.tax_mapping_id,basis.tax_account_id,
     (charge->>'netCents')::bigint,(charge->>'taxCents')::bigint)
   OR NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.parent_partition_id,root.id,tip.first_cent,tip.last_cent))
   OR NOT EXISTS(SELECT FROM crest.fund_lot_range_consumptions x WHERE (x.business_id,x.fund_lot_id,x.tip_realization_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.id,tip.id,tip.first_cent,tip.last_cent))
   OR (tip.net_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.fixed_mapping_id,x.credit_cents)=(e.business_id,journal,'tip_revenue',tip.id,tip.revenue_account_id,tip.revenue_mapping_id,tip.net_cents)))
   OR (tip.tax_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.credit_cents)=(e.business_id,journal,'tip_tax',tip.id,tip.tax_account_id,tip.tax_cents)))
   OR EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id)=(e.business_id,journal,tip_lot.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';END IF;
 END IF;
 IF held.id IS NOT NULL AND ((held.origin_id,held.customer_id) IS DISTINCT FROM (root.id,p.customer_id)
  OR held.mapping_id IS DISTINCT FROM crest_private.unapplication_funds_mapping(e.business_id,e.effective_on)
  OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE (m.business_id,m.id,m.account_id)=(e.business_id,held.mapping_id,held.account_id))
  OR NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id,x.account_id,x.fixed_mapping_id,x.credit_cents)
   =(e.business_id,journal,held.id,held.account_id,held.mapping_id,held.original_cents) AND x.purpose='receipt_funds'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FUNDS_MAPPING_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)
  OR EXISTS(SELECT FROM (
    SELECT x.*,lag(x.last_cent::numeric,1,0::numeric) OVER(ORDER BY x.position) AS prior,
     row_number() OVER(ORDER BY x.position) AS ordinal
    FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id
   ) x LEFT JOIN crest.allocation_events a ON a.business_id=x.business_id AND a.partition_id=x.id
   LEFT JOIN crest.receivable_items r ON r.business_id=a.business_id AND r.id=a.receivable_id
   LEFT JOIN LATERAL crest_private.receivable_origin(r) i ON true
   LEFT JOIN crest.financial_events invoice_event ON invoice_event.business_id=r.business_id AND invoice_event.id=i.event_id
   LEFT JOIN crest.atomic_finance_groups original_group ON original_group.business_id=invoice_event.business_id
    AND original_group.id=invoice_event.group_id
   LEFT JOIN crest.atomic_finance_groups receipt_group ON receipt_group.business_id=e.business_id AND receipt_group.id=e.group_id
   LEFT JOIN crest.journal_lines line ON line.business_id=a.business_id AND line.allocation_event_id=a.id
   WHERE x.position<>x.ordinal OR x.first_cent::numeric<>x.prior+1 OR x.last_cent>root.cents
    OR CASE WHEN x.id=held.parent_partition_id THEN a.id IS NOT NULL OR x.last_cent<>root.cents
       OR held.original_cents<>x.last_cent-x.first_cent+1
      WHEN x.id=tip_lot.parent_partition_id THEN a.id IS NOT NULL
       OR x.last_cent<>root.cents-coalesce(held.original_cents,0)
      ELSE (a.event_id,a.cents,r.customer_id) IS DISTINCT FROM (e.id,x.last_cent-x.first_cent+1,p.customer_id)
    OR i.effective_on>p.actual_on OR original_group.id IS NULL OR receipt_group.id IS NULL
    OR original_group.commit_sequence>=receipt_group.commit_sequence
    OR (line.entry_id,line.account_id,line.receivable_id,line.credit_cents) IS DISTINCT FROM (journal,r.account_id,r.id,a.cents)
    OR NOT crest_private.receivable_has_nonnegative_history(r.business_id,r.id,r.original_cents) END)
  OR (SELECT max(x.last_cent) FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)<>root.cents
  OR EXISTS(SELECT FROM crest.allocation_events a JOIN crest.funding_partitions x
    ON x.business_id=a.business_id AND x.id=a.partition_id WHERE a.business_id=e.business_id AND a.event_id=e.id AND x.origin_id<>root.id)
  OR NOT EXISTS(SELECT FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal
    AND line.money_movement_id=movement.id AND line.account_id=movement.account_id AND line.debit_cents=movement.signed_cents)
  OR (SELECT count(*) FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal)
   <>1+(held.id IS NOT NULL)::int+coalesce((tip.net_cents>0)::int,0)+coalesce((tip.tax_cents>0)::int,0)+(SELECT count(*) FROM crest.allocation_events a WHERE a.business_id=e.business_id AND a.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
 SELECT o.result INTO STRICT operation_result FROM crest_private.operations o
 WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id AND o.actor_id=p.created_by;
 SELECT jsonb_agg(jsonb_build_object('id',a.id,'receivableId',a.receivable_id,
  'fundingPartitionId',x.id,'cents',a.cents::text) ORDER BY x.position) INTO expected_applications
 FROM crest.allocation_events a JOIN crest.funding_partitions x ON x.business_id=a.business_id AND x.id=a.partition_id
 WHERE a.business_id=e.business_id AND a.event_id=e.id;
 expected_receipt:=jsonb_build_object('schemaVersion',1,'businessId',p.business_id,'paymentId',p.id,'eventId',e.id,
  'customerId',p.customer_id,'channelVersionId',p.channel_version_id,'accountId',p.account_id,'actualOn',to_char(p.actual_on,'YYYY-MM-DD'),
  'grossCents',p.gross_cents::text,'fundingOriginId',root.id,'moneyMovementId',movement.id,'externalEvidenceId',movement.evidence_id,
  'applications',coalesce(expected_applications,'[]'::jsonb));
 IF held.id IS NOT NULL THEN
  IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id)=(e.business_id,held.parent_partition_id,root.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',2,'heldFunds',jsonb_build_object(
   'lotId',held.id,'fundingPartitionId',held.parent_partition_id,'mappingId',held.mapping_id,'cents',held.original_cents::text));
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',3,'heldFunds',expected_receipt->'heldFunds',
   'tip',crest_private.direct_receipt_tip_snapshot(tip,tip_lot));
 END IF;
 IF operation_result IS DISTINCT FROM expected_receipt THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';
 END IF;
END $function$;

CREATE OR REPLACE FUNCTION crest_private.verify_direct_receipt_with_fee(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.money_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;
 receipt_fee crest.receipt_embedded_fees;receipt_evidence uuid;net_money bigint;fee_account uuid;digest_fields jsonb;digest_apps jsonb;digest_tip jsonb;expected_digest text;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.payments WHERE business_id=requested_business AND id=e.payment_id;
 SELECT * INTO STRICT receipt_fee FROM crest.receipt_embedded_fees WHERE(business_id,payment_id)=(p.business_id,p.id);
 net_money:=receipt_fee.net_cents;
 SELECT account_id INTO fee_account FROM crest.account_mapping_versions WHERE(business_id,id)=(p.business_id,receipt_fee.mapping_id) AND purpose='fee' AND id=crest_private.business_transfer_mapping(p.business_id,'fee',p.actual_on);
 IF fee_account IS NULL OR fee_account=p.account_id OR receipt_fee.cents::numeric+net_money::numeric<>p.gross_cents::numeric OR(receipt_fee.operation_id,receipt_fee.created_by) IS DISTINCT FROM(p.operation_id,p.created_by) OR receipt_fee.created_at<p.created_at OR receipt_fee.created_at>e.posted_at THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
 SELECT * INTO root FROM crest.funding_origins WHERE business_id=requested_business AND payment_id=p.id;
 SELECT * INTO movement FROM crest.money_movements WHERE business_id=requested_business AND event_id=e.id;
 SELECT * INTO channel FROM crest.money_channel_versions WHERE business_id=requested_business AND id=p.channel_version_id;
 receipt_evidence:=coalesce(movement.evidence_id,receipt_fee.zero_net_evidence_id);
 IF receipt_evidence IS NOT NULL THEN
  SELECT * INTO money FROM crest.external_money_evidence WHERE business_id=requested_business AND id=receipt_evidence;
 END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=requested_business AND event_id=e.id AND entry_sequence=1;
 IF (e.template,e.event_sequence,e.effective_on) IS DISTINCT FROM ('P03'::text,1,p.actual_on)
  OR e.posted_at<p.created_at OR p.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
   JOIN crest.accounting_periods ap ON ap.business_id=e.business_id AND ap.id=e.period_id
   JOIN crest_private.audit_events a ON a.business_id=o.business_id AND a.operation_id=o.operation_id AND a.actor_id=o.actor_id
   WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=p.operation_id AND g.created_by=p.created_by
    AND g.recovery_epoch=o.recovery_epoch AND o.command_type='finance.receipt.record' AND o.state='committed'
    AND a.entity_kind='payments' AND a.entity_id=p.id AND a.entity_version=1 AND a.action='record'
    AND a.reason=p.confirmation AND a.delta->'after'=o.result AND o.result->>'paymentId'=p.id::text
    AND o.result->>'eventId'=e.id::text AND o.result->>'grossCents'=p.gross_cents::text
    AND e.time_zone=ap.time_zone AND p.actual_on>=ap.starts_on AND p.actual_on<=ap.through_on
    AND e.period_generation=coalesce((SELECT max(l.generation) FROM crest.accounting_period_locks l
     WHERE l.business_id=ap.business_id AND l.period_id=ap.id),0))
  OR root.id IS NULL OR (root.customer_id,root.cents) IS DISTINCT FROM (p.customer_id,p.gross_cents)
  OR(net_money>0 AND(movement.id IS NULL OR (movement.account_id,movement.signed_cents) IS DISTINCT FROM (p.account_id,net_money)))
  OR(net_money=0 AND EXISTS(SELECT FROM crest.money_movements z WHERE(z.business_id,z.event_id)=(p.business_id,e.id)))
  OR channel.id IS NULL OR channel.account_id<>p.account_id
  OR channel.id IS DISTINCT FROM crest_private.direct_receipt_channel(requested_business,channel.channel_id,p.actual_on,e.time_zone)
  OR receipt_evidence IS NOT NULL AND (money.provider_namespace,money.external_account_id,money.confirmed_on,money.signed_cents,money.zero_net_receipt_payment_id)
   IS DISTINCT FROM (channel.provider_namespace,p.account_id,p.actual_on,net_money,CASE WHEN net_money=0 THEN p.id ELSE NULL::uuid END)
  OR p.distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments earlier
   JOIN crest.money_channel_versions channel_before ON channel_before.business_id=earlier.business_id AND channel_before.id=earlier.channel_version_id
   JOIN crest.financial_events e_before ON e_before.business_id=earlier.business_id AND e_before.payment_id=earlier.id
   JOIN crest.atomic_finance_groups group_before ON group_before.business_id=e_before.business_id AND group_before.id=e_before.group_id
   JOIN crest.atomic_finance_groups current_group ON current_group.business_id=e.business_id AND current_group.id=e.group_id
   LEFT JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(earlier.business_id,earlier.id)
   WHERE earlier.business_id=p.business_id AND earlier.customer_id=p.customer_id AND earlier.gross_cents=p.gross_cents
    AND earlier.actual_on BETWEEN p.actual_on-1 AND p.actual_on+1 AND channel_before.kind=channel.kind
    AND group_before.commit_sequence<current_group.commit_sequence
    AND (receipt_evidence IS NULL OR coalesce(movement_before.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
  OR journal IS NULL OR EXISTS(SELECT FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id AND j.entry_sequence<>1)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements t WHERE t.business_id=e.business_id AND t.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED'; END IF;

 SELECT * INTO held FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_event_id=e.id;
 SELECT * INTO tip_lot FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_tip_event_id=e.id;
 IF (e.tip_realization_id IS NULL)<>(tip_lot.id IS NULL) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  SELECT * INTO STRICT tip FROM crest.tip_realizations WHERE (business_id,id)=(e.business_id,e.tip_realization_id);
  SELECT * INTO basis FROM crest_private.fictional_tip_posting_basis(tip_lot,tip.jurisdiction,e.effective_on);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_BASIS_REQUIRED';END IF;
  charge:=crest_private.finance_tax_charge(tip.inclusive_cents,0,coalesce(basis.rate,0));
  IF (tip.fund_lot_id,tip.operation_id,tip.created_by,tip.reason) IS DISTINCT FROM (tip_lot.id,p.operation_id,p.created_by,p.confirmation)
   OR tip.created_at<e.posted_at
   OR (tip_lot.origin_id,tip_lot.customer_id,tip_lot.original_cents) IS DISTINCT FROM (root.id,p.customer_id,tip.inclusive_cents)
   OR tip_lot.mapping_id IS DISTINCT FROM crest_private.unapplication_funds_mapping(e.business_id,e.effective_on)
   OR (tip.tax_profile_id,tip.revenue_mapping_id,tip.revenue_account_id,tip.tax_mapping_id,tip.tax_account_id,tip.net_cents,tip.tax_cents)
    IS DISTINCT FROM (basis.profile_id,basis.revenue_mapping_id,basis.revenue_account_id,basis.tax_mapping_id,basis.tax_account_id,
     (charge->>'netCents')::bigint,(charge->>'taxCents')::bigint)
   OR NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.parent_partition_id,root.id,tip.first_cent,tip.last_cent))
   OR NOT EXISTS(SELECT FROM crest.fund_lot_range_consumptions x WHERE (x.business_id,x.fund_lot_id,x.tip_realization_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.id,tip.id,tip.first_cent,tip.last_cent))
   OR (tip.net_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.fixed_mapping_id,x.credit_cents)=(e.business_id,journal,'tip_revenue',tip.id,tip.revenue_account_id,tip.revenue_mapping_id,tip.net_cents)))
   OR (tip.tax_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.credit_cents)=(e.business_id,journal,'tip_tax',tip.id,tip.tax_account_id,tip.tax_cents)))
   OR EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id)=(e.business_id,journal,tip_lot.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';END IF;
 END IF;
 IF held.id IS NOT NULL AND ((held.origin_id,held.customer_id) IS DISTINCT FROM (root.id,p.customer_id)
  OR held.mapping_id IS DISTINCT FROM crest_private.unapplication_funds_mapping(e.business_id,e.effective_on)
  OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE (m.business_id,m.id,m.account_id)=(e.business_id,held.mapping_id,held.account_id))
  OR NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id,x.account_id,x.fixed_mapping_id,x.credit_cents)
   =(e.business_id,journal,held.id,held.account_id,held.mapping_id,held.original_cents) AND x.purpose='receipt_funds'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FUNDS_MAPPING_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)
  OR EXISTS(SELECT FROM (
    SELECT x.*,lag(x.last_cent::numeric,1,0::numeric) OVER(ORDER BY x.position) AS prior,
     row_number() OVER(ORDER BY x.position) AS ordinal
    FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id
   ) x LEFT JOIN crest.allocation_events a ON a.business_id=x.business_id AND a.partition_id=x.id
   LEFT JOIN crest.receivable_items r ON r.business_id=a.business_id AND r.id=a.receivable_id
   LEFT JOIN LATERAL crest_private.receivable_origin(r) i ON true
   LEFT JOIN crest.financial_events invoice_event ON invoice_event.business_id=r.business_id AND invoice_event.id=i.event_id
   LEFT JOIN crest.atomic_finance_groups original_group ON original_group.business_id=invoice_event.business_id
    AND original_group.id=invoice_event.group_id
   LEFT JOIN crest.atomic_finance_groups receipt_group ON receipt_group.business_id=e.business_id AND receipt_group.id=e.group_id
   LEFT JOIN crest.journal_lines line ON line.business_id=a.business_id AND line.allocation_event_id=a.id
   WHERE x.position<>x.ordinal OR x.first_cent::numeric<>x.prior+1 OR x.last_cent>root.cents
    OR CASE WHEN x.id=held.parent_partition_id THEN a.id IS NOT NULL OR x.last_cent<>root.cents
       OR held.original_cents<>x.last_cent-x.first_cent+1
      WHEN x.id=tip_lot.parent_partition_id THEN a.id IS NOT NULL
       OR x.last_cent<>root.cents-coalesce(held.original_cents,0)
      ELSE (a.event_id,a.cents,r.customer_id) IS DISTINCT FROM (e.id,x.last_cent-x.first_cent+1,p.customer_id)
    OR i.effective_on>p.actual_on OR original_group.id IS NULL OR receipt_group.id IS NULL
    OR original_group.commit_sequence>=receipt_group.commit_sequence
    OR (line.entry_id,line.account_id,line.receivable_id,line.credit_cents) IS DISTINCT FROM (journal,r.account_id,r.id,a.cents)
    OR NOT crest_private.receivable_has_nonnegative_history(r.business_id,r.id,r.original_cents) END)
  OR (SELECT max(x.last_cent) FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)<>root.cents
  OR EXISTS(SELECT FROM crest.allocation_events a JOIN crest.funding_partitions x
    ON x.business_id=a.business_id AND x.id=a.partition_id WHERE a.business_id=e.business_id AND a.event_id=e.id AND x.origin_id<>root.id)
  OR(net_money>0 AND NOT EXISTS(SELECT FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal
    AND line.money_movement_id=movement.id AND line.account_id=movement.account_id AND line.debit_cents=movement.signed_cents))
  OR (SELECT count(*) FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal)
   <>1+(net_money>0)::int+(held.id IS NOT NULL)::int+coalesce((tip.net_cents>0)::int,0)+coalesce((tip.tax_cents>0)::int,0)+(SELECT count(*) FROM crest.allocation_events a WHERE a.business_id=e.business_id AND a.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
 SELECT o.result INTO STRICT operation_result FROM crest_private.operations o
 WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id AND o.actor_id=p.created_by;
 SELECT jsonb_agg(jsonb_build_object('id',a.id,'receivableId',a.receivable_id,
  'fundingPartitionId',x.id,'cents',a.cents::text) ORDER BY x.position) INTO expected_applications
 FROM crest.allocation_events a JOIN crest.funding_partitions x ON x.business_id=a.business_id AND x.id=a.partition_id
 WHERE a.business_id=e.business_id AND a.event_id=e.id;
 expected_receipt:=jsonb_build_object('schemaVersion',1,'businessId',p.business_id,'paymentId',p.id,'eventId',e.id,
  'customerId',p.customer_id,'channelVersionId',p.channel_version_id,'accountId',p.account_id,'actualOn',to_char(p.actual_on,'YYYY-MM-DD'),
  'grossCents',p.gross_cents::text,'fundingOriginId',root.id,'moneyMovementId',movement.id,'externalEvidenceId',receipt_evidence,
  'applications',coalesce(expected_applications,'[]'::jsonb));
 IF held.id IS NOT NULL THEN
  IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id)=(e.business_id,held.parent_partition_id,root.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',2,'heldFunds',jsonb_build_object(
   'lotId',held.id,'fundingPartitionId',held.parent_partition_id,'mappingId',held.mapping_id,'cents',held.original_cents::text));
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',3,'heldFunds',expected_receipt->'heldFunds',
   'tip',crest_private.direct_receipt_tip_snapshot(tip,tip_lot));
 END IF;
 IF receipt_fee.base_schema_version IS DISTINCT FROM(expected_receipt->>'schemaVersion')::integer
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.entry_id,l.account_id,l.fixed_mapping_id,l.debit_cents,l.credit_cents,l.purpose)=(p.business_id,journal,fee_account,receipt_fee.mapping_id,receipt_fee.cents,0,'receipt_fee') AND l.money_movement_id IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
 SELECT coalesce(jsonb_object_agg(a.receivable_id::text,a.cents::text),'{}'::jsonb) INTO digest_apps FROM crest.allocation_events a WHERE(a.business_id,a.event_id)=(p.business_id,e.id);
 digest_fields:=jsonb_build_array('finance.receipt.record',1,p.business_id,p.created_by,(SELECT recovery_epoch FROM crest_private.operations WHERE(business_id,operation_id)=(p.business_id,p.operation_id)),p.id,p.customer_id,channel.channel_id,channel.version,p.actual_on,p.gross_cents::text,p.confirmation,p.distinct_reason,CASE WHEN receipt_evidence IS NULL THEN NULL ELSE jsonb_build_object('namespace',money.id_namespace,'id',money.external_id,'rawReference',money.raw_reference) END,digest_apps);
 IF tip_lot.id IS NOT NULL THEN
 digest_tip:=jsonb_build_object('tipRealizationId',tip.id,'cents',tip.inclusive_cents::text,'jurisdiction',tip.jurisdiction,'taxProfileId',tip.tax_profile_id,'revenueMappingId',tip.revenue_mapping_id,'taxMappingId',tip.tax_mapping_id,'confirmation',tip.customer_intent_evidence);
 digest_fields:=jsonb_set(digest_fields,'{1}','3'::jsonb)||jsonb_build_array(tip_lot.mapping_id,digest_tip);
 ELSIF held.id IS NOT NULL THEN digest_fields:=jsonb_set(digest_fields,'{1}','2'::jsonb)||jsonb_build_array(held.mapping_id);END IF;
 expected_digest:=encode(sha256(convert_to(jsonb_build_array('crest.receipt-fee-request.v1',digest_fields,jsonb_build_object('cents',receipt_fee.cents::text,'netCents',receipt_fee.net_cents::text,'mappingId',receipt_fee.mapping_id,'confirmation',receipt_fee.confirmation))::text,'UTF8')),'hex');
 IF expected_digest IS DISTINCT FROM(SELECT payload_hash FROM crest_private.operations WHERE(business_id,operation_id,actor_id)=(p.business_id,p.operation_id,p.created_by)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_OPERATION_REQUIRED';END IF;
 expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',CASE WHEN net_money=0 THEN 5 ELSE 4 END,'embeddedFee',jsonb_build_object('baseSchemaVersion',receipt_fee.base_schema_version,'cents',receipt_fee.cents::text,'netCents',receipt_fee.net_cents::text,'mappingId',receipt_fee.mapping_id,'accountId',fee_account,'evidenceId',receipt_evidence,'confirmation',receipt_fee.confirmation));
 IF operation_result IS DISTINCT FROM expected_receipt THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';
 END IF;
END $function$;

REVOKE ALL ON FUNCTION crest_private.verify_direct_receipt_without_fee(uuid,uuid),crest_private.verify_direct_receipt_with_fee(uuid,uuid) FROM PUBLIC;
CREATE OR REPLACE FUNCTION crest_private.verify_direct_receipt(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN
 IF EXISTS(SELECT FROM crest.financial_events e JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id)=(e.business_id,e.payment_id) WHERE(e.business_id,e.id)=($1,$2)) THEN PERFORM crest_private.verify_direct_receipt_with_fee($1,$2);ELSE PERFORM crest_private.verify_direct_receipt_without_fee($1,$2);END IF;
END $dispatch$;
CREATE FUNCTION crest_private.verify_receipt_embedded_fee_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;BEGIN SELECT id INTO STRICT event FROM crest.financial_events WHERE(business_id,payment_id)=(NEW.business_id,NEW.payment_id);PERFORM crest_private.verify_direct_receipt(NEW.business_id,event);RETURN NULL;END $row$;
REVOKE ALL ON FUNCTION crest_private.verify_receipt_embedded_fee_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_receipt_embedded_fee_row() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER receipt_embedded_fee_posted AFTER INSERT ON crest.receipt_embedded_fees DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_receipt_embedded_fee_row();
RESET ROLE;

RESET ROLE;
-- HELD150. Exact149 receipt command with explicit net money and retained fee.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $baseline$ BEGIN IF encode(sha256(convert_to(pg_get_functiondef('crest_commands.record_direct_fictional_receipt_with_tip(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)'::regprocedure),'UTF8')),'hex')<>'d375889d0cf073645c5dc0f1891744ceca40a28f43fd77da603d859a5aa4912b' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_FEE_COMMAND_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE OR REPLACE FUNCTION crest_commands.record_direct_fictional_receipt_with_tip_and_fee(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, expected_epoch uuid, requested_operation uuid, requested_payment uuid, requested_customer uuid, requested_channel uuid, expected_channel_version bigint, actual_on date, gross_cents bigint, confirmation text, distinct_reason text, external_identity jsonb, applications jsonb, requested_funds_mapping uuid, requested_tip jsonb, requested_fee jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE
 auth jsonb; digest text; saved record; channel crest.money_channel_versions; period record; allocation record;
 receivable crest.receivable_items; group_id uuid; event_id uuid; journal_id uuid; origin_id uuid; partition_id uuid;
 application_id uuid; evidence_id uuid; movement_id uuid; claimed uuid; position integer:=0; used bigint:=0;
 outstanding numeric; allocated numeric; held_cents bigint; funds_account uuid; lot_id uuid;
 tip_cents bigint:=0; tip_id uuid; tip_lot crest.customer_fund_lots; saved_tip crest.tip_realizations; basis record; charge jsonb; digest_fields jsonb; receipt jsonb; output_applications jsonb:='[]'::jsonb;
 receipt_fee_cents bigint;receipt_net_cents bigint;receipt_fee_mapping crest.account_mapping_versions;receipt_base_version integer;
BEGIN
 IF requested_fee IS NULL OR jsonb_typeof(requested_fee)<>'object' OR NOT(requested_fee ?& ARRAY['cents','netCents','mappingId','confirmation']) OR(requested_fee-ARRAY['cents','netCents','mappingId','confirmation'])<>'{}'::jsonb
 OR jsonb_typeof(requested_fee->'cents') IS DISTINCT FROM 'string' OR(requested_fee->>'cents')!~'^[1-9][0-9]{0,18}$' OR(requested_fee->>'cents')::numeric>9223372036854775807
 OR jsonb_typeof(requested_fee->'netCents') IS DISTINCT FROM 'string' OR(requested_fee->>'netCents')!~'^(0|[1-9][0-9]{0,18})$' OR(requested_fee->>'netCents')::numeric>9223372036854775807
 OR jsonb_typeof(requested_fee->'mappingId') IS DISTINCT FROM 'string' OR(requested_fee->>'mappingId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR NOT crest_private.business_transfer_text(requested_fee->'confirmation',1000)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_FEE_INPUT_REQUIRED';END IF;
 receipt_fee_cents:=(requested_fee->>'cents')::bigint;receipt_net_cents:=(requested_fee->>'netCents')::bigint;
 IF gross_cents::numeric<>receipt_net_cents::numeric+receipt_fee_cents::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_AMOUNT_REQUIRED';END IF;
 IF requested_operation IS NULL OR requested_payment IS NULL OR requested_customer IS NULL OR requested_channel IS NULL
  OR expected_channel_version IS NULL OR expected_channel_version<1
  OR actual_on IS NULL OR actual_on<DATE '0001-01-01' OR actual_on>DATE '9999-12-31'
  OR gross_cents IS NULL OR gross_cents<=0 OR confirmation IS NULL OR char_length(confirmation) NOT BETWEEN 1 AND 1000
  OR confirmation<>btrim(confirmation) OR confirmation~'[[:cntrl:]]'
  OR (distinct_reason IS NOT NULL AND (char_length(distinct_reason) NOT BETWEEN 1 AND 1000
    OR distinct_reason<>btrim(distinct_reason) OR distinct_reason~'[[:cntrl:]]'))
  OR jsonb_typeof(applications) IS DISTINCT FROM 'object' OR octet_length(applications::text)>20000
  OR (external_identity IS NOT NULL AND (jsonb_typeof(external_identity) IS DISTINCT FROM 'object'
    OR NOT external_identity?&ARRAY['namespace','id','rawReference']
    OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
    OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string'
    OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string'
    OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string'
    OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
    OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200
    OR external_identity->>'id'<>btrim(external_identity->>'id') OR external_identity->>'id'~'[[:cntrl:]]'
    OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000)) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_INPUT_REQUIRED';
 END IF;
 IF (SELECT count(*) FROM jsonb_each(applications)) NOT BETWEEN 0 AND 180
  OR EXISTS(SELECT FROM jsonb_each(applications) a
   WHERE a.key!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    OR jsonb_typeof(a.value) IS DISTINCT FROM 'string' OR a.value#>>'{}'!~'^[1-9][0-9]{0,18}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_INPUT_REQUIRED';END IF;
 IF requested_tip IS NOT NULL THEN
  IF jsonb_typeof(requested_tip) IS DISTINCT FROM 'object' OR octet_length(requested_tip::text)>8192 THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_TIP_INPUT_REQUIRED';END IF;
  IF NOT requested_tip?&ARRAY['tipRealizationId','cents','jurisdiction','taxProfileId','revenueMappingId','taxMappingId','confirmation']
   OR requested_tip-ARRAY['tipRealizationId','cents','jurisdiction','taxProfileId','revenueMappingId','taxMappingId','confirmation']<>'{}'::jsonb
   OR EXISTS(SELECT FROM unnest(ARRAY['tipRealizationId','taxProfileId','revenueMappingId','taxMappingId']) f(name)
    WHERE NOT (f.name='taxMappingId' AND requested_tip->f.name='null'::jsonb)
     AND (jsonb_typeof(requested_tip->f.name) IS DISTINCT FROM 'string'
      OR requested_tip->>f.name!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))
   OR jsonb_typeof(requested_tip->'cents') IS DISTINCT FROM 'string' OR requested_tip->>'cents'!~'^[1-9][0-9]{0,18}$'
   OR jsonb_typeof(requested_tip->'jurisdiction') IS DISTINCT FROM 'string'
   OR char_length(requested_tip->>'jurisdiction') NOT BETWEEN 1 AND 200
   OR requested_tip->>'jurisdiction'<>btrim(requested_tip->>'jurisdiction') OR requested_tip->>'jurisdiction'~'[[:cntrl:]]'
   OR jsonb_typeof(requested_tip->'confirmation') IS DISTINCT FROM 'string'
   OR char_length(requested_tip->>'confirmation') NOT BETWEEN 1 AND 1000
   OR requested_tip->>'confirmation'<>btrim(requested_tip->>'confirmation') OR requested_tip->>'confirmation'~'[[:cntrl:]]'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='DIRECT_RECEIPT_TIP_INPUT_REQUIRED';END IF;
  IF (requested_tip->>'cents')::numeric>gross_cents THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_AMOUNT_REQUIRED';END IF;
  tip_cents:=(requested_tip->>'cents')::bigint;
  tip_id:=(requested_tip->>'tipRealizationId')::uuid;
 END IF;
 SELECT coalesce(sum((a.value#>>'{}')::numeric),0) INTO allocated FROM jsonb_each(applications) a;
 IF allocated+tip_cents>gross_cents OR (allocated<gross_cents OR tip_cents>0)<>(requested_funds_mapping IS NOT NULL)
  OR (SELECT count(*) FROM jsonb_each(applications))+(tip_cents>0)::int+(allocated+tip_cents<gross_cents)::int>180
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FULL_ALLOCATION_REQUIRED';END IF;
 held_cents:=gross_cents-allocated-tip_cents;

 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest_fields:=jsonb_build_array('finance.receipt.record',1,requested_business,expected_actor,
  expected_epoch,requested_payment,requested_customer,requested_channel,expected_channel_version,actual_on,gross_cents::text,
  confirmation,distinct_reason,external_identity,applications);
 IF requested_tip IS NOT NULL THEN
  digest_fields:=jsonb_set(digest_fields,'{1}','3'::jsonb)||jsonb_build_array(requested_funds_mapping,requested_tip);
 ELSIF requested_funds_mapping IS NOT NULL THEN
  digest_fields:=jsonb_set(digest_fields,'{1}','2'::jsonb)||jsonb_build_array(requested_funds_mapping);
 END IF;
 digest_fields:=jsonb_build_array('crest.receipt-fee-request.v1',digest_fields,requested_fee);
 digest:=encode(sha256(convert_to(digest_fields::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.receipt.record',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.recovery_epoch,o.result INTO saved FROM crest_private.operations o
  WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor
   AND o.command_type='finance.receipt.record' AND o.state='committed';
  IF NOT FOUND OR (saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM (digest,expected_epoch) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF actual_on>(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DATE_REQUIRED';
 END IF;
 SELECT * INTO channel FROM crest.money_channel_versions v WHERE v.business_id=requested_business
  AND v.id=crest_private.direct_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF NOT FOUND OR channel.version<>expected_channel_version THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_VERIFIED_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 IF channel.kind NOT IN('bank','wallet') OR channel.ownership_scope<>'dedicated_business' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_CHANNEL_REQUIRED';END IF;
 SELECT * INTO receipt_fee_mapping FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.business_transfer_mapping(requested_business,'fee',actual_on);
 IF receipt_fee_mapping.id IS NULL OR receipt_fee_mapping.id IS DISTINCT FROM(requested_fee->>'mappingId')::uuid OR receipt_fee_mapping.account_id=channel.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_MAPPING_REQUIRED';END IF;
 IF requested_funds_mapping IS NOT NULL THEN
  SELECT m.account_id INTO funds_account FROM crest.account_mapping_versions m
  WHERE (m.business_id,m.id)=(requested_business,requested_funds_mapping)
    AND m.id=crest_private.unapplication_funds_mapping(requested_business,actual_on);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FUNDS_MAPPING_REQUIRED';END IF;
 END IF;

 IF requested_tip IS NOT NULL THEN
  SELECT * INTO basis FROM crest_private.fictional_tip_posting_basis(requested_business,funds_account,requested_funds_mapping,
   requested_tip->>'jurisdiction',actual_on);
  IF NOT FOUND OR (basis.profile_id,basis.revenue_mapping_id,basis.tax_mapping_id) IS DISTINCT FROM (
   (requested_tip->>'taxProfileId')::uuid,(requested_tip->>'revenueMappingId')::uuid,(requested_tip->>'taxMappingId')::uuid)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_BASIS_REQUIRED';END IF;
  IF EXISTS(SELECT FROM crest.tip_realizations t WHERE t.business_id=requested_business AND t.id=tip_id) THEN
   RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='TIP_REALIZATION_ALREADY_RECORDED';END IF;
  charge:=crest_private.finance_tax_charge(tip_cents,0,coalesce(basis.rate,0));
 END IF;

 IF EXISTS(SELECT FROM crest.payments p WHERE p.business_id=requested_business AND p.id=requested_payment) THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='DIRECT_RECEIPT_ALREADY_RECORDED';
 END IF;
 IF external_identity IS NOT NULL AND EXISTS(SELECT FROM crest.external_money_evidence ev
  WHERE ev.business_id=requested_business AND ev.provider_namespace=channel.provider_namespace
   AND ev.external_account_id=channel.account_id AND ev.id_namespace=external_identity->>'namespace'
   AND ev.external_id=external_identity->>'id') THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='DIRECT_RECEIPT_EXTERNAL_ID_ALREADY_RECORDED';
 END IF;
 -- An ID on only one side cannot establish that two similar payments differ.
 IF distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments p
   JOIN crest.money_channel_versions v ON v.business_id=p.business_id AND v.id=p.channel_version_id
   JOIN crest.financial_events e ON e.business_id=p.business_id AND e.payment_id=p.id
   LEFT JOIN crest.money_movements m ON m.business_id=e.business_id AND m.event_id=e.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(p.business_id,p.id)
   WHERE p.business_id=requested_business AND p.customer_id=requested_customer
    AND p.gross_cents=record_direct_fictional_receipt_with_tip_and_fee.gross_cents
    AND p.actual_on BETWEEN record_direct_fictional_receipt_with_tip_and_fee.actual_on-1 AND record_direct_fictional_receipt_with_tip_and_fee.actual_on+1
    AND v.kind=channel.kind AND (external_identity IS NULL OR coalesce(m.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DUPLICATE_REVIEW_REQUIRED';END IF;

 FOR allocation IN SELECT a.key::uuid AS receivable_id,(a.value#>>'{}')::bigint AS cents FROM jsonb_each(applications) a ORDER BY a.key LOOP
  SELECT r.* INTO receivable FROM crest.receivable_items r CROSS JOIN LATERAL crest_private.receivable_origin(r) i
   WHERE r.business_id=requested_business AND r.id=allocation.receivable_id AND r.customer_id=requested_customer
    AND i.effective_on<=record_direct_fictional_receipt_with_tip_and_fee.actual_on;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_RECEIVABLE_REQUIRED';END IF;
  SELECT min(remaining) INTO outstanding FROM (
   SELECT receivable.original_cents+coalesce(sum(d.signed_cents)
    FILTER(WHERE d.effective_on<=record_direct_fictional_receipt_with_tip_and_fee.actual_on),0) AS remaining
   FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   UNION ALL
   SELECT receivable.original_cents+dated.running FROM (
    SELECT d.effective_on,sum(d.signed_cents) OVER(ORDER BY d.effective_on,d.commit_sequence,d.event_sequence) AS running
    FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   ) dated WHERE dated.effective_on>record_direct_fictional_receipt_with_tip_and_fee.actual_on
  ) capacity;
  IF allocation.cents>outstanding THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_ALLOCATION_EXCEEDS_BALANCE';
  END IF;
 END LOOP;

 INSERT INTO crest.payments(id,business_id,customer_id,channel_version_id,account_id,actual_on,gross_cents,confirmation,distinct_reason,operation_id,created_by)
 VALUES(requested_payment,requested_business,requested_customer,channel.id,channel.account_id,actual_on,gross_cents,
  confirmation,distinct_reason,requested_operation,expected_actor);
 IF external_identity IS NOT NULL THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,
   normalization_rule,confirmed_on,signed_cents,currency,zero_net_receipt_payment_id)
  VALUES(requested_business,channel.provider_namespace,channel.account_id,external_identity->>'namespace',external_identity->>'id',
   external_identity->>'rawReference','exact_case_v1',actual_on,receipt_net_cents,'USD',CASE WHEN receipt_net_cents=0 THEN requested_payment ELSE NULL END) RETURNING id INTO evidence_id;
 END IF;
 INSERT INTO crest.receipt_embedded_fees(business_id,payment_id,cents,net_cents,zero_net_evidence_id,mapping_id,base_schema_version,confirmation,operation_id,created_by)
 VALUES(requested_business,requested_payment,receipt_fee_cents,receipt_net_cents,CASE WHEN receipt_net_cents=0 THEN evidence_id ELSE NULL END,receipt_fee_mapping.id,CASE WHEN tip_cents>0 THEN 3 WHEN held_cents>0 THEN 2 ELSE 1 END,requested_fee->>'confirmation',requested_operation,expected_actor);
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
 FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,payment_id,tip_realization_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,requested_payment,tip_id,period.period_id,period.generation,actual_on,auth->>'timezone','P03',1)
 RETURNING id INTO event_id;
 IF receipt_net_cents>0 THEN
 INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents)
 VALUES(requested_business,event_id,channel.account_id,evidence_id,receipt_net_cents) RETURNING id INTO movement_id;
 END IF;
 INSERT INTO crest.funding_origins(business_id,payment_id,customer_id,cents,currency)
 VALUES(requested_business,requested_payment,requested_customer,gross_cents,'USD') RETURNING id INTO origin_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 IF receipt_net_cents>0 THEN
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,money_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,'receipt_money',receipt_net_cents,0);
 END IF;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,receipt_fee_mapping.account_id,receipt_fee_mapping.id,'receipt_fee',receipt_fee_cents,0);
 FOR allocation IN SELECT a.key::uuid AS receivable_id,(a.value#>>'{}')::bigint AS cents FROM jsonb_each(applications) a ORDER BY a.key LOOP
  position:=position+1;
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
  VALUES(requested_business,origin_id,position,used+1,used+allocation.cents) RETURNING id INTO partition_id;
  used:=used+allocation.cents;
  INSERT INTO crest.allocation_events(business_id,event_id,partition_id,receivable_id,cents)
  VALUES(requested_business,event_id,partition_id,allocation.receivable_id,allocation.cents) RETURNING id INTO application_id;
  INSERT INTO crest.journal_lines(business_id,entry_id,receivable_id,account_id,allocation_event_id,purpose,debit_cents,credit_cents)
  SELECT requested_business,journal_id,r.id,r.account_id,application_id,'receipt_ar',0,allocation.cents
  FROM crest.receivable_items r WHERE r.business_id=requested_business AND r.id=allocation.receivable_id;
  output_applications:=output_applications||jsonb_build_object('id',application_id,'receivableId',allocation.receivable_id,
   'fundingPartitionId',partition_id,'cents',allocation.cents::text);
 END LOOP;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'paymentId',requested_payment,'eventId',event_id,
  'customerId',requested_customer,'channelVersionId',channel.id,'accountId',channel.account_id,'actualOn',to_char(actual_on,'YYYY-MM-DD'),
  'grossCents',gross_cents::text,'fundingOriginId',origin_id,'moneyMovementId',movement_id,'externalEvidenceId',evidence_id,
  'applications',output_applications);
 IF tip_cents>0 THEN
  position:=position+1;
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
  VALUES(requested_business,origin_id,position,used+1,used+tip_cents) RETURNING id INTO partition_id;
  INSERT INTO crest.customer_fund_lots(business_id,receipt_tip_event_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents)
  VALUES(requested_business,event_id,origin_id,partition_id,requested_customer,funds_account,requested_funds_mapping,tip_cents)
  RETURNING * INTO tip_lot;
  INSERT INTO crest.tip_realizations(id,business_id,fund_lot_id,first_cent,last_cent,net_cents,tax_cents,jurisdiction,tax_profile_id,
   revenue_mapping_id,revenue_account_id,tax_mapping_id,tax_account_id,customer_intent_evidence,reason,operation_id,created_by)
  VALUES(tip_id,requested_business,tip_lot.id,used+1,used+tip_cents,(charge->>'netCents')::bigint,(charge->>'taxCents')::bigint,
   requested_tip->>'jurisdiction',basis.profile_id,basis.revenue_mapping_id,basis.revenue_account_id,basis.tax_mapping_id,basis.tax_account_id,
   requested_tip->>'confirmation',confirmation,requested_operation,expected_actor) RETURNING * INTO saved_tip;
  used:=used+tip_cents;
  IF saved_tip.net_cents>0 THEN
   INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,tip_realization_id,purpose,debit_cents,credit_cents)
   VALUES(requested_business,journal_id,saved_tip.revenue_account_id,saved_tip.revenue_mapping_id,tip_id,'tip_revenue',0,saved_tip.net_cents);
  END IF;
  IF saved_tip.tax_cents>0 THEN
   INSERT INTO crest.journal_lines(business_id,entry_id,account_id,tip_realization_id,purpose,debit_cents,credit_cents)
   VALUES(requested_business,journal_id,saved_tip.tax_account_id,tip_id,'tip_tax',0,saved_tip.tax_cents);
  END IF;
 END IF;
 IF held_cents>0 THEN
  INSERT INTO crest.funding_partitions(business_id,origin_id,position,first_cent,last_cent)
  VALUES(requested_business,origin_id,position+1,used+1,gross_cents) RETURNING id INTO partition_id;
  INSERT INTO crest.customer_fund_lots(business_id,receipt_event_id,origin_id,parent_partition_id,customer_id,account_id,mapping_id,original_cents)
  VALUES(requested_business,event_id,origin_id,partition_id,requested_customer,funds_account,requested_funds_mapping,held_cents) RETURNING id INTO lot_id;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,fund_lot_id,purpose,debit_cents,credit_cents)
  VALUES(requested_business,journal_id,funds_account,requested_funds_mapping,lot_id,'receipt_funds',0,held_cents);
  receipt:=receipt||jsonb_build_object('schemaVersion',2,'heldFunds',jsonb_build_object(
   'lotId',lot_id,'fundingPartitionId',partition_id,'mappingId',requested_funds_mapping,'cents',held_cents::text));
 END IF;
 IF tip_cents>0 THEN
  receipt:=receipt||jsonb_build_object('schemaVersion',3,'heldFunds',receipt->'heldFunds',
    'tip',crest_private.direct_receipt_tip_snapshot(saved_tip,tip_lot));
 END IF;
 receipt_base_version:=(receipt->>'schemaVersion')::integer;
 receipt:=receipt||jsonb_build_object('schemaVersion',CASE WHEN receipt_net_cents=0 THEN 5 ELSE 4 END,'embeddedFee',jsonb_build_object('baseSchemaVersion',receipt_base_version,'cents',receipt_fee_cents::text,'netCents',receipt_net_cents::text,'mappingId',receipt_fee_mapping.id,'accountId',receipt_fee_mapping.account_id,'evidenceId',evidence_id,'confirmation',requested_fee->>'confirmation'));
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'payments',requested_payment,1,'record',confirmation,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $function$;

REVOKE ALL ON FUNCTION crest_commands.record_direct_fictional_receipt_with_tip_and_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150. A zero-net provider envelope is typed evidence, never a money movement.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN IF(SELECT pg_get_expr(conbin,conrelid) FROM pg_constraint WHERE conrelid='crest.external_money_evidence'::regclass AND conname='external_money_evidence_signed_cents_check') IS DISTINCT FROM '(signed_cents <> 0)' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_ZERO_EVIDENCE_BASELINE_REQUIRED';END IF;END $baseline$;
ALTER TABLE crest.external_money_evidence DROP CONSTRAINT external_money_evidence_signed_cents_check;
ALTER TABLE crest.external_money_evidence ADD CONSTRAINT external_money_evidence_signed_cents_check CHECK((signed_cents<>0 AND zero_net_receipt_payment_id IS NULL) OR(signed_cents=0 AND zero_net_receipt_payment_id IS NOT NULL));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_zero_net_receipt_evidence() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $zero$
DECLARE event uuid;
BEGIN
 IF NEW.signed_cents<>0 THEN RETURN NULL;END IF;
 SELECT e.id INTO event FROM crest.receipt_embedded_fees f JOIN crest.payments p ON(p.business_id,p.id)=(f.business_id,f.payment_id) JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(p.business_id,p.id) JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(p.business_id,p.channel_version_id)
 WHERE(f.business_id,f.zero_net_evidence_id,f.net_cents)=(NEW.business_id,NEW.id,0) AND p.gross_cents=f.cents AND e.template='P03'
 AND(p.id,v.provider_namespace,v.account_id,p.actual_on)=(NEW.zero_net_receipt_payment_id,NEW.provider_namespace,NEW.external_account_id,NEW.confirmed_on)
 AND NOT EXISTS(SELECT FROM crest.money_movements m WHERE(m.business_id,m.event_id)=(p.business_id,e.id));
 IF event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RECEIPT_ZERO_EVIDENCE_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_direct_receipt_with_fee(NEW.business_id,event);RETURN NULL;
END $zero$;
REVOKE ALL ON FUNCTION crest_private.verify_zero_net_receipt_evidence() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_zero_net_receipt_evidence() TO crest_schema_owner;
DO $dispatch$ DECLARE definition text;body text;BEGIN
 SELECT pg_get_functiondef(p.oid),p.prosrc INTO definition,body FROM pg_proc p WHERE p.oid='crest_private.verify_direct_receipt_rows()'::regprocedure;
 IF encode(sha256(convert_to(body,'UTF8')),'hex')<>'84c15a3f091afbd74d4bfa052dbed79129ea58d1f4deb499a0d2fe0db5056b88' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_ZERO_ROW_DISPATCH_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,' -- BEGIN OPENING DISPATCH',E' IF TG_TABLE_NAME=''external_money_evidence'' THEN\n  IF NEW.zero_net_receipt_payment_id IS NOT NULL THEN\n   SELECT e.id INTO source_event FROM crest.receipt_embedded_fees f JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(f.business_id,f.payment_id) WHERE(f.business_id,f.payment_id,f.zero_net_evidence_id,f.net_cents)=(NEW.business_id,NEW.zero_net_receipt_payment_id,NEW.id,0);\n   IF source_event IS NULL THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''RECEIPT_ZERO_EVIDENCE_SOURCE_REQUIRED'';END IF;\n   PERFORM crest_private.verify_finance_event_posting(NEW.business_id,source_event);RETURN NULL;\n  END IF;\n END IF;\n -- BEGIN OPENING DISPATCH');
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER zero_net_receipt_evidence_source AFTER INSERT ON crest.external_money_evidence DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_zero_net_receipt_evidence();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $normal$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_commands.record_direct_fictional_receipt_with_tip(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)'::regprocedure) INTO definition;
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'d375889d0cf073645c5dc0f1891744ceca40a28f43fd77da603d859a5aa4912b' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_ZERO_DUPLICATE_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,'JOIN crest.money_movements m ON m.business_id=e.business_id AND m.event_id=e.id',E'LEFT JOIN crest.money_movements m ON m.business_id=e.business_id AND m.event_id=e.id\n   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(p.business_id,p.id)');
 definition:=replace(definition,'(external_identity IS NULL OR m.evidence_id IS NULL)','(external_identity IS NULL OR coalesce(m.evidence_id,fee_before.zero_net_evidence_id) IS NULL)');
 EXECUTE definition;
END $normal$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- Held150 complete fee source vocabulary; not compatibility/adoption.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v10()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name='crest.financial_events' THEN fields||ARRAY['money_account_fee_id'] WHEN source_name='crest.journal_lines' THEN fields||ARRAY['money_account_fee_id'] WHEN source_name='crest.money_movements' THEN fields||ARRAY['money_account_fee_id'] WHEN source_name='crest.external_money_evidence' THEN fields||ARRAY['zero_net_receipt_payment_id'] ELSE fields END,business_column
 FROM crest_private.business_source_dictionary_v9()
 UNION ALL SELECT 'crest.fee_components',ARRAY['id','business_id','event_id','journal_line_id','cents','mode','provider_namespace','economic_account_id','id_namespace','external_id','normalization_rule','source_sha256','evidence_reference','evidence_sha256','reason','operation_id','created_by','created_at','expected_remaining_cents'],'business_id'
 UNION ALL SELECT 'crest.money_account_fees',ARRAY['id','business_id','actual_on','channel_version_id','fee_mapping_id','cents','debit_evidence_id','fee_component_id','debit_confirmation','operation_id','created_by','created_at'],'business_id'
 UNION ALL SELECT 'crest.receipt_embedded_fees',ARRAY['business_id','payment_id','cents','net_cents','zero_net_evidence_id','mapping_id','base_schema_version','confirmation','operation_id','created_by','created_at'],'business_id';
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v10() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v10() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v10() WHERE source_name=ANY(ARRAY['crest.fee_components','crest.money_account_fees','crest.receipt_embedded_fees','crest.financial_events','crest.journal_lines','crest.money_movements','crest.external_money_evidence']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
  IF d.source_name=ANY(ARRAY['crest.fee_components','crest.money_account_fees','crest.receipt_embedded_fees']) THEN
   EXECUTE format('CREATE POLICY current_business_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',relation::regclass);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v10(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v10() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/fee-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 SELECT array_agg(a.attname::text ORDER BY k.position) INTO pk FROM pg_index i
  CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(number,position)
  JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.number WHERE i.indrelid=source_oid AND i.indisprimary;
 IF pk IS NULL OR cardinality(pk)>16 OR after_key IS NOT NULL AND cardinality(after_key)<>cardinality(pk)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT string_agg(format('%L,%s',field,CASE WHEN a.atttypid='timestamptz'::regtype
  THEN format('to_char(t.%I AT TIME ZONE ''UTC'',''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'')',field)
  ELSE format('t.%I::text',field) END),',' ORDER BY position),
  jsonb_object_agg(field,format_type(a.atttypid,a.atttypmod)) INTO projection,types
  FROM unnest(d.fields) WITH ORDINALITY f(field,position) JOIN pg_attribute a ON a.attrelid=source_oid AND a.attname=field;
 SELECT 'ARRAY['||string_agg(format('t.%I::text',field),',' ORDER BY position)||']::text[]' INTO key_sql FROM unnest(pk) WITH ORDINALITY f(field,position);
 EXECUTE format('SELECT coalesce(jsonb_agg(value ORDER BY key COLLATE "C"),''[]''::jsonb),coalesce(jsonb_agg(to_jsonb(key) ORDER BY key COLLATE "C"),''[]''::jsonb) FROM (SELECT %s AS key,jsonb_build_object(%s) AS value FROM %s t WHERE t.%I=$1 AND ($2::text[] IS NULL OR (%s COLLATE "C")>($2::text[] COLLATE "C")) ORDER BY %s COLLATE "C" LIMIT $3) bounded',key_sql,projection,source_oid::regclass,d.business_column,key_sql,key_sql)
  INTO data,keys USING requested_business,after_key,page_size+1;
 IF jsonb_array_length(data)>page_size THEN data:=data-page_size;next_cursor:=keys->(page_size-1); END IF;
 IF octet_length(data::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
  'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'columns',d.fields,'types',types,'primaryKey',pk,'rows',data,'nextCursor',next_cursor);
END $source$;
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_v10(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v10(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v10(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

RESET ROLE;
-- HELD150 historical fee report source proof; no posted history changes.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.fee_report_mapping(business uuid,purpose text,on_date date) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT m.id FROM(SELECT v.* FROM crest.account_mapping_versions v WHERE v.business_id=$1 AND v.purpose=$2 AND v.effective_from<=$3 ORDER BY v.effective_from DESC LIMIT 1)m
 JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id) WHERE $2 IN('customer_funds','tips_revenue') AND crest_private.fixed_finance_mapping_matches($2,a);
$mapping$;
REVOKE ALL ON FUNCTION crest_private.fee_report_mapping(uuid,text,date) FROM PUBLIC;
CREATE FUNCTION crest_private.fee_report_tip_basis(l crest.customer_fund_lots,scope_jurisdiction text,on_date date)
RETURNS TABLE(profile_id uuid,treatment text,rate numeric,revenue_mapping_id uuid,revenue_account_id uuid,tax_mapping_id uuid,tax_account_id uuid)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $basis$
 SELECT p.id,p.treatment,p.rate,revenue.id,revenue.account_id,tax.id,tax.account_id
 FROM(SELECT v.* FROM crest.tax_profiles v WHERE v.business_id=l.business_id AND v.jurisdiction=$2 AND v.applicability='tip' AND v.service_id IS NULL AND v.effective_from<=$3 ORDER BY v.effective_from DESC LIMIT 1)p
 JOIN crest.account_mapping_versions held ON(held.business_id,held.id,held.account_id)=(l.business_id,l.mapping_id,l.account_id) AND held.id=crest_private.fee_report_mapping(l.business_id,'customer_funds',$3)
 JOIN crest.account_mapping_versions revenue ON(revenue.business_id,revenue.id)=(l.business_id,crest_private.fee_report_mapping(l.business_id,'tips_revenue',$3))
 LEFT JOIN LATERAL(SELECT v.id,v.account_id FROM crest.tax_payable_mapping_versions v JOIN crest.accounts a ON(a.business_id,a.id)=(v.business_id,v.account_id) WHERE v.business_id=l.business_id AND v.jurisdiction=$2 AND v.effective_from<=$3 AND a.code='2100' AND a.account_type='liability' AND a.normal_side='credit' AND a.control_kind='tax_payable' AND a.currency='USD' ORDER BY v.effective_from DESC LIMIT 1)tax ON p.treatment='inclusive_single'
 WHERE p.synthetic AND p.verification_evidence IS NOT NULL AND(p.treatment='non_taxable' OR p.treatment='inclusive_single' AND tax.id IS NOT NULL);
$basis$;
REVOKE ALL ON FUNCTION crest_private.fee_report_tip_basis(crest.customer_fund_lots,text,date) FROM PUBLIC;

DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_private.verify_money_account_fee(uuid,uuid)') AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='e432feb263ae11a2ceec60afb6e8b3b537a02b6808c0e48670e6163f1f7e5287') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_REPORT_HISTORY_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_private.verify_money_account_fee_history(business uuid,event uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE e crest.financial_events;f crest.money_account_fees;c crest.fee_components;v crest.money_channel_versions;m crest.account_mapping_versions;x crest.external_money_evidence;g crest.atomic_finance_groups;o record;journal uuid;movement uuid;body jsonb;receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT f FROM crest.money_account_fees WHERE(business_id,id)=(business,e.money_account_fee_id);
 SELECT * INTO STRICT c FROM crest.fee_components WHERE(business_id,id)=(business,f.fee_component_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,f.channel_version_id);
 SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,f.fee_mapping_id);
 SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,f.debit_evidence_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 SELECT id,business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,state,result_schema_version,result INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,f.operation_id);
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 SELECT id INTO movement FROM crest.money_movements WHERE(business_id,event_id)=(business,event);
 body:=crest_private.money_account_fee_body(f);receipt:=crest_private.money_account_fee_receipt(f);
 IF(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P20',1,1,f.actual_on)
 OR e.posted_at<f.created_at OR f.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(c.mode,c.event_id,c.cents,c.operation_id,c.created_by) IS DISTINCT FROM('standalone',e.id,f.cents,f.operation_id,f.created_by)
 OR(c.provider_namespace,c.economic_account_id) IS DISTINCT FROM(v.provider_namespace,v.account_id)
 OR c.source_sha256 IS DISTINCT FROM crest_private.money_account_fee_source_sha(f,body->'economicFee',body->'feeEvidence',c.reason)
 OR(v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business')
 OR v.id IS DISTINCT FROM crest_private.transfer_report_channel(business,v.channel_id,f.actual_on,e.time_zone)
 OR m.id IS DISTINCT FROM crest_private.transfer_report_mapping(business,'fee',f.actual_on) OR m.account_id=v.account_id
 OR(x.provider_namespace,x.external_account_id,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,'exact_case_v1',f.actual_on,-f.cents,'USD')
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(f.operation_id,f.created_by,o.recovery_epoch)
 OR o.command_type<>'finance.money_account_fee.record' OR o.actor_id<>f.created_by OR o.state<>'committed' OR o.result_schema_version<>1 OR o.result IS DISTINCT FROM receipt
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.money_account_fee.record',1,business,f.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR movement IS NULL OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1
 OR NOT EXISTS(SELECT FROM crest.money_movements mm WHERE(mm.business_id,mm.id,mm.event_id,mm.account_id,mm.evidence_id,mm.signed_cents,mm.money_account_fee_id)=(business,movement,event,v.account_id,x.id,-f.cents,f.id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,f.operation_id,f.created_by) AND a.entity_kind='money_account_fees' AND a.entity_id=f.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_SOURCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id)=(business,e.period_id) AND p.time_zone=e.time_zone AND f.actual_on BETWEEN p.starts_on AND p.through_on AND e.period_generation%2=0 AND e.reopened_generation IS NOT DISTINCT FROM nullif(e.period_generation,0) AND(e.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id,k.generation,k.state)=(p.business_id,p.id,e.period_generation,'reopened'))))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_PERIOD_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,money_account_fee_id) AS(
 SELECT v.account_id,'money_account_fee_money'::text,0::bigint,f.cents,NULL::uuid,movement,f.id
 UNION ALL SELECT m.account_id,'money_account_fee_expense',f.cents,0,m.id,NULL,f.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,money_account_fee_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.id,l.entry_id,l.account_id)=(business,c.journal_line_id,journal,m.account_id) AND l.purpose='money_account_fee_expense')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_JOURNAL_REQUIRED';END IF;
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_money_account_fee_history(uuid,uuid) FROM PUBLIC;

DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_private.verify_direct_receipt_with_fee(uuid,uuid)') AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='2802212ce590302252e95f5f92b1c84cab8a0101e157ee4e0c57b861ade32440') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_REPORT_HISTORY_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_private.verify_receipt_fee_history(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.money_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;
 receipt_fee crest.receipt_embedded_fees;receipt_evidence uuid;net_money bigint;fee_account uuid;digest_fields jsonb;digest_apps jsonb;digest_tip jsonb;expected_digest text;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.payments WHERE business_id=requested_business AND id=e.payment_id;
 SELECT * INTO STRICT receipt_fee FROM crest.receipt_embedded_fees WHERE(business_id,payment_id)=(p.business_id,p.id);
 net_money:=receipt_fee.net_cents;
 SELECT account_id INTO fee_account FROM crest.account_mapping_versions WHERE(business_id,id)=(p.business_id,receipt_fee.mapping_id) AND purpose='fee' AND id=crest_private.transfer_report_mapping(p.business_id,'fee',p.actual_on);
 IF fee_account IS NULL OR fee_account=p.account_id OR receipt_fee.cents::numeric+net_money::numeric<>p.gross_cents::numeric OR(receipt_fee.operation_id,receipt_fee.created_by) IS DISTINCT FROM(p.operation_id,p.created_by) OR receipt_fee.created_at<p.created_at OR receipt_fee.created_at>e.posted_at THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
 SELECT * INTO root FROM crest.funding_origins WHERE business_id=requested_business AND payment_id=p.id;
 SELECT * INTO movement FROM crest.money_movements WHERE business_id=requested_business AND event_id=e.id;
 SELECT * INTO channel FROM crest.money_channel_versions WHERE business_id=requested_business AND id=p.channel_version_id;
 receipt_evidence:=coalesce(movement.evidence_id,receipt_fee.zero_net_evidence_id);
 IF receipt_evidence IS NOT NULL THEN
  SELECT * INTO money FROM crest.external_money_evidence WHERE business_id=requested_business AND id=receipt_evidence;
 END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=requested_business AND event_id=e.id AND entry_sequence=1;
 IF (e.template,e.event_sequence,e.effective_on) IS DISTINCT FROM ('P03'::text,1,p.actual_on)
  OR e.posted_at<p.created_at OR p.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
   JOIN crest.accounting_periods ap ON ap.business_id=e.business_id AND ap.id=e.period_id
   JOIN crest_private.audit_events a ON a.business_id=o.business_id AND a.operation_id=o.operation_id AND a.actor_id=o.actor_id
   WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=p.operation_id AND g.created_by=p.created_by
    AND g.recovery_epoch=o.recovery_epoch AND o.command_type='finance.receipt.record' AND o.state='committed'
    AND a.entity_kind='payments' AND a.entity_id=p.id AND a.entity_version=1 AND a.action='record'
    AND a.reason=p.confirmation AND a.delta->'after'=o.result AND o.result->>'paymentId'=p.id::text
    AND o.result->>'eventId'=e.id::text AND o.result->>'grossCents'=p.gross_cents::text
    AND e.time_zone=ap.time_zone AND p.actual_on>=ap.starts_on AND p.actual_on<=ap.through_on
    AND e.period_generation%2=0 AND e.reopened_generation IS NOT DISTINCT FROM nullif(e.period_generation,0) AND(e.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id,l.generation,l.state)=(ap.business_id,ap.id,e.period_generation,'reopened'))))
  OR root.id IS NULL OR (root.customer_id,root.cents) IS DISTINCT FROM (p.customer_id,p.gross_cents)
  OR(net_money>0 AND(movement.id IS NULL OR (movement.account_id,movement.signed_cents) IS DISTINCT FROM (p.account_id,net_money)))
  OR(net_money=0 AND EXISTS(SELECT FROM crest.money_movements z WHERE(z.business_id,z.event_id)=(p.business_id,e.id)))
  OR channel.id IS NULL OR channel.account_id<>p.account_id
  OR channel.id IS DISTINCT FROM crest_private.transfer_report_channel(requested_business,channel.channel_id,p.actual_on,e.time_zone)
  OR receipt_evidence IS NOT NULL AND (money.provider_namespace,money.external_account_id,money.confirmed_on,money.signed_cents,money.zero_net_receipt_payment_id)
   IS DISTINCT FROM (channel.provider_namespace,p.account_id,p.actual_on,net_money,CASE WHEN net_money=0 THEN p.id ELSE NULL::uuid END)
  OR p.distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments earlier
   JOIN crest.money_channel_versions channel_before ON channel_before.business_id=earlier.business_id AND channel_before.id=earlier.channel_version_id
   JOIN crest.financial_events e_before ON e_before.business_id=earlier.business_id AND e_before.payment_id=earlier.id
   JOIN crest.atomic_finance_groups group_before ON group_before.business_id=e_before.business_id AND group_before.id=e_before.group_id
   JOIN crest.atomic_finance_groups current_group ON current_group.business_id=e.business_id AND current_group.id=e.group_id
   LEFT JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(earlier.business_id,earlier.id)
   WHERE earlier.business_id=p.business_id AND earlier.customer_id=p.customer_id AND earlier.gross_cents=p.gross_cents
    AND earlier.actual_on BETWEEN p.actual_on-1 AND p.actual_on+1 AND channel_before.kind=channel.kind
    AND group_before.commit_sequence<current_group.commit_sequence
    AND (receipt_evidence IS NULL OR coalesce(movement_before.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
  OR journal IS NULL OR EXISTS(SELECT FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id AND j.entry_sequence<>1)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements t WHERE t.business_id=e.business_id AND t.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED'; END IF;

 SELECT * INTO held FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_event_id=e.id;
 SELECT * INTO tip_lot FROM crest.customer_fund_lots WHERE business_id=e.business_id AND receipt_tip_event_id=e.id;
 IF (e.tip_realization_id IS NULL)<>(tip_lot.id IS NULL) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  SELECT * INTO STRICT tip FROM crest.tip_realizations WHERE (business_id,id)=(e.business_id,e.tip_realization_id);
  SELECT * INTO basis FROM crest_private.fee_report_tip_basis(tip_lot,tip.jurisdiction,e.effective_on);
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_BASIS_REQUIRED';END IF;
  charge:=crest_private.finance_tax_charge(tip.inclusive_cents,0,coalesce(basis.rate,0));
  IF (tip.fund_lot_id,tip.operation_id,tip.created_by,tip.reason) IS DISTINCT FROM (tip_lot.id,p.operation_id,p.created_by,p.confirmation)
   OR tip.created_at<e.posted_at
   OR (tip_lot.origin_id,tip_lot.customer_id,tip_lot.original_cents) IS DISTINCT FROM (root.id,p.customer_id,tip.inclusive_cents)
   OR tip_lot.mapping_id IS DISTINCT FROM crest_private.fee_report_mapping(e.business_id,'customer_funds',e.effective_on)
   OR (tip.tax_profile_id,tip.revenue_mapping_id,tip.revenue_account_id,tip.tax_mapping_id,tip.tax_account_id,tip.net_cents,tip.tax_cents)
    IS DISTINCT FROM (basis.profile_id,basis.revenue_mapping_id,basis.revenue_account_id,basis.tax_mapping_id,basis.tax_account_id,
     (charge->>'netCents')::bigint,(charge->>'taxCents')::bigint)
   OR NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.parent_partition_id,root.id,tip.first_cent,tip.last_cent))
   OR NOT EXISTS(SELECT FROM crest.fund_lot_range_consumptions x WHERE (x.business_id,x.fund_lot_id,x.tip_realization_id,x.first_cent,x.last_cent)
    =(e.business_id,tip_lot.id,tip.id,tip.first_cent,tip.last_cent))
   OR (tip.net_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.fixed_mapping_id,x.credit_cents)=(e.business_id,journal,'tip_revenue',tip.id,tip.revenue_account_id,tip.revenue_mapping_id,tip.net_cents)))
   OR (tip.tax_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.purpose,x.tip_realization_id,
    x.account_id,x.credit_cents)=(e.business_id,journal,'tip_tax',tip.id,tip.tax_account_id,tip.tax_cents)))
   OR EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id)=(e.business_id,journal,tip_lot.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_TIP_SOURCE_REQUIRED';END IF;
 END IF;
 IF held.id IS NOT NULL AND ((held.origin_id,held.customer_id) IS DISTINCT FROM (root.id,p.customer_id)
  OR held.mapping_id IS DISTINCT FROM crest_private.fee_report_mapping(e.business_id,'customer_funds',e.effective_on)
  OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE (m.business_id,m.id,m.account_id)=(e.business_id,held.mapping_id,held.account_id))
  OR NOT EXISTS(SELECT FROM crest.journal_lines x WHERE (x.business_id,x.entry_id,x.fund_lot_id,x.account_id,x.fixed_mapping_id,x.credit_cents)
   =(e.business_id,journal,held.id,held.account_id,held.mapping_id,held.original_cents) AND x.purpose='receipt_funds'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FUNDS_MAPPING_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)
  OR EXISTS(SELECT FROM (
    SELECT x.*,lag(x.last_cent::numeric,1,0::numeric) OVER(ORDER BY x.position) AS prior,
     row_number() OVER(ORDER BY x.position) AS ordinal
    FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id
   ) x LEFT JOIN crest.allocation_events a ON a.business_id=x.business_id AND a.partition_id=x.id
   LEFT JOIN crest.receivable_items r ON r.business_id=a.business_id AND r.id=a.receivable_id
   LEFT JOIN LATERAL crest_private.receivable_origin(r) i ON true
   LEFT JOIN crest.financial_events invoice_event ON invoice_event.business_id=r.business_id AND invoice_event.id=i.event_id
   LEFT JOIN crest.atomic_finance_groups original_group ON original_group.business_id=invoice_event.business_id
    AND original_group.id=invoice_event.group_id
   LEFT JOIN crest.atomic_finance_groups receipt_group ON receipt_group.business_id=e.business_id AND receipt_group.id=e.group_id
   LEFT JOIN crest.journal_lines line ON line.business_id=a.business_id AND line.allocation_event_id=a.id
   WHERE x.position<>x.ordinal OR x.first_cent::numeric<>x.prior+1 OR x.last_cent>root.cents
    OR CASE WHEN x.id=held.parent_partition_id THEN a.id IS NOT NULL OR x.last_cent<>root.cents
       OR held.original_cents<>x.last_cent-x.first_cent+1
      WHEN x.id=tip_lot.parent_partition_id THEN a.id IS NOT NULL
       OR x.last_cent<>root.cents-coalesce(held.original_cents,0)
      ELSE (a.event_id,a.cents,r.customer_id) IS DISTINCT FROM (e.id,x.last_cent-x.first_cent+1,p.customer_id)
    OR i.effective_on>p.actual_on OR original_group.id IS NULL OR receipt_group.id IS NULL
    OR original_group.commit_sequence>=receipt_group.commit_sequence
    OR (line.entry_id,line.account_id,line.receivable_id,line.credit_cents) IS DISTINCT FROM (journal,r.account_id,r.id,a.cents)
    OR NOT crest_private.receivable_has_nonnegative_history(r.business_id,r.id,r.original_cents) END)
  OR (SELECT max(x.last_cent) FROM crest.funding_partitions x WHERE x.business_id=e.business_id AND x.origin_id=root.id)<>root.cents
  OR EXISTS(SELECT FROM crest.allocation_events a JOIN crest.funding_partitions x
    ON x.business_id=a.business_id AND x.id=a.partition_id WHERE a.business_id=e.business_id AND a.event_id=e.id AND x.origin_id<>root.id)
  OR(net_money>0 AND NOT EXISTS(SELECT FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal
    AND line.money_movement_id=movement.id AND line.account_id=movement.account_id AND line.debit_cents=movement.signed_cents))
  OR (SELECT count(*) FROM crest.journal_lines line WHERE line.business_id=e.business_id AND line.entry_id=journal)
   <>1+(net_money>0)::int+(held.id IS NOT NULL)::int+coalesce((tip.net_cents>0)::int,0)+coalesce((tip.tax_cents>0)::int,0)+(SELECT count(*) FROM crest.allocation_events a WHERE a.business_id=e.business_id AND a.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
 SELECT o.result INTO STRICT operation_result FROM crest_private.operations o
 WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id AND o.actor_id=p.created_by;
 SELECT jsonb_agg(jsonb_build_object('id',a.id,'receivableId',a.receivable_id,
  'fundingPartitionId',x.id,'cents',a.cents::text) ORDER BY x.position) INTO expected_applications
 FROM crest.allocation_events a JOIN crest.funding_partitions x ON x.business_id=a.business_id AND x.id=a.partition_id
 WHERE a.business_id=e.business_id AND a.event_id=e.id;
 expected_receipt:=jsonb_build_object('schemaVersion',1,'businessId',p.business_id,'paymentId',p.id,'eventId',e.id,
  'customerId',p.customer_id,'channelVersionId',p.channel_version_id,'accountId',p.account_id,'actualOn',to_char(p.actual_on,'YYYY-MM-DD'),
  'grossCents',p.gross_cents::text,'fundingOriginId',root.id,'moneyMovementId',movement.id,'externalEvidenceId',receipt_evidence,
  'applications',coalesce(expected_applications,'[]'::jsonb));
 IF held.id IS NOT NULL THEN
  IF NOT EXISTS(SELECT FROM crest.funding_partitions x WHERE (x.business_id,x.id,x.origin_id)=(e.business_id,held.parent_partition_id,root.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_APPLICATION_EFFECT_REQUIRED';END IF;
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',2,'heldFunds',jsonb_build_object(
   'lotId',held.id,'fundingPartitionId',held.parent_partition_id,'mappingId',held.mapping_id,'cents',held.original_cents::text));
 END IF;
 IF tip_lot.id IS NOT NULL THEN
  expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',3,'heldFunds',expected_receipt->'heldFunds',
   'tip',crest_private.direct_receipt_tip_snapshot(tip,tip_lot));
 END IF;
 IF receipt_fee.base_schema_version IS DISTINCT FROM(expected_receipt->>'schemaVersion')::integer
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.entry_id,l.account_id,l.fixed_mapping_id,l.debit_cents,l.credit_cents,l.purpose)=(p.business_id,journal,fee_account,receipt_fee.mapping_id,receipt_fee.cents,0,'receipt_fee') AND l.money_movement_id IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
 SELECT coalesce(jsonb_object_agg(a.receivable_id::text,a.cents::text),'{}'::jsonb) INTO digest_apps FROM crest.allocation_events a WHERE(a.business_id,a.event_id)=(p.business_id,e.id);
 digest_fields:=jsonb_build_array('finance.receipt.record',1,p.business_id,p.created_by,(SELECT recovery_epoch FROM crest_private.operations WHERE(business_id,operation_id)=(p.business_id,p.operation_id)),p.id,p.customer_id,channel.channel_id,channel.version,p.actual_on,p.gross_cents::text,p.confirmation,p.distinct_reason,CASE WHEN receipt_evidence IS NULL THEN NULL ELSE jsonb_build_object('namespace',money.id_namespace,'id',money.external_id,'rawReference',money.raw_reference) END,digest_apps);
 IF tip_lot.id IS NOT NULL THEN
 digest_tip:=jsonb_build_object('tipRealizationId',tip.id,'cents',tip.inclusive_cents::text,'jurisdiction',tip.jurisdiction,'taxProfileId',tip.tax_profile_id,'revenueMappingId',tip.revenue_mapping_id,'taxMappingId',tip.tax_mapping_id,'confirmation',tip.customer_intent_evidence);
 digest_fields:=jsonb_set(digest_fields,'{1}','3'::jsonb)||jsonb_build_array(tip_lot.mapping_id,digest_tip);
 ELSIF held.id IS NOT NULL THEN digest_fields:=jsonb_set(digest_fields,'{1}','2'::jsonb)||jsonb_build_array(held.mapping_id);END IF;
 expected_digest:=encode(sha256(convert_to(jsonb_build_array('crest.receipt-fee-request.v1',digest_fields,jsonb_build_object('cents',receipt_fee.cents::text,'netCents',receipt_fee.net_cents::text,'mappingId',receipt_fee.mapping_id,'confirmation',receipt_fee.confirmation))::text,'UTF8')),'hex');
 IF expected_digest IS DISTINCT FROM(SELECT payload_hash FROM crest_private.operations WHERE(business_id,operation_id,actor_id)=(p.business_id,p.operation_id,p.created_by)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_OPERATION_REQUIRED';END IF;
 expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',CASE WHEN net_money=0 THEN 5 ELSE 4 END,'embeddedFee',jsonb_build_object('baseSchemaVersion',receipt_fee.base_schema_version,'cents',receipt_fee.cents::text,'netCents',receipt_fee.net_cents::text,'mappingId',receipt_fee.mapping_id,'accountId',fee_account,'evidenceId',receipt_evidence,'confirmation',receipt_fee.confirmation));
 IF operation_result IS DISTINCT FROM expected_receipt THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';
 END IF;
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_receipt_fee_history(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_fee_report_sources(business uuid,through_on date) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sources$
DECLARE e record;c crest.fee_components;source jsonb;receipt jsonb;total numeric;
BEGIN
 FOR e IN SELECT f.* FROM crest.financial_events f WHERE f.business_id=business AND f.effective_on<=through_on AND(f.template='P20' OR EXISTS(SELECT FROM crest.receipt_embedded_fees r WHERE(r.business_id,r.payment_id)=(f.business_id,f.payment_id))) LOOP
  IF e.template='P20' THEN PERFORM crest_private.verify_money_account_fee_history(business,e.id);
  ELSIF e.template='P03' THEN
   PERFORM crest_private.verify_receipt_fee_history(business,e.id);
   IF NOT EXISTS(SELECT FROM crest.receipt_embedded_fees f JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(f.business_id,e.id) JOIN crest.journal_lines l ON(l.business_id,l.entry_id,l.purpose)=(j.business_id,j.id,'receipt_fee') WHERE(f.business_id,f.payment_id)=(business,e.payment_id) AND f.cents=(SELECT sum(x.cents::numeric) FROM crest.fee_components x WHERE(x.business_id,x.event_id,x.journal_line_id,x.mode)=(business,e.id,l.id,'embedded'))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_REPORT_COMPONENT_REQUIRED';END IF;
  ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_REPORT_SOURCE_REQUIRED';END IF;
 END LOOP;
 FOR c IN SELECT x.* FROM crest.fee_components x JOIN crest.financial_events f ON(f.business_id,f.id)=(x.business_id,x.event_id) WHERE x.business_id=business AND x.mode='embedded' AND f.effective_on<=through_on LOOP
  source:=crest_private.embedded_fee_line(business,c.event_id,c.journal_line_id);receipt:=crest_private.fee_component_receipt(c);
  SELECT sum(x.cents::numeric) INTO total FROM crest.fee_components x WHERE(x.business_id,x.journal_line_id)=(business,c.journal_line_id);
  IF source IS NULL OR source->>'sourceSha256' IS DISTINCT FROM c.source_sha256 OR total>(source->>'cents')::numeric OR c.expected_remaining_cents>(source->>'cents')::numeric
   OR NOT crest_private.fee_economic_account_matches(business,c.event_id,c.economic_account_id,c.provider_namespace)
   OR EXISTS(WITH sequence AS(SELECT x.expected_remaining_cents,lag(x.expected_remaining_cents-x.cents) OVER(ORDER BY x.expected_remaining_cents DESC) AS previous_remaining FROM crest.fee_components x WHERE(x.business_id,x.journal_line_id,x.mode)=(business,c.journal_line_id,'embedded')) SELECT FROM sequence WHERE expected_remaining_cents IS DISTINCT FROM coalesce(previous_remaining,(source->>'cents')::bigint))
   OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,c.operation_id,c.created_by) AND o.command_type='finance.fee.attribute' AND o.state='committed' AND o.result_schema_version=1 AND o.result=receipt AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.fee.attribute',1,business,c.created_by,o.recovery_epoch,crest_private.fee_component_body(c))::text,'UTF8')),'hex'))
   OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,c.operation_id,c.created_by) AND a.entity_kind='fee_components' AND a.entity_id=c.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FEE_REPORT_COMPONENT_REQUIRED';END IF;
 END LOOP;
END $sources$;
REVOKE ALL ON FUNCTION crest_private.verify_fee_report_sources(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_fee_report_sources(uuid,date) TO crest_schema_owner,crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_private.fictional_opening_report_context(uuid,date,text)') AND proowner='crest_schema_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='c0bcea3d4529b64e99267bfb4d9b63fb1f65c4f18d9edeea27a5662ef111fc17') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_REPORT_HISTORY_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_private.fictional_fee_report_context(requested_business uuid,through_on date,zone text) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
DECLARE event_count bigint; coverage_start date;
BEGIN
 IF through_on<DATE '1900-01-01' OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM crest_private.verify_opening_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_transfer_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_fee_report_sources(requested_business,through_on);
 SELECT count(*),min(e.effective_on) INTO event_count,coverage_start FROM crest.financial_events e
 WHERE e.business_id=requested_business AND e.effective_on<=through_on;
 IF EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=requested_business AND e.effective_on<=through_on
  AND (NOT (
   (e.template_version IN(1,2,3) AND e.template IN('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12'))
   OR (true AND e.template_version=1 AND e.template IN('P14','P15','P17','P18','P19','P20','P27'))))) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TEMPLATE_REVIEW_REQUIRED';
 END IF;
 IF EXISTS(
  SELECT FROM crest.financial_events e LEFT JOIN crest.journal_entries j
   ON j.business_id=e.business_id AND j.event_id=e.id
  LEFT JOIN LATERAL(SELECT count(*) AS n,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
   FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=j.id) amounts ON true
  WHERE e.business_id=requested_business AND e.effective_on<=through_on
   AND ((e.zero_effect_reason IS NULL AND (j.id IS NULL OR amounts.n<2 OR amounts.debit IS DISTINCT FROM amounts.credit))
    OR (e.zero_effect_reason IS NOT NULL AND j.id IS NOT NULL))
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_LEDGER_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT r.id,r.account_id,r.original_cents::numeric+coalesce((
    SELECT sum(d.signed_cents) FROM crest_private.receivable_posted_deltas(r.business_id,r.id) d WHERE d.effective_on<=through_on
   ),0) AS outstanding
   FROM crest.receivable_items r JOIN LATERAL crest_private.receivable_origin(r) issue ON true
   WHERE r.business_id=requested_business AND issue.effective_on<=through_on
  ), ledger AS (
   SELECT l.receivable_id,l.account_id,sum(l.debit_cents::numeric-l.credit_cents::numeric) AS balance
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.receivable_id IS NOT NULL AND e.effective_on<=through_on
   GROUP BY l.receivable_id,l.account_id
  )
  SELECT FROM booked b FULL JOIN ledger l ON l.receivable_id=b.id AND l.account_id=b.account_id
  WHERE b.id IS NULL OR l.receivable_id IS NULL OR b.outstanding<0 OR b.outstanding IS DISTINCT FROM l.balance
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_RECEIVABLE_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH source AS (
   SELECT m.id,m.event_id,m.account_id,m.signed_cents FROM crest.money_movements m
   JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on
  ), ledger AS (
   SELECT l.money_movement_id,j.event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS net
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.money_movement_id IS NOT NULL AND e.effective_on<=through_on
  )
  SELECT FROM source s FULL JOIN ledger l ON l.money_movement_id=s.id AND l.event_id=s.event_id AND l.account_id=s.account_id
  WHERE s.id IS NULL OR l.money_movement_id IS NULL OR s.signed_cents IS DISTINCT FROM l.net
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 -- A no-movement correction adjusts the recorded account. It must match the
 -- retained source and ties independently of the verified external-movement rows.
 IF EXISTS(
  WITH corrections AS (
   SELECT e.id AS event_id,s.money_account_id AS account_id,-s.cents::numeric AS cents
   FROM crest.collection_failures s
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(s.business_id,s.id)
   WHERE s.business_id=requested_business AND s.kind='recording_error' AND e.effective_on<=through_on
  ), ledger AS (
   SELECT e.id AS event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
   WHERE l.business_id=requested_business AND l.purpose='collection_failure_money'
    AND l.money_movement_id IS NULL AND e.effective_on<=through_on
  )
  SELECT FROM corrections c FULL JOIN ledger l ON (l.event_id,l.account_id)=(c.event_id,c.account_id)
  WHERE c.event_id IS NULL OR l.event_id IS NULL OR c.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH ordinary_lots AS (
   SELECT l.id,l.account_id,l.original_cents::numeric-coalesce((
    SELECT sum(a.last_cent::numeric-a.first_cent+1) FROM crest.fund_lot_range_consumptions a
    JOIN crest.financial_events applied ON applied.business_id=a.business_id
     AND ((a.fund_application_id IS NOT NULL AND applied.fund_application_id=a.fund_application_id)
      OR (a.tip_realization_id IS NOT NULL AND applied.tip_realization_id=a.tip_realization_id)
      OR (a.service_refund_id IS NOT NULL AND applied.service_refund_id=a.service_refund_id)
      OR (a.excess_return_id IS NOT NULL AND applied.excess_return_id=a.excess_return_id)
      OR (a.collection_failure_component_id IS NOT NULL AND EXISTS(
       SELECT FROM crest.collection_failure_components c
       WHERE (c.business_id,c.id,c.collection_failure_id)=(a.business_id,a.collection_failure_component_id,applied.collection_failure_id))))
    WHERE a.business_id=l.business_id AND a.fund_lot_id=l.id AND applied.effective_on<=through_on
   ),0) AS available FROM crest.customer_fund_lots l
   JOIN crest.financial_events e ON e.business_id=l.business_id AND (e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id OR e.id=l.receipt_tip_event_id OR e.id=l.collection_failure_recredit_event_id OR (e.template='P27' AND e.opening_cutover_id=l.opening_cutover_id AND l.opening_item_id IS NOT NULL) OR EXISTS(SELECT FROM crest.collection_failure_settlement_components cc
    WHERE (cc.business_id,cc.id,cc.settlement_id)=(l.business_id,l.collection_failure_settlement_component_id,e.collection_failure_settlement_id)))
   WHERE l.business_id=requested_business AND e.effective_on<=through_on
  ), refund_due AS (
   SELECT q.fund_lot_id,q.account_id,sum(q.remaining_cents) AS cents
   FROM crest_private.fictional_refund_due_amounts(requested_business,through_on) q
   GROUP BY q.fund_lot_id,q.account_id
  ), journal AS (
   SELECT l.fund_lot_id,l.account_id,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NULL),0) AS ordinary,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NOT NULL),0) AS refund_due
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND e.effective_on<=through_on AND l.fund_lot_id IS NOT NULL
   GROUP BY l.fund_lot_id,l.account_id
  )
  SELECT FROM ordinary_lots a FULL JOIN journal j ON (j.fund_lot_id,j.account_id)=(a.id,a.account_id)
  FULL JOIN refund_due d ON (d.fund_lot_id,d.account_id)=
   (coalesce(a.id,j.fund_lot_id),coalesce(a.account_id,j.account_id))
  WHERE a.id IS NULL OR a.available<0 OR a.available IS DISTINCT FROM coalesce(j.ordinary,0)
   OR coalesce(d.cents,0)<0 OR coalesce(d.cents,0) IS DISTINCT FROM coalesce(j.refund_due,0)
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CUSTOMER_FUNDS_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT component.account_id,sum(component.credit_cents::numeric-component.debit_cents::numeric) AS cents
   FROM crest.opening_posted_components component JOIN crest.opening_cutovers cutover
    ON cutover.business_id=component.business_id AND cutover.id=component.cutover_id
   WHERE component.business_id=requested_business AND component.source_kind='tax_liability' AND cutover.cutover_on<=through_on
   GROUP BY component.account_id
   UNION ALL
   SELECT m.account_id,sum(m.cents::numeric) AS cents
   FROM crest.invoice_tax_payable_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on GROUP BY m.account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN crest.financial_events e ON e.business_id=t.business_id AND e.tip_realization_id=t.id
   WHERE t.business_id=requested_business AND t.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(r.tax_cents::numeric)
   FROM crest.tip_returns r JOIN crest.tip_realizations t ON (t.business_id,t.id)=(r.business_id,r.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.tip_return_id)=(r.business_id,r.id) AND e.template='P10'
   WHERE r.business_id=requested_business AND r.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.collection_failure_components c
   JOIN crest.tip_realizations t ON (t.business_id,t.id)=(c.business_id,c.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(c.business_id,c.collection_failure_id)
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT c.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.invoice_credits c JOIN crest.financial_events e ON e.business_id=c.business_id AND e.invoice_credit_id=c.id
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY c.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN LATERAL crest_private.tip_generation_posting(t) posted ON posted.effective_on<=through_on
   WHERE t.business_id=requested_business AND t.restored_settlement_component_id IS NOT NULL AND t.tax_cents>0 GROUP BY t.tax_account_id
  ), source AS (
   SELECT account_id,sum(cents) AS cents FROM booked GROUP BY account_id
  ), ledger AS (
   SELECT l.account_id,sum(l.credit_cents::numeric-l.debit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   JOIN crest.accounts a ON a.business_id=l.business_id AND a.id=l.account_id
   WHERE l.business_id=requested_business AND a.control_kind='tax_payable' AND e.effective_on<=through_on
   GROUP BY l.account_id
  )
  SELECT FROM source s FULL JOIN ledger l ON l.account_id=s.account_id
  WHERE s.account_id IS NULL OR l.account_id IS NULL OR s.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TAX_CONTROL_FAILED';END IF;
 IF true THEN
  PERFORM crest_private.verify_supplier_payables_report(requested_business,through_on);
 END IF;
 RETURN jsonb_build_object('schemaVersion',13,'businessId',requested_business,'currency','USD','timeZone',zone,
  'throughOn',to_char(through_on,'YYYY-MM-DD'),'observedAt',
  to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'postedEventCount',event_count::text,'coverageStart',to_char(coverage_start,'YYYY-MM-DD'),
  'refundDue',crest_private.fictional_refund_due_body(requested_business,through_on),
  'coverage',jsonb_build_object('complete',false,'openingBalancesIncluded',EXISTS(SELECT FROM crest.opening_cutovers c WHERE c.business_id=requested_business AND c.cutover_on<=through_on),'reconciliationVerified',false,
   'templates',jsonb_build_array('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12')||
    CASE WHEN true THEN jsonb_build_array('P14','P15','P17','P18','P19','P20','P27') ELSE '[]'::jsonb END),
  'controls',jsonb_build_object('ledgerBalanced',true,'receivablesTie',true,'moneyMovementsTie',true,'customerFundsTie',true,'taxPayableTie',true)||
   CASE WHEN true THEN jsonb_build_object('supplierPayablesTie',true,'openingSourcesTie',true,'feeSourcesTie',true) ELSE '{}'::jsonb END);
END $context$;
REVOKE ALL ON FUNCTION crest_private.fictional_fee_report_context(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fictional_fee_report_context(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_trial_balance_v13(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.fictional_fee_report_context(requested_business,selected,zone)||
  crest_private.fictional_trial_balance_body(requested_business,selected) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_trial_balance_v13(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_recorded_income_statement_v4(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,from_on date,through_on date) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $income$
DECLARE authority jsonb; zone text; result jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=authority->>'timezone';
 IF from_on IS NULL OR through_on IS NULL OR from_on<DATE '1900-01-01'
    OR through_on<from_on OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH context AS MATERIALIZED (
  SELECT crest_private.fictional_fee_report_context(requested_business,through_on,zone) AS value
 ), movements AS (
  SELECT l.account_id,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
  FROM crest.financial_events e
  JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
  JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
  WHERE e.business_id=requested_business AND e.effective_on BETWEEN from_on AND through_on AND e.template<>'P27'
  GROUP BY l.account_id
 ), accounts AS (
  SELECT a.id,a.code,a.account_type,v.name,v.active,m.debit,m.credit
  FROM movements m JOIN crest.accounts a ON a.business_id=requested_business AND a.id=m.account_id
  JOIN LATERAL (
   SELECT name,active FROM crest.account_versions v
   WHERE v.business_id=a.business_id AND v.account_id=a.id ORDER BY version DESC LIMIT 1
  ) v ON true
  WHERE a.account_type IN ('revenue','contra_revenue','expense')
 ), lines AS (
  SELECT *,credit-debit AS income,CASE
   WHEN account_type='revenue' AND code='4000' THEN 'service_revenue'
   WHEN account_type='revenue' AND code='4100' THEN 'tips_revenue'
   WHEN account_type='revenue' THEN 'other_income'
   WHEN account_type='contra_revenue' AND code='4900' THEN 'discounts'
   WHEN account_type='contra_revenue' AND code='4910' THEN 'returns'
   WHEN account_type='contra_revenue' THEN 'other_contra_revenue'
   ELSE 'expense'
  END AS section FROM accounts
 )
 SELECT jsonb_build_object(
  'schemaVersion',4,'businessId',requested_business,'currency','USD',
  'timeZone',zone,'observedAt',context.value->'observedAt',
  'fromOn',to_char(from_on,'YYYY-MM-DD'),'throughOn',context.value->'throughOn',
  'coverageStart',context.value->'coverageStart','coverage',context.value->'coverage',
  'controls',context.value->'controls',
  'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'section',section,'accountId',id,'code',code,'name',name,'active',active,
   'debitCents',debit::text,'creditCents',credit::text,'incomeCents',income::text
  ) ORDER BY section COLLATE "C",code COLLATE "C",id) FROM lines),'[]'::jsonb),
  'netIncomeCents',(SELECT coalesce(sum(income),0)::text FROM lines)
 ) INTO result FROM context;
 IF jsonb_array_length(result->'rows')>5000 THEN
  RAISE EXCEPTION USING ERRCODE='54000', MESSAGE='FINANCE_REPORT_ACCOUNT_LIMIT';
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $income$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v4(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_controls_v3(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $controls$
DECLARE auth jsonb; period crest.accounting_periods; current_generation bigint; today date; as_of date; checked jsonb; rows jsonb; body jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED'; END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='PERIOD_CLOSE_READ_COMMITTED_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED'; END IF;
 SELECT coalesce(max(l.generation),0) INTO current_generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF current_generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT'; END IF;
 today:=(clock_timestamp() AT TIME ZONE period.time_zone)::date;as_of:=least(today,period.through_on);
 IF as_of<period.starts_on THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_NOT_STARTED'; END IF;
 checked:=crest_private.fictional_fee_report_context(business,as_of,period.time_zone);
 IF checked->'controls'->'taxPayableTie' IS DISTINCT FROM 'true'::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_TAX_CONTROL_REQUIRED'; END IF;
 WITH lines AS MATERIALIZED (
  SELECT l.account_id,l.debit_cents,l.credit_cents,l.opening_component_id,l.money_movement_id,l.purpose,e.effective_on,
   (l.opening_component_id IS NOT NULL OR l.money_movement_id IS NOT NULL OR
    (l.purpose='transfer_transit' AND EXISTS(SELECT FROM crest.business_transfer_legs t JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(t.business_id,t.transit_mapping_id) WHERE(t.business_id,t.id)=(business,l.business_transfer_leg_id) AND e.business_transfer_leg_id=t.id AND e.opening_transfer_settlement_id IS NULL AND m.account_id=l.account_id AND m.purpose='transfer_transit' AND t.actual_on=e.effective_on AND t.kind IN('dispatch','arrival','return') AND e.template=CASE WHEN t.kind='dispatch' THEN 'P17' ELSE 'P18' END AND l.debit_cents=CASE WHEN t.kind='dispatch' THEN t.gross_cents ELSE 0 END AND l.credit_cents=CASE WHEN t.kind='dispatch' THEN 0 ELSE t.gross_cents END)) OR
    (l.purpose='opening_transfer_transit' AND EXISTS(SELECT FROM crest.opening_transfer_settlements t JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(t.business_id,t.component_id) JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id) WHERE(t.business_id,t.id)=(business,l.opening_transfer_settlement_id) AND e.opening_transfer_settlement_id=t.id AND e.business_transfer_leg_id IS NULL AND c.source_kind='transfer_transit' AND c.account_id=l.account_id AND t.actual_on=e.effective_on AND t.actual_on>=o.cutover_on AND e.template='P18' AND l.debit_cents=0 AND l.credit_cents=t.gross_cents)) OR
    (l.purpose='collection_failure_money' AND EXISTS(SELECT FROM crest.collection_failures f
     WHERE(f.business_id,f.id,f.money_account_id)=(business,e.collection_failure_id,l.account_id) AND f.kind='recording_error'))) AS covered
  FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
  WHERE l.business_id=business AND e.effective_on<=as_of
 ),ledger AS (
  SELECT account_id,sum(debit_cents::numeric-credit_cents) AS cents,count(*) FILTER(WHERE NOT covered) AS uncovered,
   count(*) FILTER(WHERE effective_on>=period.starts_on) AS period_count FROM lines GROUP BY account_id
 ),opening AS (
  SELECT c.account_id,sum(c.debit_cents::numeric-c.credit_cents) AS cents,count(*) AS n
  FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE c.business_id=business AND o.cutover_on<=as_of GROUP BY c.account_id
 ),money AS (
  SELECT m.account_id,sum(m.signed_cents::numeric) AS cents,count(*) AS n FROM crest.money_movements m
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=business AND e.effective_on<=as_of GROUP BY m.account_id
 ),corrections AS (
  SELECT f.money_account_id AS account_id,-sum(f.cents::numeric) AS cents,count(*) AS n FROM crest.collection_failures f
  JOIN crest.financial_events e ON(e.business_id,e.collection_failure_id)=(f.business_id,f.id)
  WHERE f.business_id=business AND f.kind='recording_error' AND e.effective_on<=as_of GROUP BY f.money_account_id
 ),transfer_activity AS (
  SELECT m.account_id,sum(CASE WHEN t.kind='dispatch' THEN t.gross_cents::numeric ELSE -t.gross_cents::numeric END) AS cents,count(*) AS n
  FROM crest.business_transfer_legs t JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(t.business_id,t.id)
  JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(t.business_id,t.transit_mapping_id)
  WHERE t.business_id=business AND t.kind IN('dispatch','arrival','return') AND e.effective_on<=as_of AND m.purpose='transfer_transit' GROUP BY m.account_id
  UNION ALL
  SELECT c.account_id,-sum(t.gross_cents::numeric),count(*) FROM crest.opening_transfer_settlements t
  JOIN crest.financial_events e ON(e.business_id,e.opening_transfer_settlement_id)=(t.business_id,t.id)
  JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(t.business_id,t.component_id)
  JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE t.business_id=business AND c.source_kind='transfer_transit' AND e.effective_on<=as_of AND o.cutover_on<=as_of GROUP BY c.account_id
 ),transfers AS (SELECT account_id,sum(cents) AS cents,sum(n) AS n FROM transfer_activity GROUP BY account_id
 ),candidates AS (
  SELECT a.id,a.code,v.name,a.control_kind,a.normal_side,a.account_type,a.report_role,
   CASE WHEN a.control_kind='tax_payable' THEN 'tax_classification'
    WHEN a.control_kind IN('cash','checks') THEN 'cash_and_checks'
    WHEN a.control_kind='transfer_transit' THEN 'transit'
    WHEN a.control_kind='owner_custody' THEN 'owner_custody'
    WHEN a.account_type='liability' THEN 'debt_and_other_liabilities' ELSE 'assets_and_prepaids' END AS requirement,
   coalesce(l.cents,0) AS book,coalesce(o.cents,0) AS opening_cents,coalesce(o.n,0) AS opening_count,
   coalesce(m.cents,0) AS money_cents,coalesce(m.n,0) AS money_count,coalesce(c.cents,0) AS correction_cents,
   coalesce(c.n,0) AS correction_count,coalesce(t.cents,0) AS transfer_cents,coalesce(t.n,0) AS transfer_count,coalesce(l.uncovered,0) AS uncovered,coalesce(l.period_count,0) AS period_count,
   EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id
    AND ch.effective_from<=as_of AND ch.active AND ch.kind IN('cash','checks') AND NOT EXISTS(
     SELECT FROM crest.money_channel_versions later WHERE later.business_id=ch.business_id AND later.channel_id=ch.channel_id
      AND later.effective_from>ch.effective_from AND later.effective_from<=as_of)) AS physical_channel
  FROM crest.accounts a JOIN LATERAL(SELECT r.name FROM crest.account_versions r WHERE(r.business_id,r.account_id)=(a.business_id,a.id) ORDER BY r.version DESC LIMIT 1)v ON true
  LEFT JOIN ledger l ON l.account_id=a.id LEFT JOIN opening o ON o.account_id=a.id LEFT JOIN money m ON m.account_id=a.id LEFT JOIN corrections c ON c.account_id=a.id LEFT JOIN transfers t ON t.account_id=a.id
  WHERE a.business_id=business AND(a.control_kind IN('tax_payable','cash','checks','transfer_transit','owner_custody','fixed_asset','accumulated_depreciation','prepaid','debt','due_owner')
   OR(a.control_kind IS NULL AND a.account_type IN('asset','liability')))
   AND((a.created_at AT TIME ZONE period.time_zone)::date<=as_of OR l.account_id IS NOT NULL OR o.account_id IS NOT NULL OR m.account_id IS NOT NULL
    OR EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id AND ch.effective_from<=as_of))
  ORDER BY a.id LIMIT 513
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',x.id,'code',x.code,'name',x.name,'controlKind',x.control_kind,'normalSide',x.normal_side,'accountType',x.account_type,'reportRole',x.report_role,
  'requirement',x.requirement,'bookCents',x.book::text,'openingCents',x.opening_cents::text,'openingComponentCount',x.opening_count::text,
  'moneyCents',x.money_cents::text,'moneyMovementCount',x.money_count::text,'recordingErrorCents',x.correction_cents::text,'recordingErrorCount',x.correction_count::text,
  'transferCents',x.transfer_cents::text,'transferLegCount',x.transfer_count::text,
  'periodLineCount',x.period_count::text,'uncoveredLineCount',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE x.uncovered::text END,
  'sourceCents',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE(x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents)::text END,
  'sourceState',CASE WHEN x.control_kind='tax_payable' THEN 'kernel_verified' WHEN x.uncovered>0 THEN 'unavailable'
   WHEN x.book<>x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents THEN 'mismatch'
   WHEN x.control_kind IN('cash','owner_custody','transfer_transit') AND x.book<0 THEN 'economic_violation' ELSE 'matched' END,
  'activePhysicalChannel',x.physical_channel,'evidenceRequired',x.book<>0 OR x.opening_count>0 OR x.period_count>0 OR x.physical_channel
 ) ORDER BY x.id),'[]'::jsonb) INTO rows FROM candidates x;
 IF jsonb_array_length(rows)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-balance-control-inventory.v2','businessId',business,'periodId',period.id,
  'periodGeneration',current_generation::text,'periodState',CASE WHEN current_generation%2=1 THEN 'locked' ELSE 'open' END,
  'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'asOfOn',as_of,'observedBusinessOn',today,
  'periodElapsed',period.through_on<today,'rows',rows,'arithmeticInventoryComplete',true,'taxArithmeticVerified',true,
  'physicalEvidenceVerified',false,'classificationReviewVerified',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to((body-'observedBusinessOn')::text,'UTF8')),'hex'));
END $controls$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150 typed fee/transfer journal; legacy17 stays unchanged.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_private.fictional_journal_body_v17(uuid,date,uuid,uuid,integer,text)') AND proowner='crest_schema_owner'::regrole AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='94461041a993052ef5a7d1c7cde52e94ab71f6e260c06106c54dbf7823e2141c') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_JOURNAL_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_private.fictional_journal_body_v18(requested_business uuid,through_on date,requested_account uuid,after_line uuid,page_limit integer,expected_source_sha256 text) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $journal$
DECLARE body jsonb; found_cursor boolean; source_sha text;
BEGIN
 IF page_limit IS NULL OR page_limit NOT BETWEEN 1 AND 100
  OR (after_line IS NULL) IS DISTINCT FROM (expected_source_sha256 IS NULL)
  OR (expected_source_sha256 IS NOT NULL AND expected_source_sha256!~'^[a-f0-9]{64}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF requested_account IS NOT NULL AND NOT EXISTS(SELECT FROM crest.accounts WHERE business_id=requested_business AND id=requested_account)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_ACCOUNT_REQUIRED'; END IF;
 WITH ledger AS MATERIALIZED (
  SELECT line.id AS line_id,event.id AS event_id,entry.id AS entry_id,event.effective_on,
   CASE WHEN event.template='P27' THEN 0 ELSE 1 END AS opening_order,groups.commit_sequence,event.event_sequence,entry.entry_sequence,
   event.template,line.purpose,line.account_id,account.code,version.name,line.debit_cents,line.credit_cents,
   groups.operation_id,
   jsonb_build_object('kind',CASE WHEN event.refund_transfer_adjustment_id IS NOT NULL THEN 'refund_transfer_adjustment' ELSE CASE event.template
    WHEN 'P01' THEN 'invoice' WHEN 'P02' THEN 'invoice' WHEN 'P03' THEN 'payment'
    WHEN 'P04' THEN 'fund_application' WHEN 'P05' THEN 'unapplication' WHEN 'P06' THEN 'tip_realization'
    WHEN 'P07' THEN 'invoice_credit' WHEN 'P08' THEN 'service_refund' WHEN 'P09' THEN 'excess_return'
    WHEN 'P10' THEN 'tip_return' WHEN 'P11' THEN CASE WHEN event.collection_failure_id IS NOT NULL THEN 'collection_failure'
     WHEN event.collection_failure_recredit_id IS NOT NULL THEN 'collection_failure_recredit' ELSE 'collection_failure_settlement' END
    WHEN 'P12' THEN 'posted_expense' WHEN 'P14' THEN 'supplier_payable' WHEN 'P15' THEN 'supplier_settlement'
    WHEN 'P17' THEN 'business_transfer_leg' WHEN 'P19' THEN 'business_transfer_leg' WHEN 'P18' THEN CASE WHEN event.opening_transfer_settlement_id IS NOT NULL THEN 'opening_transfer_settlement' ELSE 'business_transfer_leg' END WHEN 'P20' THEN 'money_account_fee' WHEN 'P27' THEN 'opening_cutover' END END,
    'id',coalesce(event.invoice_id,event.payment_id,event.fund_application_id,event.unapplication_id,event.tip_realization_id,
     event.invoice_credit_id,event.service_refund_id,event.excess_return_id,event.tip_return_id,event.refund_transfer_adjustment_id,event.collection_failure_id,
     event.collection_failure_recredit_id,event.collection_failure_settlement_id,event.posted_expense_id,
     event.supplier_payable_id,event.supplier_payable_settlement_id,event.opening_cutover_id,event.business_transfer_leg_id,event.opening_transfer_settlement_id,event.money_account_fee_id))
    ||CASE WHEN event.template='P27' THEN jsonb_build_object('componentId',component.id,'componentKind',component.source_kind,
      'sourceId',component.source_id,'sourceItemId',component.source_item_id,'sourceVersion',component.basis->>'sourceVersion',
      'sourceSha256',component.basis->>'sourceSha256') ELSE '{}'::jsonb END AS source,
   refs.value AS source_references,
   sum(line.debit_cents::numeric-line.credit_cents::numeric) OVER(PARTITION BY line.account_id
    ORDER BY event.effective_on,CASE WHEN event.template='P27' THEN 0 ELSE 1 END,groups.commit_sequence,
     event.event_sequence,entry.entry_sequence,line.id ROWS UNBOUNDED PRECEDING)::text AS running_balance
  FROM crest.journal_lines line
  JOIN crest.journal_entries entry ON entry.business_id=line.business_id AND entry.id=line.entry_id
  JOIN crest.financial_events event ON event.business_id=entry.business_id AND event.id=entry.event_id
  JOIN crest.atomic_finance_groups groups ON groups.business_id=event.business_id AND groups.id=event.group_id
  JOIN crest.accounts account ON account.business_id=line.business_id AND account.id=line.account_id
  JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE v.business_id=account.business_id AND v.account_id=account.id
   ORDER BY v.version DESC LIMIT 1) version ON true
  LEFT JOIN crest.opening_posted_components component ON component.business_id=line.business_id AND component.id=line.opening_component_id
  LEFT JOIN crest.customer_fund_applications application ON application.business_id=event.business_id AND application.id=event.fund_application_id
  LEFT JOIN crest.receivable_items receivable ON receivable.business_id=line.business_id AND receivable.id=coalesce(line.receivable_id,application.receivable_id)
  LEFT JOIN crest.excess_receipt_returns returned ON returned.business_id=event.business_id AND returned.id=event.excess_return_id
  LEFT JOIN crest.refund_transfer_adjustments adjustment ON adjustment.business_id=event.business_id AND adjustment.id=event.refund_transfer_adjustment_id
  LEFT JOIN crest.customer_fund_lots lot ON lot.business_id=line.business_id AND lot.id=coalesce(line.fund_lot_id,application.fund_lot_id,returned.fund_lot_id,adjustment.fund_lot_id)
  LEFT JOIN crest.supplier_payable_settlements settlement ON settlement.business_id=event.business_id AND settlement.id=event.supplier_payable_settlement_id
  LEFT JOIN crest.supplier_payables payable ON payable.business_id=line.business_id AND payable.id=coalesce(line.supplier_payable_id,settlement.payable_id)
  LEFT JOIN crest.business_transfer_legs transfer_leg ON(transfer_leg.business_id,transfer_leg.id)=(event.business_id,event.business_transfer_leg_id)
  LEFT JOIN crest.opening_transfer_settlements opening_transfer ON(opening_transfer.business_id,opening_transfer.id)=(event.business_id,event.opening_transfer_settlement_id)
  LEFT JOIN crest.money_account_fees money_fee ON(money_fee.business_id,money_fee.id)=(event.business_id,event.money_account_fee_id)
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(jsonb_build_object('kind',r.kind,'id',r.id) ORDER BY r.kind COLLATE "C",r.id),'[]'::jsonb) AS value
   FROM(SELECT DISTINCT kind,id FROM(VALUES
    ('invoice',coalesce(event.invoice_id,receivable.invoice_id)),('invoice_item',line.invoice_item_id),('payment',event.payment_id),
    ('posted_expense',event.posted_expense_id),('receivable',receivable.id),('money_movement',line.money_movement_id),
    ('allocation',line.allocation_event_id),('unapplication',coalesce(line.unapplication_id,event.unapplication_id)),
    ('fund_lot',lot.id),('funding_origin',lot.origin_id),('funding_partition',lot.parent_partition_id),
    ('fund_application',coalesce(line.fund_application_id,event.fund_application_id)),('tip_realization',coalesce(line.tip_realization_id,event.tip_realization_id)),
    ('invoice_credit',event.invoice_credit_id),('service_refund',event.service_refund_id),('excess_return',event.excess_return_id),('tip_return',event.tip_return_id),
    ('collection_failure',event.collection_failure_id),('collection_failure_component',line.collection_failure_component_id),
    ('refund_transfer_adjustment',event.refund_transfer_adjustment_id),('collection_failure_recredit',event.collection_failure_recredit_id),
    ('prior_refund_event',adjustment.prior_event_id),('original_refund_event',adjustment.original_event_id),
    ('collection_failure_settlement',event.collection_failure_settlement_id),('collection_failure_settlement_component',line.collection_failure_settlement_component_id),
    ('supplier_bill',payable.bill_id),('supplier_payable',payable.id),('supplier_settlement',settlement.id),
    ('opening_cutover',event.opening_cutover_id),('opening_cutover',lot.opening_cutover_id),('opening_cutover',payable.opening_cutover_id),
    ('opening_component',component.id),('opening_source',component.source_id),('opening_item',component.source_item_id),
    ('opening_receivable_origin',receivable.opening_origin_id),('opening_funds_item',lot.opening_item_id),('opening_supplier_bill',payable.opening_bill_id),
    ('customer',coalesce(receivable.customer_id,lot.customer_id,component.customer_id)),
    ('business_transfer_leg',event.business_transfer_leg_id),('business_transfer',transfer_leg.transfer_id),
    ('opening_transfer_settlement',event.opening_transfer_settlement_id),('opening_component',opening_transfer.component_id),
    ('money_account_fee',event.money_account_fee_id),('fee_component',money_fee.fee_component_id)
   ) candidate(kind,id) WHERE id IS NOT NULL) r
  ) refs
  WHERE line.business_id=requested_business AND event.effective_on<=through_on
   AND (requested_account IS NULL OR line.account_id=requested_account)
 ), ordered AS MATERIALIZED (
  SELECT *,row_number() OVER(ORDER BY effective_on,opening_order,commit_sequence,event_sequence,entry_sequence,line_id) AS position
  FROM ledger
 ), snapshot AS (
  SELECT encode(sha256(convert_to(jsonb_build_array(requested_business,through_on,requested_account,
   coalesce(jsonb_agg(to_jsonb(ordered) ORDER BY position),'[]'::jsonb))::text,'UTF8')),'hex') AS sha FROM ordered
 ), page AS MATERIALIZED (
  SELECT * FROM ordered WHERE after_line IS NULL OR position>(SELECT position FROM ordered WHERE line_id=after_line)
  ORDER BY position LIMIT page_limit+1
 ), listed AS (
  SELECT * FROM page ORDER BY position LIMIT page_limit
 )
 SELECT jsonb_build_object('rows',(SELECT coalesce(jsonb_agg(jsonb_build_object(
  'lineId',line_id,'eventId',event_id,'entryId',entry_id,'effectiveOn',effective_on,'commitSequence',commit_sequence::text,
  'eventSequence',event_sequence::text,'entrySequence',entry_sequence::text,'template',template,'purpose',purpose,
  'accountId',account_id,'code',code,'name',name,'debitCents',debit_cents::text,'creditCents',credit_cents::text,
  'runningBalanceCents',running_balance,'operationId',operation_id,'source',source,'references',source_references) ORDER BY position),'[]'::jsonb) FROM listed),
  'hasMore',(SELECT count(*)>page_limit FROM page),'nextAfterLineId',CASE WHEN(SELECT count(*)>page_limit FROM page)
    THEN(SELECT line_id FROM listed ORDER BY position DESC LIMIT 1) END,'sourceSha256',snapshot.sha),
  after_line IS NULL OR EXISTS(SELECT FROM ordered WHERE line_id=after_line),snapshot.sha
 INTO body,found_cursor,source_sha FROM snapshot;
 IF NOT found_cursor THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF expected_source_sha256 IS NOT NULL AND expected_source_sha256<>source_sha
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='FINANCE_REPORT_SNAPSHOT_CHANGED'; END IF;
 RETURN body;
END $journal$;
REVOKE ALL ON FUNCTION crest_private.fictional_journal_body_v18(uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fictional_journal_body_v18(uuid,date,uuid,uuid,integer,text) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_journal_v18(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date,
 requested_account uuid,after_line uuid,page_limit integer,expected_source_sha256 text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.fictional_fee_report_context(requested_business,selected,zone)||
  crest_private.fictional_journal_body_v18(requested_business,selected,requested_account,after_line,page_limit,expected_source_sha256)
  ||jsonb_build_object('schemaVersion',18) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_journal_v18(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text) FROM PUBLIC;

GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.read_fictional_receivable_aging(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='ac33257b4d1848d02a2cf0ac5eef00df3b42d7db812b66ca0790466451e4012d') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_SUBLEDGER_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_commands.read_fictional_receivable_aging_with_fees(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, through_on date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';
 selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 -- Validate all posted controls and derive balances in the same SQL snapshot.
 WITH verified AS MATERIALIZED (
  SELECT crest_private.fictional_fee_report_context(requested_business,selected,zone) AS context
 ), outstanding AS MATERIALIZED (
  SELECT r.id, i.id AS invoice_id, i.invoice_number, i.issued_on, r.due_on,
   r.customer_id,CASE WHEN issue.source_kind='opening' THEN customer.display_name ELSE i.customer_snapshot->>'displayName' END AS customer_name,
   issue.opening_origin_id,issue.cutover_id,issue.legacy_reference,issue.effective_on AS opened_on,
   r.original_cents::numeric+coalesce(d.change_cents,0) AS cents,
   greatest(selected-r.due_on,0) AS overdue
  FROM crest.receivable_items r
  LEFT JOIN crest.invoices i ON (i.business_id,i.id,i.customer_id)=(r.business_id,r.invoice_id,r.customer_id)
  JOIN crest.customers customer ON customer.business_id=r.business_id AND customer.id=r.customer_id
  JOIN LATERAL crest_private.receivable_origin(r) issue ON true
  LEFT JOIN LATERAL (
   SELECT sum(signed_cents) AS change_cents FROM crest_private.receivable_posted_deltas(r.business_id,r.id)
   WHERE effective_on<=selected
  ) d ON true
  WHERE r.business_id=requested_business AND issue.effective_on<=selected
 ), open_items AS MATERIALIZED (
  SELECT * FROM outstanding WHERE cents>0
 ), first_page AS (
  SELECT * FROM open_items ORDER BY due_on,id LIMIT 100
 ), totals AS (
  SELECT count(*)::text AS count,coalesce(sum(cents),0)::text AS total,
   coalesce(sum(cents) FILTER(WHERE overdue=0),0)::text AS current_amount,
   coalesce(sum(cents) FILTER(WHERE overdue BETWEEN 1 AND 30),0)::text AS days_1_30,
   coalesce(sum(cents) FILTER(WHERE overdue BETWEEN 31 AND 60),0)::text AS days_31_60,
   coalesce(sum(cents) FILTER(WHERE overdue BETWEEN 61 AND 90),0)::text AS days_61_90,
   coalesce(sum(cents) FILTER(WHERE overdue>90),0)::text AS days_91_plus
  FROM open_items
 )
 SELECT jsonb_build_object('schemaVersion',CASE WHEN EXISTS(SELECT FROM outstanding WHERE opening_origin_id IS NOT NULL) THEN 2 ELSE 1 END,'businessId',requested_business,'throughOn',v.context->>'throughOn',
   'observedAt',v.context->>'observedAt','timeZone',zone,'currency','USD',
   'scope',CASE WHEN EXISTS(SELECT FROM outstanding WHERE opening_origin_id IS NOT NULL) THEN 'posted-receivables' ELSE 'posted-invoices' END,'itemCount',t.count,'totalCents',t.total,
   'buckets',jsonb_build_object('current',t.current_amount,'days1To30',t.days_1_30,'days31To60',t.days_31_60,
    'days61To90',t.days_61_90,'days91Plus',t.days_91_plus),
   'rows',coalesce((
    SELECT jsonb_agg(jsonb_build_object('receivableId',p.id,'invoiceId',p.invoice_id,'invoiceNumber',p.invoice_number,
     'customerId',p.customer_id,'customerName',p.customer_name,'issuedOn',to_char(p.issued_on,'YYYY-MM-DD'),
     'dueOn',to_char(p.due_on,'YYYY-MM-DD'),'outstandingCents',p.cents::text,'daysOverdue',p.overdue)
     || CASE WHEN p.opening_origin_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('opening',jsonb_build_object(
      'originId',p.opening_origin_id,'cutoverId',p.cutover_id,'reference',p.legacy_reference,'openedOn',to_char(p.opened_on,'YYYY-MM-DD'))) END
     ORDER BY p.due_on,p.id) FROM first_page p
   ),'[]'::jsonb))
 INTO result FROM verified v CROSS JOIN totals t;
 RETURN result;
END $function$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_receivable_aging_with_fees(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.read_fictional_customer_funds(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='79b50b837e91708f2ee0720e0d7dc14b202861b8c766221176bc479ec10142e2') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_SUBLEDGER_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_commands.read_fictional_customer_funds_with_fees(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $funds$
DECLARE auth jsonb; zone text; selected date; result jsonb; ties boolean;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';
 selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH verified AS MATERIALIZED (
  SELECT crest_private.fictional_fee_report_context(requested_business,selected,zone) AS context
 ), ledger AS MATERIALIZED (
  SELECT j.fund_lot_id,sum(j.credit_cents::numeric-j.debit_cents::numeric) AS cents
  FROM crest.journal_lines j
  JOIN crest.accounts a ON (a.business_id,a.id)=(j.business_id,j.account_id)
  JOIN crest.journal_entries entry ON (entry.business_id,entry.id)=(j.business_id,j.entry_id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(entry.business_id,entry.event_id)
  WHERE j.business_id=requested_business AND a.code='2000' AND e.effective_on<=selected
   AND j.refund_transfer_adjustment_id IS NULL
  GROUP BY j.fund_lot_id
 ), lots AS MATERIALIZED (
  SELECT l.id,l.origin_id,l.customer_id,c.display_name,e.effective_on,d.cents,
   l.opening_cutover_id,l.opening_item_id,original.external_id AS original_reference,
   CASE WHEN l.opening_item_id IS NOT NULL THEN least(d.cents,l.opening_refundable_cents::numeric-coalesce((
    SELECT sum(returned.cents::numeric) FROM crest.excess_receipt_returns returned
    JOIN crest.customer_fund_lots descendant ON descendant.business_id=returned.business_id AND descendant.id=returned.fund_lot_id
    JOIN crest.financial_events outgoing ON outgoing.business_id=returned.business_id AND outgoing.excess_return_id=returned.id
    WHERE descendant.business_id=l.business_id AND descendant.origin_id=l.origin_id AND descendant.parent_partition_id=l.parent_partition_id
     AND outgoing.effective_on<=selected
   ),0)) END AS refundable_cents
  FROM ledger d
  JOIN crest.customer_fund_lots l ON (l.business_id,l.id)=(requested_business,d.fund_lot_id)
  JOIN crest.customers c ON (c.business_id,c.id)=(l.business_id,l.customer_id)
  JOIN crest.funding_origins root ON root.business_id=l.business_id AND root.id=l.origin_id
  LEFT JOIN crest.opening_funds_origins original ON original.business_id=root.business_id AND original.id=root.opening_root_id
  JOIN crest.financial_events e ON e.business_id=l.business_id AND (e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id OR e.id=l.receipt_tip_event_id OR e.id=l.collection_failure_recredit_event_id OR (e.template='P27' AND e.opening_cutover_id=l.opening_cutover_id AND l.opening_item_id IS NOT NULL) OR EXISTS(SELECT FROM crest.collection_failure_settlement_components cc
    WHERE (cc.business_id,cc.id,cc.settlement_id)=(l.business_id,l.collection_failure_settlement_component_id,e.collection_failure_settlement_id)))
  WHERE d.cents>0 AND e.effective_on<=selected
 ), totals AS (
  SELECT count(*)::text AS count,coalesce(sum(cents),0) AS cents FROM lots
 )
 SELECT jsonb_build_object('schemaVersion',CASE WHEN(v.context->'coverage'->>'openingBalancesIncluded')::boolean THEN 2 ELSE 1 END,'businessId',requested_business,'throughOn',v.context->>'throughOn',
   'observedAt',v.context->>'observedAt','timeZone',zone,'currency','USD',
   'lotCount',t.count,'totalCents',t.cents::text,'rows',coalesce((
    SELECT jsonb_agg(jsonb_build_object('lotId',p.id,'originId',p.origin_id,'customerId',p.customer_id,
     'customerName',p.display_name,'heldOn',to_char(p.effective_on,'YYYY-MM-DD'),'heldCents',p.cents::text)
     || CASE WHEN p.opening_cutover_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('opening',jsonb_build_object(
      'cutoverId',p.opening_cutover_id,'itemId',p.opening_item_id,'reference',p.original_reference,
      'openedOn',to_char(p.effective_on,'YYYY-MM-DD'),'refundableCents',p.refundable_cents::text)) END
     ORDER BY p.effective_on,p.id)
    FROM (SELECT * FROM lots ORDER BY effective_on,id LIMIT 100) p
   ),'[]'::jsonb)),
   t.cents=(SELECT coalesce(sum(cents),0) FROM ledger)
    AND NOT EXISTS(SELECT FROM ledger WHERE fund_lot_id IS NULL OR cents<0)
    AND NOT EXISTS(SELECT FROM lots WHERE refundable_cents<0)
 INTO result,ties FROM verified v CROSS JOIN totals t;
 IF ties IS DISTINCT FROM true THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CUSTOMER_FUNDS_CONTROL_FAILED';
 END IF;
 RETURN result;
END $funds$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_customer_funds_with_fees(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150: keep count source binding on the fee-aware balance context.
-- Original operation, receipt, immutable history and authority semantics are preserved.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.save_fictional_period_close_physical_count(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='833e1078b7fb3f5adbe717ffca1a56b2e04486e46bb8eab9fb7e5a10b4baffee') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_PERIOD_COUNT_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_commands.save_fictional_period_close_physical_count_with_fees(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 epoch uuid,operation uuid,expected_revision bigint,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE digest text;claimed uuid;existing crest_private.operations;inventory jsonb;account jsonb;item jsonb;items jsonb;stored crest.period_close_physical_counts;
 total numeric:=0;postdated boolean:=false;latest bigint;ordinal integer:=0;kind text;receipt jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR expected_revision IS NULL OR expected_revision NOT BETWEEN 0 AND 9223372036854775806 OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>2097152
  OR NOT body?&ARRAY['schemaVersion','businessId','periodId','periodGeneration','accountId','sourceSha256','asOfOn','observedAt','reason','evidence','detail']
  OR body-ARRAY['schemaVersion','businessId','periodId','periodGeneration','accountId','sourceSha256','asOfOn','observedAt','reason','evidence','detail']<>'{}'
  OR body->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR body->>'businessId' IS DISTINCT FROM business::text
  OR crest_private.opening_worksheet_note(body->'reason') IS NOT TRUE OR crest_private.opening_worksheet_document(body->'evidence') IS NOT TRUE
  OR body->>'periodGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR body->>'observedAt'!~'^\d{4}-\d{2}-\d{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]\.\d{6}Z$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period_close_count.save',1,business,actor,epoch,expected_revision::text,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.period_close_count.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.period_close_count.save' AND o.state='committed';
  IF NOT FOUND OR(existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);
 IF inventory->>'periodState'<>'open' OR inventory->'periodElapsed'<>'true'::jsonb OR inventory->>'asOfOn' IS DISTINCT FROM inventory->>'throughOn'
  OR body->>'sourceSha256' IS DISTINCT FROM inventory->>'sourceSha256' OR body->>'asOfOn' IS DISTINCT FROM inventory->>'asOfOn'
  OR ((body->>'observedAt')::timestamptz AT TIME ZONE(inventory->>'timeZone'))::date IS DISTINCT FROM (inventory->>'asOfOn')::date
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_COUNT_SOURCE_CONFLICT'; END IF;
 SELECT value INTO account FROM jsonb_array_elements(inventory->'rows') WHERE value->>'accountId'=body->>'accountId';
 IF account IS NULL OR account->>'controlKind' NOT IN('cash','checks') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_ACCOUNT_REQUIRED'; END IF;
 kind:=CASE WHEN account->>'controlKind'='cash' THEN 'cash_count' ELSE 'check_inventory' END;
 SELECT coalesce(max(c.revision),0) INTO latest FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,(body->>'periodId')::uuid,(body->>'accountId')::uuid);
 IF latest<>expected_revision THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_COUNT_REVISION_CONFLICT'; END IF;
 IF jsonb_typeof(body->'detail') IS DISTINCT FROM 'object' OR body->'detail'->>'kind' IS DISTINCT FROM kind
  OR (body->'detail')-ARRAY['kind',CASE WHEN kind='cash_count' THEN 'locations' ELSE 'checks' END]<>'{}'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 items:=body->'detail'->(CASE WHEN kind='cash_count' THEN 'locations' ELSE 'checks' END);
 IF jsonb_typeof(items) IS DISTINCT FROM 'array' OR jsonb_array_length(items)>(CASE WHEN kind='cash_count' THEN 128 ELSE 1000 END) OR(kind='cash_count' AND jsonb_array_length(items)=0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR jsonb_typeof(item->'amountCents') IS DISTINCT FROM 'string' OR item->>'amountCents'!~'^(0|[1-9][0-9]{0,18})$'
   OR(item->>'amountCents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
  total:=total+(item->>'amountCents')::numeric;
  IF kind='cash_count' THEN
   IF NOT item?&ARRAY['itemId','location','amountCents'] OR item-ARRAY['itemId','location','amountCents']<>'{}' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
  ELSE
   IF NOT item?&ARRAY['itemId','sourceNamespace','externalId','payer','receivedOn','datedOn','amountCents','evidence'] OR item-ARRAY['itemId','sourceNamespace','externalId','payer','receivedOn','datedOn','amountCents','evidence']<>'{}'
    OR(item->>'amountCents')::bigint<=0 OR(item->>'receivedOn')::date>(inventory->>'asOfOn')::date OR crest_private.opening_worksheet_document(item->'evidence') IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
   postdated:=postdated OR(item->>'datedOn')::date>(inventory->>'asOfOn')::date;
  END IF;
 END LOOP;
 -- The collector intentionally clears operation scope. Restore it before append.
 PERFORM set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest.period_close_physical_counts(business_id,period_id,account_id,revision,period_generation,source_sha256,as_of_on,time_zone,observed_at,kind,book_cents,counted_cents,source_state,review_state,evidence_reference,evidence_sha256,reason,operation_id,recovery_epoch,audit_event_id,recorded_by)
 VALUES(business,(body->>'periodId')::uuid,(body->>'accountId')::uuid,expected_revision+1,(body->>'periodGeneration')::bigint,inventory->>'sourceSha256',(body->>'asOfOn')::date,inventory->>'timeZone',(body->>'observedAt')::timestamptz,kind,(account->>'bookCents')::numeric,total,account->>'sourceState',CASE WHEN total=(account->>'bookCents')::numeric AND account->>'sourceState'='matched' AND NOT postdated THEN 'review_ready' ELSE 'needs_review' END,body->'evidence'->>'reference',body->'evidence'->>'sha256',body->>'reason',operation,epoch,gen_random_uuid(),actor) RETURNING * INTO stored;
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
  ordinal:=ordinal+1;
  IF kind='cash_count' THEN
   INSERT INTO crest.period_close_cash_count_locations(business_id,count_id,sequence,item_id,location,amount_cents) VALUES(business,stored.id,ordinal,(item->>'itemId')::uuid,item->>'location',(item->>'amountCents')::bigint);
  ELSE
   INSERT INTO crest.period_close_check_count_items(business_id,count_id,sequence,item_id,source_namespace,external_id,payer,received_on,dated_on,amount_cents,evidence_reference,evidence_sha256)
   VALUES(business,stored.id,ordinal,(item->>'itemId')::uuid,item->>'sourceNamespace',item->>'externalId',item->>'payer',(item->>'receivedOn')::date,(item->>'datedOn')::date,(item->>'amountCents')::bigint,item->'evidence'->>'reference',item->'evidence'->>'sha256');
  END IF;
 END LOOP;
 receipt:=crest_private.period_close_physical_count_receipt(stored);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(stored.audit_event_id,business,operation,actor,actor,'period_close_physical_counts',stored.id,stored.revision,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE(o.business_id,o.operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_physical_count_with_fees(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) FROM PUBLIC;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.read_fictional_period_close_physical_counts(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='dcf8583894a2647210f06223440d401ac5209b749cafebf6af214a1a9d8a6b44') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_PERIOD_COUNT_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_counts_with_fees(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 WITH latest AS(SELECT DISTINCT ON(c.account_id)c.* FROM crest.period_close_physical_counts c
  WHERE(c.business_id,c.period_id)=(business,requested_period) ORDER BY c.account_id,c.revision DESC LIMIT 513)
 SELECT coalesce(jsonb_agg(crest_private.period_close_physical_count_view(c::crest.period_close_physical_counts,inventory) ORDER BY c.account_id),'[]'::jsonb) INTO rows FROM latest c;
 IF jsonb_array_length(rows)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-physical-counts.v1','businessId',business,'periodId',requested_period,
  'periodGeneration',expected_generation::text,'sourceSha256',inventory->>'sourceSha256','rows',rows,'latestInventoryComplete',true,'lockPerformed',false,'completeBooks',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_with_fees(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.read_fictional_period_close_physical_count_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='9e3c57acf571fa35ee64c072ccafcc0bc65fb8165f8f59a497491c1d5cc37e41') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_PERIOD_COUNT_BASELINE_REQUIRED';END IF;END $baseline$;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_count_history_with_fees(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint,
 requested_account uuid,before_revision bigint,page_size integer
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE inventory jsonb;rows jsonb;body jsonb;more boolean;latest bigint;
BEGIN
 IF requested_account IS NULL OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR(before_revision IS NOT NULL AND before_revision<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF NOT EXISTS(SELECT FROM jsonb_array_elements(inventory->'rows') a WHERE a->>'accountId'=requested_account::text AND a->>'controlKind' IN('cash','checks')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_COUNT_SCOPE_REQUIRED'; END IF;
 SELECT coalesce(max(c.revision),0) INTO latest FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,requested_period,requested_account);
 WITH selected AS(SELECT c.* FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,requested_period,requested_account)
  AND(before_revision IS NULL OR c.revision<before_revision) ORDER BY c.revision DESC LIMIT page_size)
 SELECT coalesce(jsonb_agg(crest_private.period_close_physical_count_view(c::crest.period_close_physical_counts,inventory) ORDER BY c.revision DESC),'[]'::jsonb) INTO rows FROM selected c;
 SELECT EXISTS(SELECT FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,requested_period,requested_account)
  AND c.revision<coalesce((rows->-1->'receipt'->>'revision')::bigint,0)) INTO more;
 body:=jsonb_build_object('profile','crest.period-close-physical-count-history.v1','businessId',business,'periodId',requested_period,'periodGeneration',expected_generation::text,
  'accountId',requested_account,'sourceSha256',inventory->>'sourceSha256','latestRevision',latest::text,'beforeRevision',before_revision::text,
  'pageSize',page_size,'rows',rows,'hasMore',more,'lockPerformed',false,'completeBooks',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body;
END $history$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_with_fees(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- Held authenticated workspace reads. No bank credentials or personal balances.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_money_account_fee_options(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE auth jsonb;business_date date;channels jsonb;period jsonb;result jsonb;fee uuid;total bigint;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_DATE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 WITH eligible AS MATERIALIZED(
  SELECT v.*,a.code FROM(SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=actual_date ORDER BY c.channel_id,c.effective_from DESC)v
  JOIN crest.accounts a ON(a.business_id,a.id)=(v.business_id,v.account_id)
  WHERE v.id=crest_private.direct_receipt_channel(business,v.channel_id,actual_date,auth->>'timezone')
  ORDER BY v.label COLLATE "C",v.channel_id LIMIT 201
 ) SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('channelId',v.channel_id,'versionId',v.id,'version',v.version::text,'label',v.label,'kind',v.kind,'accountId',v.account_id,'accountCode',v.code,'maskedSuffix',v.masked_suffix,'providerNamespace',v.provider_namespace) ORDER BY v.label COLLATE "C",v.channel_id),'[]'::jsonb) INTO total,channels FROM eligible v;
 IF total>200 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='MONEY_ACCOUNT_FEE_OPTIONS_CAPACITY_REQUIRED';END IF;
 SELECT jsonb_build_object('id',p.id,'startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'generation',coalesce(l.generation,0)::text,'state',CASE WHEN l.state='locked' THEN 'locked' ELSE 'open' END) INTO period
 FROM crest.accounting_periods p LEFT JOIN LATERAL(SELECT k.generation,k.state FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id) ORDER BY k.generation DESC LIMIT 1)l ON true
 WHERE p.business_id=business AND p.time_zone=auth->>'timezone' AND actual_date BETWEEN p.starts_on AND p.through_on;
 fee:=crest_private.business_transfer_mapping(business,'fee',actual_date);
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',actual_date,'businessOn',business_date,'timeZone',auth->>'timezone','period',period,'channels',channels,'feeMappingId',fee,'unattributedEmbeddedFees',crest_private.has_unattributed_embedded_fees(business),'completeBooks',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $options$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_money_account_fee_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_money_account_fee_directory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,before_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE auth jsonb;result jsonb;rows jsonb;more boolean;cursor bigint;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF before_sequence IS NOT NULL AND before_sequence<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='MONEY_ACCOUNT_FEE_CURSOR_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 -- Dated immutable posting verification also works after the period closes.
 PERFORM crest_private.verify_fee_report_sources(business,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 WITH selected AS MATERIALIZED(
 SELECT f.*,g.commit_sequence,c.event_id,v.label,a.code,x.id_namespace,x.external_id,x.raw_reference
 FROM crest.money_account_fees f
 JOIN crest.fee_components c ON c.business_id=f.business_id AND c.id=f.fee_component_id
 JOIN crest.financial_events e ON e.business_id=c.business_id AND e.id=c.event_id
 JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id
 JOIN crest.money_channel_versions v ON v.business_id=f.business_id AND v.id=f.channel_version_id
 JOIN crest.accounts a ON a.business_id=v.business_id AND a.id=v.account_id
 JOIN crest.external_money_evidence x ON x.business_id=f.business_id AND x.id=f.debit_evidence_id
 WHERE f.business_id=business AND(before_sequence IS NULL OR g.commit_sequence<before_sequence)
 ORDER BY g.commit_sequence DESC LIMIT 51
 ),listed AS MATERIALIZED(SELECT * FROM selected ORDER BY commit_sequence DESC LIMIT 50)
 SELECT coalesce(jsonb_agg(jsonb_build_object('receipt',crest_private.money_account_fee_receipt(f),'commitSequence',l.commit_sequence::text,'channelLabel',l.label,'accountCode',l.code,
 'debitEvidence',jsonb_build_object('namespace',l.id_namespace,'id',l.external_id,'rawReference',l.raw_reference,'confirmation',l.debit_confirmation)) ORDER BY l.commit_sequence DESC),'[]'::jsonb),
 (SELECT count(*)>50 FROM selected),min(l.commit_sequence) INTO rows,more,cursor
 FROM listed l JOIN crest.money_account_fees f ON f.business_id=l.business_id AND f.id=l.id;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'rows',rows,'nextCursor',CASE WHEN more THEN cursor::text END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='MONEY_ACCOUNT_FEE_DIRECTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $directory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_money_account_fee_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150: dated provider identities include inactive channels for retained transfer provenance.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_transfer_fee_options(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE base jsonb;accounts jsonb;total bigint;
BEGIN
 base:=crest_commands.read_fictional_business_transfer_options($1,$2,$3,$4,$5,$6,$7,$8,$9);
 WITH candidates AS MATERIALIZED(
 SELECT DISTINCT ON(v.account_id,v.provider_namespace)v.account_id,v.provider_namespace,a.code,v.label
 FROM crest.money_channel_versions v JOIN crest.accounts a ON a.business_id=v.business_id AND a.id=v.account_id
 WHERE v.business_id=business AND v.effective_from<=actual_date AND v.kind IN('bank','wallet') AND v.ownership_scope='dedicated_business'
 ORDER BY v.account_id,v.provider_namespace,v.effective_from DESC,v.version DESC,v.id
 LIMIT 201
 ) SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('accountId',account_id,'providerNamespace',provider_namespace,'accountCode',code,'label',label) ORDER BY account_id,provider_namespace COLLATE "C"),'[]'::jsonb) INTO total,accounts FROM candidates;
 IF total>200 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='TRANSFER_FEE_OPTIONS_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN base||jsonb_build_object('schemaVersion',2,'feeAccounts',accounts);
END $options$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_transfer_fee_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150: explicit v27 financial download handoff. Old versions remain unchanged.
RESET ROLE;
DO $baseline$ BEGIN IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.record_posted_finance_export_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)') AND proowner='crest_command_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='b75000197985a348a3c69eb221f6e2120a1a81e9e15feee4d2048d09265aa7a1') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FEE_FINANCE_EXPORT_BASELINE_REQUIRED';END IF;END $baseline$;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v150(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>150
   OR app_release IS NULL OR app_release!~'^[a-f0-9]{40}$' OR observed_at IS NULL
   OR observed_at!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?\+00:00$'
   OR manifest_digest IS NULL OR manifest_digest!~'^[a-f0-9]{64}$' OR archive_digest IS NULL OR archive_digest!~'^[a-f0-9]{64}$'
   OR archive_bytes IS NULL OR archive_bytes NOT BETWEEN 1 AND 8388608 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 observed:=observed_at::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() OR observed<=clock_timestamp()-interval '2 minutes' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
   set_config('crest.operation_id',operation::text,true);
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v27','sourceSchemaVersion',source_version,
   'appReleaseId',app_release,'businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,
   'observedAt',observed_at,'manifestSha256',manifest_digest,'archiveSha256',archive_digest,'archiveBytes',archive_bytes);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.export_access',1,expected_epoch,
  encode(sha256(convert_to(scope::text,'UTF8')),'hex'),expected_actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'finance_export_accesses',operation,1,'authorized_handoff',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,
  'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=operation AND actor_id=expected_actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $handoff$;
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v150(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;

RESET ROLE;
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

RESET ROLE;
-- HELD150. Immutable per-item review only; no closing or financial posting.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY close_work_review_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type IN('finance.close_work_review.save','finance.close_work_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY close_work_review_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type IN('finance.close_work_review.save','finance.close_work_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY close_work_review_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type IN('finance.close_work_review.save','finance.close_work_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type IN('finance.close_work_review.save','finance.close_work_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY close_work_review_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.close_work_review.save','finance.close_work_review.retire'));
CREATE POLICY close_work_review_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND action IN('review','retire') AND entity_version=1 AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL
 AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.id=audit_events.entity_id AND o.operation_id=audit_events.operation_id AND o.state='pending' AND o.command_type=CASE WHEN action='review' THEN 'finance.close_work_review.save' ELSE 'finance.close_work_review.retire' END));
CREATE POLICY close_work_review_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.id=audit_events.entity_id AND o.operation_id=audit_events.operation_id AND o.command_type IN('finance.close_work_review.save','finance.close_work_review.retire')));
CREATE INDEX close_work_review_head ON crest_private.operations(business_id,(result->>'periodId'),(result->>'itemKind'),(result->>'itemId'),((result->>'reviewSequence')::bigint) DESC)
 WHERE command_type='finance.close_work_review.save' AND state='committed';
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.save_fictional_period_close_work_review(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 epoch uuid,operation uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE digest text;claimed uuid;existing crest_private.operations;workflow jsonb;item jsonb;prior jsonb;sequence bigint;receipt jsonb;audit_id uuid:=gen_random_uuid();recorded timestamptz;auth jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>16384
  OR NOT body?&ARRAY['periodId','periodGeneration','workflowSha256','itemKind','itemId','decision','reason','evidence','expectedPreviousOperationId']
  OR body-ARRAY['periodId','periodGeneration','workflowSha256','itemKind','itemId','decision','reason','evidence','expectedPreviousOperationId']<>'{}'
  OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR jsonb_typeof(body->'itemId') IS DISTINCT FROM 'string'
  OR (body->>'periodId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR (body->>'itemId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
  OR jsonb_typeof(body->'periodGeneration') IS DISTINCT FROM 'string' OR (body->>'periodGeneration')!~'^(0|[1-9][0-9]{0,18})$' OR (body->>'periodGeneration')::numeric>9223372036854775806
  OR jsonb_typeof(body->'workflowSha256') IS DISTINCT FROM 'string' OR (body->>'workflowSha256')!~'^[a-f0-9]{64}$'
  OR body->>'itemKind' IS NULL OR body->>'itemKind' NOT IN('pending_draft','unbilled_work','balance_account') OR body->>'decision' IS NULL OR body->>'decision' NOT IN('reviewed','disclose_for_qualified_close','verified','needs_review') OR (CASE WHEN body->>'itemKind'='balance_account' THEN body->>'decision' NOT IN('verified','needs_review') ELSE body->>'decision' NOT IN('reviewed','disclose_for_qualified_close') END)
  OR crest_private.opening_worksheet_note(body->'reason') IS NOT TRUE OR crest_private.opening_worksheet_document(body->'evidence') IS NOT TRUE
  OR(body->'expectedPreviousOperationId'<>'null'::jsonb AND(jsonb_typeof(body->'expectedPreviousOperationId') IS DISTINCT FROM 'string' OR (body->>'expectedPreviousOperationId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_REVIEW_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_work_review.save',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.close_work_review.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.close_work_review.save' AND o.state='committed';
  IF NOT FOUND OR(existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 IF body->>'itemKind'='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 -- Source readers clear their operation scope; restore this pending claim before its audit.
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF workflow->>'periodState'<>'open' OR (workflow->>'startsOn')::date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date OR workflow->>'sourceSha256' IS DISTINCT FROM body->>'workflowSha256'
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLOSE_WORK_SOURCE_CONFLICT';END IF;
 IF body->>'itemKind'='balance_account' THEN SELECT jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',workflow->>'asOfOn') INTO item FROM jsonb_array_elements(workflow->'rows') WHERE value->>'accountId'=body->>'itemId' AND value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit');ELSE SELECT value INTO item FROM jsonb_array_elements(workflow->(CASE WHEN body->>'itemKind'='pending_draft' THEN 'pendingDrafts' ELSE 'unbilledWork' END)) WHERE value->>(CASE WHEN body->>'itemKind'='pending_draft' THEN 'draftRevisionId' ELSE 'outcomeId' END)=body->>'itemId';END IF;
 IF body->>'itemKind'='balance_account' AND body->>'decision'='verified' AND item->>'sourceState' NOT IN('matched','kernel_verified') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_BALANCE_CONTROL_REQUIRED';END IF;
 IF item IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_WORK_ITEM_REQUIRED';END IF;
 IF body->>'itemKind'='unbilled_work' THEN item:=(item-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(item->'pendingDraftIds')::text);END IF;
 SELECT o.result INTO prior FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed'
  AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(body->>'periodId',body->>'itemKind',body->>'itemId') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF prior->>'operationId' IS DISTINCT FROM body->>'expectedPreviousOperationId' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLOSE_WORK_REVIEW_CONFLICT';END IF;
 sequence:=coalesce((prior->>'reviewSequence')::bigint,0)+1;recorded:=clock_timestamp();
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',operation,'recoveryEpoch',epoch,'periodId',body->>'periodId','periodGeneration',body->>'periodGeneration',
  'startsOn',workflow->>'startsOn','throughOn',workflow->>'throughOn','timeZone',workflow->>'timeZone','itemKind',body->>'itemKind','itemId',body->>'itemId','reviewSequence',sequence::text,'previousOperationId',body->'expectedPreviousOperationId','workflowSha256',body->>'workflowSha256','decision',body->>'decision',
  'item',item,'evidence',body->'evidence','reason',body->>'reason','auditEventId',audit_id,'recordedBy',actor,'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
 IF octet_length(receipt::text)>32768 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_REVIEW_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit_id,business,operation,actor,actor,'operations',claimed,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
CREATE FUNCTION crest_commands.lookup_fictional_period_close_work_review(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 review_epoch uuid,operation uuid,original_epoch uuid,period uuid,kind text,item uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;result jsonb;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR period IS NULL OR item IS NULL OR kind IS NULL OR kind NOT IN('pending_draft','unbilled_work','balance_account') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN result:=jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 ELSIF(saved.result->>'periodId',saved.result->>'itemKind',saved.result->>'itemId') IS DISTINCT FROM(period::text,kind,item::text) THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSIF saved.command_type='finance.close_work_review.retire' AND saved.result->>'originalEpoch'=original_epoch::text THEN result:=jsonb_build_object('state','retired','receipt',saved.result);
 ELSIF saved.command_type='finance.close_work_review.save' AND saved.recovery_epoch=original_epoch THEN result:=jsonb_build_object('state','committed','receipt',saved.result);
 ELSE result:=jsonb_build_object('state','conflict','reason','operation');END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);RETURN result;
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_period_close_work_review(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 review_epoch uuid,operation uuid,original_epoch uuid,period uuid,kind text,item uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid;audit_id uuid:=gen_random_uuid();receipt jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR period IS NULL OR item IS NULL OR kind IS NULL OR kind NOT IN('pending_draft','unbilled_work','balance_account') OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_ORIGINAL_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 receipt:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'periodId',period,'itemKind',kind,'itemId',item,'auditEventId',audit_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_work_review.retire',1,business,actor,receipt,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.close_work_review.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_commands.lookup_fictional_period_close_work_review($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
CREATE FUNCTION crest_commands.read_fictional_period_close_work_review_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint,kind text,item uuid,before_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE workflow jsonb;current_item jsonb;latest bigint;head uuid;rows jsonb;more boolean;cursor bigint;result jsonb;
BEGIN
 IF item IS NULL OR kind IS NULL OR kind NOT IN('pending_draft','unbilled_work','balance_account') OR(before_sequence IS NOT NULL AND before_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_HISTORY_REQUIRED';END IF;
 IF kind='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 IF kind='balance_account' THEN SELECT jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',workflow->>'asOfOn') INTO current_item FROM jsonb_array_elements(workflow->'rows') WHERE value->>'accountId'=item::text AND value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit');ELSE SELECT value INTO current_item FROM jsonb_array_elements(workflow->(CASE WHEN kind='pending_draft' THEN 'pendingDrafts' ELSE 'unbilledWork' END)) WHERE value->>(CASE WHEN kind='pending_draft' THEN 'draftRevisionId' ELSE 'outcomeId' END)=item::text;END IF;
 IF kind='unbilled_work' AND current_item IS NOT NULL THEN current_item:=(current_item-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(current_item->'pendingDraftIds')::text);END IF;
 SELECT(o.result->>'reviewSequence')::bigint,o.operation_id INTO latest,head FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed'
  AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(period::text,kind,item::text) ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF before_sequence IS NOT NULL AND(before_sequence>coalesce(latest,0) OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId',o.result->>'reviewSequence')=(period::text,kind,item::text,before_sequence::text))) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_HISTORY_REQUIRED';END IF;
 WITH selected AS MATERIALIZED(SELECT o.result FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(period::text,kind,item::text) AND(before_sequence IS NULL OR(o.result->>'reviewSequence')::bigint<before_sequence) ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 26),
 listed AS MATERIALIZED(SELECT s.* FROM selected s ORDER BY(s.result->>'reviewSequence')::bigint DESC LIMIT 25)
 SELECT coalesce(jsonb_agg(jsonb_build_object('receipt',l.result,'sourceCurrent',current_item IS NOT NULL AND l.result->>'reviewSequence'=latest::text AND l.result->>'periodGeneration'=generation::text AND l.result->>'workflowSha256'=workflow->>'sourceSha256' AND l.result->'item'=current_item) ORDER BY(l.result->>'reviewSequence')::bigint DESC),'[]'::jsonb),
 (SELECT count(*)>25 FROM selected),min((l.result->>'reviewSequence')::bigint) INTO rows,more,cursor FROM listed l;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'workflowSha256',workflow->>'sourceSha256','itemKind',kind,'itemId',item,'latestSequence',coalesce(latest,0)::text,'headOperationId',head,'currentItem',current_item,'rows',rows,'nextBeforeSequence',CASE WHEN more THEN cursor::text END,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(result::text)>2097152 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_HISTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_work_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_period_close_work_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,uuid),crest_commands.retire_fictional_period_close_work_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,uuid,text),crest_commands.read_fictional_period_close_work_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150. Derived disclosure inventory; no close or control waiver.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_work_disclosures(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $disclosures$
DECLARE workflow jsonb;rows jsonb;body jsonb;approved boolean;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 WITH items AS MATERIALIZED(
  SELECT 'pending_draft'::text AS kind,(v->>'draftRevisionId')::uuid AS id,v AS snapshot FROM jsonb_array_elements(workflow->'pendingDrafts')v
  UNION ALL
  SELECT 'unbilled_work',(v->>'outcomeId')::uuid,(v-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(v->'pendingDraftIds')::text) FROM jsonb_array_elements(workflow->'unbilledWork')v
 ),latest AS MATERIALIZED(
  SELECT DISTINCT ON(o.result->>'itemKind',o.result->>'itemId')o.operation_id,o.result AS receipt FROM crest_private.operations o
  WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND o.result->>'periodId'=period::text
  ORDER BY o.result->>'itemKind',o.result->>'itemId',(o.result->>'reviewSequence')::bigint DESC
 ),joined AS MATERIALIZED(
  SELECT i.kind,i.id,l.operation_id,l.receipt,
   coalesce(l.operation_id IS NOT NULL AND l.receipt->>'operationId'=l.operation_id::text AND l.receipt->>'businessId'=business::text
   AND l.receipt->>'periodGeneration'=generation::text AND l.receipt->>'workflowSha256'=workflow->>'sourceSha256' AND l.receipt->'item'=i.snapshot,false) AS current_source
  FROM items i LEFT JOIN latest l ON(l.receipt->>'itemKind',l.receipt->>'itemId')=(i.kind,i.id::text)
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('itemKind',j.kind,'itemId',j.id,'reviewOperationId',j.operation_id,'reviewSequence',coalesce(j.receipt->>'reviewSequence','0'),
  'decision',j.receipt->>'decision','sourceCurrent',j.current_source,'disclosureApproved',j.current_source AND j.receipt->>'decision'='disclose_for_qualified_close') ORDER BY j.kind COLLATE "C",j.id),'[]'::jsonb),
  coalesce(bool_and(j.current_source AND j.receipt->>'decision'='disclose_for_qualified_close'),true) INTO rows,approved FROM joined j;
 body:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'startsOn',workflow->>'startsOn','throughOn',workflow->>'throughOn','timeZone',workflow->>'timeZone','periodState',workflow->>'periodState',
  'workflowSha256',workflow->>'sourceSha256','rows',rows,'workInventoryComplete',true,'qualifiedDisclosuresComplete',approved,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>10485760 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_DISCLOSURE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $disclosures$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_work_disclosures(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150. Read only monthly timing evidence from current retained statement approvals.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_outstanding_inventory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE reconciliations jsonb;statements jsonb;body jsonb;
BEGIN
 reconciliations:=crest_commands.read_fictional_period_close_reconciliation_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 -- The collector holds the exclusive finance fence and verifies the original
 -- approval's entire current source/ancestor chain. Retain only exact month end.
 WITH current_closing AS MATERIALIZED(
  SELECT v FROM jsonb_array_elements(reconciliations->'statements')v
  WHERE v->>'endsOn'=reconciliations->>'throughOn' AND v->'verification'->>'state'='current'
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('statementId',v->>'statementId','accountId',v->>'accountId',
  'reconciliationId',v->>'latestReconciliationId','planSha256',v->'verification'->'receipt'->>'planSha256',
  'supported',r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') AND r.plan->>'schemaVersion' IN('2','3'),
  'supportedOutstandingCents',CASE WHEN r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') AND r.plan->>'schemaVersion' IN('2','3') THEN r.plan->'supportedOutstandingCents' ELSE 'null'::jsonb END,
  'timingItems',CASE WHEN r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') AND r.plan->>'schemaVersion' IN('2','3') THEN r.plan->'timingItems' ELSE 'null'::jsonb END)
  ORDER BY v->>'statementId'),'[]'::jsonb) INTO statements
 FROM current_closing c JOIN crest.statement_reconciliations r ON r.business_id=business AND r.id=(v->>'latestReconciliationId')::uuid AND r.statement_id=(v->>'statementId')::uuid;
 body:=jsonb_build_object('profile','crest.period-close-outstanding-inventory.v1','reconciliations',reconciliations,'statements',statements,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_OUTSTANDING_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_outstanding_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD150. Derived account-evidence review status; no posting or activation.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_reviews(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 WITH items AS MATERIALIZED(
  SELECT value->>'accountId' AS id,jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',inventory->>'asOfOn') AS snapshot
  FROM jsonb_array_elements(inventory->'rows') WHERE value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit')
 ),latest AS MATERIALIZED(
  SELECT DISTINCT ON(o.result->>'itemId')o.operation_id,o.result AS receipt FROM crest_private.operations o
  WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND o.result->>'periodId'=period::text AND o.result->>'itemKind'='balance_account'
  ORDER BY o.result->>'itemId',(o.result->>'reviewSequence')::bigint DESC
 ),joined AS MATERIALIZED(
  SELECT i.id,l.operation_id,l.receipt,i.snapshot,coalesce(l.operation_id IS NOT NULL AND l.receipt->>'operationId'=l.operation_id::text AND l.receipt->>'businessId'=business::text
   AND l.receipt->>'periodGeneration'=generation::text AND l.receipt->>'workflowSha256'=inventory->>'sourceSha256' AND l.receipt->'item'=i.snapshot,false) AS current_source FROM items i LEFT JOIN latest l ON l.receipt->>'itemId'=i.id
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',j.id,'reviewOperationId',j.operation_id,'reviewSequence',coalesce(j.receipt->>'reviewSequence','0'),'decision',j.receipt->>'decision',
  'sourceCurrent',j.current_source,'verified',j.current_source AND j.receipt->>'decision'='verified' AND j.snapshot->>'sourceState' IN('matched','kernel_verified')) ORDER BY j.id),'[]'::jsonb) INTO rows FROM joined j;
 body:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'balanceSourceSha256',inventory->>'sourceSha256','rows',rows,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_BALANCE_REVIEW_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
