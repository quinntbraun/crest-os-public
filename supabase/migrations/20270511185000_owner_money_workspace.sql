-- HELD owner-custody source storage, not yet in any registered migration/profile.
-- Normal apps/export/backup roles receive no access until complete source adoption.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_custody_movements(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,
 event_id uuid NOT NULL,channel_id uuid NOT NULL,channel_version_id uuid NOT NULL,
 account_id uuid NOT NULL,owner_actor_id uuid NOT NULL,
 direction text NOT NULL CHECK(direction IN('increase','decrease')),
 cause text NOT NULL CHECK(cause IN('opening','receipt','contribution','transfer','supplier_refund','refund_return','collection_recovery','cost','fee','customer_refund','tip_refund','collection_failure','distribution','owner_reimbursement','correction')),
 flow text NOT NULL CHECK(flow IN('opening','external','noncash_designation')),
 cents bigint NOT NULL CHECK(cents>0),opening_component_id uuid,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,event_id,channel_id),UNIQUE(business_id,opening_component_id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,opening_component_id) REFERENCES crest.opening_posted_components(business_id,id),
 CHECK((cause='opening')=(opening_component_id IS NOT NULL)),CHECK((flow='opening')=(cause='opening')),
 CHECK(cause<>'opening' OR direction='increase'),
 CHECK(flow<>'noncash_designation' OR cause IN('contribution','distribution','owner_reimbursement')),
 CHECK(cause NOT IN('receipt','contribution','supplier_refund','refund_return','collection_recovery') OR direction='increase'),
 CHECK(cause NOT IN('cost','fee','customer_refund','tip_refund','collection_failure','distribution','owner_reimbursement') OR direction='decrease')
);
CREATE TABLE crest.owner_custody_lots(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,movement_id uuid NOT NULL,
 cents bigint NOT NULL CHECK(cents>0),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),FOREIGN KEY(business_id,movement_id) REFERENCES crest.owner_custody_movements(business_id,id)
);
CREATE TABLE crest.owner_custody_consumptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,movement_id uuid NOT NULL,lot_id uuid NOT NULL,
 offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),FOREIGN KEY(business_id,movement_id) REFERENCES crest.owner_custody_movements(business_id,id),
 FOREIGN KEY(business_id,lot_id) REFERENCES crest.owner_custody_lots(business_id,id),
 CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807)
);
CREATE INDEX owner_custody_lot_ranges ON crest.owner_custody_consumptions(business_id,lot_id,offset_cents);
DO $tables$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_custody_movements','owner_custody_lots','owner_custody_consumptions'] LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
  EXECUTE format('CREATE POLICY custody_source_read ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation||'_retained',relation);
 END LOOP;
END $tables$;
-- Only the source-derived opening hook may append. Ordinary custody posting and
-- selected outflow commands require their own complete source/cohort integration.
CREATE POLICY custody_opening_append ON crest.owner_custody_movements FOR INSERT TO crest_finance_integrity_owner WITH CHECK(
 cause='opening' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
 SELECT FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id
 JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id
 WHERE e.business_id=owner_custody_movements.business_id AND e.id=owner_custody_movements.event_id AND e.template='P27'
 AND o.command_type='finance.opening.post' AND o.state='pending' AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid));
CREATE POLICY custody_opening_lot_append ON crest.owner_custody_lots FOR INSERT TO crest_finance_integrity_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(SELECT FROM crest.owner_custody_movements m
 JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id
 JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id
 WHERE m.business_id=owner_custody_lots.business_id AND m.id=owner_custody_lots.movement_id AND m.cause='opening'
 AND o.command_type='finance.opening.post' AND o.state='pending' AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid));
GRANT INSERT ON crest.owner_custody_movements,crest.owner_custody_lots TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.capture_owner_custody_opening() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $opening$
DECLARE channel crest.money_channel_versions;cutover crest.opening_cutovers;movement uuid;
BEGIN
 IF NEW.source_kind<>'owner_custody' THEN RETURN NEW;END IF;
 SELECT * INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=NEW.business_id AND c.id=NEW.cutover_id;
 SELECT * INTO channel FROM crest.money_channel_versions v WHERE v.business_id=NEW.business_id AND v.channel_id=(NEW.basis->'source'->'detail'->>'channelId')::uuid
 AND v.version=(NEW.basis->'source'->'detail'->>'channelVersion')::bigint;
 IF channel.id IS NULL OR channel.account_id<>NEW.account_id OR channel.owner_actor_id::text IS DISTINCT FROM NEW.basis->'source'->'detail'->>'ownerId'
 OR channel.ownership_scope<>'mixed_personal' OR NOT channel.active OR channel.effective_from>cutover.cutover_on
 OR NEW.debit_cents<=0 OR NEW.credit_cents<>0 OR NEW.basis->'source'->'detail'->>'scope' IS DISTINCT FROM 'business_only'
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_OPENING_SOURCE_REQUIRED';END IF;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,opening_component_id)
 VALUES(NEW.business_id,cutover.event_id,channel.channel_id,channel.id,NEW.account_id,channel.owner_actor_id,'increase','opening','opening',NEW.debit_cents,NEW.id) RETURNING id INTO movement;
 INSERT INTO crest.owner_custody_lots(business_id,movement_id,cents) VALUES(NEW.business_id,movement,NEW.debit_cents);
 RETURN NEW;
END $opening$;
CREATE FUNCTION crest_private.verify_owner_custody_sources(business uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 -- This held slice supports actual P27 sources only. It cannot accept a supplied
 -- journal amount or a non-opening custody posting before its typed writer exists.
 IF EXISTS(SELECT FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
  JOIN crest.money_channel_versions v ON v.business_id=m.business_id AND v.id=m.channel_version_id JOIN crest.accounts a ON a.business_id=m.business_id AND a.id=m.account_id
  LEFT JOIN crest.opening_posted_components c ON c.business_id=m.business_id AND c.id=m.opening_component_id
  LEFT JOIN crest.opening_cutovers o ON o.business_id=c.business_id AND o.id=c.cutover_id
  WHERE m.business_id=business AND(m.cause<>'opening' OR m.flow<>'opening' OR m.direction<>'increase' OR e.template<>'P27' OR c.id IS NULL OR c.source_kind<>'owner_custody'
   OR o.event_id IS DISTINCT FROM e.id OR c.account_id<>m.account_id OR c.debit_cents<>m.cents OR c.credit_cents<>0 OR v.channel_id<>m.channel_id OR v.account_id<>m.account_id OR v.owner_actor_id<>m.owner_actor_id
   OR m.channel_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelId' OR v.version::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelVersion'
   OR m.owner_actor_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'ownerId' OR c.basis->'source'->'detail'->>'scope' IS DISTINCT FROM 'business_only'
   OR NOT v.active OR v.effective_from>e.effective_on OR o.cutover_on IS DISTINCT FROM e.effective_on
   OR v.ownership_scope<>'mixed_personal' OR a.control_kind IS DISTINCT FROM 'owner_custody' OR a.account_type<>'asset' OR a.normal_side<>'debit' OR a.report_role<>'owner_custody'))
 OR EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(
  (SELECT coalesce(sum(l.cents::numeric),0) FROM crest.owner_custody_lots l WHERE l.business_id=m.business_id AND l.movement_id=m.id)<>m.cents::numeric
  OR EXISTS(SELECT FROM crest.owner_custody_consumptions c WHERE c.business_id=m.business_id AND c.movement_id=m.id)
  OR (SELECT coalesce(sum(j.debit_cents::numeric-j.credit_cents::numeric),0) FROM crest.journal_lines j JOIN crest.journal_entries entry ON entry.business_id=j.business_id AND entry.id=j.entry_id
   WHERE entry.business_id=m.business_id AND entry.event_id=m.event_id AND j.account_id=m.account_id)<>m.cents::numeric))
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions c WHERE c.business_id=business)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_CONSERVATION_REQUIRED';END IF;
 -- Every owner-custody component from an opening captured by this hook must have
 -- its exact lot; no arbitrary seed or extra negative custody is admitted.
 IF EXISTS(SELECT FROM crest.opening_posted_components c
 WHERE c.business_id=business AND c.source_kind='owner_custody' AND NOT EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=c.business_id AND m.opening_component_id=c.id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_OPENING_INVENTORY_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.check_owner_custody_source_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_owner_custody_sources(NEW.business_id);RETURN NULL;END $row$;
REVOKE ALL ON FUNCTION crest_private.capture_owner_custody_opening(),crest_private.verify_owner_custody_sources(uuid),crest_private.check_owner_custody_source_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.capture_owner_custody_opening(),crest_private.check_owner_custody_source_row() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER owner_custody_opening_capture AFTER INSERT ON crest.opening_posted_components FOR EACH ROW WHEN(NEW.source_kind='owner_custody') EXECUTE FUNCTION crest_private.capture_owner_custody_opening();
CREATE CONSTRAINT TRIGGER owner_custody_movement_complete AFTER INSERT ON crest.owner_custody_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_source_row();
CREATE CONSTRAINT TRIGGER owner_custody_lot_complete AFTER INSERT ON crest.owner_custody_lots DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_source_row();
CREATE CONSTRAINT TRIGGER owner_custody_consumption_complete AFTER INSERT ON crest.owner_custody_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_source_row();
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;

RESET ROLE;
-- HELD custody receipt extension. Full source/export/recovery adoption is pending.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_custody_movements ADD COLUMN evidence_id uuid;
ALTER TABLE crest.owner_custody_movements ADD FOREIGN KEY(business_id,evidence_id) REFERENCES crest.external_money_evidence(business_id,id);
ALTER TABLE crest.owner_custody_movements ADD UNIQUE(business_id,evidence_id);
ALTER TABLE crest.journal_lines ADD COLUMN custody_movement_id uuid;
ALTER TABLE crest.journal_lines ADD FOREIGN KEY(business_id,custody_movement_id) REFERENCES crest.owner_custody_movements(business_id,id);
ALTER TABLE crest.journal_lines ADD UNIQUE(business_id,custody_movement_id);
DO $line$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','custody_movement_id') AND(attname LIKE '%_id');
 IF ids IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_LINE_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((((%s) AND custody_movement_id IS NULL) OR(purpose=''receipt_custody'' AND custody_movement_id IS NOT NULL AND debit_cents>0 AND credit_cents=0 AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
END $line$;
GRANT SELECT ON crest.owner_custody_movements,crest.owner_custody_lots TO crest_finance_account_owner;
GRANT INSERT ON crest.owner_custody_movements,crest.owner_custody_lots TO crest_finance_account_owner;
CREATE POLICY custody_receipt_read ON crest.owner_custody_movements FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY custody_receipt_lot_read ON crest.owner_custody_lots FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY custody_receipt_append ON crest.owner_custody_movements FOR INSERT TO crest_finance_account_owner WITH CHECK(
 cause='receipt' AND flow='external' AND direction='increase' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
 SELECT FROM crest.financial_events e JOIN crest.payments p ON p.business_id=e.business_id AND p.id=e.payment_id JOIN crest_private.operations o ON o.business_id=p.business_id AND o.operation_id=p.operation_id
 WHERE e.business_id=owner_custody_movements.business_id AND e.id=owner_custody_movements.event_id AND e.template='P03'
 AND p.account_id=owner_custody_movements.account_id AND p.channel_version_id=owner_custody_movements.channel_version_id
 AND o.command_type='finance.receipt.record' AND o.state='pending' AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid));
CREATE POLICY custody_receipt_lot_append ON crest.owner_custody_lots FOR INSERT TO crest_finance_account_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(SELECT FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id JOIN crest.payments p ON p.business_id=e.business_id AND p.id=e.payment_id JOIN crest_private.operations o ON o.business_id=p.business_id AND o.operation_id=p.operation_id
 WHERE m.business_id=owner_custody_lots.business_id AND m.id=owner_custody_lots.movement_id AND m.cause='receipt' AND o.command_type='finance.receipt.record' AND o.state='pending' AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid));
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_custody_receipt_channel(business uuid,channel uuid,on_date date,zone text) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $channel$
 SELECT v.id FROM(SELECT c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.channel_id=channel AND c.effective_from<=on_date ORDER BY c.effective_from DESC,c.version DESC LIMIT 1)v
 JOIN crest.accounts a ON a.business_id=v.business_id AND a.id=v.account_id
 WHERE v.active AND v.ownership_scope='mixed_personal' AND v.kind IN('bank','wallet','cash') AND a.control_kind='owner_custody' AND a.account_type='asset' AND a.normal_side='debit' AND a.report_role='owner_custody'
 AND crest_private.opening_channel_approved(v,on_date,zone)
 AND EXISTS(SELECT FROM crest.opening_cutovers o JOIN crest.opening_journal_approvals ap ON ap.business_id=o.business_id AND ap.id=o.approval_id CROSS JOIN LATERAL jsonb_array_elements(ap.plan->'basis'->'reviews')r WHERE o.business_id=business AND o.cutover_on<=on_date AND r->>'accountId'=a.id::text AND r->>'state' IN('verified','verified_zero'))
 AND(SELECT av.active FROM crest.account_versions av WHERE av.business_id=a.business_id AND av.account_id=a.id ORDER BY av.version DESC LIMIT 1)
 AND(SELECT current_channel.active FROM crest.money_channel_versions current_channel WHERE current_channel.business_id=v.business_id AND current_channel.channel_id=v.channel_id AND current_channel.effective_from<=(statement_timestamp() AT TIME ZONE zone)::date ORDER BY current_channel.effective_from DESC,current_channel.version DESC LIMIT 1)
$channel$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_receipt_channel(uuid,uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_receipt_channel(uuid,uuid,date,text) TO crest_finance_integrity_owner;

CREATE OR REPLACE FUNCTION crest_commands.record_direct_fictional_custody_receipt(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, expected_epoch uuid, requested_operation uuid, requested_payment uuid, requested_customer uuid, requested_channel uuid, expected_channel_version bigint, actual_on date, gross_cents bigint, confirmation text, distinct_reason text, external_identity jsonb, applications jsonb, requested_funds_mapping uuid, requested_tip jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE
 auth jsonb; digest text; saved record; channel crest.money_channel_versions; period record; allocation record;
 receivable crest.receivable_items; group_id uuid; event_id uuid; journal_id uuid; origin_id uuid; partition_id uuid;
 application_id uuid; evidence_id uuid; movement_id uuid; custody_lot_id uuid; claimed uuid; position integer:=0; used bigint:=0;
 outstanding numeric; allocated numeric; held_cents bigint; funds_account uuid; lot_id uuid;
 tip_cents bigint:=0; tip_id uuid; tip_lot crest.customer_fund_lots; saved_tip crest.tip_realizations; basis record; charge jsonb; digest_fields jsonb; receipt jsonb; output_applications jsonb:='[]'::jsonb;
BEGIN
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
  AND v.id=crest_private.owner_custody_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF NOT FOUND OR channel.version<>expected_channel_version THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_VERIFIED_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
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
   LEFT JOIN crest.owner_custody_movements cm ON cm.business_id=e.business_id AND cm.event_id=e.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON fee_before.business_id=p.business_id AND fee_before.payment_id=p.id
   WHERE p.business_id=requested_business AND p.customer_id=requested_customer
    AND p.gross_cents=record_direct_fictional_custody_receipt.gross_cents
    AND p.actual_on BETWEEN record_direct_fictional_custody_receipt.actual_on-1 AND record_direct_fictional_custody_receipt.actual_on+1
    AND v.kind=channel.kind AND (external_identity IS NULL OR coalesce(m.evidence_id,cm.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DUPLICATE_REVIEW_REQUIRED';END IF;

 FOR allocation IN SELECT a.key::uuid AS receivable_id,(a.value#>>'{}')::bigint AS cents FROM jsonb_each(applications) a ORDER BY a.key LOOP
  SELECT r.* INTO receivable FROM crest.receivable_items r CROSS JOIN LATERAL crest_private.receivable_origin(r) i
   WHERE r.business_id=requested_business AND r.id=allocation.receivable_id AND r.customer_id=requested_customer
    AND i.effective_on<=record_direct_fictional_custody_receipt.actual_on;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_RECEIVABLE_REQUIRED';END IF;
  SELECT min(remaining) INTO outstanding FROM (
   SELECT receivable.original_cents+coalesce(sum(d.signed_cents)
    FILTER(WHERE d.effective_on<=record_direct_fictional_custody_receipt.actual_on),0) AS remaining
   FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   UNION ALL
   SELECT receivable.original_cents+dated.running FROM (
    SELECT d.effective_on,sum(d.signed_cents) OVER(ORDER BY d.effective_on,d.commit_sequence,d.event_sequence) AS running
    FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   ) dated WHERE dated.effective_on>record_direct_fictional_custody_receipt.actual_on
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
   normalization_rule,confirmed_on,signed_cents,currency)
  VALUES(requested_business,channel.provider_namespace,channel.account_id,external_identity->>'namespace',external_identity->>'id',
   external_identity->>'rawReference','exact_case_v1',actual_on,gross_cents,'USD') RETURNING id INTO evidence_id;
 END IF;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
 FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,payment_id,tip_realization_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,requested_payment,tip_id,period.period_id,period.generation,actual_on,auth->>'timezone','P03',1)
 RETURNING id INTO event_id;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id)
 VALUES(requested_business,event_id,channel.channel_id,channel.id,channel.account_id,channel.owner_actor_id,'increase','receipt','external',gross_cents,evidence_id) RETURNING id INTO movement_id;
 INSERT INTO crest.owner_custody_lots(business_id,movement_id,cents) VALUES(requested_business,movement_id,gross_cents) RETURNING id INTO custody_lot_id;
 INSERT INTO crest.funding_origins(business_id,payment_id,customer_id,cents,currency)
 VALUES(requested_business,requested_payment,requested_customer,gross_cents,'USD') RETURNING id INTO origin_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,'receipt_custody',gross_cents,0);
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
  'grossCents',gross_cents::text,'fundingOriginId',origin_id,'moneyMovementId',NULL,'externalEvidenceId',evidence_id,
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
 receipt:=receipt||jsonb_build_object('schemaVersion',6,'custody',jsonb_build_object('baseSchemaVersion',(receipt->>'schemaVersion')::integer,'movementId',movement_id,'lotId',custody_lot_id,'cents',gross_cents::text));
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'payments',requested_payment,1,'record',confirmation,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $function$;
REVOKE ALL ON FUNCTION crest_commands.record_direct_fictional_custody_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_receipt(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.owner_custody_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;custody_lot uuid;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.payments WHERE business_id=requested_business AND id=e.payment_id;
 SELECT * INTO root FROM crest.funding_origins WHERE business_id=requested_business AND payment_id=p.id;
 SELECT * INTO movement FROM crest.owner_custody_movements WHERE business_id=requested_business AND event_id=e.id;
 SELECT id INTO STRICT custody_lot FROM crest.owner_custody_lots WHERE business_id=requested_business AND movement_id=movement.id;
 SELECT * INTO channel FROM crest.money_channel_versions WHERE business_id=requested_business AND id=p.channel_version_id;
 IF (movement.channel_id,movement.channel_version_id,movement.owner_actor_id,movement.direction,movement.cause,movement.flow) IS DISTINCT FROM(channel.channel_id,channel.id,channel.owner_actor_id,'increase'::text,'receipt'::text,'external'::text) OR EXISTS(SELECT FROM crest.receipt_embedded_fees f WHERE f.business_id=p.business_id AND f.payment_id=p.id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_RECEIPT_SOURCE_REQUIRED';END IF;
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
  OR movement.id IS NULL OR (movement.account_id,movement.cents) IS DISTINCT FROM (p.account_id,p.gross_cents)
  OR channel.id IS NULL OR channel.account_id<>p.account_id
  OR channel.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(requested_business,channel.channel_id,p.actual_on,e.time_zone)
  OR movement.evidence_id IS NOT NULL AND (money.provider_namespace,money.external_account_id,money.confirmed_on,money.signed_cents)
   IS DISTINCT FROM (channel.provider_namespace,p.account_id,p.actual_on,p.gross_cents)
  OR p.distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments earlier
   JOIN crest.money_channel_versions channel_before ON channel_before.business_id=earlier.business_id AND channel_before.id=earlier.channel_version_id
   JOIN crest.financial_events e_before ON e_before.business_id=earlier.business_id AND e_before.payment_id=earlier.id
   JOIN crest.atomic_finance_groups group_before ON group_before.business_id=e_before.business_id AND group_before.id=e_before.group_id
   JOIN crest.atomic_finance_groups current_group ON current_group.business_id=e.business_id AND current_group.id=e.group_id
   LEFT JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id
   LEFT JOIN crest.owner_custody_movements custody_before ON custody_before.business_id=e_before.business_id AND custody_before.event_id=e_before.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(earlier.business_id,earlier.id)
   WHERE earlier.business_id=p.business_id AND earlier.customer_id=p.customer_id AND earlier.gross_cents=p.gross_cents
    AND earlier.actual_on BETWEEN p.actual_on-1 AND p.actual_on+1 AND channel_before.kind=channel.kind
    AND group_before.commit_sequence<current_group.commit_sequence
    AND (movement.evidence_id IS NULL OR coalesce(movement_before.evidence_id,custody_before.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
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
    AND line.custody_movement_id=movement.id AND line.money_movement_id IS NULL AND line.purpose='receipt_custody' AND line.account_id=movement.account_id AND line.debit_cents=movement.cents)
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
  'grossCents',p.gross_cents::text,'fundingOriginId',root.id,'moneyMovementId',NULL,'externalEvidenceId',movement.evidence_id,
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
 expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',6,'custody',jsonb_build_object('baseSchemaVersion',(expected_receipt->>'schemaVersion')::integer,'movementId',movement.id,'lotId',custody_lot,'cents',p.gross_cents::text));
 IF EXISTS(SELECT FROM crest.money_movements m WHERE m.business_id=requested_business AND m.event_id=requested_event) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_RECEIPT_BANK_MOVEMENT_FORBIDDEN';END IF;
 IF operation_result IS DISTINCT FROM expected_receipt THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';
 END IF;
END $function$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_receipt(uuid,uuid) FROM PUBLIC;
CREATE OR REPLACE FUNCTION crest_private.verify_direct_receipt(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN
 IF EXISTS(SELECT FROM crest.financial_events e JOIN crest.payments p ON p.business_id=e.business_id AND p.id=e.payment_id JOIN crest.money_channel_versions v ON v.business_id=p.business_id AND v.id=p.channel_version_id WHERE e.business_id=$1 AND e.id=$2 AND v.ownership_scope='mixed_personal') THEN
  PERFORM crest_private.verify_owner_custody_receipt($1,$2);
 ELSIF EXISTS(SELECT FROM crest.financial_events e JOIN crest.receipt_embedded_fees f ON f.business_id=e.business_id AND f.payment_id=e.payment_id WHERE e.business_id=$1 AND e.id=$2) THEN
  PERFORM crest_private.verify_direct_receipt_with_fee($1,$2);
 ELSE PERFORM crest_private.verify_direct_receipt_without_fee($1,$2);END IF;
END $dispatch$;
DO $evidence$ DECLARE definition text;body text;needle text:=E'SELECT event_id INTO source_event FROM crest.money_movements WHERE business_id=NEW.business_id AND evidence_id=NEW.id;';BEGIN
 SELECT pg_get_functiondef(p.oid),p.prosrc INTO definition,body FROM pg_proc p WHERE p.oid='crest_private.verify_direct_receipt_rows()'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole AND p.prosecdef;
 IF definition IS NULL OR strpos(body,needle)=0 OR(length(body)-length(replace(body,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_EVIDENCE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,needle||E'
   IF source_event IS NULL THEN SELECT event_id INTO source_event FROM crest.owner_custody_movements WHERE business_id=NEW.business_id AND evidence_id=NEW.id;END IF;');
END $evidence$;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_sources(business uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE receipt_event uuid;
BEGIN
 IF EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(m.cause NOT IN('opening','receipt') OR m.cause='receipt' AND(m.direction<>'increase' OR m.flow<>'external'))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_UNSUPPORTED';END IF;
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='receipt' LOOP PERFORM crest_private.verify_owner_custody_receipt(business,receipt_event);END LOOP;
 IF EXISTS(SELECT FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
  JOIN crest.money_channel_versions v ON v.business_id=m.business_id AND v.id=m.channel_version_id JOIN crest.accounts a ON a.business_id=m.business_id AND a.id=m.account_id
  LEFT JOIN crest.opening_posted_components c ON c.business_id=m.business_id AND c.id=m.opening_component_id
  LEFT JOIN crest.opening_cutovers o ON o.business_id=c.business_id AND o.id=c.cutover_id
  WHERE m.business_id=business AND m.cause='opening' AND(m.cause<>'opening' OR m.flow<>'opening' OR m.direction<>'increase' OR e.template<>'P27' OR c.id IS NULL OR c.source_kind<>'owner_custody'
   OR o.event_id IS DISTINCT FROM e.id OR c.account_id<>m.account_id OR c.debit_cents<>m.cents OR c.credit_cents<>0 OR v.channel_id<>m.channel_id OR v.account_id<>m.account_id OR v.owner_actor_id<>m.owner_actor_id
   OR m.channel_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelId' OR v.version::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelVersion'
   OR m.owner_actor_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'ownerId' OR c.basis->'source'->'detail'->>'scope' IS DISTINCT FROM 'business_only'
   OR NOT v.active OR v.effective_from>e.effective_on OR o.cutover_on IS DISTINCT FROM e.effective_on
   OR v.ownership_scope<>'mixed_personal' OR a.control_kind IS DISTINCT FROM 'owner_custody' OR a.account_type<>'asset' OR a.normal_side<>'debit' OR a.report_role<>'owner_custody'))
 OR EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(
  (SELECT coalesce(sum(l.cents::numeric),0) FROM crest.owner_custody_lots l WHERE l.business_id=m.business_id AND l.movement_id=m.id)<>m.cents::numeric
  OR EXISTS(SELECT FROM crest.owner_custody_consumptions c WHERE c.business_id=m.business_id AND c.movement_id=m.id)
  OR (SELECT coalesce(sum(j.debit_cents::numeric-j.credit_cents::numeric),0) FROM crest.journal_lines j JOIN crest.journal_entries entry ON entry.business_id=j.business_id AND entry.id=j.entry_id
   WHERE entry.business_id=m.business_id AND entry.event_id=m.event_id AND j.account_id=m.account_id)<>m.cents::numeric))
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions c WHERE c.business_id=business)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_CONSERVATION_REQUIRED';END IF;
 -- Every owner-custody component from an opening captured by this hook must have
 -- its exact lot; no arbitrary seed or extra negative custody is admitted.
 IF EXISTS(SELECT FROM crest.opening_posted_components c
 WHERE c.business_id=business AND c.source_kind='owner_custody' AND NOT EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=c.business_id AND m.opening_component_id=c.id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_OPENING_INVENTORY_REQUIRED';END IF;
END $verify$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
-- Existing dedicated paths retain their posting contracts, but similar unknown-ID
-- receipts across either storage model must participate in the same review.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $duplicates$ DECLARE signature text;definition text;needle text;replacement text;BEGIN
 FOREACH signature IN ARRAY ARRAY[
 'crest_commands.record_direct_fictional_receipt_with_tip(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)',
 'crest_commands.record_direct_fictional_receipt_with_tip_and_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb)'] LOOP
  SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid=to_regprocedure(signature) AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef;
   needle:='   LEFT JOIN crest.money_movements m ON m.business_id=e.business_id AND m.event_id=e.id';
   IF strpos(definition,needle)=0 OR strpos(definition,'coalesce(m.evidence_id,fee_before.zero_net_evidence_id)')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_DUPLICATE_COMMAND_BASELINE_REQUIRED';END IF;
   definition:=replace(replace(definition,needle,needle||E'
   LEFT JOIN crest.owner_custody_movements cm ON cm.business_id=e.business_id AND cm.event_id=e.id'),'coalesce(m.evidence_id,fee_before.zero_net_evidence_id)','coalesce(m.evidence_id,cm.evidence_id,fee_before.zero_net_evidence_id)');
  EXECUTE definition;
 END LOOP;
END $duplicates$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $duplicates$ DECLARE signature text;definition text;needle text:='   LEFT JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id';BEGIN
 FOREACH signature IN ARRAY ARRAY['crest_private.verify_direct_receipt_without_fee(uuid,uuid)','crest_private.verify_direct_receipt_with_fee(uuid,uuid)'] LOOP
  SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid=to_regprocedure(signature) AND p.proowner='crest_finance_integrity_owner'::regrole;
  IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'coalesce(movement_before.evidence_id,fee_before.zero_net_evidence_id)')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_DUPLICATE_PROOF_BASELINE_REQUIRED';END IF;
  EXECUTE replace(replace(definition,needle,needle||E'
   LEFT JOIN crest.owner_custody_movements custody_before ON custody_before.business_id=e_before.business_id AND custody_before.event_id=e_before.id'),'coalesce(movement_before.evidence_id,fee_before.zero_net_evidence_id)','coalesce(movement_before.evidence_id,custody_before.evidence_id,fee_before.zero_net_evidence_id)');
 END LOOP;
END $duplicates$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
-- Preserve the historical fee-source byte format when journal rows gain the
-- nullable custody pointer. Fee lines cannot carry that pointer under the typed
-- source CHECK, so excluding it preserves old hashes without omitting fee facts.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $hash$ DECLARE definition text;needle text:='jsonb_build_array(to_jsonb(e),to_jsonb(j),to_jsonb(l),to_jsonb(m))';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.embedded_fee_line(uuid,uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole AND p.prosecdef;
 IF definition IS NULL OR strpos(definition,needle)=0 OR(length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_FEE_HASH_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'jsonb_build_array(to_jsonb(e),to_jsonb(j),(to_jsonb(l)-''custody_movement_id''),to_jsonb(m))');
END $hash$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

RESET ROLE;
-- HELD custody net receipt fees; original customer gross funding stays intact.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.record_direct_fictional_custody_receipt_with_fee(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, expected_epoch uuid, requested_operation uuid, requested_payment uuid, requested_customer uuid, requested_channel uuid, expected_channel_version bigint, actual_on date, gross_cents bigint, confirmation text, distinct_reason text, external_identity jsonb, applications jsonb, requested_funds_mapping uuid, requested_tip jsonb, requested_fee jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE
 auth jsonb; digest text; saved record; channel crest.money_channel_versions; period record; allocation record;
 receivable crest.receivable_items; group_id uuid; event_id uuid; journal_id uuid; origin_id uuid; partition_id uuid;
 application_id uuid; evidence_id uuid; movement_id uuid; custody_lot_id uuid; claimed uuid; position integer:=0; used bigint:=0;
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
  AND v.id=crest_private.owner_custody_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF NOT FOUND OR channel.version<>expected_channel_version THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_VERIFIED_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 IF channel.kind NOT IN('bank','wallet') OR channel.ownership_scope<>'mixed_personal' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_RECEIPT_FEE_CHANNEL_REQUIRED';END IF;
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
   LEFT JOIN crest.owner_custody_movements cm ON cm.business_id=e.business_id AND cm.event_id=e.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(p.business_id,p.id)
   WHERE p.business_id=requested_business AND p.customer_id=requested_customer
    AND p.gross_cents=record_direct_fictional_custody_receipt_with_fee.gross_cents
    AND p.actual_on BETWEEN record_direct_fictional_custody_receipt_with_fee.actual_on-1 AND record_direct_fictional_custody_receipt_with_fee.actual_on+1
    AND v.kind=channel.kind AND (external_identity IS NULL OR coalesce(m.evidence_id,cm.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DUPLICATE_REVIEW_REQUIRED';END IF;

 FOR allocation IN SELECT a.key::uuid AS receivable_id,(a.value#>>'{}')::bigint AS cents FROM jsonb_each(applications) a ORDER BY a.key LOOP
  SELECT r.* INTO receivable FROM crest.receivable_items r CROSS JOIN LATERAL crest_private.receivable_origin(r) i
   WHERE r.business_id=requested_business AND r.id=allocation.receivable_id AND r.customer_id=requested_customer
    AND i.effective_on<=record_direct_fictional_custody_receipt_with_fee.actual_on;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_RECEIVABLE_REQUIRED';END IF;
  SELECT min(remaining) INTO outstanding FROM (
   SELECT receivable.original_cents+coalesce(sum(d.signed_cents)
    FILTER(WHERE d.effective_on<=record_direct_fictional_custody_receipt_with_fee.actual_on),0) AS remaining
   FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   UNION ALL
   SELECT receivable.original_cents+dated.running FROM (
    SELECT d.effective_on,sum(d.signed_cents) OVER(ORDER BY d.effective_on,d.commit_sequence,d.event_sequence) AS running
    FROM crest_private.receivable_posted_deltas(requested_business,receivable.id) d
   ) dated WHERE dated.effective_on>record_direct_fictional_custody_receipt_with_fee.actual_on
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
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id)
 VALUES(requested_business,event_id,channel.channel_id,channel.id,channel.account_id,channel.owner_actor_id,'increase','receipt','external',receipt_net_cents,evidence_id) RETURNING id INTO movement_id;
 INSERT INTO crest.owner_custody_lots(business_id,movement_id,cents) VALUES(requested_business,movement_id,receipt_net_cents) RETURNING id INTO custody_lot_id;
 END IF;
 INSERT INTO crest.funding_origins(business_id,payment_id,customer_id,cents,currency)
 VALUES(requested_business,requested_payment,requested_customer,gross_cents,'USD') RETURNING id INTO origin_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 IF receipt_net_cents>0 THEN
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,'receipt_custody',receipt_net_cents,0);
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
  'grossCents',gross_cents::text,'fundingOriginId',origin_id,'moneyMovementId',NULL,'externalEvidenceId',evidence_id,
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
 receipt:=receipt||jsonb_build_object('schemaVersion',7,'custody',jsonb_build_object('baseSchemaVersion',receipt_base_version,'movementId',movement_id,'lotId',custody_lot_id,'cents',receipt_net_cents::text));
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'payments',requested_payment,1,'record',confirmation,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=(receipt->>'schemaVersion')::integer,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $function$;
REVOKE ALL ON FUNCTION crest_commands.record_direct_fictional_custody_receipt_with_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_receipt_without_fee(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.owner_custody_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;custody_lot uuid;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.payments WHERE business_id=requested_business AND id=e.payment_id;
 SELECT * INTO root FROM crest.funding_origins WHERE business_id=requested_business AND payment_id=p.id;
 SELECT * INTO movement FROM crest.owner_custody_movements WHERE business_id=requested_business AND event_id=e.id;
 SELECT id INTO STRICT custody_lot FROM crest.owner_custody_lots WHERE business_id=requested_business AND movement_id=movement.id;
 SELECT * INTO channel FROM crest.money_channel_versions WHERE business_id=requested_business AND id=p.channel_version_id;
 IF (movement.channel_id,movement.channel_version_id,movement.owner_actor_id,movement.direction,movement.cause,movement.flow) IS DISTINCT FROM(channel.channel_id,channel.id,channel.owner_actor_id,'increase'::text,'receipt'::text,'external'::text) OR EXISTS(SELECT FROM crest.receipt_embedded_fees f WHERE f.business_id=p.business_id AND f.payment_id=p.id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_RECEIPT_SOURCE_REQUIRED';END IF;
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
  OR movement.id IS NULL OR (movement.account_id,movement.cents) IS DISTINCT FROM (p.account_id,p.gross_cents)
  OR channel.id IS NULL OR channel.account_id<>p.account_id
  OR channel.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(requested_business,channel.channel_id,p.actual_on,e.time_zone)
  OR movement.evidence_id IS NOT NULL AND (money.provider_namespace,money.external_account_id,money.confirmed_on,money.signed_cents)
   IS DISTINCT FROM (channel.provider_namespace,p.account_id,p.actual_on,p.gross_cents)
  OR p.distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments earlier
   JOIN crest.money_channel_versions channel_before ON channel_before.business_id=earlier.business_id AND channel_before.id=earlier.channel_version_id
   JOIN crest.financial_events e_before ON e_before.business_id=earlier.business_id AND e_before.payment_id=earlier.id
   JOIN crest.atomic_finance_groups group_before ON group_before.business_id=e_before.business_id AND group_before.id=e_before.group_id
   JOIN crest.atomic_finance_groups current_group ON current_group.business_id=e.business_id AND current_group.id=e.group_id
   LEFT JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id
   LEFT JOIN crest.owner_custody_movements custody_before ON custody_before.business_id=e_before.business_id AND custody_before.event_id=e_before.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(earlier.business_id,earlier.id)
   WHERE earlier.business_id=p.business_id AND earlier.customer_id=p.customer_id AND earlier.gross_cents=p.gross_cents
    AND earlier.actual_on BETWEEN p.actual_on-1 AND p.actual_on+1 AND channel_before.kind=channel.kind
    AND group_before.commit_sequence<current_group.commit_sequence
    AND (movement.evidence_id IS NULL OR coalesce(movement_before.evidence_id,custody_before.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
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
    AND line.custody_movement_id=movement.id AND line.money_movement_id IS NULL AND line.purpose='receipt_custody' AND line.account_id=movement.account_id AND line.debit_cents=movement.cents)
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
  'grossCents',p.gross_cents::text,'fundingOriginId',root.id,'moneyMovementId',NULL,'externalEvidenceId',movement.evidence_id,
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
 expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',6,'custody',jsonb_build_object('baseSchemaVersion',(expected_receipt->>'schemaVersion')::integer,'movementId',movement.id,'lotId',custody_lot,'cents',p.gross_cents::text));
 IF EXISTS(SELECT FROM crest.money_movements m WHERE m.business_id=requested_business AND m.event_id=requested_event) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_RECEIPT_BANK_MOVEMENT_FORBIDDEN';END IF;
 IF operation_result IS DISTINCT FROM expected_receipt THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';
 END IF;
END $function$;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_receipt_with_fee(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE e crest.financial_events; p crest.payments; root crest.funding_origins;
 movement crest.owner_custody_movements; money crest.external_money_evidence; journal uuid; channel crest.money_channel_versions;
 operation_result jsonb; expected_receipt jsonb; expected_applications jsonb; held crest.customer_fund_lots; tip_lot crest.customer_fund_lots; tip crest.tip_realizations;
 basis record; charge jsonb;
 receipt_fee crest.receipt_embedded_fees;receipt_evidence uuid;net_money bigint;fee_account uuid;digest_fields jsonb;digest_apps jsonb;digest_tip jsonb;expected_digest text;custody_lot uuid;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.payments WHERE business_id=requested_business AND id=e.payment_id;
 SELECT * INTO STRICT receipt_fee FROM crest.receipt_embedded_fees WHERE(business_id,payment_id)=(p.business_id,p.id);
 net_money:=receipt_fee.net_cents;
 SELECT account_id INTO fee_account FROM crest.account_mapping_versions WHERE(business_id,id)=(p.business_id,receipt_fee.mapping_id) AND purpose='fee' AND id=crest_private.business_transfer_mapping(p.business_id,'fee',p.actual_on);
 IF fee_account IS NULL OR fee_account=p.account_id OR receipt_fee.cents::numeric+net_money::numeric<>p.gross_cents::numeric OR(receipt_fee.operation_id,receipt_fee.created_by) IS DISTINCT FROM(p.operation_id,p.created_by) OR receipt_fee.created_at<p.created_at OR receipt_fee.created_at>e.posted_at THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
 SELECT * INTO root FROM crest.funding_origins WHERE business_id=requested_business AND payment_id=p.id;
 SELECT * INTO movement FROM crest.owner_custody_movements WHERE business_id=requested_business AND event_id=e.id;
 IF net_money>0 THEN SELECT id INTO STRICT custody_lot FROM crest.owner_custody_lots WHERE business_id=requested_business AND movement_id=movement.id;END IF;
 SELECT * INTO channel FROM crest.money_channel_versions WHERE business_id=requested_business AND id=p.channel_version_id;
 IF net_money>0 AND(movement.channel_id,movement.channel_version_id,movement.owner_actor_id,movement.direction,movement.cause,movement.flow) IS DISTINCT FROM(channel.channel_id,channel.id,channel.owner_actor_id,'increase'::text,'receipt'::text,'external'::text) OR net_money=0 AND EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=requested_business AND m.event_id=requested_event) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_RECEIPT_FEE_SOURCE_REQUIRED';END IF;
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
  OR(net_money>0 AND(movement.id IS NULL OR (movement.account_id,movement.cents) IS DISTINCT FROM (p.account_id,net_money)))
  OR(net_money=0 AND EXISTS(SELECT FROM crest.money_movements z WHERE(z.business_id,z.event_id)=(p.business_id,e.id)))
  OR channel.id IS NULL OR channel.account_id<>p.account_id
  OR channel.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(requested_business,channel.channel_id,p.actual_on,e.time_zone)
  OR receipt_evidence IS NOT NULL AND (money.provider_namespace,money.external_account_id,money.confirmed_on,money.signed_cents,money.zero_net_receipt_payment_id)
   IS DISTINCT FROM (channel.provider_namespace,p.account_id,p.actual_on,net_money,CASE WHEN net_money=0 THEN p.id ELSE NULL::uuid END)
  OR p.distinct_reason IS NULL AND EXISTS(SELECT FROM crest.payments earlier
   JOIN crest.money_channel_versions channel_before ON channel_before.business_id=earlier.business_id AND channel_before.id=earlier.channel_version_id
   JOIN crest.financial_events e_before ON e_before.business_id=earlier.business_id AND e_before.payment_id=earlier.id
   JOIN crest.atomic_finance_groups group_before ON group_before.business_id=e_before.business_id AND group_before.id=e_before.group_id
   JOIN crest.atomic_finance_groups current_group ON current_group.business_id=e.business_id AND current_group.id=e.group_id
   LEFT JOIN crest.money_movements movement_before ON movement_before.business_id=e_before.business_id AND movement_before.event_id=e_before.id
   LEFT JOIN crest.owner_custody_movements custody_before ON custody_before.business_id=e_before.business_id AND custody_before.event_id=e_before.id
   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(earlier.business_id,earlier.id)
   WHERE earlier.business_id=p.business_id AND earlier.customer_id=p.customer_id AND earlier.gross_cents=p.gross_cents
    AND earlier.actual_on BETWEEN p.actual_on-1 AND p.actual_on+1 AND channel_before.kind=channel.kind
    AND group_before.commit_sequence<current_group.commit_sequence
    AND (receipt_evidence IS NULL OR coalesce(movement_before.evidence_id,custody_before.evidence_id,fee_before.zero_net_evidence_id) IS NULL))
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
    AND line.custody_movement_id=movement.id AND line.money_movement_id IS NULL AND line.purpose='receipt_custody' AND line.account_id=movement.account_id AND line.debit_cents=movement.cents))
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
  'grossCents',p.gross_cents::text,'fundingOriginId',root.id,'moneyMovementId',NULL,'externalEvidenceId',receipt_evidence,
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
 expected_receipt:=expected_receipt||jsonb_build_object('schemaVersion',7,'custody',jsonb_build_object('baseSchemaVersion',receipt_fee.base_schema_version,'movementId',movement.id,'lotId',custody_lot,'cents',net_money::text));
 IF EXISTS(SELECT FROM crest.money_movements m WHERE m.business_id=requested_business AND m.event_id=requested_event) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_RECEIPT_BANK_MOVEMENT_FORBIDDEN';END IF;
 IF operation_result IS DISTINCT FROM expected_receipt THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_SOURCE_REQUIRED';
 END IF;
END $function$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_receipt_without_fee(uuid,uuid),crest_private.verify_owner_custody_receipt_with_fee(uuid,uuid) FROM PUBLIC;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_receipt(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events e JOIN crest.receipt_embedded_fees f ON f.business_id=e.business_id AND f.payment_id=e.payment_id WHERE e.business_id=$1 AND e.id=$2) THEN PERFORM crest_private.verify_owner_custody_receipt_with_fee($1,$2);ELSE PERFORM crest_private.verify_owner_custody_receipt_without_fee($1,$2);END IF;END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
-- Keep the exact typed-zero evidence proof, and route its receipt verification
-- through the source dispatcher so custody and dedicated envelopes stay distinct.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $zero$ DECLARE definition text;needle text:='PERFORM crest_private.verify_direct_receipt_with_fee(NEW.business_id,event);';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_zero_net_receipt_evidence()'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole AND p.prosecdef;
 IF definition IS NULL OR strpos(definition,needle)=0 OR(length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ZERO_EVIDENCE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'PERFORM crest_private.verify_direct_receipt(NEW.business_id,event);');
END $zero$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

RESET ROLE;
-- HELD selected custody-funded same-day P12; no normal runtime or profile adoption.
-- Fully business ordinary same-date expenses only. Mixed personal funding/AP and
-- custody owner obligations retain their existing canonical requirements, unfinished.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'receipt_custody')=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_EXPENSE_TYPED_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','custody_movement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(purpose=''expense_custody'' AND custody_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0 AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
END $typed$;
GRANT SELECT,INSERT ON crest.owner_custody_consumptions TO crest_finance_account_owner;
CREATE POLICY custody_expense_consumption_read ON crest.owner_custody_consumptions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY custody_expense_append ON crest.owner_custody_movements FOR INSERT TO crest_finance_account_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND cause='cost' AND direction='decrease' AND flow='external' AND EXISTS(
 SELECT FROM crest.financial_events e JOIN crest.posted_expenses p ON p.business_id=e.business_id AND p.id=e.posted_expense_id JOIN crest_private.operations o ON o.business_id=p.business_id AND o.operation_id=p.operation_id
 WHERE e.business_id=owner_custody_movements.business_id AND e.id=owner_custody_movements.event_id AND e.template='P12' AND p.money_account_id=owner_custody_movements.account_id AND p.channel_version_id=owner_custody_movements.channel_version_id
 AND o.command_type='finance.expense.post_same_day' AND o.state='pending' AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid));
CREATE POLICY custody_expense_consumption_append ON crest.owner_custody_consumptions FOR INSERT TO crest_finance_account_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(SELECT FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id JOIN crest.posted_expenses p ON p.business_id=e.business_id AND p.id=e.posted_expense_id JOIN crest_private.operations o ON o.business_id=p.business_id AND o.operation_id=p.operation_id
 WHERE m.business_id=owner_custody_consumptions.business_id AND m.id=owner_custody_consumptions.movement_id AND m.cause='cost' AND m.direction='decrease' AND o.command_type='finance.expense.post_same_day' AND o.state='pending'
 AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.post_fictional_custody_same_day_expense(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,
 expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_post uuid,requested_expense uuid,expected_revision bigint,
 requested_channel uuid,expected_channel_version bigint,expected_mapping uuid,incurred_on date,paid_on date,
 purchase_tax_treatment text,purchase_tax_cents bigint,requested_receipt uuid,missing_receipt_reason text,
 unknown_vendor_reason text,review_reason text,external_identity jsonb,selected_slices jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE
 auth jsonb; digest text; saved record; draft crest.expense_revisions; posted crest.posted_expenses;
 channel crest.money_channel_versions; mapping crest.account_mapping_versions; period record; gross bigint;
 group_id uuid; event_id uuid; journal_id uuid; evidence_id uuid; movement_id uuid; claimed uuid; receipt jsonb; selected record;
BEGIN
 IF jsonb_typeof(selected_slices) IS DISTINCT FROM 'array' OR jsonb_array_length(selected_slices) NOT BETWEEN 1 AND 256
 OR octet_length(selected_slices::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SELECTED_FUNDING_REQUIRED';END IF;
 FOR selected IN SELECT value FROM jsonb_array_elements(selected_slices) LOOP
  IF jsonb_typeof(selected.value) IS DISTINCT FROM 'object' OR NOT selected.value?&ARRAY['lotId','offsetCents','cents']
  OR selected.value-ARRAY['lotId','offsetCents','cents']<>'{}'::jsonb
  OR jsonb_typeof(selected.value->'lotId') IS DISTINCT FROM 'string' OR selected.value->>'lotId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  OR jsonb_typeof(selected.value->'offsetCents') IS DISTINCT FROM 'string' OR selected.value->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$'
  OR jsonb_typeof(selected.value->'cents') IS DISTINCT FROM 'string' OR selected.value->>'cents'!~'^[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SELECTED_FUNDING_REQUIRED';END IF;
  IF (selected.value->>'offsetCents')::numeric+(selected.value->>'cents')::numeric>9223372036854775807
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SELECTED_FUNDING_REQUIRED';END IF;
 END LOOP;
 IF requested_operation IS NULL OR requested_post IS NULL OR requested_expense IS NULL OR expected_revision IS NULL OR expected_revision<1
  OR requested_channel IS NULL OR expected_channel_version IS NULL OR expected_channel_version<1 OR expected_mapping IS NULL
  OR incurred_on IS NULL OR paid_on IS NULL OR incurred_on<DATE '1900-01-01' OR incurred_on>DATE '9999-12-31'
  OR paid_on<DATE '1900-01-01' OR paid_on>DATE '9999-12-31'
  OR purchase_tax_treatment IS NULL OR purchase_tax_treatment NOT IN('none','verified_nonrecoverable')
  OR purchase_tax_cents IS NULL OR (purchase_tax_treatment='none' AND purchase_tax_cents<>0)
  OR (purchase_tax_treatment='verified_nonrecoverable' AND purchase_tax_cents<=0)
  OR (requested_receipt IS NULL) IS DISTINCT FROM (missing_receipt_reason IS NOT NULL)
  OR review_reason IS NULL OR EXISTS(SELECT FROM unnest(ARRAY[review_reason,missing_receipt_reason,unknown_vendor_reason]) AS t(value)
   WHERE t.value IS NOT NULL AND (char_length(t.value) NOT BETWEEN 1 AND 1000 OR t.value<>btrim(t.value) OR t.value~'[[:cntrl:]]'))
  OR jsonb_typeof(external_identity) IS DISTINCT FROM 'object' OR octet_length(external_identity::text)>8192
  OR NOT external_identity?&ARRAY['namespace','id','rawReference']
  OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
  OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string'
  OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string'
  OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string'
  OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
  OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200
  OR external_identity->>'id'<>btrim(external_identity->>'id') OR external_identity->>'id'~'[[:cntrl:]]'
  OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PAID_EXPENSE_INPUT_REQUIRED';END IF;
 IF incurred_on<>paid_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SAME_DATE_REQUIRED';END IF;

 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.expense.post_same_day',1,requested_business,expected_actor,
  expected_epoch,requested_post,requested_expense,expected_revision,requested_channel,expected_channel_version,expected_mapping,
  incurred_on,paid_on,purchase_tax_treatment,purchase_tax_cents,requested_receipt,missing_receipt_reason,
  unknown_vendor_reason,review_reason,external_identity,selected_slices)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.expense.post_same_day',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.recovery_epoch,o.result INTO saved FROM crest_private.operations o
  WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor
   AND o.command_type='finance.expense.post_same_day' AND o.state='committed';
  IF NOT FOUND OR (saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM (digest,expected_epoch) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;

 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 -- The legacy editor already holds exactly this lock when appending a revision.
 PERFORM pg_advisory_xact_lock(hashtextextended(requested_business::text||requested_expense::text,0));
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO draft FROM crest.expense_revisions d WHERE d.business_id=requested_business AND d.expense_id=requested_expense
  ORDER BY d.revision DESC LIMIT 1;
 IF NOT FOUND OR draft.revision<>expected_revision OR draft.payload->'voided' IS DISTINCT FROM 'false'::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_CURRENT_REVISION_REQUIRED';
 END IF;
 IF (draft.payload->>'paidOn')::date<>paid_on OR paid_on>(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SAME_DATE_REQUIRED';
 END IF;
 gross:=(draft.payload->>'amountCents')::bigint;
 IF (SELECT sum((value->>'cents')::numeric) FROM jsonb_array_elements(selected_slices))<>gross
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_EXACT_FUNDING_REQUIRED';END IF;
 IF purchase_tax_cents>gross THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_PURCHASE_TAX_REVIEW_REQUIRED';END IF;
 IF ((draft.payload->>'vendor') IS NULL) IS DISTINCT FROM (unknown_vendor_reason IS NOT NULL)
  OR requested_receipt IS NOT NULL AND NOT EXISTS(SELECT FROM crest.expense_receipt_revisions r
    WHERE r.business_id=requested_business AND r.receipt_id=requested_receipt AND r.revision=2
     AND r.expense_id=requested_expense AND r.expense_revision=expected_revision AND r.candidate IS NOT NULL) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_EVIDENCE_REQUIRED';
 END IF;
 IF EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=requested_business AND (p.expense_id=requested_expense OR p.id=requested_post)) THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='PAID_EXPENSE_ALREADY_POSTED';
 END IF;
 SELECT * INTO mapping FROM crest.account_mapping_versions m WHERE m.business_id=requested_business AND m.id=expected_mapping
  AND m.id=crest_private.expense_posting_mapping(requested_business,draft.payload->>'category',incurred_on);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_ORDINARY_MAPPING_REQUIRED';END IF;
 SELECT * INTO channel FROM crest.money_channel_versions v WHERE v.business_id=requested_business
  AND v.id=crest_private.owner_custody_receipt_channel(requested_business,requested_channel,paid_on,auth->>'timezone');
 IF NOT FOUND OR channel.version<>expected_channel_version THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_VERIFIED_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,incurred_on,auth->>'timezone');
 IF EXISTS(SELECT FROM crest.external_money_evidence ev WHERE ev.business_id=requested_business
   AND ev.provider_namespace=channel.provider_namespace AND ev.external_account_id=channel.account_id
   AND ev.id_namespace=external_identity->>'namespace' AND ev.external_id=external_identity->>'id') THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='PAID_EXPENSE_EXTERNAL_ID_ALREADY_RECORDED';
 END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,
  normalization_rule,confirmed_on,signed_cents,currency)
 VALUES(requested_business,channel.provider_namespace,channel.account_id,external_identity->>'namespace',external_identity->>'id',
  external_identity->>'rawReference','exact_case_v1',paid_on,-gross,'USD') RETURNING id INTO evidence_id;
 INSERT INTO crest.posted_expenses(id,business_id,expense_id,expense_revision,incurred_on,paid_on,gross_cents,purchase_tax_cents,
  purchase_tax_treatment,mapping_id,expense_account_id,channel_version_id,money_account_id,evidence_id,receipt_id,receipt_revision,
  missing_receipt_reason,unknown_vendor_reason,review_reason,operation_id,created_by)
 VALUES(requested_post,requested_business,requested_expense,expected_revision,incurred_on,paid_on,gross,purchase_tax_cents,
  purchase_tax_treatment,mapping.id,mapping.account_id,channel.id,channel.account_id,evidence_id,requested_receipt,
  CASE WHEN requested_receipt IS NOT NULL THEN 2 END,missing_receipt_reason,unknown_vendor_reason,review_reason,requested_operation,expected_actor)
 RETURNING * INTO posted;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
 FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,posted_expense_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,requested_post,period.period_id,period.generation,incurred_on,auth->>'timezone','P12',1)
 RETURNING id INTO event_id;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id)
 VALUES(requested_business,event_id,channel.channel_id,channel.id,channel.account_id,channel.owner_actor_id,'decrease','cost','external',gross,evidence_id) RETURNING id INTO movement_id;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents)
 SELECT requested_business,movement_id,(value->>'lotId')::uuid,(value->>'offsetCents')::bigint,(value->>'cents')::bigint FROM jsonb_array_elements(selected_slices);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,mapping.account_id,mapping.id,'expense_cost',gross,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,'expense_custody',0,gross);
 receipt:=crest_private.posted_expense_snapshot(posted,event_id,NULL)||jsonb_build_object('schemaVersion',2,'custody',jsonb_build_object('movementId',movement_id,'selectedSlices',selected_slices,'cents',gross::text));
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'posted_expenses',requested_post,1,'post',review_reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=2,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
REVOKE ALL ON FUNCTION crest_commands.post_fictional_custody_same_day_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_owner_custody_ranges(business uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $ranges$
BEGIN
 IF EXISTS(SELECT FROM crest.owner_custody_consumptions c JOIN crest.owner_custody_lots l ON l.business_id=c.business_id AND l.id=c.lot_id
 JOIN crest.owner_custody_movements incoming ON incoming.business_id=l.business_id AND incoming.id=l.movement_id
 JOIN crest.owner_custody_movements outgoing ON outgoing.business_id=c.business_id AND outgoing.id=c.movement_id
 JOIN crest.financial_events ie ON ie.business_id=incoming.business_id AND ie.id=incoming.event_id JOIN crest.atomic_finance_groups ig ON ig.business_id=ie.business_id AND ig.id=ie.group_id
 JOIN crest.financial_events oe ON oe.business_id=outgoing.business_id AND oe.id=outgoing.event_id JOIN crest.atomic_finance_groups og ON og.business_id=oe.business_id AND og.id=oe.group_id
 WHERE c.business_id=business AND(incoming.direction<>'increase' OR outgoing.direction<>'decrease' OR c.offset_cents::numeric+c.cents::numeric>l.cents
 OR (incoming.channel_id,incoming.account_id,incoming.owner_actor_id) IS DISTINCT FROM(outgoing.channel_id,outgoing.account_id,outgoing.owner_actor_id)
 OR (ie.effective_on,CASE WHEN incoming.cause='opening' THEN 0 ELSE 1 END,ig.commit_sequence,ie.event_sequence)>=(oe.effective_on,CASE WHEN outgoing.cause='opening' THEN 0 ELSE 1 END,og.commit_sequence,oe.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions a JOIN crest.owner_custody_consumptions b ON b.business_id=a.business_id AND b.lot_id=a.lot_id AND a.id<>b.id
 WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents::numeric AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents::numeric)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_UNSPENT_SELECTED_RANGES_REQUIRED';END IF;
 IF EXISTS(SELECT FROM(SELECT sum(CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE -m.cents::numeric END) OVER(PARTITION BY m.channel_id ORDER BY e.effective_on,CASE WHEN m.cause='opening' THEN 0 ELSE 1 END,g.commit_sequence,e.event_sequence ROWS UNBOUNDED PRECEDING) AS balance
 FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id WHERE m.business_id=business) balances WHERE balance<0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_DATED_CAPACITY_REQUIRED';END IF;
END $ranges$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_ranges(uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_owner_custody_same_day_expense(requested_business uuid,requested_event uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events; p crest.posted_expenses; draft crest.expense_revisions; c crest.money_channel_versions;
 movement crest.owner_custody_movements; selected_slices jsonb; evidence crest.external_money_evidence; journal uuid; receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.posted_expenses WHERE business_id=requested_business AND id=e.posted_expense_id;
 SELECT * INTO draft FROM crest.expense_revisions d WHERE d.business_id=p.business_id AND d.expense_id=p.expense_id
  ORDER BY d.revision DESC LIMIT 1;
 SELECT * INTO c FROM crest.money_channel_versions WHERE business_id=p.business_id AND id=p.channel_version_id;
 SELECT * INTO movement FROM crest.owner_custody_movements WHERE business_id=p.business_id AND event_id=e.id;
 SELECT * INTO evidence FROM crest.external_money_evidence WHERE business_id=p.business_id AND id=p.evidence_id;
 SELECT j.id INTO journal FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id AND j.entry_sequence=1;
 SELECT o.result->'custody'->'selectedSlices' INTO selected_slices FROM crest_private.operations o WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id;
 receipt:=crest_private.posted_expense_snapshot(p,e.id,NULL)||jsonb_build_object('schemaVersion',2,'custody',jsonb_build_object('movementId',movement.id,'selectedSlices',selected_slices,'cents',p.gross_cents::text));
 IF (e.template,e.event_sequence,e.effective_on) IS DISTINCT FROM ('P12'::text,1,p.incurred_on)
  OR e.posted_at<p.created_at OR p.paid_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR draft.revision IS DISTINCT FROM p.expense_revision OR draft.payload->'voided' IS DISTINCT FROM 'false'::jsonb
  OR draft.payload->>'currency' IS DISTINCT FROM 'USD' OR (draft.payload->>'paidOn')::date IS DISTINCT FROM p.paid_on
  OR (draft.payload->>'amountCents')::bigint IS DISTINCT FROM p.gross_cents
  OR ((draft.payload->>'vendor') IS NULL) IS DISTINCT FROM (p.unknown_vendor_reason IS NOT NULL)
  OR p.mapping_id IS DISTINCT FROM crest_private.expense_posting_mapping(p.business_id,draft.payload->>'category',p.incurred_on)
  OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE m.business_id=p.business_id AND m.id=p.mapping_id
    AND m.account_id=p.expense_account_id)
  OR p.receipt_id IS NOT NULL AND NOT EXISTS(SELECT FROM crest.expense_receipt_revisions r
    WHERE r.business_id=p.business_id AND r.receipt_id=p.receipt_id AND r.revision=p.receipt_revision
     AND r.expense_id=p.expense_id AND r.expense_revision=p.expense_revision AND r.candidate IS NOT NULL)
  OR c.account_id IS DISTINCT FROM p.money_account_id
  OR c.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(p.business_id,c.channel_id,p.paid_on,e.time_zone)
  OR movement.id IS NULL OR (movement.account_id,movement.evidence_id,movement.cents,movement.channel_id,movement.channel_version_id,movement.owner_actor_id,movement.direction,movement.cause,movement.flow)
    IS DISTINCT FROM (p.money_account_id,p.evidence_id,p.gross_cents,c.channel_id,c.id,c.owner_actor_id,'decrease'::text,'cost'::text,'external'::text)
  OR EXISTS(SELECT FROM crest.money_movements m WHERE m.business_id=p.business_id AND m.event_id=e.id)
  OR selected_slices IS NULL OR jsonb_typeof(selected_slices)<>'array'
  OR (SELECT count(*) FROM jsonb_array_elements(selected_slices))<>(SELECT count(*) FROM crest.owner_custody_consumptions x WHERE x.business_id=p.business_id AND x.movement_id=movement.id)
  OR EXISTS(SELECT FROM jsonb_array_elements(selected_slices) s WHERE NOT EXISTS(SELECT FROM crest.owner_custody_consumptions x WHERE x.business_id=p.business_id AND x.movement_id=movement.id AND x.lot_id::text=s->>'lotId' AND x.offset_cents::text=s->>'offsetCents' AND x.cents::text=s->>'cents'))
  OR evidence.id IS NULL OR (evidence.provider_namespace,evidence.external_account_id,evidence.confirmed_on,evidence.signed_cents,evidence.currency)
    IS DISTINCT FROM (c.provider_namespace,p.money_account_id,p.paid_on,-p.gross_cents,'USD'::text)
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
    JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
    JOIN crest.accounting_periods period ON period.business_id=e.business_id AND period.id=e.period_id
    JOIN crest_private.audit_events a ON a.business_id=o.business_id AND a.operation_id=o.operation_id AND a.actor_id=o.actor_id
    WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=p.operation_id AND g.created_by=p.created_by
     AND o.recovery_epoch=g.recovery_epoch AND o.state='committed' AND o.command_type='finance.expense.post_same_day'
     AND o.result=receipt AND a.entity_kind='posted_expenses' AND a.entity_id=p.id AND a.entity_version=1 AND a.action='post'
     AND a.reason=p.review_reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
     AND period.time_zone=e.time_zone AND e.effective_on>=period.starts_on AND e.effective_on<=period.through_on
     AND e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
      WHERE h.business_id=period.business_id AND h.period_id=period.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SOURCE_REQUIRED';END IF;

 IF (SELECT o.payload_hash FROM crest_private.operations o WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id) IS DISTINCT FROM
 encode(sha256(convert_to(jsonb_build_array('finance.expense.post_same_day',1,p.business_id,p.created_by,
 (SELECT g.recovery_epoch FROM crest.atomic_finance_groups g WHERE g.business_id=e.business_id AND g.id=e.group_id),p.id,p.expense_id,p.expense_revision,c.channel_id,c.version,p.mapping_id,
 p.incurred_on,p.paid_on,p.purchase_tax_treatment,p.purchase_tax_cents,p.receipt_id,p.missing_receipt_reason,p.unknown_vendor_reason,p.review_reason,
 jsonb_build_object('namespace',evidence.id_namespace,'id',evidence.external_id,'rawReference',evidence.raw_reference),selected_slices)::text,'UTF8')),'hex')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_EXPENSE_OPERATION_REQUIRED';END IF;
 IF journal IS NULL OR (SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id)<>1
  OR (SELECT count(*) FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal)<>2
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal
    AND l.purpose='expense_cost' AND l.account_id=p.expense_account_id AND l.fixed_mapping_id=p.mapping_id
    AND l.debit_cents=p.gross_cents AND l.credit_cents=0)
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal
    AND l.purpose='expense_custody' AND l.account_id=p.money_account_id AND l.custody_movement_id=movement.id
    AND l.credit_cents=p.gross_cents AND l.debit_cents=0)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements t WHERE t.business_id=e.business_id AND t.event_id=e.id)
  OR EXISTS(SELECT FROM crest.allocation_events a WHERE a.business_id=e.business_id AND a.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_JOURNAL_REQUIRED';END IF;
END $verify$;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_sources(business uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE receipt_event uuid;
BEGIN
 IF EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(m.cause NOT IN('opening','receipt','cost') OR m.cause='receipt' AND(m.direction<>'increase' OR m.flow<>'external') OR m.cause='cost' AND(m.direction<>'decrease' OR m.flow<>'external'))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_UNSUPPORTED';END IF;
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='receipt' LOOP PERFORM crest_private.verify_owner_custody_receipt(business,receipt_event);END LOOP;
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='cost' LOOP PERFORM crest_private.verify_owner_custody_same_day_expense(business,receipt_event);END LOOP;
 PERFORM crest_private.verify_owner_custody_ranges(business);
 IF EXISTS(SELECT FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
  JOIN crest.money_channel_versions v ON v.business_id=m.business_id AND v.id=m.channel_version_id JOIN crest.accounts a ON a.business_id=m.business_id AND a.id=m.account_id
  LEFT JOIN crest.opening_posted_components c ON c.business_id=m.business_id AND c.id=m.opening_component_id
  LEFT JOIN crest.opening_cutovers o ON o.business_id=c.business_id AND o.id=c.cutover_id
  WHERE m.business_id=business AND m.cause='opening' AND(m.cause<>'opening' OR m.flow<>'opening' OR m.direction<>'increase' OR e.template<>'P27' OR c.id IS NULL OR c.source_kind<>'owner_custody'
   OR o.event_id IS DISTINCT FROM e.id OR c.account_id<>m.account_id OR c.debit_cents<>m.cents OR c.credit_cents<>0 OR v.channel_id<>m.channel_id OR v.account_id<>m.account_id OR v.owner_actor_id<>m.owner_actor_id
   OR m.channel_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelId' OR v.version::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelVersion'
   OR m.owner_actor_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'ownerId' OR c.basis->'source'->'detail'->>'scope' IS DISTINCT FROM 'business_only'
   OR NOT v.active OR v.effective_from>e.effective_on OR o.cutover_on IS DISTINCT FROM e.effective_on
   OR v.ownership_scope<>'mixed_personal' OR a.control_kind IS DISTINCT FROM 'owner_custody' OR a.account_type<>'asset' OR a.normal_side<>'debit' OR a.report_role<>'owner_custody'))
 OR EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(
  (SELECT coalesce(sum(l.cents::numeric),0) FROM crest.owner_custody_lots l WHERE l.business_id=m.business_id AND l.movement_id=m.id)<>CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE 0 END
  OR (SELECT coalesce(sum(c.cents::numeric),0) FROM crest.owner_custody_consumptions c WHERE c.business_id=m.business_id AND c.movement_id=m.id)<>CASE WHEN m.direction='decrease' THEN m.cents::numeric ELSE 0 END
  OR (SELECT coalesce(sum(j.debit_cents::numeric-j.credit_cents::numeric),0) FROM crest.journal_lines j JOIN crest.journal_entries entry ON entry.business_id=j.business_id AND entry.id=j.entry_id
   WHERE entry.business_id=m.business_id AND entry.event_id=m.event_id AND j.account_id=m.account_id)<>CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE -m.cents::numeric END))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_CONSERVATION_REQUIRED';END IF;
 -- Every owner-custody component from an opening captured by this hook must have
 -- its exact lot; no arbitrary seed or extra negative custody is admitted.
 IF EXISTS(SELECT FROM crest.opening_posted_components c
 WHERE c.business_id=business AND c.source_kind='owner_custody' AND NOT EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=c.business_id AND m.opening_component_id=c.id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_OPENING_INVENTORY_REQUIRED';END IF;
END $verify$;

REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_same_day_expense(uuid,uuid) FROM PUBLIC;
-- Keep the original dedicated proof intact; callers and deferred triggers use the dispatcher.
ALTER FUNCTION crest_private.verify_same_day_expense(uuid,uuid) RENAME TO verify_dedicated_same_day_expense;
CREATE FUNCTION crest_private.verify_same_day_expense(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2 AND cause='cost') THEN PERFORM crest_private.verify_owner_custody_same_day_expense($1,$2);PERFORM crest_private.verify_owner_custody_sources($1);ELSE PERFORM crest_private.verify_dedicated_same_day_expense($1,$2);END IF;END $dispatch$;
REVOKE ALL ON FUNCTION crest_private.verify_same_day_expense(uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

RESET ROLE;
-- HELD explicit personal funding of ordinary same-date business costs; no adoption.
-- Personal election creates exactly one contribution origin or owner obligation.
-- Settlement/capital-return/correction writers stay closed until exact capacity integration.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_funding_splits(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,event_id uuid NOT NULL,posted_expense_id uuid NOT NULL,owner_actor_id uuid NOT NULL,
 custody_cents bigint NOT NULL CHECK(custody_cents>=0),dedicated_cents bigint NOT NULL DEFAULT 0 CHECK(dedicated_cents=0),personal_cents bigint NOT NULL CHECK(personal_cents>0),
 personal_kind text NOT NULL CHECK(personal_kind IN('contribution','reimbursement_due')),mapping_id uuid NOT NULL,account_id uuid NOT NULL,
 evidence jsonb NOT NULL CHECK(jsonb_typeof(evidence)='object' AND evidence?&ARRAY['reference','sha256'] AND evidence-ARRAY['reference','sha256']='{}'::jsonb AND jsonb_typeof(evidence->'reference')='string' AND char_length(evidence->>'reference') BETWEEN 1 AND 1000 AND evidence->>'reference'=btrim(evidence->>'reference') AND evidence->>'reference'!~'[[:cntrl:]]' AND jsonb_typeof(evidence->'sha256')='string' AND evidence->>'sha256'~'^[0-9a-f]{64}$'),
 reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,event_id),UNIQUE(business_id,posted_expense_id),FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),FOREIGN KEY(business_id,posted_expense_id) REFERENCES crest.posted_expenses(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),FOREIGN KEY(business_id,mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id));
CREATE TABLE crest.owner_contribution_lots(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,event_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,cents bigint NOT NULL CHECK(cents>0),source_funding_split_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),UNIQUE(business_id,id),UNIQUE(business_id,source_funding_split_id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),FOREIGN KEY(business_id,source_funding_split_id) REFERENCES crest.owner_funding_splits(business_id,id));
CREATE TABLE crest.owner_obligations(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,event_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,cents bigint NOT NULL CHECK(cents>0),source_funding_split_id uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),UNIQUE(business_id,id),UNIQUE(business_id,source_funding_split_id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),FOREIGN KEY(business_id,source_funding_split_id) REFERENCES crest.owner_funding_splits(business_id,id));

DO $tables$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_funding_splits','owner_contribution_lots','owner_obligations'] LOOP
 EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
 EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);EXECUTE format('CREATE POLICY owner_funding_integrity_read ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation);
 EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation);
 EXECUTE format('CREATE POLICY owner_funding_owner_read ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',relation);
 EXECUTE format('CREATE POLICY owner_funding_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id WHERE e.business_id=%I.business_id AND e.id=%I.event_id AND e.template=''P12'' AND o.command_type=''finance.expense.post_same_day'' AND o.state=''pending'' AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid))',relation,relation,relation);
 EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation||'_retained',relation);
 END LOOP;
END $tables$;
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'expense_custody')=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_TYPED_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(purpose=''expense_owner_funding'' AND fixed_mapping_id IS NOT NULL AND debit_cents=0 AND credit_cents>0 AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
END $typed$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands,crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_funding_mapping(business uuid,purpose text,on_date date)
RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT m.id FROM(SELECT v.* FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose=$2
 AND v.effective_from<=on_date ORDER BY v.effective_from DESC LIMIT 1)m
 JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id)
 WHERE $2 IN('owner_contribution','due_owner') AND crest_private.fixed_finance_mapping_matches($2,a)
 AND(SELECT v.active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1);
$mapping$;
REVOKE ALL ON FUNCTION crest_private.owner_funding_mapping(uuid,text,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_funding_mapping(uuid,text,date) TO crest_finance_integrity_owner;
CREATE FUNCTION crest_commands.post_fictional_mixed_owner_expense(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,
 expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_post uuid,requested_expense uuid,expected_revision bigint,
 requested_channel uuid,expected_channel_version bigint,expected_mapping uuid,incurred_on date,paid_on date,
 purchase_tax_treatment text,purchase_tax_cents bigint,requested_receipt uuid,missing_receipt_reason text,
 unknown_vendor_reason text,review_reason text,external_identity jsonb,selected_slices jsonb,personal_funding jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
 SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE
 auth jsonb; digest text; saved record; draft crest.expense_revisions; posted crest.posted_expenses;
 channel crest.money_channel_versions; mapping crest.account_mapping_versions; period record; gross bigint;
 group_id uuid; event_id uuid; journal_id uuid; evidence_id uuid; movement_id uuid; claimed uuid; receipt jsonb; selected record; custody_cents bigint;personal_cents bigint;funding_id uuid;origin_id uuid;owner_mapping crest.account_mapping_versions;
BEGIN
 IF jsonb_typeof(personal_funding) IS DISTINCT FROM 'object' OR NOT personal_funding?&ARRAY['kind','cents','mappingId','confirmed','evidence','reason']
 OR personal_funding-ARRAY['kind','cents','mappingId','confirmed','evidence','reason']<>'{}'::jsonb
 OR personal_funding->>'kind' NOT IN('contribution','reimbursement_due') OR jsonb_typeof(personal_funding->'kind') IS DISTINCT FROM 'string'
 OR personal_funding->'confirmed' IS DISTINCT FROM 'true'::jsonb
 OR jsonb_typeof(personal_funding->'cents') IS DISTINCT FROM 'string' OR personal_funding->>'cents'!~'^[1-9][0-9]{0,18}$'
 OR jsonb_typeof(personal_funding->'mappingId') IS DISTINCT FROM 'string' OR personal_funding->>'mappingId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR jsonb_typeof(personal_funding->'reason') IS DISTINCT FROM 'string' OR char_length(personal_funding->>'reason') NOT BETWEEN 1 AND 1000
 OR personal_funding->>'reason'<>btrim(personal_funding->>'reason') OR personal_funding->>'reason'~'[[:cntrl:]]'
 OR jsonb_typeof(personal_funding->'evidence') IS DISTINCT FROM 'object' OR NOT(personal_funding->'evidence')?&ARRAY['reference','sha256']
 OR (personal_funding->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(personal_funding->'evidence'->'reference') IS DISTINCT FROM 'string' OR char_length(personal_funding->'evidence'->>'reference') NOT BETWEEN 1 AND 1000
 OR personal_funding->'evidence'->>'reference'<>btrim(personal_funding->'evidence'->>'reference') OR personal_funding->'evidence'->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(personal_funding->'evidence'->'sha256') IS DISTINCT FROM 'string' OR personal_funding->'evidence'->>'sha256'!~'^[0-9a-f]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_PERSONAL_FUNDING_REVIEW_REQUIRED';END IF;
 personal_cents:=(personal_funding->>'cents')::bigint;
 IF jsonb_typeof(selected_slices) IS DISTINCT FROM 'array' OR jsonb_array_length(selected_slices) NOT BETWEEN 0 AND 256
 OR octet_length(selected_slices::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SELECTED_FUNDING_REQUIRED';END IF;
 FOR selected IN SELECT value FROM jsonb_array_elements(selected_slices) LOOP
  IF jsonb_typeof(selected.value) IS DISTINCT FROM 'object' OR NOT selected.value?&ARRAY['lotId','offsetCents','cents']
  OR selected.value-ARRAY['lotId','offsetCents','cents']<>'{}'::jsonb
  OR jsonb_typeof(selected.value->'lotId') IS DISTINCT FROM 'string' OR selected.value->>'lotId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  OR jsonb_typeof(selected.value->'offsetCents') IS DISTINCT FROM 'string' OR selected.value->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$'
  OR jsonb_typeof(selected.value->'cents') IS DISTINCT FROM 'string' OR selected.value->>'cents'!~'^[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SELECTED_FUNDING_REQUIRED';END IF;
  IF (selected.value->>'offsetCents')::numeric+(selected.value->>'cents')::numeric>9223372036854775807
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_SELECTED_FUNDING_REQUIRED';END IF;
 END LOOP;
 IF requested_operation IS NULL OR requested_post IS NULL OR requested_expense IS NULL OR expected_revision IS NULL OR expected_revision<1
  OR requested_channel IS NULL OR expected_channel_version IS NULL OR expected_channel_version<1 OR expected_mapping IS NULL
  OR incurred_on IS NULL OR paid_on IS NULL OR incurred_on<DATE '1900-01-01' OR incurred_on>DATE '9999-12-31'
  OR paid_on<DATE '1900-01-01' OR paid_on>DATE '9999-12-31'
  OR purchase_tax_treatment IS NULL OR purchase_tax_treatment NOT IN('none','verified_nonrecoverable')
  OR purchase_tax_cents IS NULL OR (purchase_tax_treatment='none' AND purchase_tax_cents<>0)
  OR (purchase_tax_treatment='verified_nonrecoverable' AND purchase_tax_cents<=0)
  OR (requested_receipt IS NULL) IS DISTINCT FROM (missing_receipt_reason IS NOT NULL)
  OR review_reason IS NULL OR EXISTS(SELECT FROM unnest(ARRAY[review_reason,missing_receipt_reason,unknown_vendor_reason]) AS t(value)
   WHERE t.value IS NOT NULL AND (char_length(t.value) NOT BETWEEN 1 AND 1000 OR t.value<>btrim(t.value) OR t.value~'[[:cntrl:]]'))
  OR jsonb_typeof(external_identity) IS DISTINCT FROM 'object' OR octet_length(external_identity::text)>8192
  OR NOT external_identity?&ARRAY['namespace','id','rawReference']
  OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
  OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string'
  OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string'
  OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string'
  OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
  OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200
  OR external_identity->>'id'<>btrim(external_identity->>'id') OR external_identity->>'id'~'[[:cntrl:]]'
  OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PAID_EXPENSE_INPUT_REQUIRED';END IF;
 IF incurred_on<>paid_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SAME_DATE_REQUIRED';END IF;

 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
  set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.expense.post_same_day',1,requested_business,expected_actor,
  expected_epoch,requested_post,requested_expense,expected_revision,requested_channel,expected_channel_version,expected_mapping,
  incurred_on,paid_on,purchase_tax_treatment,purchase_tax_cents,requested_receipt,missing_receipt_reason,
  unknown_vendor_reason,review_reason,external_identity,selected_slices,personal_funding)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,requested_operation,expected_actor,'finance.expense.post_same_day',1,expected_epoch,digest,expected_actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT o.payload_hash,o.recovery_epoch,o.result INTO saved FROM crest_private.operations o
  WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor
   AND o.command_type='finance.expense.post_same_day' AND o.state='committed';
  IF NOT FOUND OR (saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM (digest,expected_epoch) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;

 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 -- The legacy editor already holds exactly this lock when appending a revision.
 PERFORM pg_advisory_xact_lock(hashtextextended(requested_business::text||requested_expense::text,0));
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO draft FROM crest.expense_revisions d WHERE d.business_id=requested_business AND d.expense_id=requested_expense
  ORDER BY d.revision DESC LIMIT 1;
 IF NOT FOUND OR draft.revision<>expected_revision OR draft.payload->'voided' IS DISTINCT FROM 'false'::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_CURRENT_REVISION_REQUIRED';
 END IF;
 IF (draft.payload->>'paidOn')::date<>paid_on OR paid_on>(clock_timestamp() AT TIME ZONE (auth->>'timezone'))::date THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SAME_DATE_REQUIRED';
 END IF;
 gross:=(draft.payload->>'amountCents')::bigint;
 custody_cents:=(SELECT coalesce(sum((value->>'cents')::numeric),0) FROM jsonb_array_elements(selected_slices));
 IF custody_cents::numeric+personal_cents::numeric<>gross
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_EXACT_FUNDING_REQUIRED';END IF;
 IF purchase_tax_cents>gross THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_PURCHASE_TAX_REVIEW_REQUIRED';END IF;
 IF ((draft.payload->>'vendor') IS NULL) IS DISTINCT FROM (unknown_vendor_reason IS NOT NULL)
  OR requested_receipt IS NOT NULL AND NOT EXISTS(SELECT FROM crest.expense_receipt_revisions r
    WHERE r.business_id=requested_business AND r.receipt_id=requested_receipt AND r.revision=2
     AND r.expense_id=requested_expense AND r.expense_revision=expected_revision AND r.candidate IS NOT NULL) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_EVIDENCE_REQUIRED';
 END IF;
 IF EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=requested_business AND (p.expense_id=requested_expense OR p.id=requested_post)) THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='PAID_EXPENSE_ALREADY_POSTED';
 END IF;
 SELECT * INTO mapping FROM crest.account_mapping_versions m WHERE m.business_id=requested_business AND m.id=expected_mapping
  AND m.id=crest_private.expense_posting_mapping(requested_business,draft.payload->>'category',incurred_on);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_ORDINARY_MAPPING_REQUIRED';END IF;
 SELECT * INTO channel FROM crest.money_channel_versions v WHERE v.business_id=requested_business
  AND v.id=crest_private.owner_custody_receipt_channel(requested_business,requested_channel,paid_on,auth->>'timezone');
 IF NOT FOUND OR channel.version<>expected_channel_version THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_VERIFIED_CHANNEL_REQUIRED';
 END IF;
 SELECT * INTO owner_mapping FROM crest.account_mapping_versions m WHERE m.business_id=requested_business
 AND m.id=crest_private.owner_funding_mapping(requested_business,CASE WHEN personal_funding->>'kind'='contribution' THEN 'owner_contribution' ELSE 'due_owner' END,paid_on);
 IF owner_mapping.id IS NULL OR owner_mapping.id IS DISTINCT FROM(personal_funding->>'mappingId')::uuid OR owner_mapping.account_id=channel.account_id
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_PERSONAL_FUNDING_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,incurred_on,auth->>'timezone');
 IF EXISTS(SELECT FROM crest.external_money_evidence ev WHERE ev.business_id=requested_business
   AND ev.provider_namespace=channel.provider_namespace AND ev.external_account_id=channel.account_id
   AND ev.id_namespace=external_identity->>'namespace' AND ev.external_id=external_identity->>'id') THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='PAID_EXPENSE_EXTERNAL_ID_ALREADY_RECORDED';
 END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,
  normalization_rule,confirmed_on,signed_cents,currency)
 VALUES(requested_business,channel.provider_namespace,channel.account_id,external_identity->>'namespace',external_identity->>'id',
  external_identity->>'rawReference','exact_case_v1',paid_on,-gross,'USD') RETURNING id INTO evidence_id;
 INSERT INTO crest.posted_expenses(id,business_id,expense_id,expense_revision,incurred_on,paid_on,gross_cents,purchase_tax_cents,
  purchase_tax_treatment,mapping_id,expense_account_id,channel_version_id,money_account_id,evidence_id,receipt_id,receipt_revision,
  missing_receipt_reason,unknown_vendor_reason,review_reason,operation_id,created_by)
 VALUES(requested_post,requested_business,requested_expense,expected_revision,incurred_on,paid_on,gross,purchase_tax_cents,
  purchase_tax_treatment,mapping.id,mapping.account_id,channel.id,channel.account_id,evidence_id,requested_receipt,
  CASE WHEN requested_receipt IS NOT NULL THEN 2 END,missing_receipt_reason,unknown_vendor_reason,review_reason,requested_operation,expected_actor)
 RETURNING * INTO posted;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id)
 SELECT requested_business,coalesce(max(g.commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation
 FROM crest.atomic_finance_groups g WHERE g.business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,posted_expense_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(requested_business,group_id,1,requested_post,period.period_id,period.generation,incurred_on,auth->>'timezone','P12',1)
 RETURNING id INTO event_id;
 INSERT INTO crest.owner_funding_splits(business_id,event_id,posted_expense_id,owner_actor_id,custody_cents,personal_cents,personal_kind,mapping_id,account_id,evidence,reason)
 VALUES(requested_business,event_id,requested_post,channel.owner_actor_id,custody_cents,personal_cents,personal_funding->>'kind',owner_mapping.id,owner_mapping.account_id,personal_funding->'evidence',personal_funding->>'reason') RETURNING id INTO funding_id;
 IF personal_funding->>'kind'='contribution' THEN
 INSERT INTO crest.owner_contribution_lots(business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id) VALUES(requested_business,event_id,channel.owner_actor_id,owner_mapping.account_id,personal_cents,funding_id) RETURNING id INTO origin_id;
 ELSE
 INSERT INTO crest.owner_obligations(business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id) VALUES(requested_business,event_id,channel.owner_actor_id,owner_mapping.account_id,personal_cents,funding_id) RETURNING id INTO origin_id;
 END IF;
 IF custody_cents>0 THEN
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id)
 VALUES(requested_business,event_id,channel.channel_id,channel.id,channel.account_id,channel.owner_actor_id,'decrease','cost','external',custody_cents,evidence_id) RETURNING id INTO movement_id;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents)
 SELECT requested_business,movement_id,(value->>'lotId')::uuid,(value->>'offsetCents')::bigint,(value->>'cents')::bigint FROM jsonb_array_elements(selected_slices);
 END IF;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,mapping.account_id,mapping.id,'expense_cost',gross,0);
 IF custody_cents>0 THEN
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,channel.account_id,movement_id,'expense_custody',0,custody_cents);
 END IF;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 VALUES(requested_business,journal_id,owner_mapping.account_id,owner_mapping.id,'expense_owner_funding',0,personal_cents);
 receipt:=crest_private.posted_expense_snapshot(posted,event_id,NULL)||jsonb_build_object('schemaVersion',3,'custody',jsonb_build_object('movementId',movement_id,'selectedSlices',selected_slices,'cents',custody_cents::text),'personalFunding',personal_funding||jsonb_build_object('splitId',funding_id,'originId',origin_id,'ownerId',channel.owner_actor_id,'accountId',owner_mapping.account_id));
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,requested_operation,expected_actor,expected_actor,'posted_expenses',requested_post,1,'post',review_reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=3,result=receipt
 WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
REVOKE ALL ON FUNCTION crest_commands.post_fictional_mixed_owner_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,uuid,bigint,uuid,date,date,text,bigint,uuid,text,text,text,jsonb,jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands,crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_mixed_owner_expense(requested_business uuid,requested_event uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events; p crest.posted_expenses; draft crest.expense_revisions; c crest.money_channel_versions;
 movement crest.owner_custody_movements; selected_slices jsonb; evidence crest.external_money_evidence; journal uuid; receipt jsonb; funding crest.owner_funding_splits;origin_id uuid;personal_funding jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=requested_business AND id=requested_event;
 SELECT * INTO STRICT p FROM crest.posted_expenses WHERE business_id=requested_business AND id=e.posted_expense_id;
 SELECT * INTO draft FROM crest.expense_revisions d WHERE d.business_id=p.business_id AND d.expense_id=p.expense_id
  ORDER BY d.revision DESC LIMIT 1;
 SELECT * INTO c FROM crest.money_channel_versions WHERE business_id=p.business_id AND id=p.channel_version_id;
 SELECT * INTO movement FROM crest.owner_custody_movements WHERE business_id=p.business_id AND event_id=e.id;
 SELECT * INTO evidence FROM crest.external_money_evidence WHERE business_id=p.business_id AND id=p.evidence_id;
 SELECT j.id INTO journal FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id AND j.entry_sequence=1;
 SELECT * INTO STRICT funding FROM crest.owner_funding_splits WHERE business_id=p.business_id AND event_id=e.id;
 IF funding.personal_kind='contribution' THEN SELECT id INTO origin_id FROM crest.owner_contribution_lots WHERE business_id=p.business_id AND source_funding_split_id=funding.id AND (event_id,owner_actor_id,account_id,cents)=(e.id,funding.owner_actor_id,funding.account_id,funding.personal_cents);
 ELSE SELECT id INTO origin_id FROM crest.owner_obligations WHERE business_id=p.business_id AND source_funding_split_id=funding.id AND (event_id,owner_actor_id,account_id,cents)=(e.id,funding.owner_actor_id,funding.account_id,funding.personal_cents);END IF;
 personal_funding:=jsonb_build_object('kind',funding.personal_kind,'cents',funding.personal_cents::text,'mappingId',funding.mapping_id,'confirmed',true,'evidence',funding.evidence,'reason',funding.reason);
 IF origin_id IS NULL OR funding.posted_expense_id<>p.id OR funding.owner_actor_id IS DISTINCT FROM c.owner_actor_id
 OR funding.custody_cents::numeric+funding.personal_cents::numeric<>p.gross_cents
 OR funding.mapping_id IS DISTINCT FROM crest_private.owner_funding_mapping(p.business_id,CASE WHEN funding.personal_kind='contribution' THEN 'owner_contribution' ELSE 'due_owner' END,p.paid_on)
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE m.business_id=p.business_id AND m.id=funding.mapping_id AND m.account_id=funding.account_id)
 OR EXISTS(SELECT FROM crest.owner_contribution_lots l WHERE l.business_id=p.business_id AND l.source_funding_split_id=funding.id AND funding.personal_kind<>'contribution')
 OR EXISTS(SELECT FROM crest.owner_obligations o WHERE o.business_id=p.business_id AND o.source_funding_split_id=funding.id AND funding.personal_kind<>'reimbursement_due')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_SOURCE_REQUIRED';END IF;
 SELECT o.result->'custody'->'selectedSlices' INTO selected_slices FROM crest_private.operations o WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id;
 receipt:=crest_private.posted_expense_snapshot(p,e.id,NULL)||jsonb_build_object('schemaVersion',3,'custody',jsonb_build_object('movementId',movement.id,'selectedSlices',selected_slices,'cents',funding.custody_cents::text),'personalFunding',personal_funding||jsonb_build_object('splitId',funding.id,'originId',origin_id,'ownerId',funding.owner_actor_id,'accountId',funding.account_id));
 IF (e.template,e.event_sequence,e.effective_on) IS DISTINCT FROM ('P12'::text,1,p.incurred_on)
  OR e.posted_at<p.created_at OR p.paid_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR draft.revision IS DISTINCT FROM p.expense_revision OR draft.payload->'voided' IS DISTINCT FROM 'false'::jsonb
  OR draft.payload->>'currency' IS DISTINCT FROM 'USD' OR (draft.payload->>'paidOn')::date IS DISTINCT FROM p.paid_on
  OR (draft.payload->>'amountCents')::bigint IS DISTINCT FROM p.gross_cents
  OR ((draft.payload->>'vendor') IS NULL) IS DISTINCT FROM (p.unknown_vendor_reason IS NOT NULL)
  OR p.mapping_id IS DISTINCT FROM crest_private.expense_posting_mapping(p.business_id,draft.payload->>'category',p.incurred_on)
  OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m WHERE m.business_id=p.business_id AND m.id=p.mapping_id
    AND m.account_id=p.expense_account_id)
  OR p.receipt_id IS NOT NULL AND NOT EXISTS(SELECT FROM crest.expense_receipt_revisions r
    WHERE r.business_id=p.business_id AND r.receipt_id=p.receipt_id AND r.revision=p.receipt_revision
     AND r.expense_id=p.expense_id AND r.expense_revision=p.expense_revision AND r.candidate IS NOT NULL)
  OR c.account_id IS DISTINCT FROM p.money_account_id
  OR c.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(p.business_id,c.channel_id,p.paid_on,e.time_zone)
  OR funding.custody_cents=0 AND movement.id IS NOT NULL OR funding.custody_cents>0 AND(movement.id IS NULL OR (movement.account_id,movement.evidence_id,movement.cents,movement.channel_id,movement.channel_version_id,movement.owner_actor_id,movement.direction,movement.cause,movement.flow)
    IS DISTINCT FROM (p.money_account_id,p.evidence_id,funding.custody_cents,c.channel_id,c.id,c.owner_actor_id,'decrease'::text,'cost'::text,'external'::text))
  OR EXISTS(SELECT FROM crest.money_movements m WHERE m.business_id=p.business_id AND m.event_id=e.id)
  OR selected_slices IS NULL OR jsonb_typeof(selected_slices)<>'array'
  OR (SELECT count(*) FROM jsonb_array_elements(selected_slices))<>(SELECT count(*) FROM crest.owner_custody_consumptions x WHERE x.business_id=p.business_id AND x.movement_id=movement.id)
  OR EXISTS(SELECT FROM jsonb_array_elements(selected_slices) s WHERE NOT EXISTS(SELECT FROM crest.owner_custody_consumptions x WHERE x.business_id=p.business_id AND x.movement_id=movement.id AND x.lot_id::text=s->>'lotId' AND x.offset_cents::text=s->>'offsetCents' AND x.cents::text=s->>'cents'))
  OR evidence.id IS NULL OR (evidence.provider_namespace,evidence.external_account_id,evidence.confirmed_on,evidence.signed_cents,evidence.currency)
    IS DISTINCT FROM (c.provider_namespace,p.money_account_id,p.paid_on,-p.gross_cents,'USD'::text)
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
    JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id AND o.actor_id=g.created_by
    JOIN crest.accounting_periods period ON period.business_id=e.business_id AND period.id=e.period_id
    JOIN crest_private.audit_events a ON a.business_id=o.business_id AND a.operation_id=o.operation_id AND a.actor_id=o.actor_id
    WHERE g.business_id=e.business_id AND g.id=e.group_id AND g.operation_id=p.operation_id AND g.created_by=p.created_by
     AND o.recovery_epoch=g.recovery_epoch AND o.state='committed' AND o.command_type='finance.expense.post_same_day'
     AND o.result=receipt AND a.entity_kind='posted_expenses' AND a.entity_id=p.id AND a.entity_version=1 AND a.action='post'
     AND a.reason=p.review_reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
     AND period.time_zone=e.time_zone AND e.effective_on>=period.starts_on AND e.effective_on<=period.through_on
     AND e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
      WHERE h.business_id=period.business_id AND h.period_id=period.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_SOURCE_REQUIRED';END IF;

 IF (SELECT o.payload_hash FROM crest_private.operations o WHERE o.business_id=p.business_id AND o.operation_id=p.operation_id) IS DISTINCT FROM
 encode(sha256(convert_to(jsonb_build_array('finance.expense.post_same_day',1,p.business_id,p.created_by,
 (SELECT g.recovery_epoch FROM crest.atomic_finance_groups g WHERE g.business_id=e.business_id AND g.id=e.group_id),p.id,p.expense_id,p.expense_revision,c.channel_id,c.version,p.mapping_id,
 p.incurred_on,p.paid_on,p.purchase_tax_treatment,p.purchase_tax_cents,p.receipt_id,p.missing_receipt_reason,p.unknown_vendor_reason,p.review_reason,
 jsonb_build_object('namespace',evidence.id_namespace,'id',evidence.external_id,'rawReference',evidence.raw_reference),selected_slices,personal_funding)::text,'UTF8')),'hex')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_EXPENSE_OPERATION_REQUIRED';END IF;
 IF journal IS NULL OR (SELECT count(*) FROM crest.journal_entries j WHERE j.business_id=e.business_id AND j.event_id=e.id)<>1
  OR (SELECT count(*) FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal)<>(CASE WHEN funding.custody_cents>0 THEN 3 ELSE 2 END)
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal
    AND l.purpose='expense_cost' AND l.account_id=p.expense_account_id AND l.fixed_mapping_id=p.mapping_id
    AND l.debit_cents=p.gross_cents AND l.credit_cents=0)
  OR funding.custody_cents>0 AND NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal
    AND l.purpose='expense_custody' AND l.account_id=p.money_account_id AND l.custody_movement_id=movement.id
    AND l.credit_cents=funding.custody_cents AND l.debit_cents=0)
  OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=journal AND l.purpose='expense_owner_funding' AND l.account_id=funding.account_id AND l.fixed_mapping_id=funding.mapping_id AND l.credit_cents=funding.personal_cents AND l.debit_cents=0)
  OR EXISTS(SELECT FROM crest.invoice_tax_payable_movements t WHERE t.business_id=e.business_id AND t.event_id=e.id)
  OR EXISTS(SELECT FROM crest.allocation_events a WHERE a.business_id=e.business_id AND a.event_id=e.id)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PAID_EXPENSE_JOURNAL_REQUIRED';END IF;
 IF (SELECT coalesce(sum(x.cents::numeric),0) FROM crest.owner_custody_consumptions x WHERE x.business_id=p.business_id AND x.movement_id=movement.id)<>funding.custody_cents
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_SOURCE_REQUIRED';END IF;
END $verify$;
DO $evidence$ DECLARE definition text;needle text:='IF source_event IS NULL THEN SELECT event_id INTO source_event FROM crest.owner_custody_movements WHERE business_id=NEW.business_id AND evidence_id=NEW.id;END IF;';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_direct_receipt_rows()'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole AND p.prosecdef;
 IF definition IS NULL OR strpos(definition,needle)=0 OR(length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FUNDING_EVIDENCE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,needle||'
   IF source_event IS NULL THEN SELECT e.id INTO source_event FROM crest.financial_events e JOIN crest.posted_expenses p ON p.business_id=e.business_id AND p.id=e.posted_expense_id JOIN crest.owner_funding_splits f ON f.business_id=e.business_id AND f.event_id=e.id WHERE p.business_id=NEW.business_id AND p.evidence_id=NEW.id;END IF;');
END $evidence$;
REVOKE ALL ON FUNCTION crest_private.verify_mixed_owner_expense(uuid,uuid) FROM PUBLIC;
ALTER FUNCTION crest_private.verify_owner_custody_same_day_expense(uuid,uuid) RENAME TO verify_unmixed_custody_same_day_expense;
CREATE FUNCTION crest_private.verify_owner_custody_same_day_expense(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.owner_funding_splits WHERE business_id=$1 AND event_id=$2) THEN PERFORM crest_private.verify_mixed_owner_expense($1,$2);ELSE PERFORM crest_private.verify_unmixed_custody_same_day_expense($1,$2);END IF;END $dispatch$;
CREATE OR REPLACE FUNCTION crest_private.verify_same_day_expense(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.owner_funding_splits WHERE business_id=$1 AND event_id=$2) OR EXISTS(SELECT FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2 AND cause='cost') THEN PERFORM crest_private.verify_owner_custody_same_day_expense($1,$2);PERFORM crest_private.verify_owner_custody_sources($1);ELSE PERFORM crest_private.verify_dedicated_same_day_expense($1,$2);END IF;END $dispatch$;
CREATE FUNCTION crest_private.verify_owner_funding_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_mixed_owner_expense(NEW.business_id,NEW.event_id);RETURN NULL;END $row$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_custody_same_day_expense(uuid,uuid),crest_private.verify_same_day_expense(uuid,uuid),crest_private.verify_owner_funding_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_funding_row() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
DO $triggers$ DECLARE relation text;BEGIN FOREACH relation IN ARRAY ARRAY['owner_funding_splits','owner_contribution_lots','owner_obligations'] LOOP EXECUTE format('CREATE CONSTRAINT TRIGGER %I AFTER INSERT ON crest.%I DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_owner_funding_row()',relation||'_complete',relation);END LOOP;END $triggers$;
RESET ROLE;
REVOKE EXECUTE ON FUNCTION crest_private.verify_owner_funding_row() FROM crest_schema_owner;

RESET ROLE;
-- HELD P31: settle named still-unpaid owner obligations from selected custody.
-- No normal runtime, migration/profile adoption or opening-obligation backfill.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_settlements(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,channel_version_id uuid NOT NULL,owner_actor_id uuid NOT NULL,
 mapping_id uuid NOT NULL,account_id uuid NOT NULL,actual_on date NOT NULL,cents bigint NOT NULL CHECK(cents>0),
 flow text NOT NULL CHECK(flow IN('external','noncash_designation')),evidence jsonb NOT NULL,reason text NOT NULL,
 custody_slices jsonb NOT NULL,obligation_slices jsonb NOT NULL,external_evidence_id uuid,
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,external_evidence_id),
 CHECK((flow='external')=(external_evidence_id IS NOT NULL)),
 CHECK((jsonb_typeof(evidence)='object' AND evidence?&ARRAY['reference','sha256'] AND evidence-ARRAY['reference','sha256']='{}'::jsonb AND jsonb_typeof(evidence->'reference')='string' AND char_length(evidence->>'reference') BETWEEN 1 AND 1000 AND evidence->>'reference'=btrim(evidence->>'reference') AND evidence->>'reference'!~'[[:cntrl:]]' AND jsonb_typeof(evidence->'sha256')='string' AND evidence->>'sha256'~'^[0-9a-f]{64}$') IS TRUE),
 CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,external_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id));
CREATE TABLE crest.owner_obligation_consumptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,settlement_id uuid NOT NULL,obligation_id uuid NOT NULL,
 offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),
 FOREIGN KEY(business_id,settlement_id) REFERENCES crest.owner_settlements(business_id,id),
 FOREIGN KEY(business_id,obligation_id) REFERENCES crest.owner_obligations(business_id,id));
CREATE INDEX owner_obligation_ranges ON crest.owner_obligation_consumptions(business_id,obligation_id,offset_cents);
ALTER TABLE crest.financial_events ADD COLUMN owner_settlement_id uuid;
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,owner_settlement_id) REFERENCES crest.owner_settlements(business_id,id);
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,owner_settlement_id);
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF expression IS NULL OR strpos(expression,'opening_transfer_settlement_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REPAYMENT_EVENT_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','group_id','period_id','owner_settlement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((((%s) AND owner_settlement_id IS NULL) OR(owner_settlement_id IS NOT NULL AND template=''P31'' AND template_version=1 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'expense_owner_funding')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REPAYMENT_JOURNAL_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','custody_movement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(num_nonnulls(%s)=0 AND ((purpose=''owner_repayment'' AND fixed_mapping_id IS NOT NULL AND custody_movement_id IS NULL AND debit_cents>0 AND credit_cents=0) OR(purpose=''owner_repayment_custody'' AND fixed_mapping_id IS NULL AND custody_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0)))) IS TRUE)',expression,ids);
END $typed$;
DO $tables$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_settlements','owner_obligation_consumptions'] LOOP
 EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
 EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);EXECUTE format('CREATE POLICY repayment_integrity_read ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation);
 EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation||'_retained',relation);
 END LOOP;
 FOREACH relation IN ARRAY ARRAY['owner_settlements','owner_obligation_consumptions','owner_custody_movements','owner_custody_consumptions','financial_events','atomic_finance_groups','journal_entries','journal_lines','external_money_evidence'] LOOP
 EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation);
 IF relation IN('owner_settlements','owner_obligation_consumptions') THEN EXECUTE format('CREATE POLICY repayment_owner_read ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',relation);END IF;
 EXECUTE format('CREATE POLICY repayment_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.reimburse'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $tables$;
CREATE POLICY repayment_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY repayment_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY repayment_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY repayment_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire'));
CREATE POLICY repayment_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_settlements');
CREATE POLICY repayment_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_settlements' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
-- Preserve v1 fee hashes. The new event pointer is necessarily null on every old fee source.
DO $fee$ DECLARE definition text;needle text:='jsonb_build_array(to_jsonb(e),to_jsonb(j),(to_jsonb(l)-''custody_movement_id''),to_jsonb(m))';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.embedded_fee_line(uuid,uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REPAYMENT_FEE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'jsonb_build_array((to_jsonb(e)-''owner_settlement_id''),to_jsonb(j),(to_jsonb(l)-''custody_movement_id''),to_jsonb(m))');
END $fee$;
CREATE FUNCTION crest_private.owner_repayment_slices(value jsonb,key text) RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
DECLARE item jsonb;total numeric:=0;BEGIN
 IF key NOT IN('lotId','obligationId') OR jsonb_typeof(value) IS DISTINCT FROM 'array' OR jsonb_array_length(value) NOT BETWEEN 1 AND 256 OR octet_length(value::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_SELECTION_REQUIRED';END IF;
 FOR item IN SELECT jsonb_array_elements(value) LOOP
 IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY[key,'offsetCents','cents'] OR item-ARRAY[key,'offsetCents','cents']<>'{}'::jsonb
 OR jsonb_typeof(item->key) IS DISTINCT FROM 'string' OR item->>key!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR jsonb_typeof(item->'offsetCents') IS DISTINCT FROM 'string' OR item->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$' OR jsonb_typeof(item->'cents') IS DISTINCT FROM 'string' OR item->>'cents'!~'^[1-9][0-9]{0,18}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_SELECTION_REQUIRED';END IF;
 IF (item->>'offsetCents')::numeric+(item->>'cents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_SELECTION_REQUIRED';END IF;
 total:=total+(item->>'cents')::numeric;END LOOP;
 IF total>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_SELECTION_REQUIRED';END IF;RETURN total;
END $slices$;
CREATE FUNCTION crest_private.owner_repayment_snapshot(s crest.owner_settlements) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',s.business_id,'settlementId',s.id,'eventId',e.id,'channelVersionId',s.channel_version_id,'ownerId',s.owner_actor_id,'mappingId',s.mapping_id,'accountId',s.account_id,'actualOn',to_char(s.actual_on,'YYYY-MM-DD'),'cents',s.cents::text,'flow',s.flow,'evidence',s.evidence,'reason',s.reason,'externalEvidenceId',s.external_evidence_id,'custody',jsonb_build_object('movementId',m.id,'selectedSlices',s.custody_slices),'obligations',s.obligation_slices)
 FROM crest.financial_events e JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(e.business_id,e.id) WHERE(e.business_id,e.owner_settlement_id)=(s.business_id,s.id);
$snapshot$;
CREATE FUNCTION crest_private.verify_owner_repayment(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE s crest.owner_settlements;e crest.financial_events;v crest.money_channel_versions;m crest.owner_custody_movements;g crest.atomic_finance_groups;receipt jsonb;journal uuid;identity jsonb:=NULL;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;SELECT * INTO STRICT s FROM crest.owner_settlements WHERE business_id=$1 AND id=e.owner_settlement_id;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=$1 AND id=s.channel_version_id;SELECT * INTO STRICT m FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2;SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 IF s.flow='external' THEN SELECT jsonb_build_object('namespace',x.id_namespace,'id',x.external_id,'rawReference',x.raw_reference) INTO identity FROM crest.external_money_evidence x WHERE(x.business_id,x.id,x.provider_namespace,x.external_account_id,x.confirmed_on,x.signed_cents,x.currency)=(s.business_id,s.external_evidence_id,v.provider_namespace,v.account_id,s.actual_on,-s.cents,'USD');IF identity IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_EVIDENCE_REQUIRED';END IF;END IF;
 IF crest_private.owner_repayment_slices(s.custody_slices,'lotId')<>s.cents OR crest_private.owner_repayment_slices(s.obligation_slices,'obligationId')<>s.cents
 OR (e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P31'::text,1,1,s.actual_on) OR e.posted_at<s.created_at OR s.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR (g.operation_id,g.created_by) IS DISTINCT FROM(s.operation_id,s.created_by)
 OR v.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(business,v.channel_id,s.actual_on,e.time_zone) OR s.owner_actor_id IS DISTINCT FROM v.owner_actor_id
 OR s.mapping_id IS DISTINCT FROM crest_private.owner_funding_mapping(business,'due_owner',s.actual_on)
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions a WHERE(a.business_id,a.id,a.account_id)=(business,s.mapping_id,s.account_id))
 OR (m.channel_id,m.channel_version_id,m.account_id,m.owner_actor_id,m.direction,m.cause,m.flow,m.cents,m.evidence_id) IS DISTINCT FROM(v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease'::text,'owner_reimbursement'::text,s.flow,s.cents,s.external_evidence_id)
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=$1 AND event_id=$2)
 OR (SELECT count(*) FROM crest.owner_custody_consumptions x WHERE(x.business_id,x.movement_id)=(business,m.id))<>jsonb_array_length(s.custody_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(s.custody_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_custody_consumptions x WHERE(x.business_id,x.movement_id,x.lot_id::text,x.offset_cents::text,x.cents::text)=(business,m.id,item->>'lotId',item->>'offsetCents',item->>'cents')))
 OR (SELECT count(*) FROM crest.owner_obligation_consumptions x WHERE(x.business_id,x.settlement_id)=(business,s.id))<>jsonb_array_length(s.obligation_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(s.obligation_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_obligation_consumptions x WHERE(x.business_id,x.settlement_id,x.obligation_id::text,x.offset_cents::text,x.cents::text)=(business,s.id,item->>'obligationId',item->>'offsetCents',item->>'cents')))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.owner_obligation_consumptions x JOIN crest.owner_obligations origin ON(origin.business_id,origin.id)=(x.business_id,x.obligation_id) JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(origin.business_id,origin.event_id) JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE(x.business_id,x.settlement_id)=(business,s.id) AND(origin.owner_actor_id<>s.owner_actor_id OR origin.account_id<>s.account_id OR x.offset_cents::numeric+x.cents::numeric>origin.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_obligation_consumptions a JOIN crest.owner_obligation_consumptions b ON b.business_id=a.business_id AND b.obligation_id=a.obligation_id AND a.id<>b.id WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_UNPAID_OBLIGATION_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2;
 IF (SELECT count(*) FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2)<>1 OR (SELECT count(*) FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal)<>2
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_repayment' AND account_id=s.account_id AND fixed_mapping_id=s.mapping_id AND debit_cents=s.cents AND credit_cents=0)
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_repayment_custody' AND account_id=v.account_id AND custody_movement_id=m.id AND credit_cents=s.cents AND debit_cents=0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_repayment_snapshot(s);
 IF NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id) JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
 WHERE(o.business_id,o.operation_id,o.actor_id,o.command_type,o.state,o.recovery_epoch)=(business,s.operation_id,s.created_by,'finance.owner.reimburse','committed',g.recovery_epoch)
 AND o.result=receipt AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.reimburse',1,business,s.created_by,g.recovery_epoch,s.id,v.channel_id,v.version,s.actual_on,s.flow,s.custody_slices,s.obligation_slices,s.evidence,s.reason,identity)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_settlements',s.id,1,'record',s.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
 AND p.time_zone=e.time_zone AND e.effective_on BETWEEN p.starts_on AND p.through_on AND e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_AUDIT_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.check_owner_repayment_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;settlement uuid;BEGIN IF TG_TABLE_NAME='owner_settlements' THEN settlement:=NEW.id;ELSE settlement:=NEW.settlement_id;END IF;SELECT id INTO event FROM crest.financial_events WHERE business_id=NEW.business_id AND owner_settlement_id=settlement;PERFORM crest_private.verify_owner_repayment(NEW.business_id,event);RETURN NULL;END $row$;
REVOKE ALL ON FUNCTION crest_private.owner_repayment_slices(jsonb,text),crest_private.owner_repayment_snapshot(crest.owner_settlements),crest_private.verify_owner_repayment(uuid,uuid),crest_private.check_owner_repayment_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_repayment_slices(jsonb,text),crest_private.owner_repayment_snapshot(crest.owner_settlements) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_repayment_row() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_repayment_complete AFTER INSERT ON crest.owner_settlements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_repayment_row();
CREATE CONSTRAINT TRIGGER owner_obligation_consumption_complete AFTER INSERT ON crest.owner_obligation_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_repayment_row();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.reimburse_fictional_owner(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_settlement uuid,requested_channel uuid,expected_channel_version bigint,actual_on date,flow text,custody_slices jsonb,obligation_slices jsonb,evidence jsonb,reason text,external_identity jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;digest text;claimed uuid;saved record;v crest.money_channel_versions;mapping crest.account_mapping_versions;period record;s crest.owner_settlements;group_id uuid;event_id uuid;journal uuid;movement uuid;external_id uuid;gross bigint;receipt jsonb;BEGIN
 IF requested_operation IS NULL OR requested_settlement IS NULL OR requested_channel IS NULL OR expected_channel_version IS NULL OR expected_channel_version<1 OR actual_on IS NULL OR actual_on<DATE '1900-01-01' OR actual_on>DATE '9999-12-31' OR flow IS NULL OR flow NOT IN('external','noncash_designation')
 OR reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]'
 OR jsonb_typeof(evidence) IS DISTINCT FROM 'object' OR NOT evidence?&ARRAY['reference','sha256'] OR evidence-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string' OR char_length(evidence->>'reference') NOT BETWEEN 1 AND 1000 OR evidence->>'reference'<>btrim(evidence->>'reference') OR evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(evidence->'sha256') IS DISTINCT FROM 'string' OR evidence->>'sha256'!~'^[0-9a-f]{64}$'
 OR (flow='external') IS DISTINCT FROM(external_identity IS NOT NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 IF external_identity IS NOT NULL AND(jsonb_typeof(external_identity) IS DISTINCT FROM 'object' OR NOT external_identity?&ARRAY['namespace','id','rawReference'] OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
 OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string' OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string' OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200 OR external_identity->>'id'<>btrim(external_identity->>'id') OR external_identity->>'id'~'[[:cntrl:]]'
 OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string' OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000 OR external_identity->>'rawReference'<>btrim(external_identity->>'rawReference') OR external_identity->>'rawReference'~'[[:cntrl:]]') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 gross:=crest_private.owner_repayment_slices(custody_slices,'lotId');IF gross<>crest_private.owner_repayment_slices(obligation_slices,'obligationId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_EXACT_FUNDING_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.reimburse',1,requested_business,expected_actor,expected_epoch,requested_settlement,requested_channel,expected_channel_version,actual_on,flow,custody_slices,obligation_slices,evidence,reason,external_identity)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.reimburse',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT o.* INTO saved FROM crest_private.operations o WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor AND o.command_type='finance.owner.reimburse' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=requested_business AND id=crest_private.owner_custody_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF v.id IS NULL OR v.version<>expected_channel_version OR actual_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_CHANNEL_REQUIRED';END IF;
 SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.owner_funding_mapping(requested_business,'due_owner',actual_on);
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 IF flow='external' THEN INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(requested_business,v.provider_namespace,v.account_id,external_identity->>'namespace',external_identity->>'id',external_identity->>'rawReference','exact_case_v1',actual_on,-gross,'USD') RETURNING id INTO external_id;END IF;
 INSERT INTO crest.owner_settlements(id,business_id,channel_version_id,owner_actor_id,mapping_id,account_id,actual_on,cents,flow,evidence,reason,custody_slices,obligation_slices,external_evidence_id,operation_id,created_by) VALUES(requested_settlement,requested_business,v.id,v.owner_actor_id,mapping.id,mapping.account_id,actual_on,gross,flow,evidence,reason,custody_slices,obligation_slices,external_id,requested_operation,expected_actor) RETURNING * INTO s;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_settlement_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,group_id,1,s.id,period.period_id,period.generation,actual_on,auth->>'timezone','P31',1) RETURNING id INTO event_id;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id) VALUES(requested_business,event_id,v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease','owner_reimbursement',flow,gross,external_id) RETURNING id INTO movement;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents) SELECT requested_business,movement,(item->>'lotId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(custody_slices) item;
 INSERT INTO crest.owner_obligation_consumptions(business_id,settlement_id,obligation_id,offset_cents,cents) SELECT requested_business,s.id,(item->>'obligationId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(obligation_slices) item;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,mapping.account_id,mapping.id,'owner_repayment',gross,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,v.account_id,movement,'owner_repayment_custody',0,gross);
 receipt:=crest_private.owner_repayment_snapshot(s);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_settlements',s.id,1,'record',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
REVOKE ALL ON FUNCTION crest_commands.reimburse_fictional_owner(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY repayment_retirement_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_account_owner USING(entity_kind='operations' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid);
CREATE POLICY repayment_retirement_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='operations' AND action='retire' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.retire_fictional_owner_repayment(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 review_epoch uuid,original_operation uuid,original_epoch uuid,original_settlement uuid,review_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE existing jsonb;receipt jsonb;digest text;claimed uuid;BEGIN
 IF review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason) OR review_reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 existing:=crest_commands.lookup_fictional_owner_repayment($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);
 IF existing->>'state'<>'absent' THEN RETURN existing;END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'settlementId',original_settlement,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',review_reason);
 digest:=encode(sha256(convert_to((receipt||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,original_operation,expected_actor,'finance.owner.reimburse.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);existing:=crest_commands.lookup_fictional_owner_repayment($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);IF existing->>'state'<>'absent' THEN RETURN existing;END IF;RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,original_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',review_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=original_operation;
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $sources$ DECLARE definition text;needle text:='FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''cost'' LOOP PERFORM crest_private.verify_owner_custody_same_day_expense(business,receipt_event);END LOOP;';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_custody_sources(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole AND p.prosecdef;
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'m.cause NOT IN(''opening'',''receipt'',''cost'')')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REPAYMENT_CUSTODY_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,'m.cause NOT IN(''opening'',''receipt'',''cost'')','m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'')');
 EXECUTE replace(definition,needle,needle||'
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''owner_reimbursement'' LOOP PERFORM crest_private.verify_owner_repayment(business,receipt_event);END LOOP;');
END $sources$;
ALTER FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) RENAME TO verify_finance_event_before_owner_settlement;
CREATE FUNCTION crest_private.verify_finance_event_posting(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND owner_settlement_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_repayment($1,$2);ELSE PERFORM crest_private.verify_finance_event_before_owner_settlement($1,$2);END IF;END $dispatch$;
REVOKE ALL ON FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_owner_repayment(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_settlement uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;s crest.owner_settlements;retained jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_settlement IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=requested_business AND operation_id=original_operation AND actor_id=expected_actor AND command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 IF saved.command_type='finance.owner.reimburse.retire' THEN
 IF(saved.result->>'originalEpoch',saved.result->>'settlementId') IS DISTINCT FROM(original_epoch::text,original_settlement::text) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 SELECT a.delta INTO retained FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.action,a.reason)=(requested_business,original_operation,expected_actor,'operations',saved.id,'retire',saved.result->>'reason');
 IF saved.result->>'reviewEpoch' IS DISTINCT FROM saved.recovery_epoch::text OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to((saved.result||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex') OR retained IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result) OR EXISTS(SELECT FROM crest.owner_settlements WHERE business_id=requested_business AND operation_id=original_operation)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_RETIREMENT_REQUIRED';END IF;
 RETURN jsonb_build_object('state','retired','receipt',saved.result);END IF;
 SELECT * INTO s FROM crest.owner_settlements WHERE business_id=requested_business AND operation_id=original_operation;
 IF (saved.recovery_epoch,s.id) IS DISTINCT FROM(original_epoch,original_settlement) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 IF saved.result IS DISTINCT FROM crest_private.owner_repayment_snapshot(s) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD ACCOUNTING26.3a: return explicitly selected available contributed capital.
-- P21 v2 denotes the typed return of a contribution (Dr3100), separate from P22
-- distribution (Dr3200) and P31 repayment (Dr2350). This implements the existing
-- capital-return rule, not a tax election. No new cash or contribution is created.
-- Conversion/restoration writers remain closed until they share this exact capacity.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_settlements ADD COLUMN kind text NOT NULL DEFAULT 'reimbursement' CHECK(kind IN('reimbursement','capital_return'));
ALTER TABLE crest.owner_settlements ADD COLUMN contribution_slices jsonb;
ALTER TABLE crest.owner_settlements ADD CHECK((kind='reimbursement' AND contribution_slices IS NULL) OR(kind='capital_return' AND contribution_slices IS NOT NULL AND obligation_slices='[]'::jsonb));
CREATE TABLE crest.owner_contribution_consumptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,settlement_id uuid NOT NULL,contribution_lot_id uuid NOT NULL,
 offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),FOREIGN KEY(business_id,settlement_id) REFERENCES crest.owner_settlements(business_id,id),FOREIGN KEY(business_id,contribution_lot_id) REFERENCES crest.owner_contribution_lots(business_id,id));
CREATE INDEX owner_contribution_ranges ON crest.owner_contribution_consumptions(business_id,contribution_lot_id,offset_cents);
ALTER TABLE crest.owner_contribution_consumptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_contribution_consumptions FORCE ROW LEVEL SECURITY;
GRANT SELECT ON crest.owner_contribution_consumptions TO crest_finance_integrity_owner;
CREATE POLICY capital_integrity_read ON crest.owner_contribution_consumptions FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_contribution_consumptions TO crest_finance_account_owner;
CREATE POLICY capital_owner_read ON crest.owner_contribution_consumptions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER contribution_consumptions_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_contribution_consumptions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $typed$ DECLARE expression text;ids text;item record;BEGIN
 -- All old cause branches stay exact; only the new named capital-return branch is added.
 IF NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='crest.owner_custody_movements'::regclass AND contype='c' AND pg_get_expr(conbin,conrelid) LIKE '%owner_reimbursement%') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_CUSTODY_BASELINE_REQUIRED';END IF;
 FOR item IN SELECT conname,pg_get_expr(conbin,conrelid) AS expression FROM pg_constraint WHERE conrelid='crest.owner_custody_movements'::regclass AND contype='c' AND pg_get_expr(conbin,conrelid) LIKE '%cause%' LOOP
 EXECUTE format('ALTER TABLE crest.owner_custody_movements DROP CONSTRAINT %I',item.conname);
 EXECUTE format('ALTER TABLE crest.owner_custody_movements ADD CONSTRAINT %I CHECK(((%s) OR(cause=''capital_return'' AND direction=''decrease'' AND flow IN(''external'',''noncash_designation'') AND opening_component_id IS NULL)) IS TRUE)',item.conname,item.expression);
 END LOOP;
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_settlement_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_EVENT_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','group_id','period_id','owner_settlement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK(((%s) OR(owner_settlement_id IS NOT NULL AND template=''P21'' AND template_version=2 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='financial_events_template_version_check';
 IF expression IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_VERSION_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT financial_events_template_version_check;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT financial_events_template_version_check CHECK(((%s) OR(template=''P21'' AND template_version=2 AND owner_settlement_id IS NOT NULL)) IS TRUE)',expression);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_repayment_custody')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_JOURNAL_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','custody_movement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(num_nonnulls(%s)=0 AND ((purpose=''owner_capital_return'' AND fixed_mapping_id IS NOT NULL AND custody_movement_id IS NULL AND debit_cents>0 AND credit_cents=0) OR(purpose=''owner_capital_return_custody'' AND fixed_mapping_id IS NULL AND custody_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0)))) IS TRUE)',expression,ids);
END $typed$;
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_settlements','owner_contribution_consumptions','owner_custody_movements','owner_custody_consumptions','financial_events','atomic_finance_groups','journal_entries','journal_lines','external_money_evidence'] LOOP
 EXECUTE format('CREATE POLICY capital_return_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.capital_return'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $policies$;
CREATE POLICY capital_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY capital_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY capital_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY capital_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $slices$ DECLARE definition text;needle text:='key NOT IN(''lotId'',''obligationId'')';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.owner_repayment_slices(jsonb,text)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_SELECTION_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'key NOT IN(''lotId'',''obligationId'',''contributionLotId'')');
END $slices$;
CREATE FUNCTION crest_private.owner_capital_return_snapshot(s crest.owner_settlements) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',2,'kind','capital_return','businessId',s.business_id,'settlementId',s.id,'eventId',e.id,'channelVersionId',s.channel_version_id,'ownerId',s.owner_actor_id,'mappingId',s.mapping_id,'accountId',s.account_id,'actualOn',to_char(s.actual_on,'YYYY-MM-DD'),'cents',s.cents::text,'flow',s.flow,'evidence',s.evidence,'reason',s.reason,'externalEvidenceId',s.external_evidence_id,'custody',jsonb_build_object('movementId',m.id,'selectedSlices',s.custody_slices),'contributions',s.contribution_slices)
 FROM crest.financial_events e JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(e.business_id,e.id) WHERE(e.business_id,e.owner_settlement_id)=(s.business_id,s.id);
$snapshot$;
CREATE FUNCTION crest_private.verify_owner_capital_return(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE s crest.owner_settlements;e crest.financial_events;v crest.money_channel_versions;m crest.owner_custody_movements;g crest.atomic_finance_groups;receipt jsonb;journal uuid;identity jsonb:=NULL;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;SELECT * INTO STRICT s FROM crest.owner_settlements WHERE business_id=$1 AND id=e.owner_settlement_id;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=$1 AND id=s.channel_version_id;SELECT * INTO STRICT m FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2;SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 IF s.flow='external' THEN SELECT jsonb_build_object('namespace',x.id_namespace,'id',x.external_id,'rawReference',x.raw_reference) INTO identity FROM crest.external_money_evidence x WHERE(x.business_id,x.id,x.provider_namespace,x.external_account_id,x.confirmed_on,x.signed_cents,x.currency)=(s.business_id,s.external_evidence_id,v.provider_namespace,v.account_id,s.actual_on,-s.cents,'USD');IF identity IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_EVIDENCE_REQUIRED';END IF;END IF;
 IF s.kind<>'capital_return' OR crest_private.owner_repayment_slices(s.custody_slices,'lotId')<>s.cents OR crest_private.owner_repayment_slices(s.contribution_slices,'contributionLotId')<>s.cents
 OR (e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P21'::text,2,1,s.actual_on) OR e.posted_at<s.created_at OR s.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR (g.operation_id,g.created_by) IS DISTINCT FROM(s.operation_id,s.created_by)
 OR v.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(business,v.channel_id,s.actual_on,e.time_zone) OR s.owner_actor_id IS DISTINCT FROM v.owner_actor_id
 OR s.mapping_id IS DISTINCT FROM crest_private.owner_funding_mapping(business,'owner_contribution',s.actual_on)
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions a WHERE(a.business_id,a.id,a.account_id)=(business,s.mapping_id,s.account_id))
 OR (m.channel_id,m.channel_version_id,m.account_id,m.owner_actor_id,m.direction,m.cause,m.flow,m.cents,m.evidence_id) IS DISTINCT FROM(v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease'::text,'capital_return'::text,s.flow,s.cents,s.external_evidence_id)
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=$1 AND event_id=$2)
 OR (SELECT count(*) FROM crest.owner_custody_consumptions x WHERE(x.business_id,x.movement_id)=(business,m.id))<>jsonb_array_length(s.custody_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(s.custody_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_custody_consumptions x WHERE(x.business_id,x.movement_id,x.lot_id::text,x.offset_cents::text,x.cents::text)=(business,m.id,item->>'lotId',item->>'offsetCents',item->>'cents')))
 OR (SELECT count(*) FROM crest.owner_contribution_consumptions x WHERE(x.business_id,x.settlement_id)=(business,s.id))<>jsonb_array_length(s.contribution_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(s.contribution_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_contribution_consumptions x WHERE(x.business_id,x.settlement_id,x.contribution_lot_id::text,x.offset_cents::text,x.cents::text)=(business,s.id,item->>'contributionLotId',item->>'offsetCents',item->>'cents')))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.owner_contribution_consumptions x JOIN crest.owner_contribution_lots origin ON(origin.business_id,origin.id)=(x.business_id,x.contribution_lot_id) JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(origin.business_id,origin.event_id) JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE(x.business_id,x.settlement_id)=(business,s.id) AND(origin.owner_actor_id<>s.owner_actor_id OR origin.account_id<>s.account_id OR x.offset_cents::numeric+x.cents::numeric>origin.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_contribution_consumptions a JOIN crest.owner_contribution_consumptions b ON b.business_id=a.business_id AND b.contribution_lot_id=a.contribution_lot_id AND a.id<>b.id WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_AVAILABLE_CONTRIBUTION_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2;
 IF (SELECT count(*) FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2)<>1 OR (SELECT count(*) FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal)<>2
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_capital_return' AND account_id=s.account_id AND fixed_mapping_id=s.mapping_id AND debit_cents=s.cents AND credit_cents=0)
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_capital_return_custody' AND account_id=v.account_id AND custody_movement_id=m.id AND credit_cents=s.cents AND debit_cents=0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_capital_return_snapshot(s);
 IF NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id) JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
 WHERE(o.business_id,o.operation_id,o.actor_id,o.command_type,o.state,o.recovery_epoch)=(business,s.operation_id,s.created_by,'finance.owner.capital_return','committed',g.recovery_epoch)
 AND o.result=receipt AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.capital_return',1,business,s.created_by,g.recovery_epoch,s.id,v.channel_id,v.version,s.actual_on,s.flow,s.custody_slices,s.contribution_slices,s.evidence,s.reason,identity)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_settlements',s.id,1,'record',s.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
 AND p.time_zone=e.time_zone AND e.effective_on BETWEEN p.starts_on AND p.through_on AND e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_AUDIT_REQUIRED';END IF;
END $verify$;

REVOKE ALL ON FUNCTION crest_private.owner_capital_return_snapshot(crest.owner_settlements),crest_private.verify_owner_capital_return(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_capital_return_snapshot(crest.owner_settlements) TO crest_finance_account_owner;
ALTER FUNCTION crest_private.verify_owner_repayment(uuid,uuid) RENAME TO verify_owner_reimbursement_only;
CREATE FUNCTION crest_private.verify_owner_repayment(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events e JOIN crest.owner_settlements s ON(s.business_id,s.id)=(e.business_id,e.owner_settlement_id) WHERE(e.business_id,e.id,s.kind)=($1,$2,'capital_return')) THEN PERFORM crest_private.verify_owner_capital_return($1,$2);ELSE PERFORM crest_private.verify_owner_reimbursement_only($1,$2);END IF;END $dispatch$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_repayment(uuid,uuid) FROM PUBLIC;
DO $sources$ DECLARE definition text;needle text:='FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''owner_reimbursement'' LOOP PERFORM crest_private.verify_owner_repayment(business,receipt_event);END LOOP;';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_custody_sources(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'')')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_SOURCE_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,'m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'')','m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'',''capital_return'')');
 EXECUTE replace(definition,needle,needle||'
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''capital_return'' LOOP PERFORM crest_private.verify_owner_capital_return(business,receipt_event);END LOOP;');
END $sources$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER contribution_consumption_complete AFTER INSERT ON crest.owner_contribution_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_repayment_row();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.return_fictional_owner_capital(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_settlement uuid,requested_channel uuid,expected_channel_version bigint,actual_on date,flow text,custody_slices jsonb,contribution_slices jsonb,evidence jsonb,reason text,external_identity jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;digest text;claimed uuid;saved record;v crest.money_channel_versions;mapping crest.account_mapping_versions;period record;s crest.owner_settlements;group_id uuid;event_id uuid;journal uuid;movement uuid;external_id uuid;gross bigint;receipt jsonb;BEGIN
 IF requested_operation IS NULL OR requested_settlement IS NULL OR requested_channel IS NULL OR expected_channel_version IS NULL OR expected_channel_version<1 OR actual_on IS NULL OR actual_on<DATE '1900-01-01' OR actual_on>DATE '9999-12-31' OR flow IS NULL OR flow NOT IN('external','noncash_designation')
 OR reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]'
 OR jsonb_typeof(evidence) IS DISTINCT FROM 'object' OR NOT evidence?&ARRAY['reference','sha256'] OR evidence-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string' OR char_length(evidence->>'reference') NOT BETWEEN 1 AND 1000 OR evidence->>'reference'<>btrim(evidence->>'reference') OR evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(evidence->'sha256') IS DISTINCT FROM 'string' OR evidence->>'sha256'!~'^[0-9a-f]{64}$'
 OR (flow='external') IS DISTINCT FROM(external_identity IS NOT NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 IF external_identity IS NOT NULL AND(jsonb_typeof(external_identity) IS DISTINCT FROM 'object' OR NOT external_identity?&ARRAY['namespace','id','rawReference'] OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
 OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string' OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string' OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200 OR external_identity->>'id'<>btrim(external_identity->>'id') OR external_identity->>'id'~'[[:cntrl:]]'
 OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string' OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000 OR external_identity->>'rawReference'<>btrim(external_identity->>'rawReference') OR external_identity->>'rawReference'~'[[:cntrl:]]') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 gross:=crest_private.owner_repayment_slices(custody_slices,'lotId');IF gross<>crest_private.owner_repayment_slices(contribution_slices,'contributionLotId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_EXACT_FUNDING_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.capital_return',1,requested_business,expected_actor,expected_epoch,requested_settlement,requested_channel,expected_channel_version,actual_on,flow,custody_slices,contribution_slices,evidence,reason,external_identity)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.capital_return',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT o.* INTO saved FROM crest_private.operations o WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor AND o.command_type='finance.owner.capital_return' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=requested_business AND id=crest_private.owner_custody_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF v.id IS NULL OR v.version<>expected_channel_version OR actual_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_CHANNEL_REQUIRED';END IF;
 SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.owner_funding_mapping(requested_business,'owner_contribution',actual_on);
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 IF flow='external' THEN INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(requested_business,v.provider_namespace,v.account_id,external_identity->>'namespace',external_identity->>'id',external_identity->>'rawReference','exact_case_v1',actual_on,-gross,'USD') RETURNING id INTO external_id;END IF;
 INSERT INTO crest.owner_settlements(id,business_id,channel_version_id,owner_actor_id,mapping_id,account_id,actual_on,cents,flow,evidence,reason,custody_slices,obligation_slices,kind,contribution_slices,external_evidence_id,operation_id,created_by) VALUES(requested_settlement,requested_business,v.id,v.owner_actor_id,mapping.id,mapping.account_id,actual_on,gross,flow,evidence,reason,custody_slices,'[]'::jsonb,'capital_return',contribution_slices,external_id,requested_operation,expected_actor) RETURNING * INTO s;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_settlement_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,group_id,1,s.id,period.period_id,period.generation,actual_on,auth->>'timezone','P21',2) RETURNING id INTO event_id;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id) VALUES(requested_business,event_id,v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease','capital_return',flow,gross,external_id) RETURNING id INTO movement;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents) SELECT requested_business,movement,(item->>'lotId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(custody_slices) item;
 INSERT INTO crest.owner_contribution_consumptions(business_id,settlement_id,contribution_lot_id,offset_cents,cents) SELECT requested_business,s.id,(item->>'contributionLotId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(contribution_slices) item;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,mapping.account_id,mapping.id,'owner_capital_return',gross,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,v.account_id,movement,'owner_capital_return_custody',0,gross);
 receipt:=crest_private.owner_capital_return_snapshot(s);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_settlements',s.id,1,'record',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=2,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_capital_return(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_settlement uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;s crest.owner_settlements;retained jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_settlement IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=requested_business AND operation_id=original_operation AND actor_id=expected_actor AND command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 IF saved.command_type='finance.owner.capital_return.retire' THEN
 IF(saved.result->>'originalEpoch',saved.result->>'settlementId') IS DISTINCT FROM(original_epoch::text,original_settlement::text) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 SELECT a.delta INTO retained FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.action,a.reason)=(requested_business,original_operation,expected_actor,'operations',saved.id,'retire',saved.result->>'reason');
 IF saved.result->>'reviewEpoch' IS DISTINCT FROM saved.recovery_epoch::text OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to((saved.result||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex') OR retained IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result) OR EXISTS(SELECT FROM crest.owner_settlements WHERE business_id=requested_business AND operation_id=original_operation)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_RETIREMENT_REQUIRED';END IF;
 RETURN jsonb_build_object('state','retired','receipt',saved.result);END IF;
 SELECT * INTO s FROM crest.owner_settlements WHERE business_id=requested_business AND operation_id=original_operation;
 IF (saved.recovery_epoch,s.id) IS DISTINCT FROM(original_epoch,original_settlement) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 IF saved.result IS DISTINCT FROM crest_private.owner_capital_return_snapshot(s) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_owner_capital_return(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 review_epoch uuid,original_operation uuid,original_epoch uuid,original_settlement uuid,review_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE existing jsonb;receipt jsonb;digest text;claimed uuid;BEGIN
 IF review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason) OR review_reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 existing:=crest_commands.lookup_fictional_owner_capital_return($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);
 IF existing->>'state'<>'absent' THEN RETURN existing;END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'settlementId',original_settlement,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',review_reason);
 digest:=encode(sha256(convert_to((receipt||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,original_operation,expected_actor,'finance.owner.capital_return.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);existing:=crest_commands.lookup_fictional_owner_capital_return($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);IF existing->>'state'<>'absent' THEN RETURN existing;END IF;RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,original_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',review_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=original_operation;
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.return_fictional_owner_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb),crest_commands.lookup_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid),crest_commands.retire_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD full custody cohort vocabulary. No normal profile binding or release adoption.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v11()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name='crest.financial_events' THEN fields||ARRAY['owner_settlement_id'] WHEN source_name='crest.journal_lines' THEN fields||ARRAY['custody_movement_id'] ELSE fields END,business_column
 FROM crest_private.business_source_dictionary_v10()
 UNION ALL SELECT 'crest.owner_custody_movements',ARRAY['id','business_id','event_id','channel_id','channel_version_id','account_id','owner_actor_id','direction','cause','flow','cents','opening_component_id','recorded_at','evidence_id'],'business_id'
 UNION ALL SELECT 'crest.owner_custody_lots',ARRAY['id','business_id','movement_id','cents','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_custody_consumptions',ARRAY['id','business_id','movement_id','lot_id','offset_cents','cents','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_funding_splits',ARRAY['id','business_id','event_id','posted_expense_id','owner_actor_id','custody_cents','dedicated_cents','personal_cents','personal_kind','mapping_id','account_id','evidence','reason','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_contribution_lots',ARRAY['id','business_id','event_id','owner_actor_id','account_id','cents','source_funding_split_id','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_obligations',ARRAY['id','business_id','event_id','owner_actor_id','account_id','cents','source_funding_split_id','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_settlements',ARRAY['id','business_id','channel_version_id','owner_actor_id','mapping_id','account_id','actual_on','cents','flow','evidence','reason','custody_slices','obligation_slices','external_evidence_id','operation_id','created_by','created_at','kind','contribution_slices'],'business_id'
 UNION ALL SELECT 'crest.owner_obligation_consumptions',ARRAY['id','business_id','settlement_id','obligation_id','offset_cents','cents','recorded_at'],'business_id'
 UNION ALL SELECT 'crest.owner_contribution_consumptions',ARRAY['id','business_id','settlement_id','contribution_lot_id','offset_cents','cents','recorded_at'],'business_id';
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v11() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v11() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v11() WHERE source_name=ANY(ARRAY['crest.owner_custody_movements','crest.owner_custody_lots','crest.owner_custody_consumptions','crest.owner_funding_splits','crest.owner_contribution_lots','crest.owner_obligations','crest.owner_settlements','crest.owner_obligation_consumptions','crest.owner_contribution_consumptions','crest.financial_events','crest.journal_lines']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
  IF d.source_name=ANY(ARRAY['crest.owner_custody_movements','crest.owner_custody_lots','crest.owner_custody_consumptions','crest.owner_funding_splits','crest.owner_contribution_lots','crest.owner_obligations','crest.owner_settlements','crest.owner_obligation_consumptions','crest.owner_contribution_consumptions']) THEN
   EXECUTE format('CREATE POLICY current_business_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',relation::regclass);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v11(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v11() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-custody-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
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
ALTER FUNCTION crest_commands.business_source_page_v11(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v11(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v11(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

RESET ROLE;
-- HELD ACCOUNTING26.3a / DATABASE7.6. First shared contribution-capacity ledger.
-- Capital returns retain their original settlement/consumption sources. These
-- derived movement rows are not additional money, journals or contributions.
-- Conversion/restoration kinds and writers remain CLOSED pending typed posting.
-- This proposal expands the held cohort. Its previous export/recovery profiles
-- must refuse it until explicit complete coverage/catalog adoption.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_contribution_movements(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,
 contribution_lot_id uuid NOT NULL,event_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind='capital_return'),offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),
 source_consumption_id uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,source_consumption_id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),
 FOREIGN KEY(business_id,contribution_lot_id) REFERENCES crest.owner_contribution_lots(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,source_consumption_id) REFERENCES crest.owner_contribution_consumptions(business_id,id));
CREATE INDEX owner_contribution_movement_ranges ON crest.owner_contribution_movements(business_id,contribution_lot_id,offset_cents);
ALTER TABLE crest.owner_contribution_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_contribution_movements FORCE ROW LEVEL SECURITY;
CREATE TRIGGER owner_contribution_movement_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_contribution_movements FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.owner_contribution_movements TO crest_finance_integrity_owner;
CREATE POLICY contribution_movement_integrity_read ON crest.owner_contribution_movements FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_contribution_movements TO crest_finance_account_owner;
CREATE POLICY contribution_movement_owner_read ON crest.owner_contribution_movements FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY contribution_movement_owner_append ON crest.owner_contribution_movements FOR INSERT TO crest_finance_account_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
 SELECT FROM crest_private.operations o WHERE o.business_id=owner_contribution_movements.business_id
 AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
 AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
 AND o.command_type='finance.owner.capital_return' AND o.state='pending'));
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.record_owner_contribution_return_movement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
BEGIN
 INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id)
 SELECT NEW.business_id,NEW.contribution_lot_id,e.id,s.owner_actor_id,s.account_id,'capital_return',NEW.offset_cents,NEW.cents,NEW.id
 FROM crest.owner_settlements s
 JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id)
 WHERE(s.business_id,s.id)=(NEW.business_id,NEW.settlement_id) AND s.kind='capital_return';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_MOVEMENT_SOURCE_REQUIRED';END IF;
 RETURN NULL;
END $record$;
REVOKE ALL ON FUNCTION crest_private.record_owner_contribution_return_movement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.record_owner_contribution_return_movement() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_owner_contribution_movements(business uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 IF EXISTS(SELECT FROM crest.owner_contribution_movements m
 LEFT JOIN crest.owner_contribution_consumptions x ON(x.business_id,x.id)=(m.business_id,m.source_consumption_id)
 LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(x.business_id,x.settlement_id)
 LEFT JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id)
 LEFT JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 LEFT JOIN crest.owner_contribution_lots origin ON(origin.business_id,origin.id)=(m.business_id,m.contribution_lot_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(origin.business_id,origin.event_id)
 LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE m.business_id=business AND(x.id IS NULL OR s.id IS NULL OR e.id IS NULL OR origin.id IS NULL OR oe.id IS NULL OR g.id IS NULL OR og.id IS NULL
 OR(m.contribution_lot_id,m.event_id,m.owner_actor_id,m.account_id,m.kind,m.offset_cents,m.cents)
 IS DISTINCT FROM(x.contribution_lot_id,e.id,s.owner_actor_id,s.account_id,'capital_return'::text,x.offset_cents,x.cents)
 OR(s.kind,e.template,e.template_version) IS DISTINCT FROM('capital_return'::text,'P21'::text,2)
 OR(origin.owner_actor_id,origin.account_id) IS DISTINCT FROM(m.owner_actor_id,m.account_id)
 OR m.offset_cents::numeric+m.cents::numeric>origin.cents
 OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_contribution_consumptions x LEFT JOIN crest.owner_contribution_movements m ON(m.business_id,m.source_consumption_id)=(x.business_id,x.id) WHERE x.business_id=business AND m.id IS NULL)
 OR EXISTS(SELECT FROM crest.owner_contribution_movements a JOIN crest.owner_contribution_movements b ON b.business_id=a.business_id AND b.contribution_lot_id=a.contribution_lot_id AND b.id<>a.id
 WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.check_owner_contribution_movement_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_owner_contribution_movements(NEW.business_id);RETURN NULL;END $row$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_contribution_movements(uuid),crest_private.check_owner_contribution_movement_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_contribution_movement_row() TO crest_schema_owner;
-- This read-only migration helper exists only inside this transaction. It
-- exposes no generic writer and is dropped before the proposal commits.
CREATE FUNCTION crest_private.owner_contribution_movement_seed()
RETURNS TABLE(business_id uuid,contribution_lot_id uuid,event_id uuid,owner_actor_id uuid,account_id uuid,offset_cents bigint,cents bigint,source_consumption_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $seed$
 SELECT x.business_id,x.contribution_lot_id,e.id,s.owner_actor_id,s.account_id,x.offset_cents,x.cents,x.id
 FROM crest.owner_contribution_consumptions x JOIN crest.owner_settlements s ON(s.business_id,s.id)=(x.business_id,x.settlement_id)
 JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id);
$seed$;
REVOKE ALL ON FUNCTION crest_private.owner_contribution_movement_seed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_contribution_movement_seed() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER record_owner_contribution_return AFTER INSERT ON crest.owner_contribution_consumptions FOR EACH ROW EXECUTE FUNCTION crest_private.record_owner_contribution_return_movement();
CREATE CONSTRAINT TRIGGER owner_contribution_movement_complete AFTER INSERT ON crest.owner_contribution_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_contribution_movement_row();
-- A temporary migration-only policy materializes existing immutable return
-- sources. It is removed before commit; no application backfill capability.
CREATE POLICY contribution_movement_upgrade ON crest.owner_contribution_movements FOR INSERT TO crest_schema_owner WITH CHECK(true);
INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id)
 SELECT business_id,contribution_lot_id,event_id,owner_actor_id,account_id,'capital_return',offset_cents,cents,source_consumption_id FROM crest_private.owner_contribution_movement_seed();
DROP POLICY contribution_movement_upgrade ON crest.owner_contribution_movements;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DROP FUNCTION crest_private.owner_contribution_movement_seed();
DO $coverage$ DECLARE business uuid;BEGIN
 FOR business IN SELECT DISTINCT business_id FROM crest.owner_contribution_consumptions LOOP PERFORM crest_private.verify_owner_contribution_movements(business);END LOOP;
END $coverage$;
RESET ROLE;

RESET ROLE;
-- HELD ACCOUNTING26.3a. Explicit contributed-capital -> evidenced owner payable.
-- Technical decisions: planning/OWNER_FUNDING_CORRECTION_DESIGN.md.
-- No adoption, runtime grant, inverse writer, cash movement or second expense.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_funding_corrections(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,owner_actor_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind='contribution_to_obligation'),actual_on date NOT NULL CHECK(isfinite(actual_on)),
 contribution_account_id uuid NOT NULL,payable_mapping_id uuid NOT NULL,payable_account_id uuid NOT NULL,
 cents bigint NOT NULL CHECK(cents>0),result_obligation_id uuid NOT NULL,selected_slices jsonb NOT NULL,
 evidence jsonb NOT NULL CHECK(jsonb_typeof(evidence)='object' AND evidence?&ARRAY['reference','sha256'] AND evidence-ARRAY['reference','sha256']='{}'::jsonb AND jsonb_typeof(evidence->'reference')='string' AND char_length(evidence->>'reference')>=1 AND char_length(evidence->>'reference')<=1000 AND evidence->>'reference'=btrim(evidence->>'reference') AND evidence->>'reference'!~'[[:cntrl:]]' AND jsonb_typeof(evidence->'sha256')='string' AND evidence->>'sha256'~'^[0-9a-f]{64}$'),reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 confirmed boolean NOT NULL CHECK(confirmed),operation_id uuid NOT NULL,created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,result_obligation_id),
 CHECK(contribution_account_id<>payable_account_id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,contribution_account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,payable_account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,payable_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,result_obligation_id) REFERENCES crest.owner_obligations(business_id,id) DEFERRABLE INITIALLY DEFERRED);
ALTER TABLE crest.owner_obligations ALTER COLUMN source_funding_split_id DROP NOT NULL;
ALTER TABLE crest.owner_obligations ADD COLUMN source_correction_id uuid;
ALTER TABLE crest.owner_obligations ADD FOREIGN KEY(business_id,source_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id);
ALTER TABLE crest.owner_obligations ADD UNIQUE(business_id,source_correction_id);
ALTER TABLE crest.owner_obligations ADD CHECK(num_nonnulls(source_funding_split_id,source_correction_id)=1);
ALTER TABLE crest.owner_contribution_movements ALTER COLUMN source_consumption_id DROP NOT NULL;
ALTER TABLE crest.owner_contribution_movements ADD COLUMN source_correction_id uuid;
ALTER TABLE crest.owner_contribution_movements ADD COLUMN obligation_offset_cents bigint CHECK(obligation_offset_cents>=0);
ALTER TABLE crest.owner_contribution_movements ADD FOREIGN KEY(business_id,source_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id);
ALTER TABLE crest.owner_contribution_movements DROP CONSTRAINT owner_contribution_movements_kind_check;
ALTER TABLE crest.owner_contribution_movements ADD CHECK(
 (kind='capital_return' AND source_consumption_id IS NOT NULL AND source_correction_id IS NULL AND obligation_offset_cents IS NULL)
 OR(kind='conversion' AND source_consumption_id IS NULL AND source_correction_id IS NOT NULL AND obligation_offset_cents IS NOT NULL));
ALTER TABLE crest.financial_events ADD COLUMN owner_funding_correction_id uuid;
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,owner_funding_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id);
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,owner_funding_correction_id);
ALTER TABLE crest.owner_funding_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_funding_corrections FORCE ROW LEVEL SECURITY;
CREATE TRIGGER owner_funding_correction_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_funding_corrections FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.owner_funding_corrections TO crest_finance_integrity_owner;
CREATE POLICY funding_correction_integrity_read ON crest.owner_funding_corrections FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_funding_corrections TO crest_finance_account_owner;
CREATE POLICY funding_correction_owner_read ON crest.owner_funding_corrections FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_funding_corrections','owner_obligations','owner_contribution_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY funding_conversion_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.funding_correct'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $policies$;
CREATE POLICY funding_correction_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.funding_correct' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY funding_correction_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.funding_correct' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY funding_correction_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.funding_correct' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.funding_correct' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY funding_correction_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.funding_correct');
CREATE POLICY funding_correction_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_funding_corrections');
CREATE POLICY funding_correction_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_funding_corrections' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_settlement_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CORRECTION_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','group_id','period_id','owner_funding_correction_id') AND attname LIKE '%_id';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((((%s) AND owner_funding_correction_id IS NULL) OR(owner_funding_correction_id IS NOT NULL AND template=''P21'' AND template_version=3 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='financial_events_template_version_check';
 IF expression IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CORRECTION_VERSION_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT financial_events_template_version_check;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT financial_events_template_version_check CHECK(((%s) OR(template=''P21'' AND template_version=3 AND owner_funding_correction_id IS NOT NULL)) IS TRUE)',expression);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_capital_return')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CORRECTION_JOURNAL_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0 AND ((purpose=''owner_correction_capital'' AND debit_cents>0 AND credit_cents=0) OR(purpose=''owner_correction_payable'' AND debit_cents=0 AND credit_cents>0)))) IS TRUE)',expression,ids);
END $typed$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
-- Freeze old v1 fee source hashes across the newly nullable event pointer.
DO $fee$ DECLARE definition text;needle text:='(to_jsonb(e)-''owner_settlement_id'')';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.embedded_fee_line(uuid,uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CORRECTION_FEE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'(to_jsonb(e)-''owner_settlement_id''-''owner_funding_correction_id'')');
END $fee$;
CREATE FUNCTION crest_private.owner_correction_selected_contributions(value jsonb)
RETURNS TABLE(contribution_lot_id uuid,offset_cents bigint,cents bigint,obligation_offset_cents bigint)
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
 SELECT (item.value->>'contributionLotId')::uuid,(item.value->>'offsetCents')::bigint,(item.value->>'cents')::bigint,
 coalesce(sum((item.value->>'cents')::numeric) OVER(ORDER BY item.ordinality ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0)::bigint
 FROM jsonb_array_elements(value) WITH ORDINALITY item;
$slices$;
CREATE FUNCTION crest_private.owner_funding_correction_snapshot(c crest.owner_funding_corrections) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',1,'kind',c.kind,'businessId',c.business_id,'operationId',c.operation_id,'correctionId',c.id,'ownerId',c.owner_actor_id,'eventId',e.id,'actualOn',to_char(c.actual_on,'YYYY-MM-DD'),'cents',c.cents::text,'contributionAccountId',c.contribution_account_id,'payableMappingId',c.payable_mapping_id,'payableAccountId',c.payable_account_id,'obligationId',c.result_obligation_id,'selectedSlices',c.selected_slices,'evidence',c.evidence,'reason',c.reason,'confirmed',c.confirmed)
 FROM crest.financial_events e WHERE(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id);
$snapshot$;
REVOKE ALL ON FUNCTION crest_private.owner_correction_selected_contributions(jsonb),crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_correction_selected_contributions(jsonb),crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections) TO crest_finance_account_owner;
-- Preserve the existing return-source checks, but restrict their source branch
-- to return rows. Its shared nonoverlap check still sees every movement kind.
DO $returns$ DECLARE definition text;needle text:='WHERE m.business_id=business AND(';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_contribution_movements(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CONTRIBUTION_CAPACITY_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'WHERE m.business_id=business AND m.kind=''capital_return'' AND(');
END $returns$;
CREATE FUNCTION crest_private.verify_owner_funding_correction(business uuid,event uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE c crest.owner_funding_corrections;e crest.financial_events;g crest.atomic_finance_groups;o crest.owner_obligations;journal uuid;receipt jsonb;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;
 SELECT * INTO STRICT c FROM crest.owner_funding_corrections WHERE business_id=$1 AND id=e.owner_funding_correction_id;
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 SELECT * INTO STRICT o FROM crest.owner_obligations WHERE business_id=$1 AND id=c.result_obligation_id;
 IF crest_private.owner_repayment_slices(c.selected_slices,'contributionLotId')<>c.cents
 OR(c.kind,e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('contribution_to_obligation'::text,'P21'::text,3,1,c.actual_on)
 OR(c.operation_id,c.created_by) IS DISTINCT FROM(g.operation_id,g.created_by) OR c.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(o.owner_actor_id,o.account_id,o.cents,o.event_id,o.source_correction_id) IS DISTINCT FROM(c.owner_actor_id,c.payable_account_id,c.cents,e.id,c.id) OR o.source_funding_split_id IS NOT NULL
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id) WHERE(m.business_id,m.id,m.account_id,m.purpose)=(business,c.payable_mapping_id,c.payable_account_id,'due_owner') AND m.effective_from<=c.actual_on AND crest_private.fixed_finance_mapping_matches('due_owner',a))
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=business AND event_id=e.id)
 OR EXISTS(SELECT FROM crest.owner_custody_movements WHERE business_id=business AND event_id=e.id)
 OR (SELECT count(*) FROM crest.owner_contribution_movements m WHERE(m.business_id,m.source_correction_id)=(business,c.id))<>jsonb_array_length(c.selected_slices)
 OR EXISTS(SELECT FROM crest_private.owner_correction_selected_contributions(c.selected_slices) s
 LEFT JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id)
 LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)
 LEFT JOIN crest.account_mapping_versions fm ON(fm.business_id,fm.id)=(f.business_id,f.mapping_id)
 LEFT JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(l.business_id,l.event_id)
 LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE l.id IS NULL OR f.id IS NULL OR fm.id IS NULL OR a.id IS NULL OR oe.id IS NULL OR og.id IS NULL
 OR(l.owner_actor_id,l.account_id,l.event_id,l.cents) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id,f.event_id,f.personal_cents)
 OR(f.personal_kind,fm.purpose,fm.account_id) IS DISTINCT FROM('contribution'::text,'owner_contribution'::text,l.account_id)
 OR NOT crest_private.fixed_finance_mapping_matches('owner_contribution',a)
 OR s.offset_cents::numeric+s.cents::numeric>l.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)
 OR NOT EXISTS(SELECT FROM crest.owner_contribution_movements m WHERE(m.business_id,m.source_correction_id,m.contribution_lot_id,m.event_id,m.owner_actor_id,m.account_id,m.kind,m.offset_cents,m.cents,m.obligation_offset_cents)=(business,c.id,l.id,e.id,c.owner_actor_id,c.contribution_account_id,'conversion',s.offset_cents,s.cents,s.obligation_offset_cents) AND m.source_consumption_id IS NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_contribution_movements(business);
 SELECT id INTO STRICT journal FROM crest.journal_entries WHERE business_id=business AND event_id=e.id;
 IF(SELECT count(*) FROM crest.journal_lines WHERE business_id=business AND entry_id=journal)<>(SELECT count(DISTINCT f.mapping_id)+1 FROM crest_private.owner_correction_selected_contributions(c.selected_slices) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id) JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id))
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=business AND entry_id=journal AND purpose='owner_correction_payable' AND account_id=c.payable_account_id AND fixed_mapping_id=c.payable_mapping_id AND debit_cents=0 AND credit_cents=c.cents)
 OR EXISTS(SELECT FROM(SELECT f.mapping_id,sum(s.cents::numeric) AS amount FROM crest_private.owner_correction_selected_contributions(c.selected_slices) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id) JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id) GROUP BY f.mapping_id) expected WHERE NOT EXISTS(SELECT FROM crest.journal_lines j WHERE(j.business_id,j.entry_id,j.account_id,j.fixed_mapping_id,j.purpose)=(business,journal,c.contribution_account_id,expected.mapping_id,'owner_correction_capital') AND j.debit_cents=expected.amount AND j.credit_cents=0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);
 IF NOT EXISTS(SELECT FROM crest_private.operations op JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(op.business_id,op.operation_id,op.actor_id) JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
 WHERE(op.business_id,op.operation_id,op.actor_id,op.command_type,op.state,op.recovery_epoch)=(business,c.operation_id,c.created_by,'finance.owner.funding_correct','committed',g.recovery_epoch)
 AND op.result=receipt AND op.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.funding_correct',1,business,c.created_by,g.recovery_epoch,c.id,c.result_obligation_id,c.payable_mapping_id,c.actual_on,c.selected_slices,c.evidence,c.reason,true)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_funding_corrections',c.id,1,'record',c.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
 AND p.time_zone=e.time_zone AND e.effective_on BETWEEN p.starts_on AND p.through_on AND e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_AUDIT_REQUIRED';END IF;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_funding_correction(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.check_owner_funding_correction_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;correction uuid;BEGIN
 correction:=CASE WHEN TG_TABLE_NAME='owner_funding_corrections' THEN NEW.id ELSE nullif(to_jsonb(NEW)->>'source_correction_id','')::uuid END;
 IF correction IS NOT NULL THEN SELECT id INTO event FROM crest.financial_events WHERE business_id=NEW.business_id AND owner_funding_correction_id=correction;PERFORM crest_private.verify_owner_funding_correction(NEW.business_id,event);END IF;RETURN NULL;
END $row$;
REVOKE ALL ON FUNCTION crest_private.check_owner_funding_correction_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_funding_correction_row() TO crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_funding_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN IF to_jsonb(NEW)->>'source_correction_id' IS NOT NULL THEN PERFORM crest_private.verify_owner_funding_correction(NEW.business_id,NEW.event_id);ELSE PERFORM crest_private.verify_mixed_owner_expense(NEW.business_id,NEW.event_id);END IF;RETURN NULL;END $row$;
ALTER FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) RENAME TO verify_finance_event_before_funding_correction;
CREATE FUNCTION crest_private.verify_finance_event_posting(requested_business uuid,requested_event uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND owner_funding_correction_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_funding_correction($1,$2);ELSE PERFORM crest_private.verify_finance_event_before_funding_correction($1,$2);END IF;END $dispatch$;
REVOKE ALL ON FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.correct_fictional_contribution_to_owner_payable(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_correction uuid,requested_obligation uuid,requested_payable_mapping uuid,
 correction_on date,selected_slices jsonb,correction_evidence jsonb,correction_reason text,confirmed boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;digest text;claimed uuid;saved record;gross bigint;owner_id uuid;capital_account uuid;payable crest.account_mapping_versions;period record;c crest.owner_funding_corrections;group_id uuid;event_id uuid;journal uuid;receipt jsonb;BEGIN
 IF requested_operation IS NULL OR requested_correction IS NULL OR requested_obligation IS NULL OR requested_payable_mapping IS NULL OR correction_on IS NULL OR correction_on<DATE '1900-01-01' OR correction_on>DATE '9999-12-31' OR confirmed IS DISTINCT FROM true
 OR correction_reason IS NULL OR char_length(correction_reason) NOT BETWEEN 1 AND 1000 OR correction_reason<>btrim(correction_reason) OR correction_reason~'[[:cntrl:]]'
 OR jsonb_typeof(correction_evidence) IS DISTINCT FROM 'object' OR NOT correction_evidence?&ARRAY['reference','sha256'] OR correction_evidence-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(correction_evidence->'reference') IS DISTINCT FROM 'string' OR char_length(correction_evidence->>'reference') NOT BETWEEN 1 AND 1000 OR correction_evidence->>'reference'<>btrim(correction_evidence->>'reference') OR correction_evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(correction_evidence->'sha256') IS DISTINCT FROM 'string' OR correction_evidence->>'sha256'!~'^[0-9a-f]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_CORRECTION_REVIEW_REQUIRED';END IF;
 gross:=crest_private.owner_repayment_slices(selected_slices,'contributionLotId');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.funding_correct',1,requested_business,expected_actor,expected_epoch,requested_correction,requested_obligation,requested_payable_mapping,correction_on,selected_slices,correction_evidence,correction_reason,true)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.funding_correct',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT op.* INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=requested_operation AND op.actor_id=expected_actor AND op.command_type='finance.owner.funding_correct' AND op.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF correction_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_DATE_REQUIRED';END IF;
 SELECT l.owner_actor_id,l.account_id INTO owner_id,capital_account FROM crest_private.owner_correction_selected_contributions(selected_slices) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(requested_business,s.contribution_lot_id) ORDER BY s.obligation_offset_cents LIMIT 1;
 IF owner_id IS NULL OR capital_account IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_SOURCE_REQUIRED';END IF;
 SELECT * INTO STRICT payable FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.owner_funding_mapping(requested_business,'due_owner',correction_on);
 IF payable.id<>requested_payable_mapping THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,correction_on,auth->>'timezone');
 INSERT INTO crest.owner_funding_corrections(id,business_id,owner_actor_id,kind,actual_on,contribution_account_id,payable_mapping_id,payable_account_id,cents,result_obligation_id,selected_slices,evidence,reason,confirmed,operation_id,created_by)
 VALUES(requested_correction,requested_business,owner_id,'contribution_to_obligation',correction_on,capital_account,payable.id,payable.account_id,gross,requested_obligation,selected_slices,correction_evidence,correction_reason,true,requested_operation,expected_actor) RETURNING * INTO c;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_funding_correction_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,group_id,1,c.id,period.period_id,period.generation,correction_on,auth->>'timezone','P21',3) RETURNING id INTO event_id;
 INSERT INTO crest.owner_obligations(id,business_id,event_id,owner_actor_id,account_id,cents,source_correction_id) VALUES(requested_obligation,requested_business,event_id,owner_id,payable.account_id,gross,c.id);
 INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_correction_id,obligation_offset_cents)
 SELECT requested_business,s.contribution_lot_id,event_id,owner_id,capital_account,'conversion',s.offset_cents,s.cents,c.id,s.obligation_offset_cents FROM crest_private.owner_correction_selected_contributions(selected_slices) s;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 SELECT requested_business,journal,capital_account,f.mapping_id,'owner_correction_capital',sum(s.cents::numeric)::bigint,0 FROM crest_private.owner_correction_selected_contributions(selected_slices) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(requested_business,s.contribution_lot_id) JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id) GROUP BY f.mapping_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,payable.account_id,payable.id,'owner_correction_payable',0,gross);
 receipt:=crest_private.owner_funding_correction_snapshot(c);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_funding_corrections',c.id,1,'record',correction_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_funding_correction(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_correction uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_funding_corrections;receipt jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_correction IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_CORRECTION_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=original_operation AND op.actor_id=expected_actor AND op.command_type='finance.owner.funding_correct' AND op.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT * INTO c FROM crest.owner_funding_corrections WHERE business_id=requested_business AND id=original_correction AND operation_id=original_operation;
 IF c.id IS NULL OR saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);IF saved.result IS DISTINCT FROM receipt THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_ORIGINAL_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.correct_fictional_contribution_to_owner_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean),crest_commands.lookup_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_funding_correction_complete AFTER INSERT ON crest.owner_funding_corrections DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_funding_correction_row();
CREATE CONSTRAINT TRIGGER owner_conversion_movement_complete AFTER INSERT ON crest.owner_contribution_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_funding_correction_row();
RESET ROLE;

RESET ROLE;
-- HELD ACCOUNTING26.3a: unpaid owner payable -> contribution classification.
-- Converted origins restore the original contribution slices; direct origins
-- create only the selected new contribution. No cash or second business cost.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_funding_corrections DROP CONSTRAINT owner_funding_corrections_kind_check;
ALTER TABLE crest.owner_funding_corrections ALTER COLUMN result_obligation_id DROP NOT NULL;
ALTER TABLE crest.owner_funding_corrections ALTER COLUMN payable_mapping_id DROP NOT NULL;
ALTER TABLE crest.owner_funding_corrections ADD COLUMN result_contribution_id uuid;
ALTER TABLE crest.owner_funding_corrections ADD COLUMN contribution_mapping_id uuid;
ALTER TABLE crest.owner_funding_corrections ADD COLUMN new_contribution_cents bigint NOT NULL DEFAULT 0 CHECK(new_contribution_cents>=0);
ALTER TABLE crest.owner_funding_corrections ADD FOREIGN KEY(business_id,result_contribution_id) REFERENCES crest.owner_contribution_lots(business_id,id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE crest.owner_funding_corrections ADD FOREIGN KEY(business_id,contribution_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id);
ALTER TABLE crest.owner_funding_corrections ADD UNIQUE(business_id,result_contribution_id);
ALTER TABLE crest.owner_funding_corrections ADD CHECK(((kind='contribution_to_obligation' AND result_obligation_id IS NOT NULL AND payable_mapping_id IS NOT NULL AND result_contribution_id IS NULL AND contribution_mapping_id IS NULL AND new_contribution_cents=0)
 OR(kind='obligation_to_contribution' AND result_obligation_id IS NULL AND payable_mapping_id IS NULL AND new_contribution_cents<=cents AND((new_contribution_cents=0 AND result_contribution_id IS NULL AND contribution_mapping_id IS NULL) OR(new_contribution_cents>0 AND result_contribution_id IS NOT NULL AND contribution_mapping_id IS NOT NULL)))) IS TRUE);
ALTER TABLE crest.owner_contribution_lots ALTER COLUMN source_funding_split_id DROP NOT NULL;
ALTER TABLE crest.owner_contribution_lots ADD COLUMN source_correction_id uuid;
ALTER TABLE crest.owner_contribution_lots ADD FOREIGN KEY(business_id,source_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id);
ALTER TABLE crest.owner_contribution_lots ADD UNIQUE(business_id,source_correction_id);
ALTER TABLE crest.owner_contribution_lots ADD CHECK(num_nonnulls(source_funding_split_id,source_correction_id)=1);
CREATE TABLE crest.owner_funding_correction_consumptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,source_correction_id uuid NOT NULL,obligation_id uuid NOT NULL,
 offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),
 FOREIGN KEY(business_id,source_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id),FOREIGN KEY(business_id,obligation_id) REFERENCES crest.owner_obligations(business_id,id));
CREATE INDEX owner_funding_correction_obligation_ranges ON crest.owner_funding_correction_consumptions(business_id,obligation_id,offset_cents);
ALTER TABLE crest.owner_funding_correction_consumptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_funding_correction_consumptions FORCE ROW LEVEL SECURITY;
CREATE TRIGGER owner_funding_correction_consumptions_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_funding_correction_consumptions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.owner_funding_correction_consumptions TO crest_finance_integrity_owner;
CREATE POLICY restoration_integrity_read ON crest.owner_funding_correction_consumptions FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_funding_correction_consumptions TO crest_finance_account_owner;
CREATE POLICY restoration_owner_read ON crest.owner_funding_correction_consumptions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
ALTER TABLE crest.owner_contribution_movements ADD COLUMN restoration_of_id uuid;
ALTER TABLE crest.owner_contribution_movements ADD COLUMN source_correction_consumption_id uuid;
ALTER TABLE crest.owner_contribution_movements ADD FOREIGN KEY(business_id,restoration_of_id) REFERENCES crest.owner_contribution_movements(business_id,id);
ALTER TABLE crest.owner_contribution_movements ADD FOREIGN KEY(business_id,source_correction_consumption_id) REFERENCES crest.owner_funding_correction_consumptions(business_id,id);
DO $branch$ DECLARE item record;n integer:=0;BEGIN
 FOR item IN SELECT conname FROM pg_constraint WHERE conrelid='crest.owner_contribution_movements'::regclass AND contype='c' AND strpos(pg_get_expr(conbin,conrelid),'capital_return')>0 AND strpos(pg_get_expr(conbin,conrelid),'source_correction_id')>0 LOOP EXECUTE format('ALTER TABLE crest.owner_contribution_movements DROP CONSTRAINT %I',item.conname);n:=n+1;END LOOP;
 IF n<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_MOVEMENT_BASELINE_REQUIRED';END IF;
END $branch$;
ALTER TABLE crest.owner_contribution_movements ADD CHECK(((kind='capital_return' AND source_consumption_id IS NOT NULL AND source_correction_id IS NULL AND obligation_offset_cents IS NULL AND restoration_of_id IS NULL AND source_correction_consumption_id IS NULL)
 OR(kind='conversion' AND source_consumption_id IS NULL AND source_correction_id IS NOT NULL AND obligation_offset_cents IS NOT NULL AND restoration_of_id IS NULL AND source_correction_consumption_id IS NULL)
 OR(kind='conversion_restore' AND source_consumption_id IS NULL AND source_correction_id IS NOT NULL AND obligation_offset_cents IS NOT NULL AND restoration_of_id IS NOT NULL AND source_correction_consumption_id IS NOT NULL)) IS TRUE);
ALTER TABLE crest.owner_contribution_movements ADD CHECK(obligation_offset_cents IS NULL OR obligation_offset_cents::numeric+cents::numeric<=9223372036854775807);
DO $journal$ DECLARE definition text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO definition FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF definition IS NULL OR strpos(definition,'owner_correction_payable')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_JOURNAL_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0 AND ((purpose=''owner_correction_capital'' AND credit_cents>0 AND debit_cents=0) OR(purpose=''owner_correction_payable'' AND debit_cents>0 AND credit_cents=0)))) IS TRUE)',definition,ids);
END $journal$;
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_funding_corrections','owner_funding_correction_consumptions','owner_contribution_lots','owner_contribution_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY funding_restore_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.funding_restore'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $policies$;
CREATE POLICY funding_restore_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.funding_restore' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY funding_restore_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.funding_restore' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY funding_restore_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.funding_restore' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.funding_restore' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY funding_restore_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.funding_restore');
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_contribution_original_mapping(business uuid,lot uuid) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT CASE WHEN l.source_funding_split_id IS NOT NULL THEN f.mapping_id ELSE c.contribution_mapping_id END
 FROM crest.owner_contribution_lots l LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)
 LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(l.business_id,l.source_correction_id)
 WHERE(l.business_id,l.id)=(business,lot) AND((f.personal_kind,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents)=('contribution'::text,l.event_id,l.owner_actor_id,l.account_id,l.cents)
 OR(c.kind,c.result_contribution_id,c.owner_actor_id,c.contribution_account_id,c.new_contribution_cents)=('obligation_to_contribution'::text,l.id,l.owner_actor_id,l.account_id,l.cents) AND EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id,e.owner_funding_correction_id)=(l.business_id,l.event_id,c.id)));
$mapping$;
CREATE FUNCTION crest_private.owner_obligation_original_mapping(business uuid,obligation uuid) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT CASE WHEN o.source_funding_split_id IS NOT NULL THEN f.mapping_id ELSE c.payable_mapping_id END
 FROM crest.owner_obligations o LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(o.business_id,o.source_funding_split_id)
 LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(o.business_id,o.source_correction_id)
 WHERE(o.business_id,o.id)=(business,obligation) AND((f.personal_kind,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents)=('reimbursement_due'::text,o.event_id,o.owner_actor_id,o.account_id,o.cents)
 OR(c.kind,c.result_obligation_id,c.owner_actor_id,c.payable_account_id,c.cents)=('contribution_to_obligation'::text,o.id,o.owner_actor_id,o.account_id,o.cents) AND EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id,e.owner_funding_correction_id)=(o.business_id,o.event_id,c.id)));
$mapping$;
CREATE FUNCTION crest_private.owner_correction_selected_obligations(value jsonb) RETURNS TABLE(obligation_id uuid,offset_cents bigint,cents bigint)
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$ SELECT(item->>'obligationId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(value) item;$slices$;
CREATE FUNCTION crest_private.owner_restoration_segments(business uuid,correction uuid)
RETURNS TABLE(consumption_id uuid,obligation_id uuid,original_movement_id uuid,contribution_lot_id uuid,obligation_offset_cents bigint,offset_cents bigint,cents bigint)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $segments$
 SELECT x.id,o.id,m.id,m.contribution_lot_id,greatest(x.offset_cents,m.obligation_offset_cents),m.offset_cents+(greatest(x.offset_cents,m.obligation_offset_cents)-m.obligation_offset_cents),
 least(x.offset_cents+x.cents,m.obligation_offset_cents+m.cents)-greatest(x.offset_cents,m.obligation_offset_cents)
 FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id)
 JOIN crest.owner_funding_corrections c ON(c.business_id,c.id,c.result_obligation_id)=(o.business_id,o.source_correction_id,o.id)
 JOIN crest.owner_contribution_movements m ON(m.business_id,m.source_correction_id,m.kind)=(c.business_id,c.id,'conversion')
 WHERE(x.business_id,x.source_correction_id,c.kind)=(business,correction,'contribution_to_obligation') AND x.offset_cents<m.obligation_offset_cents+m.cents AND m.obligation_offset_cents<x.offset_cents+x.cents;
$segments$;
CREATE FUNCTION crest_private.owner_obligation_consumed_ranges(business uuid)
RETURNS TABLE(kind text,id uuid,obligation_id uuid,offset_cents bigint,cents bigint,event_id uuid,owner_id uuid,account_id uuid)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $ranges$
 SELECT 'repayment',x.id,x.obligation_id,x.offset_cents,x.cents,e.id,s.owner_actor_id,s.account_id FROM crest.owner_obligation_consumptions x LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(x.business_id,x.settlement_id) LEFT JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id) WHERE x.business_id=business
 UNION ALL SELECT 'correction',x.id,x.obligation_id,x.offset_cents,x.cents,e.id,c.owner_actor_id,c.payable_account_id FROM crest.owner_funding_correction_consumptions x LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(x.business_id,x.source_correction_id) LEFT JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id) WHERE x.business_id=business;
$ranges$;
CREATE FUNCTION crest_private.verify_owner_obligation_capacity(business uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 IF EXISTS(SELECT FROM crest_private.owner_obligation_consumed_ranges(business) x LEFT JOIN crest.owner_obligations o ON(o.business_id,o.id)=(business,x.obligation_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(o.business_id,o.event_id) LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 LEFT JOIN crest.financial_events e ON(e.business_id,e.id)=(business,x.event_id) LEFT JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE o.id IS NULL OR e.id IS NULL OR oe.id IS NULL OR g.id IS NULL OR og.id IS NULL OR(x.owner_id,x.account_id) IS DISTINCT FROM(o.owner_actor_id,o.account_id) OR x.offset_cents::numeric+x.cents::numeric>o.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence))
 OR EXISTS(SELECT FROM crest_private.owner_obligation_consumed_ranges(business) a JOIN crest_private.owner_obligation_consumed_ranges(business) b ON b.obligation_id=a.obligation_id AND(b.kind,b.id)<>(a.kind,a.id) WHERE a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_UNPAID_OBLIGATION_REQUIRED';END IF;
END $verify$;
-- Historical overlap is no longer sufficient once exact linked conversion
-- restoration exists. Preserve return-source checks; replace that one range
-- test with chronological available-range replay, not an exception/skip.
DO $capacity$ DECLARE definition text;needle text:=' OR EXISTS(SELECT FROM crest.owner_contribution_movements a JOIN crest.owner_contribution_movements b ON b.business_id=a.business_id AND b.contribution_lot_id=a.contribution_lot_id AND b.id<>a.id
 WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_contribution_movements(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_CAPACITY_BASELINE_REQUIRED';END IF;EXECUTE replace(definition,needle,'');
END $capacity$;
ALTER FUNCTION crest_private.verify_owner_contribution_movements(uuid) RENAME TO verify_owner_contribution_return_sources;
CREATE FUNCTION crest_private.verify_owner_contribution_movements(business uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE origin record;movement record;available int8multirange;selected int8range;BEGIN
 PERFORM crest_private.verify_owner_contribution_return_sources(business);
 FOR origin IN SELECT * FROM crest.owner_contribution_lots WHERE business_id=business LOOP
  available:=int8multirange(int8range(0,origin.cents,'[)'));
  FOR movement IN SELECT m.*,e.effective_on,g.commit_sequence,e.event_sequence FROM crest.owner_contribution_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(m.business_id,m.contribution_lot_id)=(business,origin.id) ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,m.id LOOP
   selected:=int8range(movement.offset_cents,movement.offset_cents+movement.cents,'[)');
   IF movement.offset_cents+movement.cents>origin.cents OR(movement.owner_actor_id,movement.account_id) IS DISTINCT FROM(origin.owner_actor_id,origin.account_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;
   IF movement.kind IN('capital_return','conversion') THEN
    IF NOT available @> selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;available:=available-int8multirange(selected);
   ELSIF movement.kind='conversion_restore' THEN
    IF available && selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;available:=available+int8multirange(selected);
   ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;
  END LOOP;
 END LOOP;
 PERFORM crest_private.verify_owner_obligation_capacity(business);
END $capacity$;
-- Both an ordinary repayment and a correction now consume the same payable
-- ranges, under the finance lock already held by both posting commands.
ALTER FUNCTION crest_private.verify_owner_repayment(uuid,uuid) RENAME TO verify_owner_repayment_before_restoration;
CREATE FUNCTION crest_private.verify_owner_repayment(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $repay$
BEGIN PERFORM crest_private.verify_owner_repayment_before_restoration(business,event);PERFORM crest_private.verify_owner_obligation_capacity(business);END $repay$;
REVOKE ALL ON FUNCTION crest_private.owner_contribution_original_mapping(uuid,uuid),crest_private.owner_obligation_original_mapping(uuid,uuid),crest_private.owner_correction_selected_obligations(jsonb),crest_private.owner_restoration_segments(uuid,uuid),crest_private.owner_obligation_consumed_ranges(uuid),crest_private.verify_owner_obligation_capacity(uuid),crest_private.verify_owner_contribution_movements(uuid),crest_private.verify_owner_repayment(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_contribution_original_mapping(uuid,uuid),crest_private.owner_obligation_original_mapping(uuid,uuid),crest_private.owner_correction_selected_obligations(jsonb),crest_private.owner_restoration_segments(uuid,uuid) TO crest_finance_account_owner;
-- Original contribution mappings now have two explicitly validated constructors:
-- a personally funded cost or a linked direct-obligation reclassification.
DO $forward$ DECLARE definition text;needle text:='LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_funding_correction(uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'(l.owner_actor_id,l.account_id,l.event_id,l.cents) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id,f.event_id,f.personal_cents)')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_FORWARD_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'LEFT JOIN LATERAL(SELECT crest_private.owner_contribution_original_mapping(business,l.id) AS mapping_id) f ON true');
 definition:=replace(definition,'(fm.business_id,fm.id)=(f.business_id,f.mapping_id)','(fm.business_id,fm.id)=(l.business_id,f.mapping_id)');
 definition:=replace(definition,'f.id IS NULL','f.mapping_id IS NULL');
 definition:=replace(definition,'(l.owner_actor_id,l.account_id,l.event_id,l.cents) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id,f.event_id,f.personal_cents)','(l.owner_actor_id,l.account_id) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id)');
 definition:=replace(definition,'(f.personal_kind,fm.purpose,fm.account_id) IS DISTINCT FROM(''contribution''::text,''owner_contribution''::text,l.account_id)','(fm.purpose,fm.account_id) IS DISTINCT FROM(''owner_contribution''::text,l.account_id)');
 definition:=replace(definition,'JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)','JOIN LATERAL(SELECT crest_private.owner_contribution_original_mapping(business,l.id) AS mapping_id) f ON f.mapping_id IS NOT NULL');
 EXECUTE definition;
END $forward$;
ALTER FUNCTION crest_private.verify_owner_funding_correction(uuid,uuid) RENAME TO verify_owner_funding_conversion_only;
CREATE FUNCTION crest_private.owner_restoration_credit_sources(business uuid,correction uuid) RETURNS TABLE(mapping_id uuid,account_id uuid,cents bigint)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $credits$
 SELECT crest_private.owner_contribution_original_mapping(business,l.id),l.account_id,s.cents FROM crest_private.owner_restoration_segments(business,correction) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id)
 UNION ALL SELECT c.contribution_mapping_id,c.contribution_account_id,x.cents FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(x.business_id,x.source_correction_id) WHERE(x.business_id,x.source_correction_id)=(business,correction) AND o.source_funding_split_id IS NOT NULL;
$credits$;
CREATE FUNCTION crest_private.owner_funding_restoration_snapshot(c crest.owner_funding_corrections) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',2,'kind',c.kind,'businessId',c.business_id,'operationId',c.operation_id,'correctionId',c.id,'ownerId',c.owner_actor_id,'eventId',e.id,'actualOn',to_char(c.actual_on,'YYYY-MM-DD'),'cents',c.cents::text,'contributionAccountId',c.contribution_account_id,'payableAccountId',c.payable_account_id,'contributionId',c.result_contribution_id,'contributionMappingId',c.contribution_mapping_id,'newContributionCents',c.new_contribution_cents::text,'selectedSlices',c.selected_slices,'evidence',c.evidence,'reason',c.reason,'confirmed',c.confirmed,'restoredSlices',coalesce((SELECT jsonb_agg(jsonb_build_object('movementId',m.id,'originalMovementId',m.restoration_of_id,'contributionLotId',m.contribution_lot_id,'offsetCents',m.offset_cents::text,'cents',m.cents::text,'obligationId',x.obligation_id,'obligationOffsetCents',m.obligation_offset_cents::text) ORDER BY m.restoration_of_id,m.offset_cents,m.id) FROM crest.owner_contribution_movements m JOIN crest.owner_funding_correction_consumptions x ON(x.business_id,x.id)=(m.business_id,m.source_correction_consumption_id) WHERE(m.business_id,m.source_correction_id,m.kind)=(c.business_id,c.id,'conversion_restore')),'[]'::jsonb))
 FROM crest.financial_events e WHERE(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id);
$snapshot$;
ALTER FUNCTION crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections) RENAME TO owner_funding_conversion_snapshot;
CREATE FUNCTION crest_private.owner_funding_correction_snapshot(c crest.owner_funding_corrections) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
BEGIN IF c.kind='obligation_to_contribution' THEN RETURN crest_private.owner_funding_restoration_snapshot(c);END IF;RETURN crest_private.owner_funding_conversion_snapshot(c);END $snapshot$;
CREATE FUNCTION crest_private.verify_owner_funding_restoration(business uuid,event uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE c crest.owner_funding_corrections;e crest.financial_events;g crest.atomic_finance_groups;direct bigint;journal uuid;receipt jsonb;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;SELECT * INTO STRICT c FROM crest.owner_funding_corrections WHERE business_id=$1 AND id=e.owner_funding_correction_id;SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 SELECT coalesce(sum(x.cents::numeric),0)::bigint INTO direct FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) WHERE(x.business_id,x.source_correction_id)=(business,c.id) AND o.source_funding_split_id IS NOT NULL;
 IF crest_private.owner_repayment_slices(c.selected_slices,'obligationId')<>c.cents OR(c.kind,e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('obligation_to_contribution'::text,'P21'::text,3,1,c.actual_on)
 OR(c.operation_id,c.created_by) IS DISTINCT FROM(g.operation_id,g.created_by) OR c.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date OR c.new_contribution_cents<>direct
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=business AND event_id=e.id) OR EXISTS(SELECT FROM crest.owner_custody_movements WHERE business_id=business AND event_id=e.id)
 OR(SELECT count(*) FROM crest.owner_funding_correction_consumptions WHERE business_id=business AND source_correction_id=c.id)<>jsonb_array_length(c.selected_slices)
 OR EXISTS(SELECT FROM crest_private.owner_correction_selected_obligations(c.selected_slices) s LEFT JOIN crest.owner_obligations o ON(o.business_id,o.id)=(business,s.obligation_id)
 LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(business,crest_private.owner_obligation_original_mapping(business,o.id)) LEFT JOIN crest.accounts a ON(a.business_id,a.id)=(o.business_id,o.account_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(o.business_id,o.event_id) LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE o.id IS NULL OR m.id IS NULL OR a.id IS NULL OR oe.id IS NULL OR og.id IS NULL OR(o.owner_actor_id,o.account_id) IS DISTINCT FROM(c.owner_actor_id,c.payable_account_id) OR(m.purpose,m.account_id) IS DISTINCT FROM('due_owner'::text,o.account_id) OR NOT crest_private.fixed_finance_mapping_matches('due_owner',a)
 OR s.offset_cents::numeric+s.cents::numeric>o.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)
 OR NOT EXISTS(SELECT FROM crest.owner_funding_correction_consumptions x WHERE(x.business_id,x.source_correction_id,x.obligation_id,x.offset_cents,x.cents)=(business,c.id,o.id,s.offset_cents,s.cents)))
 OR(SELECT count(*) FROM crest.owner_contribution_lots WHERE business_id=business AND source_correction_id=c.id)<>(CASE WHEN direct>0 THEN 1 ELSE 0 END)
 OR(direct>0 AND NOT EXISTS(SELECT FROM crest.owner_contribution_lots l JOIN crest.account_mapping_versions m ON(m.business_id,m.id,m.account_id)=(l.business_id,c.contribution_mapping_id,l.account_id) JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id) WHERE(l.business_id,l.id,l.event_id,l.owner_actor_id,l.account_id,l.cents,l.source_correction_id)=(business,c.result_contribution_id,e.id,c.owner_actor_id,c.contribution_account_id,direct,c.id) AND l.source_funding_split_id IS NULL AND m.purpose='owner_contribution' AND m.effective_from<=c.actual_on AND crest_private.fixed_finance_mapping_matches('owner_contribution',a)))
 OR EXISTS(SELECT FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) WHERE(x.business_id,x.source_correction_id)=(business,c.id) AND o.source_correction_id IS NOT NULL AND x.cents<>(SELECT coalesce(sum(s.cents::numeric),0) FROM crest_private.owner_restoration_segments(business,c.id) s WHERE s.consumption_id=x.id))
 OR(SELECT count(*) FROM crest.owner_contribution_movements WHERE business_id=business AND source_correction_id=c.id)<>(SELECT count(*) FROM crest_private.owner_restoration_segments(business,c.id))
 OR EXISTS(SELECT FROM crest_private.owner_restoration_segments(business,c.id) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id)
 LEFT JOIN crest.account_mapping_versions fm ON(fm.business_id,fm.id)=(business,crest_private.owner_contribution_original_mapping(business,l.id)) LEFT JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id)
 JOIN crest.owner_contribution_movements original ON(original.business_id,original.id)=(business,s.original_movement_id) JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(original.business_id,original.event_id) JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE fm.id IS NULL OR a.id IS NULL OR(l.owner_actor_id,l.account_id,fm.purpose,fm.account_id) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id,'owner_contribution'::text,l.account_id) OR NOT crest_private.fixed_finance_mapping_matches('owner_contribution',a)
 OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)
 OR NOT EXISTS(SELECT FROM crest.owner_contribution_movements m WHERE(m.business_id,m.source_correction_id,m.kind,m.contribution_lot_id,m.event_id,m.owner_actor_id,m.account_id,m.offset_cents,m.cents,m.obligation_offset_cents,m.restoration_of_id,m.source_correction_consumption_id)=(business,c.id,'conversion_restore',l.id,e.id,c.owner_actor_id,c.contribution_account_id,s.offset_cents,s.cents,s.obligation_offset_cents,s.original_movement_id,s.consumption_id) AND m.source_consumption_id IS NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_contribution_movements(business);
 SELECT id INTO STRICT journal FROM crest.journal_entries WHERE business_id=business AND event_id=e.id;
 IF(SELECT count(*) FROM crest.journal_lines WHERE business_id=business AND entry_id=journal)<>(SELECT count(DISTINCT crest_private.owner_obligation_original_mapping(business,x.obligation_id)) FROM crest.owner_funding_correction_consumptions x WHERE x.business_id=business AND x.source_correction_id=c.id)+(SELECT count(DISTINCT mapping_id) FROM crest_private.owner_restoration_credit_sources(business,c.id))
 OR EXISTS(SELECT FROM(SELECT crest_private.owner_obligation_original_mapping(business,x.obligation_id) AS mapping_id,sum(x.cents::numeric) AS amount FROM crest.owner_funding_correction_consumptions x WHERE x.business_id=business AND x.source_correction_id=c.id GROUP BY 1) expected WHERE NOT EXISTS(SELECT FROM crest.journal_lines j WHERE(j.business_id,j.entry_id,j.account_id,j.fixed_mapping_id,j.purpose)=(business,journal,c.payable_account_id,expected.mapping_id,'owner_correction_payable') AND j.debit_cents=expected.amount AND j.credit_cents=0))
 OR EXISTS(SELECT FROM(SELECT mapping_id,sum(cents::numeric) AS amount FROM crest_private.owner_restoration_credit_sources(business,c.id) GROUP BY mapping_id) expected WHERE NOT EXISTS(SELECT FROM crest.journal_lines j WHERE(j.business_id,j.entry_id,j.account_id,j.fixed_mapping_id,j.purpose)=(business,journal,c.contribution_account_id,expected.mapping_id,'owner_correction_capital') AND j.credit_cents=expected.amount AND j.debit_cents=0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);
 IF NOT EXISTS(SELECT FROM crest_private.operations op JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(op.business_id,op.operation_id,op.actor_id) JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
 WHERE(op.business_id,op.operation_id,op.actor_id,op.command_type,op.state,op.recovery_epoch)=(business,c.operation_id,c.created_by,'finance.owner.funding_restore','committed',g.recovery_epoch)
 AND op.result=receipt AND op.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.funding_restore',1,business,c.created_by,g.recovery_epoch,c.id,c.result_contribution_id,c.contribution_mapping_id,c.actual_on,c.selected_slices,c.evidence,c.reason,true)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_funding_corrections',c.id,1,'record',c.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
 AND p.time_zone=e.time_zone AND e.effective_on BETWEEN p.starts_on AND p.through_on AND e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_AUDIT_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.verify_owner_funding_correction(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events e JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(e.business_id,e.owner_funding_correction_id) WHERE(e.business_id,e.id,c.kind)=(business,event,'obligation_to_contribution')) THEN PERFORM crest_private.verify_owner_funding_restoration(business,event);ELSE PERFORM crest_private.verify_owner_funding_conversion_only(business,event);END IF;END $dispatch$;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_funding_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE correction uuid:=nullif(to_jsonb(NEW)->>'source_correction_id','')::uuid;BEGIN
 IF correction IS NULL THEN PERFORM crest_private.verify_mixed_owner_expense(NEW.business_id,NEW.event_id);RETURN NULL;END IF;
 IF NOT EXISTS(SELECT FROM crest.owner_funding_corrections c JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id) WHERE(c.business_id,c.id,e.id,c.owner_actor_id)=(NEW.business_id,correction,NEW.event_id,NEW.owner_actor_id)
 AND((TG_TABLE_NAME='owner_contribution_lots' AND(c.kind,c.result_contribution_id,c.contribution_account_id,c.new_contribution_cents)=('obligation_to_contribution'::text,NEW.id,NEW.account_id,NEW.cents))
 OR(TG_TABLE_NAME='owner_obligations' AND(c.kind,c.result_obligation_id,c.payable_account_id,c.cents)=('contribution_to_obligation'::text,NEW.id,NEW.account_id,NEW.cents))))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_ORIGIN_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_funding_correction(NEW.business_id,NEW.event_id);RETURN NULL;
END $row$;
REVOKE ALL ON FUNCTION crest_private.owner_restoration_credit_sources(uuid,uuid),crest_private.owner_funding_restoration_snapshot(crest.owner_funding_corrections),crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections),crest_private.verify_owner_funding_restoration(uuid,uuid),crest_private.verify_owner_funding_correction(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_restoration_credit_sources(uuid,uuid),crest_private.owner_funding_restoration_snapshot(crest.owner_funding_corrections),crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.check_owner_restoration_consumption_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;BEGIN
 SELECT e.id INTO event FROM crest.owner_funding_corrections c JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id) WHERE(c.business_id,c.id,c.kind)=(NEW.business_id,NEW.source_correction_id,'obligation_to_contribution');
 IF event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_funding_restoration(NEW.business_id,event);RETURN NULL;
END $row$;
REVOKE ALL ON FUNCTION crest_private.check_owner_restoration_consumption_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_restoration_consumption_row() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_restoration_consumption_complete AFTER INSERT ON crest.owner_funding_correction_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_restoration_consumption_row();
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
-- Preserve forward receipt/API behavior, while deriving debits from either
-- supported immutable contribution constructor rather than assuming a cost row.
DO $forward$ DECLARE definition text;needle text:='JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_commands.correct_fictional_contribution_to_owner_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)'::regprocedure AND p.proowner='crest_finance_account_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_COMMAND_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'JOIN LATERAL(SELECT crest_private.owner_contribution_original_mapping(requested_business,l.id) AS mapping_id) f ON f.mapping_id IS NOT NULL');
END $forward$;
CREATE FUNCTION crest_commands.correct_fictional_owner_payable_to_contribution(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_correction uuid,requested_contribution uuid,requested_contribution_mapping uuid,
 correction_on date,selected_slices jsonb,correction_evidence jsonb,correction_reason text,confirmed boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;digest text;claimed uuid;saved record;gross bigint;direct bigint;owner_id uuid;capital_account uuid;payable_account uuid;capital_mapping crest.account_mapping_versions;period record;c crest.owner_funding_corrections;group_id uuid;event_id uuid;journal uuid;receipt jsonb;BEGIN
 IF requested_operation IS NULL OR requested_correction IS NULL OR correction_on IS NULL OR correction_on<DATE '1900-01-01' OR correction_on>DATE '9999-12-31' OR confirmed IS DISTINCT FROM true
 OR correction_reason IS NULL OR char_length(correction_reason) NOT BETWEEN 1 AND 1000 OR correction_reason<>btrim(correction_reason) OR correction_reason~'[[:cntrl:]]'
 OR jsonb_typeof(correction_evidence) IS DISTINCT FROM 'object' OR NOT correction_evidence?&ARRAY['reference','sha256'] OR correction_evidence-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(correction_evidence->'reference') IS DISTINCT FROM 'string' OR char_length(correction_evidence->>'reference') NOT BETWEEN 1 AND 1000 OR correction_evidence->>'reference'<>btrim(correction_evidence->>'reference') OR correction_evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(correction_evidence->'sha256') IS DISTINCT FROM 'string' OR correction_evidence->>'sha256'!~'^[0-9a-f]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RESTORATION_REVIEW_REQUIRED';END IF;
 gross:=crest_private.owner_repayment_slices(selected_slices,'obligationId');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.funding_restore',1,requested_business,expected_actor,expected_epoch,requested_correction,requested_contribution,requested_contribution_mapping,correction_on,selected_slices,correction_evidence,correction_reason,true)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.funding_restore',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT op.* INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=requested_operation AND op.actor_id=expected_actor AND op.command_type='finance.owner.funding_restore' AND op.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF correction_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_DATE_REQUIRED';END IF;
 SELECT o.owner_actor_id,o.account_id INTO owner_id,payable_account FROM crest_private.owner_correction_selected_obligations(selected_slices) s JOIN crest.owner_obligations o ON(o.business_id,o.id)=(requested_business,s.obligation_id) ORDER BY o.id,s.offset_cents LIMIT 1;
 IF owner_id IS NULL OR payable_account IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_SOURCE_REQUIRED';END IF;
 SELECT coalesce(sum(s.cents::numeric) FILTER(WHERE o.source_funding_split_id IS NOT NULL),0)::bigint INTO direct FROM crest_private.owner_correction_selected_obligations(selected_slices) s JOIN crest.owner_obligations o ON(o.business_id,o.id)=(requested_business,s.obligation_id);
 IF direct>0 THEN
  IF requested_contribution IS NULL OR requested_contribution_mapping IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RESTORATION_REVIEW_REQUIRED';END IF;
  SELECT * INTO STRICT capital_mapping FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.owner_funding_mapping(requested_business,'owner_contribution',correction_on);
  IF capital_mapping.id<>requested_contribution_mapping THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_MAPPING_REQUIRED';END IF;capital_account:=capital_mapping.account_id;
 ELSE
  IF requested_contribution IS NOT NULL OR requested_contribution_mapping IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RESTORATION_REVIEW_REQUIRED';END IF;
  SELECT l.account_id INTO capital_account FROM crest_private.owner_correction_selected_obligations(selected_slices) s JOIN crest.owner_obligations o ON(o.business_id,o.id)=(requested_business,s.obligation_id) JOIN crest.owner_contribution_movements m ON(m.business_id,m.source_correction_id,m.kind)=(o.business_id,o.source_correction_id,'conversion') JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(m.business_id,m.contribution_lot_id)
  WHERE s.offset_cents<m.obligation_offset_cents+m.cents AND m.obligation_offset_cents<s.offset_cents+s.cents ORDER BY m.id LIMIT 1;
  IF capital_account IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_SOURCE_REQUIRED';END IF;
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,correction_on,auth->>'timezone');
 INSERT INTO crest.owner_funding_corrections(id,business_id,owner_actor_id,kind,actual_on,contribution_account_id,payable_account_id,cents,result_contribution_id,contribution_mapping_id,new_contribution_cents,selected_slices,evidence,reason,confirmed,operation_id,created_by)
 VALUES(requested_correction,requested_business,owner_id,'obligation_to_contribution',correction_on,capital_account,payable_account,gross,requested_contribution,requested_contribution_mapping,direct,selected_slices,correction_evidence,correction_reason,true,requested_operation,expected_actor) RETURNING * INTO c;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_funding_correction_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,group_id,1,c.id,period.period_id,period.generation,correction_on,auth->>'timezone','P21',3) RETURNING id INTO event_id;
 INSERT INTO crest.owner_funding_correction_consumptions(business_id,source_correction_id,obligation_id,offset_cents,cents) SELECT requested_business,c.id,s.obligation_id,s.offset_cents,s.cents FROM crest_private.owner_correction_selected_obligations(selected_slices) s;
 IF(SELECT count(*) FROM crest_private.owner_restoration_segments(requested_business,c.id))>256 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_FUNDING_RESTORATION_SIZE_REQUIRED';END IF;
 IF direct>0 THEN INSERT INTO crest.owner_contribution_lots(id,business_id,event_id,owner_actor_id,account_id,cents,source_correction_id) VALUES(requested_contribution,requested_business,event_id,owner_id,capital_account,direct,c.id);END IF;
 INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_correction_id,obligation_offset_cents,restoration_of_id,source_correction_consumption_id)
 SELECT requested_business,s.contribution_lot_id,event_id,owner_id,capital_account,'conversion_restore',s.offset_cents,s.cents,c.id,s.obligation_offset_cents,s.original_movement_id,s.consumption_id FROM crest_private.owner_restoration_segments(requested_business,c.id) s;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 SELECT requested_business,journal,payable_account,crest_private.owner_obligation_original_mapping(requested_business,x.obligation_id),'owner_correction_payable',sum(x.cents::numeric)::bigint,0 FROM crest.owner_funding_correction_consumptions x WHERE(x.business_id,x.source_correction_id)=(requested_business,c.id) GROUP BY 4;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 SELECT requested_business,journal,capital_account,s.mapping_id,'owner_correction_capital',0,sum(s.cents::numeric)::bigint FROM crest_private.owner_restoration_credit_sources(requested_business,c.id) s GROUP BY s.mapping_id;
 receipt:=crest_private.owner_funding_correction_snapshot(c);
 IF octet_length(receipt::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_FUNDING_RESTORATION_SIZE_REQUIRED';END IF;
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_funding_corrections',c.id,1,'record',correction_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=2,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_funding_restoration(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,original_epoch uuid,original_operation uuid,original_correction uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_funding_corrections;receipt jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_correction IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RESTORATION_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=original_operation AND op.actor_id=expected_actor AND op.command_type='finance.owner.funding_restore' AND op.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT * INTO c FROM crest.owner_funding_corrections WHERE business_id=requested_business AND id=original_correction AND operation_id=original_operation AND kind='obligation_to_contribution';
 IF c.id IS NULL OR saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);IF saved.result IS DISTINCT FROM receipt THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_ORIGINAL_REQUIRED';END IF;RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.correct_fictional_owner_payable_to_contribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean),crest_commands.lookup_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;

RESET ROLE;
-- HELD original-outcome review for both owner-funding correction directions.
-- An absent save may be retired under fresh finance/recovery authority. Its
-- original operation ID is claimed permanently; no financial source is created.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY owner_funding_retirement_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_funding_retirement_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_funding_retirement_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire') AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_funding_retirement_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.funding_correct.retire','finance.owner.funding_restore.retire'));
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lookup_owner_funding_request(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_correction uuid,family text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_funding_corrections;receipt jsonb;retained jsonb;base_type text;leaf_key text;keys text[];BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_correction IS NULL OR family IS NULL OR family NOT IN('contribution_to_obligation','obligation_to_contribution') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_ORIGINAL_REVIEW_REQUIRED';END IF;
 base_type:=CASE family WHEN 'contribution_to_obligation' THEN 'finance.owner.funding_correct' ELSE 'finance.owner.funding_restore' END;
 leaf_key:=CASE family WHEN 'contribution_to_obligation' THEN 'obligationId' ELSE 'contributionId' END;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=original_operation AND op.actor_id=expected_actor AND op.command_type IN(base_type,base_type||'.retire') AND op.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 IF saved.command_type=base_type||'.retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'correctionId',saved.result->>'kind') IS DISTINCT FROM(original_epoch::text,original_correction::text,family) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  keys:=ARRAY['schemaVersion','kind','businessId','operationId','correctionId',leaf_key,'originalEpoch','reviewEpoch','reason'];
  SELECT a.delta INTO retained FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.action,a.reason)=(requested_business,original_operation,expected_actor,'operations',saved.id,'retire',saved.result->>'reason');
  IF jsonb_typeof(saved.result) IS DISTINCT FROM 'object' OR NOT saved.result?&keys OR saved.result-keys<>'{}'::jsonb OR saved.result->'schemaVersion' IS DISTINCT FROM '1'::jsonb
  OR(saved.result->>'businessId',saved.result->>'operationId',saved.result->>'reviewEpoch') IS DISTINCT FROM(requested_business::text,original_operation::text,saved.recovery_epoch::text)
  OR jsonb_typeof(saved.result->'reason') IS DISTINCT FROM 'string' OR char_length(saved.result->>'reason') NOT BETWEEN 1 AND 1000 OR saved.result->>'reason'<>btrim(saved.result->>'reason') OR saved.result->>'reason'~'[[:cntrl:]]'
  OR NOT((jsonb_typeof(saved.result->leaf_key)='string' AND saved.result->>leaf_key~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') OR(family='obligation_to_contribution' AND saved.result->leaf_key='null'::jsonb))
  OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to((saved.result||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex') OR retained IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result)
  OR EXISTS(SELECT FROM crest.owner_funding_corrections WHERE business_id=requested_business AND operation_id=original_operation)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RETIREMENT_SOURCE_REQUIRED';END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
 SELECT * INTO c FROM crest.owner_funding_corrections WHERE business_id=requested_business AND id=original_correction AND operation_id=original_operation AND kind=family;
 IF c.id IS NULL OR saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);IF saved.result IS DISTINCT FROM receipt THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_ORIGINAL_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
CREATE OR REPLACE FUNCTION crest_commands.lookup_fictional_owner_funding_correction(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,original_epoch uuid,original_operation uuid,original_correction uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
 SELECT crest_private.lookup_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'contribution_to_obligation');
$lookup$;
CREATE OR REPLACE FUNCTION crest_commands.lookup_fictional_owner_funding_restoration(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,original_epoch uuid,original_operation uuid,original_correction uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
 SELECT crest_private.lookup_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'obligation_to_contribution');
$lookup$;
CREATE FUNCTION crest_private.retire_owner_funding_request(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 review_epoch uuid,original_operation uuid,original_epoch uuid,original_correction uuid,original_origin uuid,family text,review_reason text
) RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE existing jsonb;receipt jsonb;digest text;claimed uuid;base_type text;leaf_key text;attempt integer;BEGIN
 IF review_epoch IS NULL OR original_operation IS NULL OR original_epoch IS NULL OR original_correction IS NULL OR family IS NULL OR family NOT IN('contribution_to_obligation','obligation_to_contribution') OR(family='contribution_to_obligation' AND original_origin IS NULL)
 OR review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason) OR review_reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RETIREMENT_REVIEW_REQUIRED';END IF;
 base_type:=CASE family WHEN 'contribution_to_obligation' THEN 'finance.owner.funding_correct' ELSE 'finance.owner.funding_restore' END;
 leaf_key:=CASE family WHEN 'contribution_to_obligation' THEN 'obligationId' ELSE 'contributionId' END;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 FOR attempt IN 1..2 LOOP
  existing:=crest_private.lookup_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12,family);
  IF existing->>'state'<>'absent' THEN
   IF existing->>'state' IN('committed','retired') AND existing->'receipt'->leaf_key IS DISTINCT FROM coalesce(to_jsonb(original_origin),'null'::jsonb) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN existing;
  END IF;
  IF attempt=2 THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  receipt:=jsonb_build_object('schemaVersion',1,'kind',family,'businessId',requested_business,'operationId',original_operation,'correctionId',original_correction,leaf_key,original_origin,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',review_reason);
  digest:=encode(sha256(convert_to((receipt||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex');
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,original_operation,expected_actor,base_type||'.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);CONTINUE;END IF;
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,original_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',review_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=original_operation;
  RETURN jsonb_build_object('state','retired','receipt',receipt);
 END LOOP;
 RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RETIREMENT_REVIEW_REQUIRED';
END $retire$;
CREATE FUNCTION crest_commands.retire_fictional_owner_funding_correction(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,original_operation uuid,original_epoch uuid,original_correction uuid,original_obligation uuid,review_reason text
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
 SELECT crest_private.retire_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'contribution_to_obligation',$14);
$retire$;
CREATE FUNCTION crest_commands.retire_fictional_owner_funding_restoration(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,original_operation uuid,original_epoch uuid,original_correction uuid,original_contribution uuid,review_reason text
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
 SELECT crest_private.retire_owner_funding_request($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'obligation_to_contribution',$14);
$retire$;
REVOKE ALL ON FUNCTION crest_private.lookup_owner_funding_request(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text),crest_private.retire_owner_funding_request(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text,text),crest_commands.retire_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text),crest_commands.retire_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
RESET ROLE;

RESET ROLE;
-- HELD expanded funding vocabulary. Original v11 remains fixed; no normal format admission.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v12()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name='crest.financial_events' THEN fields||ARRAY['owner_funding_correction_id']
 WHEN source_name IN('crest.owner_contribution_lots','crest.owner_obligations') THEN fields||ARRAY['source_correction_id'] ELSE fields END,business_column
 FROM crest_private.business_source_dictionary_v11()
 UNION ALL SELECT 'crest.owner_contribution_movements',ARRAY['id','business_id','contribution_lot_id','event_id','owner_actor_id','account_id','kind','offset_cents','cents','source_consumption_id','recorded_at','source_correction_id','obligation_offset_cents','restoration_of_id','source_correction_consumption_id'],'business_id'
 UNION ALL SELECT 'crest.owner_funding_corrections',ARRAY['id','business_id','owner_actor_id','kind','actual_on','contribution_account_id','payable_mapping_id','payable_account_id','cents','result_obligation_id','selected_slices','evidence','reason','confirmed','operation_id','created_by','created_at','result_contribution_id','contribution_mapping_id','new_contribution_cents'],'business_id'
 UNION ALL SELECT 'crest.owner_funding_correction_consumptions',ARRAY['id','business_id','source_correction_id','obligation_id','offset_cents','cents','recorded_at'],'business_id';
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v12() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v12() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v12() WHERE source_name=ANY(ARRAY['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
  IF d.source_name=ANY(ARRAY['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions']) THEN
   EXECUTE format('CREATE POLICY current_business_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',relation::regclass);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v12(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v12() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-funding-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FUNDING_SOURCE_SCHEMA_REQUIRED';END IF;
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
ALTER FUNCTION crest_commands.business_source_page_v12(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v12(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v12(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_business_source_owner;
DO $old$ DECLARE definition text;anchor text:=E'BEGIN\n';BEGIN
 SELECT pg_get_functiondef('crest_commands.business_source_page_v11(uuid,text,text,text[],integer)'::regprocedure) INTO definition;
 IF strpos(definition,anchor)=0 OR strpos(definition,'OWNER_FUNDING_SOURCE_VOCABULARY_REQUIRED')>0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FUNDING_VOCABULARY_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,anchor,anchor||E' IF to_regclass(''crest.owner_funding_corrections'') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''OWNER_FUNDING_SOURCE_VOCABULARY_REQUIRED'';END IF;\n');
END $old$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

RESET ROLE;
-- HELD shared custody range ledger needed for linked no-movement corrections.
-- This first version derives existing consumption only. Restoration and writers
-- remain closed until their complete source/journal/paired-capacity contract.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_custody_range_movements(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,
 lot_id uuid NOT NULL,movement_id uuid NOT NULL,event_id uuid NOT NULL,
 channel_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind='consume'),offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),
 source_consumption_id uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,source_consumption_id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),
 FOREIGN KEY(business_id,lot_id) REFERENCES crest.owner_custody_lots(business_id,id),
 FOREIGN KEY(business_id,movement_id) REFERENCES crest.owner_custody_movements(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,source_consumption_id) REFERENCES crest.owner_custody_consumptions(business_id,id));
CREATE INDEX owner_custody_range_available ON crest.owner_custody_range_movements(business_id,lot_id,offset_cents);
ALTER TABLE crest.owner_custody_range_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_custody_range_movements FORCE ROW LEVEL SECURITY;
CREATE TRIGGER owner_custody_range_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_custody_range_movements FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.owner_custody_range_movements TO crest_finance_integrity_owner;
CREATE POLICY custody_range_integrity_read ON crest.owner_custody_range_movements FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY custody_range_derived_insert ON crest.owner_custody_range_movements FOR INSERT TO crest_finance_integrity_owner WITH CHECK(kind='consume' AND EXISTS(
 SELECT FROM crest.owner_custody_consumptions x JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(x.business_id,x.movement_id)
 WHERE(x.business_id,x.id,x.lot_id,x.movement_id,x.offset_cents,x.cents,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,m.direction)
 =(owner_custody_range_movements.business_id,owner_custody_range_movements.source_consumption_id,owner_custody_range_movements.lot_id,owner_custody_range_movements.movement_id,owner_custody_range_movements.offset_cents,owner_custody_range_movements.cents,owner_custody_range_movements.event_id,owner_custody_range_movements.channel_id,owner_custody_range_movements.owner_actor_id,owner_custody_range_movements.account_id,'decrease')));
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.record_owner_custody_range_use() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
BEGIN
 INSERT INTO crest.owner_custody_range_movements(business_id,lot_id,movement_id,event_id,channel_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id)
 SELECT NEW.business_id,NEW.lot_id,NEW.movement_id,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,'consume',NEW.offset_cents,NEW.cents,NEW.id
 FROM crest.owner_custody_movements m WHERE(m.business_id,m.id,m.direction)=(NEW.business_id,NEW.movement_id,'decrease');
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_SOURCE_REQUIRED';END IF;
 RETURN NULL;
END $record$;
CREATE FUNCTION crest_private.verify_owner_custody_range_movements(business uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 IF EXISTS(SELECT FROM crest.owner_custody_range_movements r
  LEFT JOIN crest.owner_custody_consumptions x ON(x.business_id,x.id)=(r.business_id,r.source_consumption_id)
  LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(x.business_id,x.movement_id)
  LEFT JOIN crest.owner_custody_lots l ON(l.business_id,l.id)=(r.business_id,r.lot_id)
  LEFT JOIN crest.owner_custody_movements incoming ON(incoming.business_id,incoming.id)=(l.business_id,l.movement_id)
  LEFT JOIN crest.financial_events ie ON(ie.business_id,ie.id)=(incoming.business_id,incoming.event_id)
  LEFT JOIN crest.atomic_finance_groups ig ON(ig.business_id,ig.id)=(ie.business_id,ie.group_id)
  LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(m.business_id,m.event_id)
  LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
  WHERE r.business_id=business AND(x.id IS NULL OR m.id IS NULL OR l.id IS NULL OR incoming.id IS NULL OR ie.id IS NULL OR oe.id IS NULL OR ig.id IS NULL OR og.id IS NULL
   OR(r.lot_id,r.movement_id,r.event_id,r.channel_id,r.owner_actor_id,r.account_id,r.kind,r.offset_cents,r.cents)
    IS DISTINCT FROM(x.lot_id,x.movement_id,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,'consume'::text,x.offset_cents,x.cents)
   OR m.direction<>'decrease' OR incoming.direction<>'increase'
   OR(incoming.channel_id,incoming.owner_actor_id,incoming.account_id) IS DISTINCT FROM(r.channel_id,r.owner_actor_id,r.account_id)
   OR r.offset_cents::numeric+r.cents::numeric>l.cents
   OR(ie.effective_on,CASE WHEN incoming.cause='opening' THEN 0 ELSE 1 END,ig.commit_sequence,ie.event_sequence)>=(oe.effective_on,1,og.commit_sequence,oe.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions x LEFT JOIN crest.owner_custody_range_movements r ON(r.business_id,r.source_consumption_id)=(x.business_id,x.id) WHERE x.business_id=business AND r.id IS NULL)
 OR EXISTS(SELECT FROM crest.owner_custody_range_movements a JOIN crest.owner_custody_range_movements b ON(b.business_id,b.lot_id)=(a.business_id,a.lot_id) AND a.id<>b.id WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.check_owner_custody_range_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_owner_custody_range_movements(NEW.business_id);RETURN NULL;END $row$;
CREATE FUNCTION crest_private.owner_custody_range_seed()
RETURNS TABLE(business_id uuid,lot_id uuid,movement_id uuid,event_id uuid,channel_id uuid,owner_actor_id uuid,account_id uuid,offset_cents bigint,cents bigint,source_consumption_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $seed$
 SELECT x.business_id,x.lot_id,x.movement_id,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,x.offset_cents,x.cents,x.id
 FROM crest.owner_custody_consumptions x JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(x.business_id,x.movement_id);
$seed$;
REVOKE ALL ON FUNCTION crest_private.record_owner_custody_range_use(),crest_private.verify_owner_custody_range_movements(uuid),crest_private.check_owner_custody_range_row(),crest_private.owner_custody_range_seed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.record_owner_custody_range_use(),crest_private.check_owner_custody_range_row(),crest_private.owner_custody_range_seed() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER record_owner_custody_range AFTER INSERT ON crest.owner_custody_consumptions FOR EACH ROW EXECUTE FUNCTION crest_private.record_owner_custody_range_use();
CREATE CONSTRAINT TRIGGER owner_custody_range_source_complete AFTER INSERT ON crest.owner_custody_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_range_row();
CREATE CONSTRAINT TRIGGER owner_custody_range_complete AFTER INSERT ON crest.owner_custody_range_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_range_row();
CREATE POLICY custody_range_upgrade ON crest.owner_custody_range_movements FOR INSERT TO crest_schema_owner WITH CHECK(true);
INSERT INTO crest.owner_custody_range_movements(business_id,lot_id,movement_id,event_id,channel_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id)
 SELECT business_id,lot_id,movement_id,event_id,channel_id,owner_actor_id,account_id,'consume',offset_cents,cents,source_consumption_id FROM crest_private.owner_custody_range_seed();
DROP POLICY custody_range_upgrade ON crest.owner_custody_range_movements;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DROP FUNCTION crest_private.owner_custody_range_seed();
DO $coverage$ DECLARE business uuid;BEGIN
 FOR business IN SELECT DISTINCT business_id FROM crest.owner_custody_consumptions LOOP PERFORM crest_private.verify_owner_custody_range_movements(business);END LOOP;
END $coverage$;
RESET ROLE;

RESET ROLE;
-- HELD historical period pins vs fresh posting eligibility, ACCOUNTING3/4.1.
-- Old sources retain their recorded generation. New inserts must still cite
-- the latest open generation under the same business finance-control lock.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner,crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.recorded_financial_period_valid(business uuid,period uuid,zone text,on_date date,generation bigint,reopened bigint)
RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $period$
 SELECT coalesce($5>=0 AND $5%2=0 AND $6 IS NOT DISTINCT FROM nullif($5,0)
 AND EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id,p.time_zone)=($1,$2,$3) AND $4 BETWEEN p.starts_on AND p.through_on)
 AND($5=0 OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id,l.generation,l.state)=($1,$2,$5,'reopened'))),false);
$period$;
REVOKE ALL ON FUNCTION crest_private.recorded_financial_period_valid(uuid,uuid,text,date,bigint,bigint) FROM PUBLIC;
-- Only reviewed retained-source verifiers are changed. Live selectors/read
-- generations and all non-period source/journal/audit predicates are retained.
DO $pins$
DECLARE fn record;definition text;needle text;selected_needle text;event_alias text;replacement text;patched integer:=0;
 pattern text:=$pattern$(?s)((e|event)\.period_generation\s*(=|<>)\s*coalesce\(\(SELECT max\((?:[a-z]+\.)?generation\).*?FROM crest\.accounting_period_locks.*?\),\s*0\))$pattern$;
 needles text[]:=ARRAY[
$needle$event.period_generation=coalesce((SELECT max(l.generation) FROM crest.accounting_period_locks l
    WHERE (l.business_id,l.period_id)=(p.business_id,p.id)),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(l.generation) FROM crest.accounting_period_locks l
     WHERE l.business_id=ap.business_id AND l.period_id=ap.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
      WHERE h.business_id=period.business_id AND h.period_id=period.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
     WHERE h.business_id=p.business_id AND h.period_id=p.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
     WHERE h.business_id=period.business_id AND h.period_id=period.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
    WHERE (h.business_id,h.period_id)=(period.business_id,period.id)),0)$needle$,
$needle$event.period_generation<>coalesce((SELECT max(l.generation)
   FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(k.generation) FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id)),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0)$needle$];
 approved text[]:=ARRAY[
 'verify_invoice_posting','verify_direct_receipt','verify_direct_receipt_without_fee','verify_direct_receipt_with_fee',
 'verify_same_day_expense','verify_dedicated_same_day_expense','verify_fictional_unapplication','verify_fictional_fund_application','verify_fictional_tip_realization',
 'verify_fictional_invoice_credit','verify_fictional_service_refund','verify_fictional_excess_return','verify_fictional_tip_return','verify_fictional_collection_failure',
 'verify_fictional_refund_transfer_adjustment','verify_collection_failure_held_recredit','verify_collection_failure_settlement',
 'verify_opening_posting','verify_business_transfer','verify_opening_transfer_settlement','verify_money_account_fee',
 'verify_owner_custody_receipt','verify_owner_custody_receipt_without_fee','verify_owner_custody_receipt_with_fee',
 'verify_owner_custody_same_day_expense','verify_unmixed_custody_same_day_expense','verify_mixed_owner_expense',
 'verify_owner_repayment','verify_owner_reimbursement_only','verify_owner_capital_return',
 'verify_owner_funding_correction','verify_owner_funding_conversion_only','verify_owner_funding_restoration'];
BEGIN
 FOR fn IN SELECT p.oid,p.proname,p.proowner,p.prorettype,p.proargtypes FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='crest_private' AND left(p.proname,7)='verify_' AND p.prokind='f' ORDER BY p.proname LOOP
  definition:=pg_get_functiondef(fn.oid);
  IF NOT definition~*pattern THEN CONTINUE;END IF;
  IF fn.proname<>ALL(approved) OR fn.proowner<>'crest_finance_integrity_owner'::regrole OR fn.prorettype<>'void'::regtype OR oidvectortypes(fn.proargtypes)<>'uuid, uuid'
   THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_RECORDED_PERIOD_SIGNATURE_REQUIRED',CONSTRAINT=fn.proname;END IF;
  selected_needle:=NULL;
  FOREACH needle IN ARRAY needles LOOP
   IF strpos(definition,needle)>0 THEN
    IF selected_needle IS NOT NULL OR (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1
     THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_RECORDED_PERIOD_SINGLE_PREDICATE_REQUIRED',CONSTRAINT=fn.proname;END IF;
    selected_needle:=needle;
   END IF;
  END LOOP;
  IF selected_needle IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_RECORDED_PERIOD_PREDICATE_REQUIRED',CONSTRAINT=fn.proname;END IF;
  event_alias:=CASE WHEN left(selected_needle,6)='event.' THEN 'event' ELSE 'e' END;
  replacement:='crest_private.recorded_financial_period_valid('||event_alias||'.business_id,'||event_alias||'.period_id,'||event_alias||'.time_zone,'||event_alias||'.effective_on,'||event_alias||'.period_generation,'||event_alias||'.reopened_generation)';
  IF strpos(selected_needle,'<>')>0 THEN replacement:='(NOT '||replacement||')';END IF;
  BEGIN
   EXECUTE replace(definition,selected_needle,replacement);
  EXCEPTION WHEN OTHERS THEN
   RAISE EXCEPTION USING ERRCODE=SQLSTATE,MESSAGE='FINANCIAL_PERIOD_SOURCE_REWRITE_REQUIRED',CONSTRAINT=fn.proname;
  END;
  patched:=patched+1;
 END LOOP;
 IF patched<20 OR patched>cardinality(approved) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_RECORDED_PERIOD_COVERAGE_REQUIRED';END IF;
END $pins$;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_financial_period_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lock$
BEGIN
 IF NEW.business_id IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_PERIOD_CONTEXT_REQUIRED';END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 RETURN NEW;
END $lock$;
CREATE FUNCTION crest_private.guard_new_financial_period() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fresh$
DECLARE current_generation bigint;period_state text;BEGIN
 IF NEW.business_id IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_PERIOD_CONTEXT_REQUIRED';END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 SELECT coalesce(l.generation,0),l.state INTO current_generation,period_state FROM crest.accounting_periods p
 LEFT JOIN LATERAL(SELECT h.generation,h.state FROM crest.accounting_period_locks h WHERE(h.business_id,h.period_id)=(p.business_id,p.id) ORDER BY h.generation DESC LIMIT 1) l ON true
 WHERE(p.business_id,p.id,p.time_zone)=(NEW.business_id,NEW.period_id,NEW.time_zone) AND NEW.effective_on BETWEEN p.starts_on AND p.through_on;
 IF NOT FOUND OR period_state='locked' OR NEW.period_generation IS DISTINCT FROM current_generation OR current_generation%2<>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCIAL_CURRENT_PERIOD_REQUIRED';END IF;
 -- reopened_generation is generated after BEFORE triggers; its existing FK
 -- and even-generation CHECK retain the recorded reopen link on the new row.
 RETURN NEW;
END $fresh$;
REVOKE ALL ON FUNCTION crest_private.lock_financial_period_change(),crest_private.guard_new_financial_period() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.lock_financial_period_change(),crest_private.guard_new_financial_period() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER finance_period_change_lock BEFORE INSERT ON crest.accounting_period_locks FOR EACH ROW EXECUTE FUNCTION crest_private.lock_financial_period_change();
CREATE TRIGGER finance_event_current_period BEFORE INSERT ON crest.financial_events FOR EACH ROW EXECUTE FUNCTION crest_private.guard_new_financial_period();
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner,crest_finance_account_owner;
RESET ROLE;

RESET ROLE;
-- HELD ACCOUNTING26.3/26.3a: evidenced erroneous-no-movement correction.
-- P21v4 is an exact partial/full contra to P21v2, not a new receipt/return.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_capital_return_reversals(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,original_settlement_id uuid NOT NULL,
 actual_on date NOT NULL CHECK(isfinite(actual_on)),cents bigint NOT NULL CHECK(cents>0),
 correction_kind text NOT NULL CHECK(correction_kind='erroneous_no_movement'),
 custody_slices jsonb NOT NULL,contribution_slices jsonb NOT NULL,
 evidence jsonb NOT NULL CHECK((jsonb_typeof(evidence)='object' AND evidence?&ARRAY['reference','sha256'] AND evidence-ARRAY['reference','sha256']='{}'::jsonb AND jsonb_typeof(evidence->'reference')='string' AND char_length(evidence->>'reference') BETWEEN 1 AND 1000 AND evidence->>'reference'=btrim(evidence->>'reference') AND evidence->>'reference'!~'[[:cntrl:]]' AND jsonb_typeof(evidence->'sha256')='string' AND evidence->>'sha256'~'^[0-9a-f]{64}$') IS TRUE),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 confirmed boolean NOT NULL CHECK(confirmed),original_external_evidence_id uuid,
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,original_settlement_id) REFERENCES crest.owner_settlements(business_id,id),
 FOREIGN KEY(business_id,original_external_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id));
ALTER TABLE crest.owner_capital_return_reversals ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_capital_return_reversals FORCE ROW LEVEL SECURITY;
CREATE TRIGGER capital_return_reversals_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_capital_return_reversals FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.owner_capital_return_reversals TO crest_finance_integrity_owner;
CREATE POLICY return_reversal_integrity_read ON crest.owner_capital_return_reversals FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_capital_return_reversals TO crest_finance_account_owner;
CREATE POLICY return_reversal_owner_read ON crest.owner_capital_return_reversals FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
ALTER TABLE crest.financial_events ADD COLUMN owner_capital_return_reversal_id uuid;
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,owner_capital_return_reversal_id) REFERENCES crest.owner_capital_return_reversals(business_id,id);
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,owner_capital_return_reversal_id);
ALTER TABLE crest.owner_custody_range_movements ALTER COLUMN source_consumption_id DROP NOT NULL;
ALTER TABLE crest.owner_custody_range_movements DROP CONSTRAINT owner_custody_range_movements_kind_check;
ALTER TABLE crest.owner_custody_range_movements ADD COLUMN restoration_of_id uuid;
ALTER TABLE crest.owner_custody_range_movements ADD COLUMN source_return_reversal_id uuid;
ALTER TABLE crest.owner_custody_range_movements ADD FOREIGN KEY(business_id,restoration_of_id) REFERENCES crest.owner_custody_range_movements(business_id,id);
ALTER TABLE crest.owner_custody_range_movements ADD FOREIGN KEY(business_id,source_return_reversal_id) REFERENCES crest.owner_capital_return_reversals(business_id,id);
ALTER TABLE crest.owner_custody_range_movements ADD CHECK(((kind='consume' AND source_consumption_id IS NOT NULL AND restoration_of_id IS NULL AND source_return_reversal_id IS NULL) OR(kind='restore' AND source_consumption_id IS NULL AND restoration_of_id IS NOT NULL AND source_return_reversal_id IS NOT NULL)) IS TRUE);
ALTER TABLE crest.owner_contribution_movements ADD COLUMN source_return_reversal_id uuid;
ALTER TABLE crest.owner_contribution_movements ADD FOREIGN KEY(business_id,source_return_reversal_id) REFERENCES crest.owner_capital_return_reversals(business_id,id);
DO $shape$ DECLARE item record;n integer:=0;BEGIN
 FOR item IN SELECT conname,pg_get_expr(conbin,conrelid) AS expression FROM pg_constraint WHERE conrelid='crest.owner_contribution_movements'::regclass AND contype='c' AND strpos(pg_get_expr(conbin,conrelid),'conversion_restore')>0 LOOP
  EXECUTE format('ALTER TABLE crest.owner_contribution_movements DROP CONSTRAINT %I',item.conname);
  EXECUTE format('ALTER TABLE crest.owner_contribution_movements ADD CONSTRAINT %I CHECK((((%s) AND source_return_reversal_id IS NULL) OR(kind=''capital_return_restore'' AND source_consumption_id IS NULL AND source_correction_id IS NULL AND obligation_offset_cents IS NULL AND restoration_of_id IS NOT NULL AND source_correction_consumption_id IS NULL AND source_return_reversal_id IS NOT NULL)) IS TRUE)',item.conname,item.expression);n:=n+1;
 END LOOP;
 IF n<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_MOVEMENT_BASELINE_REQUIRED';END IF;
 -- Every old custody shape remains; the new source is an internal exact contra.
 FOR item IN SELECT conname,pg_get_expr(conbin,conrelid) AS expression FROM pg_constraint WHERE conrelid='crest.owner_custody_movements'::regclass AND contype='c' AND strpos(pg_get_expr(conbin,conrelid),'cause')>0 LOOP
  EXECUTE format('ALTER TABLE crest.owner_custody_movements DROP CONSTRAINT %I',item.conname);
  EXECUTE format('ALTER TABLE crest.owner_custody_movements ADD CONSTRAINT %I CHECK(((%s) OR(cause=''capital_return_reversal'' AND direction=''increase'' AND flow=''noncash_designation'' AND opening_component_id IS NULL AND evidence_id IS NULL)) IS TRUE)',item.conname,item.expression);
 END LOOP;
END $shape$;
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_funding_correction_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_EVENT_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','group_id','period_id','owner_capital_return_reversal_id') AND attname LIKE '%_id';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((((%s) AND owner_capital_return_reversal_id IS NULL) OR(owner_capital_return_reversal_id IS NOT NULL AND template=''P21'' AND template_version=4 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='financial_events_template_version_check';
 IF expression IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_VERSION_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT financial_events_template_version_check;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT financial_events_template_version_check CHECK(((%s) OR(template=''P21'' AND template_version=4 AND owner_capital_return_reversal_id IS NOT NULL)) IS TRUE)',expression);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_capital_return')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_JOURNAL_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','custody_movement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(num_nonnulls(%s)=0 AND ((purpose=''owner_capital_return_restore'' AND fixed_mapping_id IS NOT NULL AND custody_movement_id IS NULL AND debit_cents=0 AND credit_cents>0) OR(purpose=''owner_capital_return_restore_custody'' AND fixed_mapping_id IS NULL AND custody_movement_id IS NOT NULL AND debit_cents>0 AND credit_cents=0)))) IS TRUE)',expression,ids);
END $typed$;
GRANT SELECT,INSERT ON crest.owner_custody_range_movements TO crest_finance_account_owner;
CREATE POLICY return_reversal_range_read ON crest.owner_custody_range_movements FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_capital_return_reversals','owner_custody_range_movements','owner_contribution_movements','owner_custody_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY return_reversal_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.capital_return_reversal'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $policies$;
CREATE POLICY return_reversal_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY return_reversal_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY return_reversal_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY return_reversal_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire'));
CREATE POLICY return_reversal_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_capital_return_reversals');
CREATE POLICY return_reversal_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_capital_return_reversals' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner,crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $fee$ DECLARE definition text;needle text:='(to_jsonb(e)-''owner_settlement_id''-''owner_funding_correction_id'')';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.embedded_fee_line(uuid,uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_FEE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'(to_jsonb(e)-''owner_settlement_id''-''owner_funding_correction_id''-''owner_capital_return_reversal_id'')');
END $fee$;
CREATE FUNCTION crest_private.owner_return_reversal_slices(value jsonb) RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
DECLARE item jsonb;total numeric:=0;BEGIN
 IF jsonb_typeof(value) IS DISTINCT FROM 'array' OR jsonb_array_length(value) NOT BETWEEN 1 AND 256 OR octet_length(value::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_SELECTION_REQUIRED';END IF;
 FOR item IN SELECT jsonb_array_elements(value) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['originalMovementId','offsetCents','cents'] OR item-ARRAY['originalMovementId','offsetCents','cents']<>'{}'::jsonb
   OR jsonb_typeof(item->'originalMovementId') IS DISTINCT FROM 'string' OR item->>'originalMovementId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   OR jsonb_typeof(item->'offsetCents') IS DISTINCT FROM 'string' OR item->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$' OR jsonb_typeof(item->'cents') IS DISTINCT FROM 'string' OR item->>'cents'!~'^[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_SELECTION_REQUIRED';END IF;
  IF(item->>'offsetCents')::numeric+(item->>'cents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_SELECTION_REQUIRED';END IF;
  total:=total+(item->>'cents')::numeric;
 END LOOP;
 IF total>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_SELECTION_REQUIRED';END IF;RETURN total;
END $slices$;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_range_movements(business uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE origin record;movement record;available int8multirange;selected int8range;BEGIN
 IF EXISTS(SELECT FROM crest.owner_custody_range_movements r LEFT JOIN crest.owner_custody_consumptions x ON(x.business_id,x.id)=(r.business_id,r.source_consumption_id)
 LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(r.business_id,r.movement_id)
 WHERE r.business_id=business AND r.kind='consume' AND(x.id IS NULL OR m.id IS NULL OR(r.lot_id,r.movement_id,r.event_id,r.channel_id,r.owner_actor_id,r.account_id,r.offset_cents,r.cents,m.direction)
 IS DISTINCT FROM(x.lot_id,x.movement_id,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,x.offset_cents,x.cents,'decrease'::text)))
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions x LEFT JOIN crest.owner_custody_range_movements r ON(r.business_id,r.source_consumption_id)=(x.business_id,x.id) WHERE x.business_id=business AND r.id IS NULL)
 OR EXISTS(SELECT FROM crest.owner_custody_range_movements r LEFT JOIN crest.owner_custody_range_movements original ON(original.business_id,original.id)=(r.business_id,r.restoration_of_id)
 LEFT JOIN crest.owner_capital_return_reversals c ON(c.business_id,c.id)=(r.business_id,r.source_return_reversal_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(original.business_id,original.event_id)
 LEFT JOIN crest.financial_events re ON(re.business_id,re.id)=(r.business_id,r.event_id)
 LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 LEFT JOIN crest.atomic_finance_groups rg ON(rg.business_id,rg.id)=(re.business_id,re.group_id)
 LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(r.business_id,r.movement_id)
 WHERE r.business_id=business AND r.kind='restore' AND(original.id IS NULL OR c.id IS NULL OR oe.id IS NULL OR re.id IS NULL OR og.id IS NULL OR rg.id IS NULL OR m.id IS NULL OR original.kind<>'consume'
 OR(oe.owner_settlement_id,re.owner_capital_return_reversal_id,m.event_id,m.cause,m.direction,m.flow,m.cents) IS DISTINCT FROM(c.original_settlement_id,c.id,re.id,'capital_return_reversal'::text,'increase'::text,'noncash_designation'::text,c.cents)
 OR(r.lot_id,r.channel_id,r.owner_actor_id,r.account_id) IS DISTINCT FROM(original.lot_id,original.channel_id,original.owner_actor_id,original.account_id)
 OR(m.channel_id,m.owner_actor_id,m.account_id) IS DISTINCT FROM(r.channel_id,r.owner_actor_id,r.account_id)
 OR r.offset_cents<original.offset_cents OR r.offset_cents::numeric+r.cents::numeric>original.offset_cents::numeric+original.cents
 OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(re.effective_on,rg.commit_sequence,re.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_custody_range_movements a JOIN crest.owner_custody_range_movements b ON(b.business_id,b.restoration_of_id,b.kind)=(a.business_id,a.restoration_of_id,'restore') AND a.id<>b.id
 WHERE a.business_id=business AND a.kind='restore' AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;
 FOR origin IN SELECT l.*,m.channel_id,m.owner_actor_id,m.account_id,e.effective_on,g.commit_sequence,e.event_sequence,CASE WHEN m.cause='opening' THEN 0 ELSE 1 END AS phase FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE l.business_id=business LOOP
  available:=int8multirange(int8range(0,origin.cents,'[)'));
  FOR movement IN SELECT r.*,e.effective_on,g.commit_sequence,e.event_sequence FROM crest.owner_custody_range_movements r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.lot_id)=(business,origin.id) ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,r.id LOOP
   selected:=int8range(movement.offset_cents,movement.offset_cents+movement.cents,'[)');
   IF movement.offset_cents::numeric+movement.cents>origin.cents OR(movement.channel_id,movement.owner_actor_id,movement.account_id) IS DISTINCT FROM(origin.channel_id,origin.owner_actor_id,origin.account_id)
    OR(origin.effective_on,origin.phase,origin.commit_sequence,origin.event_sequence)>=(movement.effective_on,1,movement.commit_sequence,movement.event_sequence) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;
   IF movement.kind='consume' THEN
    IF NOT available @> selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;available:=available-int8multirange(selected);
   ELSIF movement.kind='restore' THEN
    IF available && selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;available:=available+int8multirange(selected);
   ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;
  END LOOP;
 END LOOP;
END $capacity$;
CREATE FUNCTION crest_private.verify_owner_return_restoration_ranges(business uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $ranges$
BEGIN
 IF EXISTS(SELECT FROM crest.owner_contribution_movements r LEFT JOIN crest.owner_contribution_movements original ON(original.business_id,original.id)=(r.business_id,r.restoration_of_id)
 LEFT JOIN crest.owner_capital_return_reversals c ON(c.business_id,c.id)=(r.business_id,r.source_return_reversal_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(original.business_id,original.event_id)
 LEFT JOIN crest.financial_events re ON(re.business_id,re.id)=(r.business_id,r.event_id)
 LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 LEFT JOIN crest.atomic_finance_groups rg ON(rg.business_id,rg.id)=(re.business_id,re.group_id)
 WHERE r.business_id=business AND r.kind='capital_return_restore' AND(original.id IS NULL OR c.id IS NULL OR oe.id IS NULL OR re.id IS NULL OR og.id IS NULL OR rg.id IS NULL OR original.kind<>'capital_return'
 OR(oe.owner_settlement_id,re.owner_capital_return_reversal_id,r.contribution_lot_id,r.owner_actor_id,r.account_id) IS DISTINCT FROM(c.original_settlement_id,c.id,original.contribution_lot_id,original.owner_actor_id,original.account_id)
 OR r.offset_cents<original.offset_cents OR r.offset_cents::numeric+r.cents>original.offset_cents::numeric+original.cents
 OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(re.effective_on,rg.commit_sequence,re.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_contribution_movements a JOIN crest.owner_contribution_movements b ON(b.business_id,b.restoration_of_id,b.kind)=(a.business_id,a.restoration_of_id,'capital_return_restore') AND a.id<>b.id
 WHERE a.business_id=business AND a.kind='capital_return_restore' AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_ALREADY_RESTORED';END IF;
END $ranges$;
DO $replay$ DECLARE definition text;needle text;BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_contribution_movements(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 needle:='ELSIF movement.kind=''conversion_restore'' THEN';
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'PERFORM crest_private.verify_owner_contribution_return_sources(business);')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_REPLAY_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'ELSIF movement.kind IN(''conversion_restore'',''capital_return_restore'') THEN');
 EXECUTE replace(definition,'PERFORM crest_private.verify_owner_contribution_return_sources(business);','PERFORM crest_private.verify_owner_contribution_return_sources(business);PERFORM crest_private.verify_owner_return_restoration_ranges(business);');
 -- Preserve source, origin and dated-balance checks; chronological replay replaces permanent overlap.
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_custody_ranges(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 needle:=$old$ OR EXISTS(SELECT FROM crest.owner_custody_consumptions a JOIN crest.owner_custody_consumptions b ON b.business_id=a.business_id AND b.lot_id=a.lot_id AND a.id<>b.id
 WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents::numeric AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents::numeric)$old$;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_CUSTODY_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'');EXECUTE replace(definition,'BEGIN','BEGIN PERFORM crest_private.verify_owner_custody_range_movements(business);');
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_capital_return(uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 needle:=' OR EXISTS(SELECT FROM crest.owner_contribution_consumptions a JOIN crest.owner_contribution_consumptions b ON b.business_id=a.business_id AND b.contribution_lot_id=a.contribution_lot_id AND a.id<>b.id WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)';
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_CAPITAL_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'');EXECUTE replace(definition,'BEGIN','BEGIN PERFORM crest_private.verify_owner_contribution_movements(business);');
END $replay$;
CREATE FUNCTION crest_private.owner_capital_return_reversal_snapshot(c crest.owner_capital_return_reversals) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',1,'kind',c.correction_kind,'businessId',c.business_id,'operationId',c.operation_id,'reversalId',c.id,'originalSettlementId',c.original_settlement_id,'eventId',e.id,'actualOn',to_char(c.actual_on,'YYYY-MM-DD'),'cents',c.cents::text,'custodySlices',c.custody_slices,'contributionSlices',c.contribution_slices,'originalExternalEvidenceId',c.original_external_evidence_id,'evidenceDisposition','erroneous_no_movement','evidence',c.evidence,'reason',c.reason,'confirmed',c.confirmed)
 FROM crest.financial_events e WHERE(e.business_id,e.owner_capital_return_reversal_id)=(c.business_id,c.id);
$snapshot$;
CREATE FUNCTION crest_private.verify_owner_capital_return_reversal(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE c crest.owner_capital_return_reversals;s crest.owner_settlements;e crest.financial_events;original crest.financial_events;g crest.atomic_finance_groups;og crest.atomic_finance_groups;v crest.money_channel_versions;m crest.owner_custody_movements;receipt jsonb;journal uuid;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;
 SELECT * INTO STRICT c FROM crest.owner_capital_return_reversals WHERE business_id=$1 AND id=e.owner_capital_return_reversal_id;
 SELECT * INTO STRICT s FROM crest.owner_settlements WHERE business_id=$1 AND id=c.original_settlement_id;
 SELECT * INTO STRICT original FROM crest.financial_events WHERE business_id=$1 AND owner_settlement_id=s.id;
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 SELECT * INTO STRICT og FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=original.group_id;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=$1 AND id=s.channel_version_id;
 SELECT * INTO STRICT m FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=e.id;
 PERFORM crest_private.verify_owner_capital_return(business,original.id);
 IF(s.kind,c.correction_kind,e.template,e.template_version,e.event_sequence,e.effective_on,c.confirmed) IS DISTINCT FROM('capital_return'::text,'erroneous_no_movement'::text,'P21'::text,4,1,c.actual_on,true)
 OR(c.operation_id,c.created_by) IS DISTINCT FROM(g.operation_id,g.created_by) OR c.cents>s.cents OR c.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(original.effective_on,og.commit_sequence,original.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)
 OR c.original_external_evidence_id IS DISTINCT FROM s.external_evidence_id
 OR NOT crest_private.recorded_financial_period_valid(e.business_id,e.period_id,e.time_zone,e.effective_on,e.period_generation,e.reopened_generation)
 OR(m.channel_id,m.channel_version_id,m.owner_actor_id,m.account_id,m.cause,m.direction,m.flow,m.cents) IS DISTINCT FROM(v.channel_id,v.id,s.owner_actor_id,v.account_id,'capital_return_reversal'::text,'increase'::text,'noncash_designation'::text,c.cents)
 OR m.evidence_id IS NOT NULL OR m.opening_component_id IS NOT NULL
 OR crest_private.owner_return_reversal_slices(c.custody_slices)<>c.cents OR crest_private.owner_return_reversal_slices(c.contribution_slices)<>c.cents
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=$1 AND event_id=$2)
 OR EXISTS(SELECT FROM crest.owner_custody_lots WHERE business_id=$1 AND movement_id=m.id)
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions WHERE business_id=$1 AND movement_id=m.id)
 OR(SELECT count(*) FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.source_return_reversal_id)=(business,c.id))<>jsonb_array_length(c.custody_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(c.custody_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.source_return_reversal_id,r.movement_id,r.event_id,r.kind,r.restoration_of_id::text,r.offset_cents::text,r.cents::text)=(business,c.id,m.id,e.id,'restore',item->>'originalMovementId',item->>'offsetCents',item->>'cents')))
 OR(SELECT count(*) FROM crest.owner_contribution_movements r WHERE(r.business_id,r.source_return_reversal_id)=(business,c.id))<>jsonb_array_length(c.contribution_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(c.contribution_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_contribution_movements r WHERE(r.business_id,r.source_return_reversal_id,r.event_id,r.kind,r.restoration_of_id::text,r.offset_cents::text,r.cents::text)=(business,c.id,e.id,'capital_return_restore',item->>'originalMovementId',item->>'offsetCents',item->>'cents')))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_range_movements(business);
 SELECT id INTO STRICT journal FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2;
 IF(SELECT count(*) FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2)<>1 OR(SELECT count(*) FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal)<>2
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_capital_return_restore' AND account_id=s.account_id AND fixed_mapping_id=s.mapping_id AND credit_cents=c.cents AND debit_cents=0)
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_capital_return_restore_custody' AND account_id=v.account_id AND custody_movement_id=m.id AND debit_cents=c.cents AND credit_cents=0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_capital_return_reversal_snapshot(c);
 IF NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
 WHERE(o.business_id,o.operation_id,o.actor_id,o.command_type,o.state,o.recovery_epoch,o.schema_version,o.result_schema_version)=(business,c.operation_id,c.created_by,'finance.owner.capital_return_reversal','committed',g.recovery_epoch,1,1)
 AND o.result=receipt AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.capital_return_reversal',1,business,c.created_by,g.recovery_epoch,c.id,c.original_settlement_id,c.actual_on,c.correction_kind,c.custody_slices,c.contribution_slices,c.evidence,c.reason,c.confirmed)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_capital_return_reversals',c.id,1,'record',c.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_AUDIT_REQUIRED';END IF;
END $verify$;
ALTER FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) RENAME TO verify_finance_event_before_capital_return_reversal;
CREATE FUNCTION crest_private.verify_finance_event_posting(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND owner_capital_return_reversal_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_capital_return_reversal($1,$2);ELSE PERFORM crest_private.verify_finance_event_before_capital_return_reversal($1,$2);END IF;END $dispatch$;
DO $sources$ DECLARE definition text;needle text:='m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'',''capital_return'')';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_custody_sources(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'CASE WHEN m.direction=''increase'' THEN m.cents::numeric ELSE 0 END')=0 OR strpos(definition,'PERFORM crest_private.verify_owner_custody_ranges(business);')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_SOURCE_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'',''capital_return'',''capital_return_reversal'')');
 definition:=replace(definition,'CASE WHEN m.direction=''increase'' THEN m.cents::numeric ELSE 0 END','CASE WHEN m.direction=''increase'' AND m.cause<>''capital_return_reversal'' THEN m.cents::numeric ELSE 0 END');
 EXECUTE replace(definition,'PERFORM crest_private.verify_owner_custody_ranges(business);','PERFORM crest_private.verify_owner_custody_ranges(business); FOR receipt_event IN SELECT e.id FROM crest.financial_events e WHERE e.business_id=business AND e.owner_capital_return_reversal_id IS NOT NULL LOOP PERFORM crest_private.verify_owner_capital_return_reversal(business,receipt_event);END LOOP;');
END $sources$;
CREATE FUNCTION crest_private.check_owner_return_reversal_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;BEGIN
 FOR event IN SELECT e.id FROM crest.financial_events e WHERE e.business_id=NEW.business_id AND e.owner_capital_return_reversal_id IS NOT NULL LOOP PERFORM crest_private.verify_owner_capital_return_reversal(NEW.business_id,event);END LOOP;
 IF TG_TABLE_NAME='owner_capital_return_reversals' AND NOT EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.owner_capital_return_reversal_id)=(NEW.business_id,NEW.id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_SOURCE_REQUIRED';END IF;
 RETURN NULL;
END $row$;
REVOKE ALL ON FUNCTION crest_private.owner_return_reversal_slices(jsonb),crest_private.verify_owner_custody_range_movements(uuid),crest_private.verify_owner_return_restoration_ranges(uuid),crest_private.owner_capital_return_reversal_snapshot(crest.owner_capital_return_reversals),crest_private.verify_owner_capital_return_reversal(uuid,uuid),crest_private.verify_finance_event_posting(uuid,uuid),crest_private.check_owner_return_reversal_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_return_reversal_slices(jsonb),crest_private.owner_capital_return_reversal_snapshot(crest.owner_capital_return_reversals) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_return_reversal_row() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER capital_return_reversal_complete AFTER INSERT ON crest.owner_capital_return_reversals DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_return_reversal_row();
CREATE CONSTRAINT TRIGGER capital_return_reversal_custody_complete AFTER INSERT ON crest.owner_custody_range_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_return_reversal_row();
CREATE CONSTRAINT TRIGGER capital_return_reversal_contribution_complete AFTER INSERT ON crest.owner_contribution_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_return_reversal_row();
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.reverse_fictional_owner_capital_return(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_reversal uuid,original_settlement uuid,actual_on date,correction_kind text,custody_slices jsonb,contribution_slices jsonb,evidence jsonb,reason text,confirmed boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;digest text;claimed uuid;saved record;s crest.owner_settlements;v crest.money_channel_versions;period record;c crest.owner_capital_return_reversals;gross numeric;post_group uuid;post_event uuid;post_movement uuid;post_journal uuid;receipt jsonb;BEGIN
 IF requested_operation IS NULL OR requested_reversal IS NULL OR original_settlement IS NULL OR actual_on IS NULL OR actual_on<DATE '1900-01-01' OR actual_on>DATE '9999-12-31' OR correction_kind IS DISTINCT FROM 'erroneous_no_movement' OR confirmed IS DISTINCT FROM true
 OR reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]'
 OR jsonb_typeof(evidence) IS DISTINCT FROM 'object' OR NOT evidence?&ARRAY['reference','sha256'] OR evidence-ARRAY['reference','sha256']<>'{}'::jsonb OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string' OR char_length(evidence->>'reference') NOT BETWEEN 1 AND 1000 OR evidence->>'reference'<>btrim(evidence->>'reference') OR evidence->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(evidence->'sha256') IS DISTINCT FROM 'string' OR evidence->>'sha256'!~'^[0-9a-f]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_REVIEW_REQUIRED';END IF;
 gross:=crest_private.owner_return_reversal_slices(custody_slices);IF gross<>crest_private.owner_return_reversal_slices(contribution_slices) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RETURN_REVERSAL_EXACT_PAIR_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.capital_return_reversal',1,requested_business,expected_actor,expected_epoch,requested_reversal,original_settlement,actual_on,correction_kind,custody_slices,contribution_slices,evidence,reason,confirmed)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.capital_return_reversal',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT o.* INTO saved FROM crest_private.operations o WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor AND o.command_type='finance.owner.capital_return_reversal' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO s FROM crest.owner_settlements WHERE business_id=requested_business AND id=original_settlement AND kind='capital_return';
 IF s.id IS NULL OR gross>s.cents OR actual_on<s.actual_on OR actual_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RETURN_REVERSAL_ORIGINAL_REQUIRED';END IF;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=requested_business AND id=s.channel_version_id;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 -- Retain historical accounts/mappings/channel even if no longer active. No new money evidence.
 INSERT INTO crest.owner_capital_return_reversals(id,business_id,original_settlement_id,actual_on,cents,correction_kind,custody_slices,contribution_slices,evidence,reason,confirmed,original_external_evidence_id,operation_id,created_by) VALUES(requested_reversal,requested_business,s.id,actual_on,gross::bigint,correction_kind,custody_slices,contribution_slices,evidence,reason,confirmed,s.external_evidence_id,requested_operation,expected_actor) RETURNING * INTO c;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO post_group;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_capital_return_reversal_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,post_group,1,c.id,period.period_id,period.generation,actual_on,auth->>'timezone','P21',4) RETURNING id INTO post_event;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents) VALUES(requested_business,post_event,v.channel_id,v.id,v.account_id,s.owner_actor_id,'increase','capital_return_reversal','noncash_designation',gross::bigint) RETURNING id INTO post_movement;
 INSERT INTO crest.owner_custody_range_movements(business_id,lot_id,movement_id,event_id,channel_id,owner_actor_id,account_id,kind,offset_cents,cents,restoration_of_id,source_return_reversal_id)
 SELECT requested_business,r.lot_id,post_movement,post_event,r.channel_id,r.owner_actor_id,r.account_id,'restore',(item->>'offsetCents')::bigint,(item->>'cents')::bigint,r.id,c.id FROM jsonb_array_elements(custody_slices) item JOIN crest.owner_custody_range_movements r ON(r.business_id,r.id)=(requested_business,(item->>'originalMovementId')::uuid);
 INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,restoration_of_id,source_return_reversal_id)
 SELECT requested_business,r.contribution_lot_id,post_event,r.owner_actor_id,r.account_id,'capital_return_restore',(item->>'offsetCents')::bigint,(item->>'cents')::bigint,r.id,c.id FROM jsonb_array_elements(contribution_slices) item JOIN crest.owner_contribution_movements r ON(r.business_id,r.id)=(requested_business,(item->>'originalMovementId')::uuid);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,post_event,1) RETURNING id INTO post_journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(requested_business,post_journal,s.account_id,s.mapping_id,'owner_capital_return_restore',0,gross::bigint);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents) VALUES(requested_business,post_journal,v.account_id,post_movement,'owner_capital_return_restore_custody',gross::bigint,0);
 receipt:=crest_private.owner_capital_return_reversal_snapshot(c);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_capital_return_reversals',c.id,1,'record',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_capital_return_reversal(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_reversal uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_capital_return_reversals;retained jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_reversal IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=requested_business AND operation_id=original_operation AND actor_id=expected_actor AND command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 IF saved.command_type='finance.owner.capital_return_reversal.retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'reversalId') IS DISTINCT FROM(original_epoch::text,original_reversal::text) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  SELECT a.delta INTO retained FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.action,a.reason)=(requested_business,original_operation,expected_actor,'operations',saved.id,'retire',saved.result->>'reason');
  IF saved.result->>'reviewEpoch' IS DISTINCT FROM saved.recovery_epoch::text OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to((saved.result||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex') OR retained IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result) OR EXISTS(SELECT FROM crest.owner_capital_return_reversals WHERE business_id=requested_business AND operation_id=original_operation) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RETURN_REVERSAL_RETIREMENT_REQUIRED';END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
 SELECT * INTO c FROM crest.owner_capital_return_reversals WHERE business_id=requested_business AND operation_id=original_operation;
 IF(saved.recovery_epoch,c.id) IS DISTINCT FROM(original_epoch,original_reversal) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 IF saved.result IS DISTINCT FROM crest_private.owner_capital_return_reversal_snapshot(c) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_owner_capital_return_reversal(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 review_epoch uuid,original_operation uuid,original_epoch uuid,original_reversal uuid,review_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE existing jsonb;receipt jsonb;digest text;claimed uuid;BEGIN
 IF review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason) OR review_reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 existing:=crest_commands.lookup_fictional_owner_capital_return_reversal($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);
 IF existing->>'state'<>'absent' THEN RETURN existing;END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'reversalId',original_reversal,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',review_reason);
 digest:=encode(sha256(convert_to((receipt||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,original_operation,expected_actor,'finance.owner.capital_return_reversal.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);existing:=crest_commands.lookup_fictional_owner_capital_return_reversal($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);IF existing->>'state'<>'absent' THEN RETURN existing;END IF;RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,original_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',review_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=original_operation;
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.reverse_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,date,text,jsonb,jsonb,jsonb,text,boolean),crest_commands.lookup_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid),crest_commands.retire_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner,crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;

RESET ROLE;
-- HELD current return-correction vocabulary. Old dictionaries remain fixed.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v13()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name='crest.financial_events' THEN fields||ARRAY['owner_capital_return_reversal_id']
 WHEN source_name='crest.owner_contribution_movements' THEN fields||ARRAY['source_return_reversal_id'] ELSE fields END,business_column
 FROM crest_private.business_source_dictionary_v12()
 UNION ALL SELECT 'crest.owner_custody_range_movements',ARRAY['id','business_id','lot_id','movement_id','event_id','channel_id','owner_actor_id','account_id','kind','offset_cents','cents','source_consumption_id','recorded_at','restoration_of_id','source_return_reversal_id'],'business_id'
 UNION ALL SELECT 'crest.owner_capital_return_reversals',ARRAY['id','business_id','original_settlement_id','actual_on','cents','correction_kind','custody_slices','contribution_slices','evidence','reason','confirmed','original_external_evidence_id','operation_id','created_by','created_at'],'business_id';
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v13() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v13() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v13() WHERE source_name=ANY(ARRAY['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
  IF d.source_name=ANY(ARRAY['crest.owner_custody_range_movements','crest.owner_capital_return_reversals']) THEN
   EXECUTE format('CREATE POLICY current_business_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',relation::regclass);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v13(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v13() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-return-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RETURN_SOURCE_SCHEMA_REQUIRED';END IF;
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
ALTER FUNCTION crest_commands.business_source_page_v13(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v13(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v13(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_business_source_owner;
DO $old$ DECLARE definition text;anchor text:=E'BEGIN\n';BEGIN
 SELECT pg_get_functiondef('crest_commands.business_source_page_v12(uuid,text,text,text[],integer)'::regprocedure) INTO definition;
 IF strpos(definition,anchor)=0 OR strpos(definition,'OWNER_RETURN_SOURCE_VOCABULARY_REQUIRED')>0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RETURN_VOCABULARY_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,anchor,anchor||E' IF to_regclass(''crest.owner_capital_return_reversals'') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''OWNER_RETURN_SOURCE_VOCABULARY_REQUIRED'';END IF;\n');
END $old$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

RESET ROLE;
-- HELD ACCOUNTING12/26: derive spendable origins from approved named opening O.
-- No new journal, money, approval, arbitrary seed or historical mapping is created.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_obligations ADD COLUMN source_opening_component_id uuid;
ALTER TABLE crest.owner_obligations ADD FOREIGN KEY(business_id,source_opening_component_id) REFERENCES crest.opening_posted_components(business_id,id);
ALTER TABLE crest.owner_obligations ADD UNIQUE(business_id,source_opening_component_id);
DO $constructor$ DECLARE item record;n integer:=0;BEGIN
 FOR item IN SELECT conname FROM pg_constraint WHERE conrelid='crest.owner_obligations'::regclass AND contype='c'
 AND strpos(pg_get_expr(conbin,conrelid),'num_nonnulls')>0 AND strpos(pg_get_expr(conbin,conrelid),'source_funding_split_id')>0 AND strpos(pg_get_expr(conbin,conrelid),'source_correction_id')>0 LOOP
  EXECUTE format('ALTER TABLE crest.owner_obligations DROP CONSTRAINT %I',item.conname);n:=n+1;
 END LOOP;
 IF n<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_ORIGIN_BASELINE_REQUIRED';END IF;
END $constructor$;
ALTER TABLE crest.owner_obligations ADD CHECK(num_nonnulls(source_funding_split_id,source_correction_id,source_opening_component_id)=1);
GRANT INSERT ON crest.owner_obligations TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_opening_obligation_basis(business uuid,component uuid)
RETURNS TABLE(event_id uuid,owner_actor_id uuid,account_id uuid,cents bigint)
LANGUAGE sql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $basis$
 SELECT e.id,(c.basis->'source'->'detail'->>'ownerId')::uuid,c.account_id,c.credit_cents
 FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
 JOIN crest.financial_events e ON(e.business_id,e.id,e.opening_cutover_id)=(o.business_id,o.event_id,o.id)
 JOIN crest.accounts a ON(a.business_id,a.id)=(c.business_id,c.account_id)
 WHERE(c.business_id,c.id,c.source_kind)=(business,component,'due_owner') AND c.credit_cents>0 AND c.debit_cents=0
 AND(a.code,a.account_type,a.normal_side,a.control_kind,a.currency)=('2350','liability','credit','due_owner','USD')
 AND(e.template,e.template_version,e.effective_on,e.time_zone)=('P27',1,o.cutover_on,o.time_zone)
 AND c.basis->'source'->>'kind'='due_owner' AND c.basis->'source'->>'accountId'=c.account_id::text
 AND c.basis->'source'->>'amountCents'=c.credit_cents::text AND c.basis->'source'->>'accountVersion'=c.account_version::text
 AND jsonb_typeof(c.basis->'source'->'detail'->'ownerId')='string' AND c.basis->'source'->'detail'->>'ownerId'~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$basis$;
CREATE FUNCTION crest_private.capture_owner_opening_obligation() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $capture$
BEGIN
 INSERT INTO crest.owner_obligations(id,business_id,event_id,owner_actor_id,account_id,cents,source_opening_component_id)
 SELECT NEW.id,NEW.business_id,b.event_id,b.owner_actor_id,b.account_id,b.cents,NEW.id FROM crest_private.owner_opening_obligation_basis(NEW.business_id,NEW.id) b;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_OWNER_OBLIGATION_SOURCE_REQUIRED';END IF;
 RETURN NULL;
END $capture$;
-- The old complete opening verifier remains the authority for approval, source
-- revisions, financial lines, operation, audit and retained historical period.
ALTER FUNCTION crest_private.verify_opening_posting(uuid,uuid) RENAME TO verify_opening_posting_before_owner_obligations;
CREATE FUNCTION crest_private.verify_owner_opening_obligations(business uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE cutover uuid;BEGIN
 FOR cutover IN SELECT DISTINCT c.cutover_id FROM crest.opening_posted_components c WHERE c.business_id=business AND c.source_kind='due_owner' LOOP
  PERFORM crest_private.verify_opening_posting_before_owner_obligations(business,cutover);
 END LOOP;
 IF EXISTS(SELECT FROM crest.owner_obligations r LEFT JOIN LATERAL crest_private.owner_opening_obligation_basis(r.business_id,r.source_opening_component_id) b ON true
 WHERE r.business_id=business AND r.source_opening_component_id IS NOT NULL AND(b.event_id IS NULL
 OR(r.id,r.event_id,r.owner_actor_id,r.account_id,r.cents) IS DISTINCT FROM(r.source_opening_component_id,b.event_id,b.owner_actor_id,b.account_id,b.cents)
 OR r.source_funding_split_id IS NOT NULL OR r.source_correction_id IS NOT NULL))
 OR EXISTS(SELECT FROM crest.opening_posted_components c LEFT JOIN crest.owner_obligations r ON(r.business_id,r.source_opening_component_id)=(c.business_id,c.id)
 WHERE c.business_id=business AND c.source_kind='due_owner' AND r.id IS NULL)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_OWNER_OBLIGATION_SOURCE_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.verify_opening_posting(business uuid,cutover uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.verify_opening_posting_before_owner_obligations(business,cutover);PERFORM crest_private.verify_owner_opening_obligations(business);END $verify$;
CREATE FUNCTION crest_private.check_owner_opening_obligation_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_owner_opening_obligations(NEW.business_id);RETURN NULL;END $row$;
DO $row$ DECLARE definition text;needle text:=' IF correction IS NULL THEN';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_funding_row()'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_ROW_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,' IF TG_TABLE_NAME=''owner_obligations'' AND to_jsonb(NEW)->>''source_opening_component_id'' IS NOT NULL THEN PERFORM crest_private.verify_owner_opening_obligations(NEW.business_id);RETURN NULL;END IF;'||needle);
END $row$;
DO $order$ DECLARE routine text;definition text;needle text:='(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)';BEGIN
 FOREACH routine IN ARRAY ARRAY['crest_private.verify_owner_obligation_capacity(uuid)','crest_private.verify_owner_reimbursement_only(uuid,uuid)'] LOOP
  SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid=routine::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
  IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_OWNER_ORDER_BASELINE_REQUIRED';END IF;
  EXECUTE replace(definition,needle,'(oe.effective_on,CASE WHEN oe.template=''P27'' THEN 0 ELSE 1 END,og.commit_sequence,oe.event_sequence)>=(e.effective_on,1,g.commit_sequence,e.event_sequence)');
 END LOOP;
END $order$;
REVOKE ALL ON FUNCTION crest_private.owner_opening_obligation_basis(uuid,uuid),crest_private.capture_owner_opening_obligation(),crest_private.verify_owner_opening_obligations(uuid),crest_private.verify_opening_posting(uuid,uuid),crest_private.check_owner_opening_obligation_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.capture_owner_opening_obligation(),crest_private.check_owner_opening_obligation_row(),crest_private.owner_opening_obligation_basis(uuid,uuid) TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY owner_opening_derived_append ON crest.owner_obligations FOR INSERT TO crest_finance_integrity_owner WITH CHECK(source_funding_split_id IS NULL AND source_correction_id IS NULL AND id=source_opening_component_id AND EXISTS(
 SELECT FROM crest_private.owner_opening_obligation_basis(owner_obligations.business_id,owner_obligations.source_opening_component_id) b
 WHERE(owner_obligations.event_id,owner_obligations.owner_actor_id,owner_obligations.account_id,owner_obligations.cents)=(b.event_id,b.owner_actor_id,b.account_id,b.cents)));
CREATE TRIGGER owner_opening_obligation_capture AFTER INSERT ON crest.opening_posted_components FOR EACH ROW WHEN(NEW.source_kind='due_owner') EXECUTE FUNCTION crest_private.capture_owner_opening_obligation();
CREATE CONSTRAINT TRIGGER owner_opening_obligation_complete AFTER INSERT ON crest.owner_obligations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.source_opening_component_id IS NOT NULL) EXECUTE FUNCTION crest_private.check_owner_opening_obligation_row();
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
-- Exact immutable existing sources only, through the same constrained insert
-- policy as the future hook. No generic or surviving migration seed capability.
INSERT INTO crest.owner_obligations(id,business_id,event_id,owner_actor_id,account_id,cents,source_opening_component_id)
 SELECT c.id,c.business_id,b.event_id,b.owner_actor_id,b.account_id,b.cents,c.id FROM crest.opening_posted_components c CROSS JOIN LATERAL crest_private.owner_opening_obligation_basis(c.business_id,c.id) b WHERE c.source_kind='due_owner';
DO $coverage$ DECLARE business uuid;BEGIN
 FOR business IN SELECT DISTINCT business_id FROM crest.opening_posted_components WHERE source_kind='due_owner' LOOP PERFORM crest_private.verify_owner_opening_obligations(business);END LOOP;
END $coverage$;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;

RESET ROLE;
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

RESET ROLE;
-- HELD v14 opening-origin/account-provenance vocabulary; old projections fixed.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v14()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name='crest.owner_obligations' THEN fields||ARRAY['source_opening_component_id']
 WHEN source_name='crest.journal_lines' THEN fields||ARRAY['owner_opening_obligation_id'] ELSE fields END,business_column
 FROM crest_private.business_source_dictionary_v13();
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v14() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v14() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v14() WHERE source_name=ANY(ARRAY['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v14(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v14() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-opening-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_OPENING_SOURCE_SCHEMA_REQUIRED';END IF;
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
ALTER FUNCTION crest_commands.business_source_page_v14(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v14(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v14(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_business_source_owner;
DO $old$ DECLARE definition text;anchor text:=E'BEGIN\n';BEGIN
 SELECT pg_get_functiondef('crest_commands.business_source_page_v13(uuid,text,text,text[],integer)'::regprocedure) INTO definition;
 IF strpos(definition,anchor)=0 OR strpos(definition,'OWNER_OPENING_SOURCE_VOCABULARY_REQUIRED')>0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_OPENING_VOCABULARY_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,anchor,anchor||E' IF EXISTS(SELECT FROM pg_attribute WHERE attrelid=''crest.owner_obligations''::regclass AND attname=''source_opening_component_id'' AND NOT attisdropped) THEN RAISE EXCEPTION USING ERRCODE=''42501'',MESSAGE=''OWNER_OPENING_SOURCE_VOCABULARY_REQUIRED'';END IF;\n');
END $old$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

RESET ROLE;
-- HELD owner-money workspace. No new financial writes or normal activation.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_money_available(business uuid,root_kind text,root_id uuid,through_on date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $available$
DECLARE original bigint;available int8multirange;movement record;selected int8range;seen integer:=0;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') OR through_on IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 IF root_kind='contribution' THEN SELECT l.cents INTO original FROM crest.owner_contribution_lots l JOIN crest.financial_events e ON(e.business_id,e.id)=(l.business_id,l.event_id) WHERE(l.business_id,l.id)=(business,root_id) AND e.effective_on<=through_on;
 ELSIF root_kind='obligation' THEN SELECT o.cents INTO original FROM crest.owner_obligations o JOIN crest.financial_events e ON(e.business_id,e.id)=(o.business_id,o.event_id) WHERE(o.business_id,o.id)=(business,root_id) AND e.effective_on<=through_on;
 ELSE SELECT l.cents INTO original FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) WHERE(l.business_id,l.id)=(business,root_id) AND e.effective_on<=through_on;END IF;
 IF original IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_ORIGIN_REQUIRED';END IF;
 available:=int8multirange(int8range(0,original,'[)'));
 FOR movement IN
  WITH movements AS(
   SELECT m.id,m.event_id,m.offset_cents,m.cents,m.kind IN('conversion_restore','capital_return_restore') AS restore FROM crest.owner_contribution_movements m WHERE root_kind='contribution' AND(m.business_id,m.contribution_lot_id)=(business,root_id)
   UNION ALL SELECT x.id,x.event_id,x.offset_cents,x.cents,false FROM crest_private.owner_obligation_consumed_ranges(business) x WHERE root_kind='obligation' AND x.obligation_id=root_id
   UNION ALL SELECT m.id,m.event_id,m.offset_cents,m.cents,m.kind='restore' FROM crest.owner_custody_range_movements m WHERE root_kind='custody' AND(m.business_id,m.lot_id)=(business,root_id)
  ) SELECT m.* FROM movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(business,m.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE e.effective_on<=through_on ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,m.id LIMIT 10001
 LOOP
  seen:=seen+1;IF seen>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_RANGE_CAPACITY_REQUIRED';END IF;
  selected:=int8range(movement.offset_cents,movement.offset_cents+movement.cents,'[)');
  IF movement.offset_cents<0 OR movement.cents<=0 OR movement.offset_cents::numeric+movement.cents>original OR(movement.restore AND available && selected) OR(NOT movement.restore AND NOT available @> selected) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_MONEY_RANGE_SOURCE_REQUIRED';END IF;
  IF movement.restore THEN available:=available+int8multirange(selected);ELSE available:=available-int8multirange(selected);END IF;
 END LOOP;
 IF(SELECT count(*) FROM unnest(available))>256 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_RANGE_CAPACITY_REQUIRED';END IF;
 SELECT jsonb_build_object('availableCents',coalesce(sum((upper(r)::numeric-lower(r))),0)::text,'slices',coalesce(jsonb_agg(jsonb_build_object('offsetCents',lower(r)::text,'cents',(upper(r)::numeric-lower(r))::text) ORDER BY lower(r)),'[]'::jsonb)) INTO result FROM unnest(available) r;
 RETURN result;
END $available$;
REVOKE ALL ON FUNCTION crest_private.owner_money_available(uuid,text,uuid,date) FROM PUBLIC;
CREATE FUNCTION crest_private.owner_money_directory(business uuid,root_kind text,through_on date,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE listed jsonb;result jsonb;more boolean;cursor uuid;summary jsonb;row record;available jsonb;items jsonb:='[]'::jsonb;n integer:=0;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);
 PERFORM crest_private.verify_owner_contribution_movements(business);
 PERFORM crest_private.verify_owner_obligation_capacity(business);
 FOR row IN
  WITH roots AS(
   SELECT c.id,c.owner_actor_id,c.account_id,c.cents,c.event_id,CASE WHEN c.source_correction_id IS NULL THEN 'owner_paid_expense' ELSE 'funding_correction' END AS source_kind,c.source_funding_split_id AS funding_id,c.source_correction_id AS correction_id,NULL::uuid AS channel_id,NULL::uuid AS opening_component_id FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND c.business_id=business
   UNION ALL SELECT o.id,o.owner_actor_id,o.account_id,o.cents,o.event_id,CASE WHEN o.source_opening_component_id IS NOT NULL THEN 'approved_opening' WHEN o.source_correction_id IS NOT NULL THEN 'funding_correction' ELSE 'owner_paid_expense' END,o.source_funding_split_id,o.source_correction_id,NULL::uuid,o.source_opening_component_id FROM crest.owner_obligations o WHERE root_kind='obligation' AND o.business_id=business
   UNION ALL SELECT l.id,m.owner_actor_id,m.account_id,l.cents,m.event_id,CASE WHEN m.cause='opening' THEN 'approved_opening' ELSE 'customer_receipt' END,NULL::uuid,NULL::uuid,m.channel_id,m.opening_component_id FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND l.business_id=business
  ) SELECT r.*,e.effective_on,a.code,v.name FROM roots r JOIN crest.financial_events e ON(e.business_id,e.id)=(business,r.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(business,r.account_id) JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON true WHERE e.effective_on<=through_on AND(after_id IS NULL OR r.id>after_id) ORDER BY r.id LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,row.event_id);
  available:=crest_private.owner_money_available(business,root_kind,row.id,through_on);
  items:=items||jsonb_build_array(jsonb_build_object('id',row.id,'ownerId',row.owner_actor_id,'accountId',row.account_id,'accountCode',row.code,'accountName',row.name,'originalCents',row.cents::text,'availableCents',available->>'availableCents','slices',available->'slices','effectiveOn',row.effective_on,'eventId',row.event_id,'sourceKind',row.source_kind,'fundingId',row.funding_id,'correctionId',row.correction_id,'channelId',row.channel_id,'openingComponentId',row.opening_component_id));cursor:=row.id;
 END LOOP;
 SELECT jsonb_build_object('contributionCents',coalesce(sum(CASE WHEN a.code='3100' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'owedToOwnerCents',coalesce(sum(CASE WHEN a.code='2350' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'businessCustodyCents',coalesce(sum(CASE WHEN a.control_kind='owner_custody' THEN l.debit_cents::numeric-l.credit_cents ELSE 0 END),0)::text) INTO summary
 FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id) WHERE l.business_id=business AND e.effective_on<=through_on;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',through_on,'kind',root_kind,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'summary',summary,'rows',items,'nextCursor',CASE WHEN n=51 THEN cursor END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_DIRECTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $directory$;
REVOKE ALL ON FUNCTION crest_private.owner_money_directory(uuid,text,date,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_directory(uuid,text,date,uuid) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_money_directory(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,root_kind text,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 actual_date:=coalesce(actual_date,business_date);
 IF NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_directory(business,root_kind,actual_date,after_id)||jsonb_build_object('businessOn',business_date,'timeZone',auth->>'timezone');
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD owner-money activity and dated action options. No new financial writes.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_money_history(business uuid,root_kind text,root_id uuid,through_on date,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE available jsonb;original bigint;items jsonb:='[]'::jsonb;item record;n integer:=0;cursor_commit bigint;cursor_event bigint;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') OR root_id IS NULL OR through_on IS NULL OR(before_commit IS NULL) IS DISTINCT FROM(before_event IS NULL) OR before_commit<1 OR before_event<1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_HISTORY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);PERFORM crest_private.verify_owner_contribution_movements(business);PERFORM crest_private.verify_owner_obligation_capacity(business);
 available:=crest_private.owner_money_available(business,root_kind,root_id,through_on);
 SELECT r.cents INTO STRICT original FROM(
  SELECT c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
  UNION ALL SELECT o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
  UNION ALL SELECT l.cents FROM crest.owner_custody_lots l WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
 )r;
 FOR item IN
  WITH uses AS(
   SELECT c.event_id,'origin'::text AS kind,'created'::text AS effect,c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
   UNION ALL SELECT o.event_id,'origin','created',o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
   UNION ALL SELECT m.event_id,'origin','created',l.cents FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind IN('conversion_restore','capital_return_restore') THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_contribution_movements m WHERE root_kind='contribution' AND(m.business_id,m.contribution_lot_id)=(business,root_id)
   UNION ALL SELECT x.event_id,x.kind,'used',x.cents FROM crest_private.owner_obligation_consumed_ranges(business) x WHERE root_kind='obligation' AND x.obligation_id=root_id
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind='restore' THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_custody_range_movements m WHERE root_kind='custody' AND(m.business_id,m.lot_id)=(business,root_id)
  ),events AS(
   SELECT u.event_id,u.kind,u.effect,sum(u.cents::numeric)::bigint AS cents FROM uses u GROUP BY u.event_id,u.kind,u.effect
  ) SELECT x.*,e.effective_on,e.event_sequence,g.commit_sequence,g.created_at,g.created_by,
    coalesce(s.reason,c.reason,r.reason,f.reason) AS reason,coalesce(s.evidence,c.evidence,r.evidence,f.evidence) AS evidence,
    CASE WHEN r.id IS NOT NULL THEN 'capital_return_reversal' WHEN s.id IS NOT NULL THEN 'owner_settlement' WHEN c.id IS NOT NULL THEN 'funding_correction' WHEN e.posted_expense_id IS NOT NULL THEN 'expense' ELSE 'original' END AS source_kind,
    coalesce(r.id,s.id,c.id,e.posted_expense_id,e.id) AS source_id
  FROM events x JOIN crest.financial_events e ON(e.business_id,e.id)=(business,x.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(e.business_id,e.owner_settlement_id)
  LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(e.business_id,e.owner_funding_correction_id)
  LEFT JOIN crest.owner_capital_return_reversals r ON(r.business_id,r.id)=(e.business_id,e.owner_capital_return_reversal_id)
  LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.event_id)=(e.business_id,e.id)
  WHERE e.effective_on<=through_on AND(before_commit IS NULL OR(g.commit_sequence,e.event_sequence)<(before_commit,before_event)) ORDER BY g.commit_sequence DESC,e.event_sequence DESC LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,item.event_id);
  items:=items||jsonb_build_array(jsonb_build_object('eventId',item.event_id,'effectiveOn',item.effective_on,'commitSequence',item.commit_sequence::text,'eventSequence',item.event_sequence::text,'recordedAt',to_char(item.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'actorId',item.created_by,'kind',item.kind,'effect',item.effect,'cents',item.cents::text,'sourceKind',item.source_kind,'sourceId',item.source_id,'reason',item.reason,'evidence',item.evidence));cursor_commit:=item.commit_sequence;cursor_event:=item.event_sequence;
 END LOOP;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'rootId',root_id,'kind',root_kind,'actualOn',through_on,'originalCents',original::text,'availableCents',available->>'availableCents','financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'rows',items,'nextCursor',CASE WHEN n=51 THEN jsonb_build_object('commitSequence',cursor_commit::text,'eventSequence',cursor_event::text) END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_HISTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_private.owner_money_history(uuid,text,uuid,date,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_history(uuid,text,uuid,date,bigint,bigint) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_money_action_options(business uuid,actual_date date,zone text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE channels jsonb;counted integer;period jsonb;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 WITH eligible AS MATERIALIZED(
  SELECT v.* FROM(SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=actual_date ORDER BY c.channel_id,c.effective_from DESC,c.version DESC)v
  WHERE v.id=crest_private.owner_custody_receipt_channel(business,v.channel_id,actual_date,zone) ORDER BY v.label COLLATE "C",v.channel_id LIMIT 201
 )SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('id',v.channel_id,'versionId',v.id,'version',v.version::text,'label',v.label,'kind',v.kind,'ownerId',v.owner_actor_id,'accountId',v.account_id,'providerNamespace',v.provider_namespace,'maskedSuffix',v.masked_suffix) ORDER BY v.label COLLATE "C",v.channel_id),'[]'::jsonb) INTO counted,channels FROM eligible v;
 IF counted>200 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_OPTIONS_CAPACITY_REQUIRED';END IF;
 SELECT jsonb_build_object('id',p.id,'startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'generation',coalesce(l.generation,0)::text,'state',CASE WHEN l.state='locked' THEN 'locked' ELSE 'open' END) INTO period
 FROM crest.accounting_periods p LEFT JOIN LATERAL(SELECT k.generation,k.state FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id) ORDER BY k.generation DESC LIMIT 1)l ON true
 WHERE p.business_id=business AND p.time_zone=zone AND actual_date BETWEEN p.starts_on AND p.through_on;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',actual_date,'timeZone',zone,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'channels',channels,'payableMappingId',crest_private.owner_funding_mapping(business,'due_owner',actual_date),'contributionMappingId',crest_private.owner_funding_mapping(business,'owner_contribution',actual_date),'period',period,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_OPTIONS_CAPACITY_REQUIRED';END IF;RETURN result;
END $options$;
REVOKE ALL ON FUNCTION crest_private.owner_money_action_options(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_action_options(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_money_history(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,root_kind text,root_id uuid,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_history(business,root_kind,root_id,actual_date,before_commit,before_event);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_owner_money_action_options(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;actual_date:=coalesce(actual_date,business_date);
 IF NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_action_options(business,actual_date,auth->>'timezone')||jsonb_build_object('businessOn',business_date);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- HELD owner capital-return correction review; read-only, no default runtime grants.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_return_review(business uuid,settlement uuid,actual_date date)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
DECLARE s crest.owner_settlements;e crest.financial_events;custody jsonb;capital jsonb;custody_count integer;capital_count integer;custody_total numeric;capital_total numeric;result jsonb;channel_label text;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR settlement IS NULL OR actual_date IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RETURN_REVIEW_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);PERFORM crest_private.verify_owner_contribution_movements(business);PERFORM crest_private.verify_owner_obligation_capacity(business);
 SELECT * INTO s FROM crest.owner_settlements x WHERE x.business_id=business AND x.id=settlement AND x.kind='capital_return' AND x.actual_on<=actual_date;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RETURN_REVIEW_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT e FROM crest.financial_events x WHERE x.business_id=business AND x.owner_settlement_id=settlement;
 SELECT v.label INTO STRICT channel_label FROM crest.money_channel_versions v WHERE(v.business_id,v.id)=(business,s.channel_version_id);
 -- A restored original range is never eligible twice, even when reviewing an older date.
 WITH origins AS(
  SELECT r.* FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.event_id,r.kind)=(business,e.id,'consume')
 ),available AS(
  SELECT o.id,remaining FROM origins o CROSS JOIN LATERAL unnest(int8multirange(int8range(o.offset_cents,o.offset_cents+o.cents,'[)'))-
   coalesce((SELECT range_agg(int8range(r.offset_cents,r.offset_cents+r.cents,'[)')) FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.restoration_of_id,r.kind)=(business,o.id,'restore')),'{}'::int8multirange)) remaining
 )
 SELECT count(*),coalesce(sum(upper(remaining)::numeric-lower(remaining)),0),coalesce(jsonb_agg(jsonb_build_object('originalMovementId',id,'offsetCents',lower(remaining)::text,'cents',(upper(remaining)-lower(remaining))::text) ORDER BY id,lower(remaining)),'[]'::jsonb) INTO custody_count,custody_total,custody FROM available;
 WITH origins AS(
  SELECT r.* FROM crest.owner_contribution_movements r WHERE(r.business_id,r.event_id,r.kind)=(business,e.id,'capital_return')
 ),available AS(
  SELECT o.id,remaining FROM origins o CROSS JOIN LATERAL unnest(int8multirange(int8range(o.offset_cents,o.offset_cents+o.cents,'[)'))-
   coalesce((SELECT range_agg(int8range(r.offset_cents,r.offset_cents+r.cents,'[)')) FROM crest.owner_contribution_movements r WHERE(r.business_id,r.restoration_of_id,r.kind)=(business,o.id,'capital_return_restore')),'{}'::int8multirange)) remaining
 )
 SELECT count(*),coalesce(sum(upper(remaining)::numeric-lower(remaining)),0),coalesce(jsonb_agg(jsonb_build_object('originalMovementId',id,'offsetCents',lower(remaining)::text,'cents',(upper(remaining)-lower(remaining))::text) ORDER BY id,lower(remaining)),'[]'::jsonb) INTO capital_count,capital_total,capital FROM available;
 IF custody_count>256 OR capital_count>256 OR custody_total<>capital_total OR custody_total>s.cents THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_RETURN_REVIEW_CAPACITY_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'settlementId',settlement,'eventId',e.id,'ownerId',s.owner_actor_id,'actualOn',actual_date,'originalOn',s.actual_on,'originalCents',s.cents::text,'availableCents',custody_total::text,'flow',s.flow,'channelLabel',channel_label,'externalEvidenceId',s.external_evidence_id,'evidence',s.evidence,'reason',s.reason,'custodySlices',custody,'contributionSlices',capital,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_RETURN_REVIEW_CAPACITY_REQUIRED';END IF;RETURN result;
END $review$;
REVOKE ALL ON FUNCTION crest_private.owner_return_review(uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_return_review(uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_return_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,settlement uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_RETURN_REVIEW_DATE_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_return_review(business,settlement,actual_date)||jsonb_build_object('businessOn',business_date,'timeZone',auth->>'timezone');
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_return_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

