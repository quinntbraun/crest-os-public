-- Candidate143 retained opening-balance workspace; no posting or production activation.

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270219180000_opening_balance_details_storage.sql
-- HELD storage part of the remaining opening-source workspace.
-- No application writer, source registration, journal or production activation.
SET LOCAL ROLE crest_schema_owner;

CREATE TABLE crest.opening_balance_details_origins (
 id uuid PRIMARY KEY,business_id uuid NOT NULL,
 source_namespace text NOT NULL CHECK(source_namespace~'^[a-z][a-z0-9_.-]{0,99}$'),
 external_id text NOT NULL CHECK(char_length(external_id)>=1 AND char_length(external_id)<=200
  AND btrim(external_id)=external_id AND external_id!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,recorded_by uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,source_namespace,external_id),
 FOREIGN KEY(business_id,operation_id,recorded_by)
  REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);

CREATE TABLE crest.opening_balance_details_items (
 id uuid PRIMARY KEY,business_id uuid NOT NULL,origin_id uuid NOT NULL,
 source_kind text NOT NULL CHECK(source_kind IN('wallet','cash','checks','transfer_transit',
  'owner_custody','tax_liability','debt','due_owner','equipment_cost',
  'accumulated_depreciation','prepaid','other_asset','other_liability')),
 asset_id uuid,owner_id uuid,channel_id uuid,cost_item_id uuid,
 operation_id uuid NOT NULL,recorded_by uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,id,origin_id,source_kind),
 FOREIGN KEY(business_id,origin_id) REFERENCES crest.opening_balance_details_origins(business_id,id),
 FOREIGN KEY(business_id,owner_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,cost_item_id) REFERENCES crest.opening_balance_details_items(business_id,id)
  DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,recorded_by)
  REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK((asset_id IS NOT NULL)=(source_kind IN('equipment_cost','accumulated_depreciation'))),
 CHECK((owner_id IS NOT NULL)=(source_kind IN('owner_custody','due_owner'))),
 CHECK((channel_id IS NOT NULL)=(source_kind IN('wallet','owner_custody'))),
 CHECK((cost_item_id IS NOT NULL)=(source_kind='accumulated_depreciation')),
 CHECK(cost_item_id IS NULL OR cost_item_id<>id)
);

CREATE TABLE crest.opening_balance_details_schedule_revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,
 worksheet_revision_id uuid NOT NULL,revision bigint NOT NULL CHECK(revision>0),
 prior_revision bigint GENERATED ALWAYS AS(nullif(revision-1,0)) STORED,
 operation_id uuid NOT NULL,audit_event_id uuid NOT NULL,recorded_by uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 evidence jsonb NOT NULL,
 evidence_sha256 text NOT NULL CHECK(evidence_sha256=encode(sha256(convert_to(evidence::text,'UTF8')),'hex')),
 UNIQUE(business_id,id),UNIQUE(business_id,worksheet_revision_id,revision),
 UNIQUE(business_id,operation_id),UNIQUE(business_id,audit_event_id),
 FOREIGN KEY(business_id,worksheet_revision_id) REFERENCES crest.opening_worksheet_revisions(business_id,id),
 FOREIGN KEY(business_id,worksheet_revision_id,prior_revision)
  REFERENCES crest.opening_balance_details_schedule_revisions(business_id,worksheet_revision_id,revision),
 FOREIGN KEY(business_id,operation_id,recorded_by)
  REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 FOREIGN KEY(business_id,audit_event_id)
  REFERENCES crest_private.audit_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 CHECK(jsonb_typeof(evidence)='object' AND octet_length(evidence::text)<=4194304
  AND evidence?&ARRAY['schemaVersion','profile','cutoverOn','cutoverAt','currency','state','reason',
   'items','reviews','totals','warnings','unresolvedKinds','posted','postingAuthorized',
   'fullSourceClosureVerified','completeOpening']
  AND evidence-ARRAY['schemaVersion','profile','cutoverOn','cutoverAt','currency','state','reason',
   'items','reviews','totals','warnings','unresolvedKinds','posted','postingAuthorized',
   'fullSourceClosureVerified','completeOpening']='{}'
  AND evidence->'schemaVersion'='1' AND evidence->>'profile'='crest.opening-balance-details-candidate.v1'
  AND evidence->>'currency'='USD' AND evidence->>'state'='evidence_prepared'
  AND evidence->'posted'='false' AND evidence->'postingAuthorized'='false'
  AND evidence->'fullSourceClosureVerified'='false' AND evidence->'completeOpening'='false'
  AND jsonb_typeof(evidence->'items')='array' AND jsonb_array_length(evidence->'items')<=1000
  AND jsonb_typeof(evidence->'reviews')='array' AND jsonb_array_length(evidence->'reviews')=13
  AND jsonb_typeof(evidence->'totals')='object' AND jsonb_typeof(evidence->'warnings')='array'
  AND jsonb_typeof(evidence->'unresolvedKinds')='array')
);

CREATE TABLE crest.opening_balance_details_item_revisions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,
 schedule_revision_id uuid NOT NULL,item_id uuid NOT NULL,origin_id uuid NOT NULL,
 source_kind text NOT NULL,sequence integer NOT NULL CHECK(sequence>=1 AND sequence<=1000),
 account_id uuid NOT NULL,account_version bigint NOT NULL CHECK(account_version>0),
 amount_cents bigint NOT NULL CHECK(amount_cents<>0 AND amount_cents>= -9223372036854775807
  AND (source_kind='wallet' OR amount_cents>0)),
 evidence jsonb NOT NULL CHECK(jsonb_typeof(evidence)='object' AND octet_length(evidence::text)<=4096),
 detail jsonb NOT NULL CHECK(jsonb_typeof(detail)='object' AND octet_length(detail::text)<=262144),
 operation_id uuid NOT NULL,recorded_by uuid NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,schedule_revision_id,item_id),
 UNIQUE(business_id,schedule_revision_id,sequence),
 FOREIGN KEY(business_id,schedule_revision_id)
  REFERENCES crest.opening_balance_details_schedule_revisions(business_id,id),
 FOREIGN KEY(business_id,item_id,origin_id,source_kind)
  REFERENCES crest.opening_balance_details_items(business_id,id,origin_id,source_kind),
 FOREIGN KEY(business_id,account_id,account_version)
  REFERENCES crest.account_versions(business_id,account_id,version),
 FOREIGN KEY(business_id,operation_id,recorded_by)
  REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);

-- Closed until the separately checked command, audit and identity-history part
-- provides scoped writes. Table ownership alone receives no RLS bypass.
DO $retention$
DECLARE relation_name text;
BEGIN
 FOREACH relation_name IN ARRAY ARRAY['opening_balance_details_origins','opening_balance_details_items',
  'opening_balance_details_schedule_revisions','opening_balance_details_item_revisions'] LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation_name);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation_name);
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation_name||'_retained',relation_name);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation_name);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation_name||'_integrity',relation_name);
 END LOOP;
END $retention$;
RESET ROLE;

RESET ROLE;
-- END REVIEWED planning/proposals/20270219180000_opening_balance_details_storage.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270220180000_opening_balance_details_integrity.sql
-- HELD audit/identity part. No application write grant or posting authority.
SET LOCAL ROLE crest_schema_owner;

CREATE POLICY opening_balance_details_operation_integrity ON crest_private.operations
 FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.opening_balance_details.save');
CREATE POLICY opening_balance_details_audit_integrity ON crest_private.audit_events
 FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='opening_balance_details_schedule_revisions');

CREATE FUNCTION crest_private.opening_balance_details_receipt(saved crest.opening_balance_details_schedule_revisions)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',saved.business_id,
  'scheduleRevisionId',saved.id,'worksheetRevisionId',saved.worksheet_revision_id,
  'revision',saved.revision::text,'operationId',saved.operation_id,
  'auditEventId',saved.audit_event_id,'recordedBy',saved.recorded_by,
  'recordedAt',to_char(saved.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'evidenceSha256',saved.evidence_sha256)
$receipt$;

CREATE FUNCTION crest_private.opening_balance_details_view(saved crest.opening_balance_details_schedule_revisions)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $view$
 SELECT crest_private.opening_balance_details_receipt(saved)||jsonb_build_object('evidence',saved.evidence,'accounts',
  (SELECT coalesce(jsonb_agg(jsonb_build_object('schemaVersion',1,'id',a.id,'currency',a.currency,
   'version',v.version::text,'name',v.name,'active',v.active,'code',a.code,'accountType',a.account_type,
   'normalSide',a.normal_side,'controlKind',a.control_kind,'reportRole',a.report_role) ORDER BY a.id),'[]')
   FROM crest.accounts a JOIN crest.account_versions v ON v.business_id=a.business_id AND v.account_id=a.id
   WHERE a.business_id=saved.business_id AND EXISTS(SELECT FROM crest.opening_balance_details_item_revisions i
    WHERE i.business_id=saved.business_id AND i.schedule_revision_id=saved.id AND i.account_id=a.id AND i.account_version=v.version)))
$view$;

CREATE FUNCTION crest_private.opening_balance_details_item_evidence(saved crest.opening_balance_details_item_revisions)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $item$
 SELECT jsonb_build_object('itemId',i.id,'kind',i.source_kind,'sourceNamespace',o.source_namespace,
  'externalId',o.external_id,'accountId',saved.account_id,'accountVersion',saved.account_version::text,
  'amountCents',saved.amount_cents::text,'evidence',saved.evidence,'detail',saved.detail)
 FROM crest.opening_balance_details_items i JOIN crest.opening_balance_details_origins o
  ON o.business_id=i.business_id AND o.id=i.origin_id
 WHERE i.business_id=saved.business_id AND i.id=saved.item_id
  AND i.origin_id=saved.origin_id AND i.source_kind=saved.source_kind
$item$;

CREATE FUNCTION crest_private.check_opening_balance_details_history()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE previous crest.opening_balance_details_schedule_revisions;
 parent crest.opening_worksheet_revisions; represented jsonb; calculated jsonb;
BEGIN
 SELECT * INTO STRICT parent FROM crest.opening_worksheet_revisions w
  WHERE w.business_id=NEW.business_id AND w.id=NEW.worksheet_revision_id;
 IF parent.revision IS DISTINCT FROM(SELECT max(w.revision) FROM crest.opening_worksheet_revisions w WHERE w.business_id=NEW.business_id)
  OR NEW.evidence->>'cutoverOn' IS DISTINCT FROM to_char(parent.cutover_on,'YYYY-MM-DD')
  OR NEW.evidence->>'cutoverAt' IS DISTINCT FROM to_char(parent.cutover_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_BOUNDARY_REQUIRED'; END IF;
 IF NEW.prior_revision IS NOT NULL THEN
  SELECT * INTO STRICT previous FROM crest.opening_balance_details_schedule_revisions p
   WHERE p.business_id=NEW.business_id AND p.worksheet_revision_id=NEW.worksheet_revision_id
    AND p.revision=NEW.prior_revision;
 END IF;
 IF NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a
   ON a.business_id=o.business_id AND a.operation_id=o.operation_id AND a.actor_id=o.actor_id
   WHERE o.business_id=NEW.business_id AND o.operation_id=NEW.operation_id
    AND o.actor_id=NEW.recorded_by AND o.command_type='finance.opening_balance_details.save'
    AND o.state='committed' AND o.result_schema_version=1
    AND o.result=crest_private.opening_balance_details_receipt(NEW)
    AND a.id=NEW.audit_event_id AND a.entity_id=NEW.id AND a.entity_version=NEW.revision
    AND a.entity_kind='opening_balance_details_schedule_revisions' AND a.action='review'
    AND a.reason=NEW.evidence->>'reason'
    AND a.delta=jsonb_build_object('schemaVersion',1,'before',
     CASE WHEN previous.id IS NOT NULL THEN crest_private.opening_balance_details_receipt(previous) END,
     'after',o.result))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_AUDIT_REQUIRED'; END IF;
 SELECT coalesce(jsonb_agg(crest_private.opening_balance_details_item_evidence(v)
   ORDER BY v.sequence),'[]'::jsonb) INTO represented
 FROM crest.opening_balance_details_item_revisions v
 WHERE v.business_id=NEW.business_id AND v.schedule_revision_id=NEW.id;
 IF represented IS DISTINCT FROM NEW.evidence->'items'
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_ITEM_COVERAGE_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM crest.opening_balance_details_item_revisions v
  WHERE v.business_id=NEW.business_id AND v.schedule_revision_id=NEW.id
  GROUP BY v.source_kind HAVING sum(v.amount_cents)>9223372036854775807 OR sum(v.amount_cents)< -9223372036854775807)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_TOTALS_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM crest.opening_balance_details_item_revisions v
  WHERE v.business_id=NEW.business_id AND v.schedule_revision_id=NEW.id
  GROUP BY v.origin_id HAVING count(*)>1 AND NOT(count(*)=2
   AND count(*) FILTER(WHERE v.source_kind='equipment_cost')=1
   AND count(*) FILTER(WHERE v.source_kind='accumulated_depreciation')=1))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_DUPLICATE_ORIGIN'; END IF;
 IF EXISTS(SELECT FROM crest.opening_balance_details_item_revisions v
  JOIN crest.opening_balance_details_items i ON i.business_id=v.business_id AND i.id=v.item_id
  WHERE v.business_id=NEW.business_id AND v.schedule_revision_id=NEW.id AND v.source_kind='wallet'
  GROUP BY v.account_id HAVING count(*)>1)
 OR EXISTS(SELECT FROM crest.opening_balance_details_item_revisions v
  JOIN crest.opening_balance_details_items i ON i.business_id=v.business_id AND i.id=v.item_id
  WHERE v.business_id=NEW.business_id AND v.schedule_revision_id=NEW.id AND v.source_kind='wallet'
  GROUP BY i.channel_id HAVING count(*)>1)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_DUPLICATE_WALLET'; END IF;
 IF EXISTS(SELECT FROM crest.opening_balance_details_item_revisions v
  JOIN crest.opening_balance_details_items i ON i.business_id=v.business_id AND i.id=v.item_id
  LEFT JOIN crest.opening_balance_details_item_revisions cost
   ON cost.business_id=v.business_id AND cost.schedule_revision_id=v.schedule_revision_id
    AND cost.item_id=i.cost_item_id AND cost.source_kind='equipment_cost'
  WHERE v.business_id=NEW.business_id AND v.schedule_revision_id=NEW.id
   AND v.source_kind='accumulated_depreciation'
   AND (cost.id IS NULL OR cost.amount_cents<v.amount_cents OR cost.account_id=v.account_id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_DEPRECIATION_REQUIRED'; END IF;
 SELECT jsonb_object_agg(k.kind,jsonb_build_object('amountCents',coalesce(t.amount,0)::text,
  'itemCount',coalesce(t.item_count,0))) INTO calculated
 FROM unnest(ARRAY['wallet','cash','checks','transfer_transit','owner_custody','tax_liability',
  'debt','due_owner','equipment_cost','accumulated_depreciation','prepaid','other_asset','other_liability']) k(kind)
 LEFT JOIN(SELECT v.source_kind,sum(v.amount_cents) AS amount,count(*)::integer AS item_count
  FROM crest.opening_balance_details_item_revisions v
  WHERE v.business_id=NEW.business_id AND v.schedule_revision_id=NEW.id GROUP BY v.source_kind) t
 ON t.source_kind=k.kind;
 IF calculated IS DISTINCT FROM NEW.evidence->'totals'
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_TOTALS_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM crest.opening_balance_details_item_revisions v
  JOIN crest.accounts a ON a.business_id=v.business_id AND a.id=v.account_id
  JOIN crest.account_versions av ON av.business_id=v.business_id AND av.account_id=v.account_id AND av.version=v.account_version
  JOIN(VALUES('wallet','asset','debit','wallet'),('cash','asset','debit','cash'),
   ('checks','asset','debit','checks'),('transfer_transit','asset','debit','transfer_transit'),
   ('owner_custody','asset','debit','owner_custody'),('tax_liability','liability','credit','tax_payable'),
   ('debt','liability','credit','debt'),('due_owner','liability','credit','due_owner'),
   ('equipment_cost','asset','debit','fixed_asset'),('accumulated_depreciation','asset','credit','accumulated_depreciation'),
   ('prepaid','asset','debit','prepaid'),('other_asset','asset','debit',NULL),
   ('other_liability','liability','credit',NULL)) expected(kind,account_type,normal_side,control_kind)
  ON expected.kind=v.source_kind
  WHERE v.business_id=NEW.business_id AND v.schedule_revision_id=NEW.id
   AND (a.currency<>'USD' OR NOT av.active OR a.account_type<>expected.account_type
    OR a.normal_side<>expected.normal_side OR a.control_kind IS DISTINCT FROM expected.control_kind
    OR av.version<>(SELECT max(latest.version) FROM crest.account_versions latest
     WHERE latest.business_id=av.business_id AND latest.account_id=av.account_id)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_ACCOUNT_REQUIRED'; END IF;
 RETURN NULL;
END $history$;

CREATE FUNCTION crest_private.check_opening_balance_details_identity_history()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $identity$
DECLARE saved crest.opening_balance_details_schedule_revisions; item crest.opening_balance_details_items;
 cost crest.opening_balance_details_items;
BEGIN
 IF TG_TABLE_NAME='opening_balance_details_origins' THEN
  IF NOT EXISTS(SELECT FROM crest.opening_balance_details_item_revisions v
   JOIN crest.opening_balance_details_schedule_revisions s ON s.business_id=v.business_id AND s.id=v.schedule_revision_id
   WHERE v.business_id=NEW.business_id AND v.origin_id=NEW.id
    AND s.operation_id=NEW.operation_id AND s.recorded_by=NEW.recorded_by)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_ORIGIN_AUDIT_REQUIRED'; END IF;
 ELSIF TG_TABLE_NAME='opening_balance_details_items' THEN
  IF NOT EXISTS(SELECT FROM crest.opening_balance_details_item_revisions v
   JOIN crest.opening_balance_details_schedule_revisions s ON s.business_id=v.business_id AND s.id=v.schedule_revision_id
   WHERE v.business_id=NEW.business_id AND v.item_id=NEW.id
    AND s.operation_id=NEW.operation_id AND s.recorded_by=NEW.recorded_by)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_IDENTITY_AUDIT_REQUIRED'; END IF;
 ELSE
  SELECT * INTO STRICT saved FROM crest.opening_balance_details_schedule_revisions s
   WHERE s.business_id=NEW.business_id AND s.id=NEW.schedule_revision_id;
  SELECT * INTO STRICT item FROM crest.opening_balance_details_items i
   WHERE i.business_id=NEW.business_id AND i.id=NEW.item_id;
  IF (NEW.operation_id,NEW.recorded_by) IS DISTINCT FROM (saved.operation_id,saved.recorded_by)
   OR (saved.evidence->'items')->(NEW.sequence-1) IS DISTINCT FROM crest_private.opening_balance_details_item_evidence(NEW)
   OR item.asset_id::text IS DISTINCT FROM NEW.detail->>'assetId'
   OR item.owner_id::text IS DISTINCT FROM NEW.detail->>'ownerId'
   OR item.channel_id::text IS DISTINCT FROM NEW.detail->>'channelId'
   OR item.cost_item_id::text IS DISTINCT FROM NEW.detail->>'costItemId'
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_ITEM_AUDIT_REQUIRED'; END IF;
  IF item.source_kind='accumulated_depreciation' THEN
   SELECT * INTO STRICT cost FROM crest.opening_balance_details_items c
    WHERE c.business_id=item.business_id AND c.id=item.cost_item_id;
   IF cost.source_kind<>'equipment_cost' OR (cost.origin_id,cost.asset_id) IS DISTINCT FROM (item.origin_id,item.asset_id)
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_ASSET_IDENTITY_REQUIRED'; END IF;
  END IF;
 END IF;
 RETURN NULL;
END $identity$;

CREATE CONSTRAINT TRIGGER opening_balance_details_audited
 AFTER INSERT ON crest.opening_balance_details_schedule_revisions DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_balance_details_history();
CREATE CONSTRAINT TRIGGER opening_balance_details_origin_audited
 AFTER INSERT ON crest.opening_balance_details_origins DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_balance_details_identity_history();
CREATE CONSTRAINT TRIGGER opening_balance_details_identity_audited
 AFTER INSERT ON crest.opening_balance_details_items DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_balance_details_identity_history();
CREATE CONSTRAINT TRIGGER opening_balance_details_item_audited
 AFTER INSERT ON crest.opening_balance_details_item_revisions DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_balance_details_identity_history();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.check_opening_balance_details_history() OWNER TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.check_opening_balance_details_identity_history() OWNER TO crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.opening_balance_details_receipt(crest.opening_balance_details_schedule_revisions),
 crest_private.opening_balance_details_view(crest.opening_balance_details_schedule_revisions),
 crest_private.opening_balance_details_item_evidence(crest.opening_balance_details_item_revisions),
 crest_private.check_opening_balance_details_history(),
 crest_private.check_opening_balance_details_identity_history() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_balance_details_receipt(crest.opening_balance_details_schedule_revisions),
 crest_private.opening_balance_details_view(crest.opening_balance_details_schedule_revisions),
 crest_private.opening_balance_details_item_evidence(crest.opening_balance_details_item_revisions)
 TO crest_finance_integrity_owner,crest_finance_account_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270220180000_opening_balance_details_integrity.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270221180000_opening_balance_details_validation.sql
-- HELD per-kind evidence validation. No writer grants, authority or source adoption.
SET LOCAL ROLE crest_schema_owner;

CREATE FUNCTION crest_private.opening_balance_detail_value(value jsonb,rule text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO, YMD' AS $value$
DECLARE text_value text:=value#>>'{}'; stamp date;
BEGIN
 IF rule='document' THEN RETURN crest_private.opening_worksheet_document(value); END IF;
 IF jsonb_typeof(value) IS DISTINCT FROM 'string' THEN RETURN false; END IF;
 CASE rule
 WHEN 'label' THEN RETURN crest_private.opening_worksheet_note(value) AND length(text_value)<=200;
 WHEN 'note' THEN RETURN crest_private.opening_worksheet_note(value);
 WHEN 'uuid' THEN RETURN text_value~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$';
 WHEN 'version' THEN RETURN text_value~'^[1-9][0-9]{0,18}$' AND text_value::numeric<=9223372036854775807;
 WHEN 'cents' THEN RETURN text_value~'^(0|[1-9][0-9]{0,18})$' AND text_value::numeric<=9223372036854775807;
 WHEN 'signed' THEN RETURN text_value~'^(0|-?[1-9][0-9]{0,18})$' AND abs(text_value::numeric)<=9223372036854775807;
 WHEN 'date','instant' THEN
  IF rule='date' AND text_value!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   OR rule='instant' AND text_value!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]\.[0-9]{6}Z$'
  THEN RETURN false; END IF;
  stamp:=left(text_value,10)::date;
  RETURN stamp BETWEEN DATE '0001-01-01' AND DATE '9999-12-31' AND to_char(stamp,'YYYY-MM-DD')=left(text_value,10);
 ELSE RETURN false;
 END CASE;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR invalid_datetime_format OR datetime_field_overflow THEN RETURN false;
END $value$;

CREATE FUNCTION crest_private.validate_opening_balance_details(evidence jsonb)
RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $validate$
DECLARE item jsonb; detail jsonb; review jsonb; fee jsonb; kind text; field text; rule text;
 keys text[]; pair text[]; amount numeric; fees numeric; refs text[]; item_ids text[]:='{}';
 kinds text[]:=ARRAY['wallet','cash','checks','transfer_transit','owner_custody','tax_liability','debt','due_owner','equipment_cost','accumulated_depreciation','prepaid','other_asset','other_liability'];
 reviewed text[]:='{}'; warnings jsonb:='[]'; unresolved jsonb:='[]'; totals jsonb;
 outer_keys text[]:=ARRAY['schemaVersion','profile','cutoverOn','cutoverAt','currency','state','reason','items','reviews','totals','warnings','unresolvedKinds','posted','postingAuthorized','fullSourceClosureVerified','completeOpening'];
BEGIN
 IF (jsonb_typeof(evidence)='object' AND evidence?&outer_keys AND evidence-outer_keys='{}'
  AND evidence->'schemaVersion'='1' AND evidence->>'profile'='crest.opening-balance-details-candidate.v1'
  AND evidence->>'currency'='USD' AND evidence->>'state'='evidence_prepared'
  AND evidence->'posted'='false' AND evidence->'postingAuthorized'='false'
  AND evidence->'fullSourceClosureVerified'='false' AND evidence->'completeOpening'='false'
  AND crest_private.opening_balance_detail_value(evidence->'cutoverOn','date')
  AND crest_private.opening_balance_detail_value(evidence->'cutoverAt','instant')
  AND crest_private.opening_balance_detail_value(evidence->'reason','note')
  AND jsonb_typeof(evidence->'items')='array' AND jsonb_typeof(evidence->'reviews')='array'
  AND octet_length(evidence::text)<=4194304) IS NOT TRUE THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
 END IF;
 IF jsonb_array_length(evidence->'items')>1000 OR jsonb_array_length(evidence->'reviews')<>13 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(evidence->'items') LOOP
  kind:=item->>'kind'; detail:=item->'detail';
  keys:=ARRAY['itemId','kind','sourceNamespace','externalId','accountId','accountVersion','amountCents','evidence','detail'];
  IF (jsonb_typeof(item)='object' AND item?&keys AND item-keys='{}' AND kind=ANY(kinds)
   AND crest_private.opening_balance_detail_value(item->'itemId','uuid') AND NOT(item->>'itemId'=ANY(item_ids))
   AND jsonb_typeof(item->'sourceNamespace')='string' AND item->>'sourceNamespace'~'^[a-z][a-z0-9_.-]{0,99}$'
   AND crest_private.opening_balance_detail_value(item->'externalId','label')
   AND crest_private.opening_balance_detail_value(item->'accountId','uuid')
   AND crest_private.opening_balance_detail_value(item->'accountVersion','version')
   AND crest_private.opening_balance_detail_value(item->'amountCents',CASE WHEN kind='wallet' THEN 'signed' ELSE 'cents' END)
   AND crest_private.opening_balance_detail_value(item->'evidence','document') AND jsonb_typeof(detail)='object') IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
  END IF;
  item_ids:=array_append(item_ids,item->>'itemId'); amount:=(item->>'amountCents')::numeric;
  IF amount=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
  keys:=CASE kind
   WHEN 'wallet' THEN ARRAY['channelId:uuid','channelVersion:version','scope:dedicated_business']
   WHEN 'cash' THEN ARRAY['location:label','countedAt:instant']
   WHEN 'checks' THEN ARRAY['payer:label','checkReference:label','receivedAt:instant','datedOn:date']
   WHEN 'transfer_transit' THEN ARRAY['originAccountId:uuid','destinationAccountId:uuid','departedAt:instant','transferReference:label','originalCents:cents','creditedBeforeCutoverCents:cents','returnedBeforeCutoverCents:cents','feesBeforeCutover:fees']
   WHEN 'owner_custody' THEN ARRAY['ownerId:uuid','channelId:uuid','channelVersion:version','scope:business_only','basisEvidence:document']
   WHEN 'tax_liability' THEN ARRAY['profileId:nullable_uuid','profileVersion:nullable_version','jurisdiction:label','periodFrom:date','periodThrough:date','classificationEvidence:nullable_document']
   WHEN 'debt' THEN ARRAY['lender:label','agreementReference:label','principalEvidence:document']
   WHEN 'due_owner' THEN ARRAY['ownerId:uuid','obligationReference:label','basisEvidence:document']
   WHEN 'equipment_cost' THEN ARRAY['assetId:uuid','description:label','acquiredOn:date','historicalCostEvidence:document','classificationEvidence:nullable_document']
   WHEN 'accumulated_depreciation' THEN ARRAY['assetId:uuid','costItemId:uuid','calculationEvidence:document']
   WHEN 'prepaid' THEN ARRAY['purpose:note','paidOn:date','benefitFrom:date','benefitThrough:date','originalCents:cents','remainingBasisEvidence:document']
   ELSE ARRAY['description:note','basisEvidence:document'] END;
  IF (SELECT count(*) FROM jsonb_object_keys(detail))<>cardinality(keys) THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
  END IF;
  FOREACH field IN ARRAY keys LOOP
   pair:=string_to_array(field,':'); field:=pair[1]; rule:=pair[2];
   IF (detail?field AND CASE
    WHEN rule IN('dedicated_business','business_only') THEN detail->field=to_jsonb(rule)
    WHEN rule='fees' THEN jsonb_typeof(detail->field)='array'
    WHEN rule LIKE 'nullable_%' THEN detail->field='null' OR crest_private.opening_balance_detail_value(detail->field,substr(rule,10))
    ELSE crest_private.opening_balance_detail_value(detail->field,rule) END) IS NOT TRUE THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
   END IF;
  END LOOP;
  IF (CASE kind
   WHEN 'cash' THEN detail->>'countedAt'<=evidence->>'cutoverAt'
   WHEN 'checks' THEN detail->>'receivedAt'<evidence->>'cutoverAt'
   WHEN 'transfer_transit' THEN detail->>'departedAt'<evidence->>'cutoverAt' AND detail->>'originAccountId'<>detail->>'destinationAccountId'
   WHEN 'tax_liability' THEN detail->>'periodFrom'<=detail->>'periodThrough' AND detail->>'periodFrom'<=evidence->>'cutoverOn' AND (detail->'profileId'='null')=(detail->'profileVersion'='null')
   WHEN 'equipment_cost' THEN detail->>'acquiredOn'<evidence->>'cutoverOn'
   WHEN 'prepaid' THEN detail->>'paidOn'<evidence->>'cutoverOn' AND detail->>'benefitFrom'<=detail->>'benefitThrough' AND (detail->>'originalCents')::numeric>=amount
   ELSE true END) IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
  END IF;
  IF kind='transfer_transit' THEN
   fees:=0; refs:='{}';
   IF jsonb_array_length(detail->'feesBeforeCutover')>100 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
   FOR fee IN SELECT value FROM jsonb_array_elements(detail->'feesBeforeCutover') LOOP
    keys:=ARRAY['reference','occurredAt','amountCents','evidence'];
    IF (jsonb_typeof(fee)='object' AND fee?&keys AND fee-keys='{}'
     AND crest_private.opening_balance_detail_value(fee->'reference','label') AND NOT(fee->>'reference'=ANY(refs))
     AND crest_private.opening_balance_detail_value(fee->'occurredAt','instant')
     AND fee->>'occurredAt'>=detail->>'departedAt' AND fee->>'occurredAt'<evidence->>'cutoverAt'
     AND crest_private.opening_balance_detail_value(fee->'amountCents','version')
     AND crest_private.opening_balance_detail_value(fee->'evidence','document')) IS NOT TRUE THEN
     RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
    END IF;
    fees:=fees+(fee->>'amountCents')::numeric; refs:=array_append(refs,fee->>'reference');
   END LOOP;
   IF (detail->>'originalCents')::numeric=0 OR (detail->>'originalCents')::numeric-(detail->>'creditedBeforeCutoverCents')::numeric-(detail->>'returnedBeforeCutoverCents')::numeric-fees<>amount THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
   END IF;
  END IF;
  rule:=CASE WHEN kind='wallet' AND amount<0 THEN 'negative_wallet'
   WHEN kind='checks' AND detail->>'datedOn'>evidence->>'cutoverOn' THEN 'postdated_check'
   WHEN kind='tax_liability' AND (detail->'profileId'='null' OR detail->'classificationEvidence'='null') THEN 'tax_classification_unresolved'
   WHEN kind='equipment_cost' AND detail->'classificationEvidence'='null' THEN 'asset_classification_unresolved'
   WHEN kind='prepaid' AND detail->>'benefitThrough'<evidence->>'cutoverOn' THEN 'expired_prepaid' END;
  IF rule IS NOT NULL THEN warnings:=warnings||jsonb_build_array(jsonb_build_object('itemId',item->>'itemId','code',rule)); END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i
   GROUP BY i->>'sourceNamespace',i->>'externalId' HAVING count(*)>1 AND NOT(count(*)=2
    AND count(*) FILTER(WHERE i->>'kind'='equipment_cost')=1 AND count(*) FILTER(WHERE i->>'kind'='accumulated_depreciation')=1))
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind' IN('equipment_cost','accumulated_depreciation') GROUP BY i->>'kind',i->'detail'->>'assetId' HAVING count(*)>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'='wallet' GROUP BY i->>'accountId' HAVING count(*)>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'='wallet' GROUP BY i->'detail'->>'channelId' HAVING count(*)>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'='owner_custody' GROUP BY i->'detail'->>'ownerId',i->'detail'->>'channelId' HAVING count(*)>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') dep WHERE dep->>'kind'='accumulated_depreciation'
   AND NOT EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') cost WHERE cost->>'kind'='equipment_cost'
    AND cost->>'itemId'=dep->'detail'->>'costItemId' AND cost->'detail'->>'assetId'=dep->'detail'->>'assetId'
    AND cost->>'sourceNamespace'=dep->>'sourceNamespace' AND cost->>'externalId'=dep->>'externalId'
    AND cost->>'accountId'<>dep->>'accountId' AND (cost->>'amountCents')::numeric>=(dep->>'amountCents')::numeric)) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
 END IF;
 FOR review IN SELECT value FROM jsonb_array_elements(evidence->'reviews') LOOP
  kind:=review->>'kind'; keys:=ARRAY['kind','state','evidence','note'];
  IF (jsonb_typeof(review)='object' AND review?&keys AND review-keys='{}' AND kind=ANY(kinds) AND NOT(kind=ANY(reviewed))
   AND crest_private.opening_balance_detail_value(review->'note','note') AND review->>'state' IN('unknown','verified_zero','not_applicable','source_recorded')
   AND CASE WHEN review->>'state'='unknown' THEN review->'evidence'='null'
    ELSE crest_private.opening_balance_detail_value(review->'evidence','document')
     AND (review->>'state'='source_recorded')=EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'=kind) END) IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
  END IF;
  reviewed:=array_append(reviewed,kind);
  IF review->>'state'='unknown' THEN unresolved:=unresolved||jsonb_build_array(kind); END IF;
 END LOOP;
 SELECT jsonb_object_agg(k,jsonb_build_object('amountCents',t.amount::text,'itemCount',t.count)) INTO totals
 FROM unnest(kinds) k CROSS JOIN LATERAL (SELECT coalesce(sum((i->>'amountCents')::numeric),0) amount,count(*) count FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'=k) t;
 IF EXISTS(SELECT FROM jsonb_each(totals) t WHERE abs((t.value->>'amountCents')::numeric)>9223372036854775807)
  OR evidence->'totals' IS DISTINCT FROM totals OR evidence->'warnings' IS DISTINCT FROM warnings OR evidence->'unresolvedKinds' IS DISTINCT FROM unresolved THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
 END IF;
END $validate$;

CREATE FUNCTION crest_private.check_opening_balance_details_validation()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $trigger$
BEGIN PERFORM crest_private.validate_opening_balance_details(NEW.evidence); RETURN NEW; END $trigger$;
CREATE TRIGGER opening_balance_details_validated BEFORE INSERT ON crest.opening_balance_details_schedule_revisions
 FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_balance_details_validation();
RESET ROLE;
REVOKE ALL ON FUNCTION crest_private.opening_balance_detail_value(jsonb,text),
 crest_private.validate_opening_balance_details(jsonb),crest_private.check_opening_balance_details_validation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_balance_detail_value(jsonb,text),
 crest_private.validate_opening_balance_details(jsonb),crest_private.check_opening_balance_details_validation()
 TO crest_finance_integrity_owner,crest_finance_account_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270221180000_opening_balance_details_validation.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270222180000_opening_balance_details_context.sql
-- HELD authoritative reference resolution. Invoke under the save command's
-- finance/session/recovery fences before granting application writers.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(business_id,actor_id) ON crest.memberships TO crest_finance_integrity_owner;
CREATE POLICY opening_balance_details_member_integrity ON crest.memberships
 FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT EXECUTE ON FUNCTION crest_private.opening_worksheet_note(jsonb),
 crest_private.opening_worksheet_document(jsonb) TO crest_finance_integrity_owner;

CREATE FUNCTION crest_private.resolve_opening_balance_details(business uuid,worksheet uuid,evidence jsonb)
RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $resolve$
DECLARE parent crest.opening_worksheet_revisions; item jsonb; detail jsonb;
 account crest.accounts; version crest.account_versions; channel crest.money_channel_versions;
 profile crest.tax_profiles; expected_type text; expected_side text; expected_control text; reference text;
BEGIN
 PERFORM crest_private.validate_opening_balance_details(evidence);
 SELECT * INTO parent FROM crest.opening_worksheet_revisions w WHERE w.business_id=business AND w.id=worksheet;
 IF parent.id IS NULL OR parent.revision IS DISTINCT FROM (SELECT max(w.revision) FROM crest.opening_worksheet_revisions w WHERE w.business_id=business)
  OR evidence->>'cutoverOn' IS DISTINCT FROM to_char(parent.cutover_on,'YYYY-MM-DD')
  OR evidence->>'cutoverAt' IS DISTINCT FROM to_char(parent.cutover_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_BOUNDARY_REQUIRED';
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(evidence->'items') LOOP
  detail:=item->'detail';
  SELECT r.account_type,r.normal_side,r.control_kind INTO STRICT expected_type,expected_side,expected_control
   FROM (VALUES('wallet','asset','debit','wallet'),('cash','asset','debit','cash'),
    ('checks','asset','debit','checks'),('transfer_transit','asset','debit','transfer_transit'),
    ('owner_custody','asset','debit','owner_custody'),('tax_liability','liability','credit','tax_payable'),
    ('debt','liability','credit','debt'),('due_owner','liability','credit','due_owner'),
    ('equipment_cost','asset','debit','fixed_asset'),('accumulated_depreciation','asset','credit','accumulated_depreciation'),
    ('prepaid','asset','debit','prepaid'),('other_asset','asset','debit',NULL),('other_liability','liability','credit',NULL))
   r(kind,account_type,normal_side,control_kind) WHERE r.kind=item->>'kind';
  SELECT * INTO account FROM crest.accounts a WHERE a.business_id=business AND a.id=(item->>'accountId')::uuid;
  SELECT * INTO version FROM crest.account_versions v WHERE v.business_id=business AND v.account_id=account.id ORDER BY v.version DESC LIMIT 1;
  IF account.id IS NULL OR version.version::text IS DISTINCT FROM item->>'accountVersion' OR NOT version.active
   OR account.currency<>'USD' OR account.account_type<>expected_type OR account.normal_side<>expected_side
   OR account.control_kind IS DISTINCT FROM expected_control THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_ACCOUNT_REQUIRED';
  END IF;
  IF item->>'kind' IN('wallet','owner_custody') THEN
   SELECT * INTO channel FROM crest.money_channel_versions c WHERE c.business_id=business
    AND c.channel_id=(detail->>'channelId')::uuid AND c.effective_from<=parent.cutover_on
    ORDER BY c.effective_from DESC LIMIT 1;
   IF channel.id IS NULL OR NOT channel.active OR channel.version::text IS DISTINCT FROM detail->>'channelVersion'
    OR channel.account_id<>account.id OR NOT crest_private.money_channel_account_matches(channel.kind,channel.ownership_scope,account)
    OR (item->>'kind'='wallet' AND (channel.kind<>'wallet' OR channel.ownership_scope<>'dedicated_business'))
    OR (item->>'kind'='owner_custody' AND (channel.ownership_scope<>'mixed_personal' OR channel.owner_actor_id::text IS DISTINCT FROM detail->>'ownerId')) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_CHANNEL_REQUIRED';
   END IF;
  END IF;
  -- A retained owner's obligation/custody does not disappear when login access
  -- is revoked. Membership proves business identity, not current permission.
  IF item->>'kind' IN('owner_custody','due_owner') AND NOT EXISTS(SELECT FROM crest.memberships m
   WHERE m.business_id=business AND m.actor_id=(detail->>'ownerId')::uuid) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_OWNER_REQUIRED';
  END IF;
  IF item->>'kind'='tax_liability' AND detail->'profileId'<>'null' THEN
   SELECT * INTO profile FROM crest.tax_profiles p WHERE p.business_id=business AND p.id=(detail->>'profileId')::uuid;
   IF profile.id IS NULL OR profile.version::text IS DISTINCT FROM detail->>'profileVersion'
    OR profile.jurisdiction IS DISTINCT FROM detail->>'jurisdiction' OR profile.effective_from>parent.cutover_on
    OR profile.id IS DISTINCT FROM (SELECT p.id FROM crest.tax_profiles p WHERE p.business_id=business
     AND p.jurisdiction=profile.jurisdiction AND p.scope_key=profile.scope_key AND p.effective_from<=parent.cutover_on
     ORDER BY p.effective_from DESC LIMIT 1) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_TAX_PROFILE_REQUIRED';
   END IF;
  END IF;
  IF item->>'kind'='transfer_transit' THEN
   FOREACH reference IN ARRAY ARRAY['originAccountId','destinationAccountId'] LOOP
    IF NOT EXISTS(SELECT FROM crest.accounts a JOIN LATERAL(SELECT v.active FROM crest.account_versions v
      WHERE v.business_id=a.business_id AND v.account_id=a.id ORDER BY v.version DESC LIMIT 1) v ON v.active
     WHERE a.business_id=business AND a.id=(detail->>reference)::uuid AND a.currency='USD') THEN
     RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_TRANSFER_ACCOUNT_REQUIRED';
    END IF;
   END LOOP;
  END IF;
 END LOOP;
END $resolve$;

CREATE FUNCTION crest_private.check_opening_balance_details_context()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
BEGIN PERFORM crest_private.resolve_opening_balance_details(NEW.business_id,NEW.worksheet_revision_id,NEW.evidence); RETURN NEW; END $context$;
CREATE TRIGGER opening_balance_details_context BEFORE INSERT ON crest.opening_balance_details_schedule_revisions
 FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_balance_details_context();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.check_opening_balance_details_context() OWNER TO crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb),
 crest_private.check_opening_balance_details_context() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb)
 TO crest_finance_integrity_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270222180000_opening_balance_details_context.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270223180000_opening_balance_details_commands.sql
-- HELD nonposting command workspace. Apply only after storage, integrity,
-- per-kind validation and authoritative context parts. No source adoption.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.read_fictional_opening_balance_details_context(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
DECLARE parent crest.opening_worksheet_revisions; accounts jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF worksheet IS NULL OR worksheet<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO parent FROM crest.opening_worksheet_revisions w WHERE w.business_id=business ORDER BY w.revision DESC LIMIT 1;
 IF parent.revision IS DISTINCT FROM worksheet THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('schemaVersion',1,'id',a.id,'currency',a.currency,
  'version',a.account_version::text,'name',a.name,'active',a.active,'code',a.code,'accountType',a.account_type,
  'normalSide',a.normal_side,'controlKind',a.control_kind,'reportRole',a.report_role) ORDER BY a.code,a.id),'[]') INTO accounts
 FROM(SELECT a.*,v.version account_version,v.name,v.active FROM crest.accounts a JOIN LATERAL(
   SELECT v.version,v.name,v.active FROM crest.account_versions v WHERE v.business_id=a.business_id AND v.account_id=a.id ORDER BY v.version DESC LIMIT 1
  ) v ON true WHERE a.business_id=business ORDER BY a.code,a.id LIMIT 2049) a;
 IF jsonb_array_length(accounts)>2048 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_ACCOUNT_LIMIT'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'worksheetRevisionId',parent.id,'worksheetRevision',parent.revision::text,
  'cutoverOn',to_char(parent.cutover_on,'YYYY-MM-DD'),'cutoverAt',to_char(parent.cutover_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'accounts',accounts);
END $context$;
DO $policies$
DECLARE relation_name text;
BEGIN
 FOREACH relation_name IN ARRAY ARRAY['opening_balance_details_origins','opening_balance_details_items',
  'opening_balance_details_schedule_revisions','opening_balance_details_item_revisions'] LOOP
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation_name);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',relation_name||'_read',relation_name);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND recorded_by=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid)',relation_name||'_append',relation_name);
 END LOOP;
END $policies$;
CREATE POLICY opening_balance_details_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire'));
CREATE POLICY opening_balance_details_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire')
  AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_balance_details_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire') AND state='pending')
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire') AND state='committed');
CREATE POLICY opening_balance_details_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND entity_kind='opening_balance_details_schedule_revisions' AND action='review' AND reason IS NOT NULL
  AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_balance_details_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND entity_kind='operations' AND entity_version=1 AND action='retire' AND reason IS NOT NULL
  AND origin='manual' AND import_row_id IS NULL
  AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id
   AND o.id=audit_events.entity_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id
   AND o.command_type='finance.opening_balance_details.retire' AND o.state='pending'));

CREATE FUNCTION crest_commands.save_fictional_opening_balance_details_schedule(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,worksheet_revision bigint,expected_revision bigint,evidence_body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE parent crest.opening_worksheet_revisions; previous crest.opening_balance_details_schedule_revisions;
 stored crest.opening_balance_details_schedule_revisions; existing crest_private.operations; operation_row uuid;
 receipt jsonb; digest text; item jsonb; item_detail jsonb; resolved_origin_id uuid; item_sequence integer:=0;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR worksheet_revision IS NULL OR worksheet_revision<1 OR expected_revision IS NULL
  OR expected_revision NOT BETWEEN 0 AND 9223372036854775806 OR jsonb_typeof(evidence_body) IS DISTINCT FROM 'object'
  OR octet_length(evidence_body::text)>4194304 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
 PERFORM crest_private.validate_opening_balance_details(evidence_body);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening_balance_details.save',1,business,actor,epoch,
  worksheet_revision::text,expected_revision::text,evidence_body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening_balance_details.save',1,epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO operation_row;
 IF operation_row IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor
   AND o.command_type IN('finance.opening_balance_details.save','finance.opening_balance_details.retire') AND o.state='committed';
  IF existing.command_type='finance.opening_balance_details.retire' THEN
   PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
   RETURN CASE WHEN existing.result->>'originalEpoch'=epoch::text THEN jsonb_build_object('state','retired') ELSE jsonb_build_object('state','conflict','reason','operation') END;
  END IF;
  IF NOT FOUND OR (existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM (epoch,digest) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO parent FROM crest.opening_worksheet_revisions w WHERE w.business_id=business ORDER BY w.revision DESC LIMIT 1;
 IF parent.revision IS DISTINCT FROM worksheet_revision THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT * INTO previous FROM crest.opening_balance_details_schedule_revisions p WHERE p.business_id=business AND p.worksheet_revision_id=parent.id ORDER BY p.revision DESC LIMIT 1;
 IF coalesce(previous.revision,0)<>expected_revision THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_BALANCE_DETAILS_REVISION_CONFLICT'; END IF;
 PERFORM crest_private.resolve_opening_balance_details(business,parent.id,evidence_body);
 FOR item IN SELECT value FROM jsonb_array_elements(evidence_body->'items') LOOP
  item_detail:=item->'detail';
  INSERT INTO crest.opening_balance_details_origins(id,business_id,source_namespace,external_id,operation_id,recorded_by)
   VALUES(gen_random_uuid(),business,item->>'sourceNamespace',item->>'externalId',operation,actor)
   ON CONFLICT(business_id,source_namespace,external_id) DO NOTHING;
  SELECT o.id INTO STRICT resolved_origin_id FROM crest.opening_balance_details_origins o WHERE o.business_id=business AND o.source_namespace=item->>'sourceNamespace' AND o.external_id=item->>'externalId';
  INSERT INTO crest.opening_balance_details_items(id,business_id,origin_id,source_kind,asset_id,owner_id,channel_id,cost_item_id,operation_id,recorded_by)
   VALUES((item->>'itemId')::uuid,business,resolved_origin_id,item->>'kind',(item_detail->>'assetId')::uuid,(item_detail->>'ownerId')::uuid,
    (item_detail->>'channelId')::uuid,(item_detail->>'costItemId')::uuid,operation,actor) ON CONFLICT(business_id,id) DO NOTHING;
  IF NOT EXISTS(SELECT FROM crest.opening_balance_details_items i WHERE i.business_id=business AND i.id=(item->>'itemId')::uuid
   AND (i.origin_id,i.source_kind,i.asset_id,i.owner_id,i.channel_id,i.cost_item_id) IS NOT DISTINCT FROM
    (resolved_origin_id,item->>'kind',(item_detail->>'assetId')::uuid,(item_detail->>'ownerId')::uuid,(item_detail->>'channelId')::uuid,(item_detail->>'costItemId')::uuid)) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_ITEM_IDENTITY_CONFLICT'; END IF;
 END LOOP;
 INSERT INTO crest.opening_balance_details_schedule_revisions(business_id,worksheet_revision_id,revision,operation_id,audit_event_id,recorded_by,evidence,evidence_sha256)
 VALUES(business,parent.id,expected_revision+1,operation,gen_random_uuid(),actor,evidence_body,encode(sha256(convert_to(evidence_body::text,'UTF8')),'hex')) RETURNING * INTO stored;
 FOR item IN SELECT value FROM jsonb_array_elements(evidence_body->'items') LOOP
  item_sequence:=item_sequence+1;
  SELECT i.origin_id INTO STRICT resolved_origin_id FROM crest.opening_balance_details_items i WHERE i.business_id=business AND i.id=(item->>'itemId')::uuid;
  INSERT INTO crest.opening_balance_details_item_revisions(business_id,schedule_revision_id,item_id,origin_id,source_kind,sequence,account_id,account_version,amount_cents,evidence,detail,operation_id,recorded_by)
   VALUES(business,stored.id,(item->>'itemId')::uuid,resolved_origin_id,item->>'kind',item_sequence,(item->>'accountId')::uuid,(item->>'accountVersion')::bigint,
    (item->>'amountCents')::bigint,item->'evidence',item->'detail',operation,actor);
 END LOOP;
 receipt:=crest_private.opening_balance_details_receipt(stored);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(stored.audit_event_id,business,operation,actor,actor,'opening_balance_details_schedule_revisions',stored.id,stored.revision,
  'review',evidence_body->>'reason',jsonb_build_object('schemaVersion',1,'before',CASE WHEN previous.id IS NOT NULL THEN crest_private.opening_balance_details_receipt(previous) END,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;

CREATE FUNCTION crest_commands.lookup_fictional_opening_balance_details_save(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE existing crest_private.operations;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR original_epoch IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_EVIDENCE_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT * INTO existing FROM crest_private.operations o
  WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor
   AND o.command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire') AND o.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF existing.command_type='finance.opening_balance_details.retire' THEN
  RETURN CASE WHEN existing.result->>'originalEpoch'=original_epoch::text THEN jsonb_build_object('state','retired')
   ELSE jsonb_build_object('state','conflict','reason','operation') END;
 END IF;
 IF existing.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 RETURN jsonb_build_object('state','committed','receipt',existing.result);
END $lookup$;

CREATE FUNCTION crest_commands.retire_fictional_opening_balance_details_save(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid; event_id uuid:=gen_random_uuid(); decision jsonb; digest text; existing_result jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR NOT crest_private.opening_worksheet_note(to_jsonb(reason))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_EVIDENCE_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
  set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,
  'operationId',operation,'originalEpoch',original_epoch,'auditEventId',event_id,'reviewEpoch',review_epoch);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening_balance_details.retire',actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening_balance_details.retire',1,review_epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  existing_result:=crest_commands.lookup_fictional_opening_balance_details_save($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11);
  IF existing_result->>'state' IN ('absent','review_required') THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  RETURN existing_result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=decision
  WHERE o.business_id=business AND o.operation_id=operation;
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired');
END $retire$;

CREATE FUNCTION crest_commands.read_fictional_opening_balance_details_schedule(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE parent_id uuid; saved crest.opening_balance_details_schedule_revisions;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT id INTO parent_id FROM crest.opening_worksheet_revisions w WHERE w.business_id=business AND w.revision=worksheet;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT * INTO saved FROM crest.opening_balance_details_schedule_revisions r
  WHERE r.business_id=business AND r.worksheet_revision_id=parent_id ORDER BY r.revision DESC LIMIT 1;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'worksheetRevisionId',parent_id,
  'schedule',CASE WHEN saved.id IS NOT NULL THEN crest_private.opening_balance_details_view(saved) END);
END $read$;

CREATE FUNCTION crest_commands.read_fictional_opening_balance_details_revision(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint,schedule_revision bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $revision$
DECLARE parent_id uuid; saved crest.opening_balance_details_schedule_revisions;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF worksheet IS NULL OR worksheet<1 OR schedule_revision IS NULL OR schedule_revision<1 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT w.id INTO parent_id FROM crest.opening_worksheet_revisions w WHERE w.business_id=business AND w.revision=worksheet;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT * INTO saved FROM crest.opening_balance_details_schedule_revisions s WHERE s.business_id=business AND s.worksheet_revision_id=parent_id AND s.revision=schedule_revision;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVISION_CONFLICT'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN crest_private.opening_balance_details_view(saved);
END $revision$;

CREATE FUNCTION crest_commands.read_fictional_opening_balance_details_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint,before_revision bigint,page_size integer
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE parent_id uuid; rows jsonb; more boolean;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF worksheet IS NULL OR worksheet<1 OR before_revision IS NOT NULL AND before_revision<1
  OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT w.id INTO parent_id FROM crest.opening_worksheet_revisions w WHERE w.business_id=business AND w.revision=worksheet;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT coalesce(jsonb_agg(crest_private.opening_balance_details_receipt(r::crest.opening_balance_details_schedule_revisions) ORDER BY r.revision DESC),'[]') INTO rows
 FROM(SELECT s.* FROM crest.opening_balance_details_schedule_revisions s
  WHERE s.business_id=business AND s.worksheet_revision_id=parent_id AND (before_revision IS NULL OR s.revision<before_revision)
  ORDER BY s.revision DESC LIMIT page_size) r;
 SELECT count(*)>page_size INTO more FROM(SELECT s.revision FROM crest.opening_balance_details_schedule_revisions s
  WHERE s.business_id=business AND s.worksheet_revision_id=parent_id AND (before_revision IS NULL OR s.revision<before_revision)
  ORDER BY s.revision DESC LIMIT page_size+1) r;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'worksheetRevisionId',parent_id,'rows',rows,'hasMore',more);
END $history$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb) OWNER TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb) SECURITY DEFINER;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb) TO crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.read_fictional_opening_balance_details_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_balance_details_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_balance_details_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
ALTER FUNCTION crest_commands.read_fictional_opening_balance_details_revision(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_balance_details_revision(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_balance_details_revision(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint) TO crest_finance_preview;
ALTER FUNCTION crest_commands.save_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,jsonb) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,jsonb) TO crest_finance_preview;
ALTER FUNCTION crest_commands.lookup_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
ALTER FUNCTION crest_commands.retire_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
ALTER FUNCTION crest_commands.read_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
ALTER FUNCTION crest_commands.read_fictional_opening_balance_details_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,integer) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_balance_details_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_balance_details_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,integer) TO crest_finance_preview;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270223180000_opening_balance_details_commands.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270224180000_opening_balance_details_export.sql
-- HELD complete retained-source snapshot; not registered business export or backup.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.opening_balance_details_origins TO crest_opening_worksheet_export_owner;
CREATE POLICY opening_details_origins_export ON crest.opening_balance_details_origins FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid);
GRANT SELECT ON crest.opening_balance_details_items TO crest_opening_worksheet_export_owner;
CREATE POLICY opening_details_items_export ON crest.opening_balance_details_items FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid);
GRANT SELECT ON crest.opening_balance_details_schedule_revisions TO crest_opening_worksheet_export_owner;
CREATE POLICY opening_details_revisions_export ON crest.opening_balance_details_schedule_revisions FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid);
GRANT SELECT ON crest.opening_balance_details_item_revisions TO crest_opening_worksheet_export_owner;
CREATE POLICY opening_details_item_revisions_export ON crest.opening_balance_details_item_revisions FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid);
CREATE POLICY opening_balance_details_export_operations ON crest_private.operations FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire'));
CREATE POLICY opening_balance_details_export_audits ON crest_private.audit_events FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid
  AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id
   AND o.operation_id=audit_events.operation_id AND o.command_type IN('finance.opening_balance_details.save','finance.opening_balance_details.retire')));
GRANT EXECUTE ON FUNCTION crest_private.opening_balance_details_receipt(crest.opening_balance_details_schedule_revisions) TO crest_opening_worksheet_export_owner;
CREATE FUNCTION crest_commands.opening_balance_details_source_snapshot(requested_business uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
 SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $snapshot$
DECLARE origins jsonb; items jsonb; revisions jsonb; item_revisions jsonb; operations jsonb; audits jsonb; snapshot_result jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF requested_business IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_BUSINESS_REQUIRED'; END IF;
 PERFORM set_config('crest.opening_export_business_id',requested_business::text,true);
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'source_namespace',r.source_namespace::text,'external_id',r.external_id::text,'operation_id',r.operation_id::text,'recorded_by',r.recorded_by::text,'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY r.id),'[]') INTO origins
 FROM(SELECT * FROM crest.opening_balance_details_origins a WHERE business_id=requested_business ORDER BY a.id LIMIT 20001) r;
 IF jsonb_array_length(origins)>20000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'origin_id',r.origin_id::text,'source_kind',r.source_kind::text,'asset_id',r.asset_id::text,'owner_id',r.owner_id::text,'channel_id',r.channel_id::text,'cost_item_id',r.cost_item_id::text,'operation_id',r.operation_id::text,'recorded_by',r.recorded_by::text,'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY r.id),'[]') INTO items
 FROM(SELECT * FROM crest.opening_balance_details_items a WHERE business_id=requested_business ORDER BY a.id LIMIT 100001) r;
 IF jsonb_array_length(items)>100000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('row',jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'worksheet_revision_id',r.worksheet_revision_id::text,'revision',r.revision::text,'prior_revision',r.prior_revision::text,'operation_id',r.operation_id::text,'audit_event_id',r.audit_event_id::text,'recorded_by',r.recorded_by::text,'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'evidence',r.evidence::text,'evidence_sha256',r.evidence_sha256::text),'receipt',crest_private.opening_balance_details_receipt(r::crest.opening_balance_details_schedule_revisions)) ORDER BY r.worksheet_revision_id,r.revision),'[]') INTO revisions
 FROM(SELECT * FROM crest.opening_balance_details_schedule_revisions a WHERE business_id=requested_business ORDER BY a.worksheet_revision_id,a.revision LIMIT 101) r;
 IF jsonb_array_length(revisions)>100 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'schedule_revision_id',r.schedule_revision_id::text,'item_id',r.item_id::text,'origin_id',r.origin_id::text,'source_kind',r.source_kind::text,'sequence',r.sequence::text,'account_id',r.account_id::text,'account_version',r.account_version::text,'amount_cents',r.amount_cents::text,'evidence',r.evidence::text,'detail',r.detail::text,'operation_id',r.operation_id::text,'recorded_by',r.recorded_by::text,'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY r.id),'[]') INTO item_revisions
 FROM(SELECT * FROM crest.opening_balance_details_item_revisions a WHERE business_id=requested_business ORDER BY a.id LIMIT 100001) r;
 IF jsonb_array_length(item_revisions)>100000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'operation_id',r.operation_id::text,'actor_id',r.actor_id::text,'command_type',r.command_type::text,'schema_version',r.schema_version::text,'recovery_epoch',r.recovery_epoch::text,'payload_hash',r.payload_hash::text,'state',r.state::text,'result_schema_version',r.result_schema_version::text,'result',r.result::text,'committed_at',to_char(r.committed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'created_at',to_char(r.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'created_by',r.created_by::text,'origin',r.origin::text,'import_row_id',r.import_row_id::text) ORDER BY r.operation_id),'[]') INTO operations
 FROM(SELECT * FROM crest_private.operations a WHERE business_id=requested_business AND command_type IN('finance.opening_balance_details.save','finance.opening_balance_details.retire') ORDER BY a.operation_id LIMIT 1001) r;
 IF jsonb_array_length(operations)>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'operation_id',r.operation_id::text,'actor_id',r.actor_id::text,'entity_kind',r.entity_kind::text,'entity_id',r.entity_id::text,'entity_version',r.entity_version::text,'action',r.action::text,'reason',r.reason::text,'effective_at',to_char(r.effective_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'delta',r.delta::text,'created_at',to_char(r.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'created_by',r.created_by::text,'origin',r.origin::text,'import_row_id',r.import_row_id::text,'database_principal',r.database_principal::text,'payload',r.payload::text,'hash_input',r.hash_input::text,'event_hash',r.event_hash::text) ORDER BY r.operation_id),'[]') INTO audits
 FROM(SELECT * FROM crest_private.audit_events a WHERE business_id=requested_business AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=a.business_id AND o.operation_id=a.operation_id AND o.command_type IN('finance.opening_balance_details.save','finance.opening_balance_details.retire')) ORDER BY a.operation_id LIMIT 1001) r;
 IF jsonb_array_length(audits)>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 snapshot_result:=jsonb_build_object('schemaVersion',1,'profile','crest.opening-balance-details-source-candidate.v1','catalogRegistered',false,
  'businessId',requested_business,'origins',origins,'items',items,'revisions',revisions,'itemRevisions',item_revisions,'operations',operations,'audits',audits,'completeBusinessExport',false);
 IF octet_length(snapshot_result::text)>33554432 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 RETURN snapshot_result;
END $snapshot$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_opening_worksheet_export_owner;
ALTER FUNCTION crest_commands.opening_balance_details_source_snapshot(uuid) OWNER TO crest_opening_worksheet_export_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_opening_worksheet_export_owner;
REVOKE ALL ON FUNCTION crest_commands.opening_balance_details_source_snapshot(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.opening_balance_details_source_snapshot(uuid) TO crest_export;

RESET ROLE;
-- END REVIEWED planning/proposals/20270224180000_opening_balance_details_export.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270225180000_opening_balance_details_recovery_read.sql
-- HELD read visibility for the existing closed backup reader. No login,
-- membership, write, sequence or routine execution privilege is added.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.opening_balance_details_origins,crest.opening_balance_details_items,
 crest.opening_balance_details_schedule_revisions,crest.opening_balance_details_item_revisions TO crest_backup_reader;
RESET ROLE;

RESET ROLE;
-- END REVIEWED planning/proposals/20270225180000_opening_balance_details_recovery_read.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270226180000_opening_balance_details_workspace_source.sql
-- HELD143 complete owner source reader for retained opening balances.
-- Legacy v1-v4 readers and their exact projections remain unchanged.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v5()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v4()
 UNION ALL SELECT * FROM (VALUES
 ('crest.opening_balance_details_origins',ARRAY['id','business_id','source_namespace','external_id','operation_id','recorded_by','recorded_at'],'business_id'),
 ('crest.opening_balance_details_items',ARRAY['id','business_id','origin_id','source_kind','asset_id','owner_id','channel_id','cost_item_id','operation_id','recorded_by','recorded_at'],'business_id'),
 ('crest.opening_balance_details_schedule_revisions',ARRAY['id','business_id','worksheet_revision_id','revision','prior_revision','operation_id','audit_event_id','recorded_by','recorded_at','evidence','evidence_sha256'],'business_id'),
 ('crest.opening_balance_details_item_revisions',ARRAY['id','business_id','schedule_revision_id','item_id','origin_id','source_kind','sequence','account_id','account_version','amount_cents','evidence','detail','operation_id','recorded_by','recorded_at'],'business_id')) AS added(source_name,fields,business_column);
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v5() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v5() TO crest_business_source_owner;
DO $grant$
DECLARE d record; source_oid oid; projection text;
BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v5() WHERE source_name IN('crest.opening_balance_details_origins','crest.opening_balance_details_items','crest.opening_balance_details_schedule_revisions','crest.opening_balance_details_item_revisions') LOOP
  source_oid:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r'
   AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
   OR NOT EXISTS(SELECT FROM pg_index i WHERE i.indrelid=source_oid AND i.indisprimary
    AND NOT EXISTS(SELECT FROM unnest(i.indkey) k JOIN pg_attribute a ON a.attrelid=source_oid AND a.attnum=k WHERE NOT a.attname=ANY(d.fields)))
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_SOURCE_SCHEMA_REQUIRED'; END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,source_oid::regclass);
  EXECUTE format('CREATE POLICY current_business_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(%I=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',source_oid::regclass,d.business_column);
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v5(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v5() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/2',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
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
ALTER FUNCTION crest_commands.business_source_page_v5(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v5(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v5(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;


RESET ROLE;
-- END REVIEWED planning/proposals/20270226180000_opening_balance_details_workspace_source.sql

RESET ROLE;
-- BEGIN REVIEWED planning/proposals/20270227180000_opening_balance_details_workspace_jobs.sql
-- HELD143 export delivery. Old request writers and receipts retained.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_jobs DROP CONSTRAINT export_jobs_profile_schema_check;
ALTER TABLE crest_private.export_jobs ADD CONSTRAINT export_jobs_profile_schema_check CHECK((profile='crest.business-source-journal-bundle.v1' AND source_schema_version=43) OR(profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143)));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_source_schema_version_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_request_text_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(octet_length(request_text) BETWEEN 1 AND (CASE WHEN source_schema_version IN(136,137,138,140,141,142,143) THEN 33554432 ELSE 1048576 END));
CREATE OR REPLACE FUNCTION crest_private.source_export_snapshot_plan(original text,j crest_private.export_jobs) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp AS $$
DECLARE maximum_bytes integer:=CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143) THEN 33554432 ELSE 1048576 END;r jsonb;p jsonb;f jsonb;names text[]:=ARRAY[]::text[];ids text[]:=ARRAY[]::text[];previous_name text;name text;n bigint:=0;position integer:=0;stamp timestamptz;plan_text text;
BEGIN
 IF original IS NULL OR octet_length(original) NOT BETWEEN 1 AND maximum_bytes OR NOT(original IS JSON OBJECT WITH UNIQUE KEYS) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 r:=original::jsonb;p:=r->'plan';plan_text:=(original::json->'plan')::text;
 IF NOT crest_private.export_json_object(r,ARRAY['plan','planSha256'])
 OR jsonb_typeof(r->'planSha256') IS DISTINCT FROM 'string' OR r->>'planSha256' IS DISTINCT FROM encode(sha256(convert_to(plan_text,'UTF8')),'hex')
 OR NOT crest_private.export_json_object(p,ARRAY['formatVersion','claim','generationId','observedAt','appReleaseId','sourceSchemaVersion','manifestSha256','parts','totalBytes','referenceClosureComplete','completePortableExport','completeBackup']||CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143) THEN ARRAY['originals'] ELSE ARRAY[]::text[] END)
 OR p->'formatVersion' IS DISTINCT FROM '1'::jsonb OR NOT crest_private.source_export_claim_matches(p->'claim',j) OR NOT crest_private.export_json_uuid(p->'generationId')
 OR p->'appReleaseId' IS DISTINCT FROM to_jsonb(j.app_release_id) OR p->'sourceSchemaVersion' IS DISTINCT FROM to_jsonb(j.source_schema_version)
 OR p->'referenceClosureComplete' IS DISTINCT FROM 'false'::jsonb OR p->'completePortableExport' IS DISTINCT FROM 'false'::jsonb OR p->'completeBackup' IS DISTINCT FROM 'false'::jsonb
 OR jsonb_typeof(p->'manifestSha256') IS DISTINCT FROM 'string' OR coalesce(p->>'manifestSha256','')!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(p->'observedAt') IS DISTINCT FROM 'string' OR coalesce(p->>'observedAt','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,6})?\+00:00$'
 OR jsonb_typeof(p->'parts') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'totalBytes') IS DISTINCT FROM 'number' OR coalesce(p->>'totalBytes','')!~'^[1-9][0-9]{0,7}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF jsonb_array_length(p->'parts') NOT BETWEEN 2 AND 1024 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 stamp:=(p->>'observedAt')::timestamptz;
 IF NOT isfinite(stamp) OR stamp>clock_timestamp() OR NOT EXISTS(SELECT 1 FROM crest_private.export_job_attempts a WHERE a.business_id=j.business_id AND a.export_job_id=j.id AND a.id=j.lease_id AND a.leased_at<=stamp) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(p->'parts') LOOP
  position:=position+1;
  IF NOT crest_private.export_json_object(f,ARRAY['partId','fileName','contentType','bytes','sha256']) OR NOT crest_private.export_json_uuid(f->'partId')
  OR jsonb_typeof(f->'fileName') IS DISTINCT FROM 'string' OR coalesce(f->>'fileName','')!~'^[a-z][a-z0-9_]{0,79}\.(csv|json|txt)$'
  OR jsonb_typeof(f->'bytes') IS DISTINCT FROM 'number' OR coalesce(f->>'bytes','')!~'^[1-9][0-9]{0,6}$' OR (f->>'bytes')::bigint>8388608
  OR jsonb_typeof(f->'sha256') IS DISTINCT FROM 'string' OR coalesce(f->>'sha256','')!~'^[a-f0-9]{64}$'
  OR f->'contentType' IS DISTINCT FROM to_jsonb(CASE WHEN right(f->>'fileName',4)='.csv' THEN 'text/csv; charset=utf-8' WHEN right(f->>'fileName',5)='.json' THEN 'application/json' ELSE 'text/plain; charset=utf-8' END)
  OR f->>'fileName'=ANY(names) OR f->>'partId'=ANY(ids) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  name:=f->>'fileName';
  IF position=jsonb_array_length(p->'parts') THEN
   IF name<>'source_manifest.json' OR f->'sha256' IS DISTINCT FROM p->'manifestSha256' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  ELSIF name='source_manifest.json' OR previous_name IS NOT NULL AND name COLLATE "C"<=previous_name COLLATE "C" THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';
  END IF;
  previous_name:=name;names:=array_append(names,name);ids:=array_append(ids,f->>'partId');n:=n+(f->>'bytes')::bigint;
 END LOOP;
 IF n<>(p->>'totalBytes')::bigint OR n>67108864 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF j.source_schema_version IN(136,137,138,140,141,142,143) AND crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_ORIGINAL_INDEX_REQUIRED';END IF;
 RETURN p;
 EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';
END $$;
CREATE OR REPLACE FUNCTION crest_private.source_export_receipt(business uuid,actor uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE o crest_private.operations;r jsonb;a record;expected_command jsonb;
BEGIN
 SELECT * INTO o FROM crest_private.operations WHERE business_id=business AND actor_id=actor AND operation_id=operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 r:=o.result;
 IF o.command_type NOT IN('export.request','export.claim','export.expire','export.stop','export.ready') OR o.schema_version<>1 OR o.state<>'committed' OR o.result_schema_version<>1 OR r IS NULL OR jsonb_typeof(r)<>'object' OR NOT(r?&ARRAY['schemaVersion','command','job','auditEventId']) OR r-ARRAY['schemaVersion','command','job','auditEventId']<>'{}'::jsonb OR r->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(r->'job') IS DISTINCT FROM 'object' OR r->'job'->>'business_id' IS DISTINCT FROM business::text OR r->'job'->>'operation_id' IS DISTINCT FROM operation::text THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 SELECT id,delta INTO a FROM crest_private.audit_events WHERE business_id=business AND operation_id=operation AND actor_id=actor AND id::text=r->>'auditEventId' AND entity_kind='export_jobs' AND entity_id::text=r->'job'->>'id' AND entity_version::text=r->'job'->>'version' AND action=split_part(o.command_type,'.',2) AND delta->'after'=r->'job';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 IF o.command_type='export.ready' THEN
  SELECT crest_private.source_export_ready_command(business,o.recovery_epoch,operation,(r->'job'->>'id')::uuid,c.expected_version::text,c.lease_id,c.generation_id,c.request_sha256) INTO expected_command FROM crest_private.export_job_completions c WHERE c.business_id=business AND c.export_job_id=(r->'job'->>'id')::uuid AND c.operation_id=operation AND c.actor_id=actor AND c.expected_version::text=a.delta->'before'->>'version' AND c.lease_id::text=a.delta->'before'->>'lease_id' AND a.delta->'before'->>'state'='Running' AND r->'job'->>'state'='Ready';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 ELSE
 expected_command:=crest_private.source_export_command(o.command_type,business,o.recovery_epoch,operation,(r->'job'->>'id')::uuid,a.delta->'before'->>'version',CASE WHEN o.command_type='export.claim' THEN (a.delta->'after'->>'lease_id')::uuid WHEN o.command_type='export.expire' THEN (a.delta->'before'->>'lease_id')::uuid ELSE NULL END,CASE WHEN o.command_type='export.request' THEN r->'job'->>'app_release_id' ELSE NULL END);
 END IF;
 IF o.command_type='export.request' AND r->'job'->>'profile'='crest.current-business-source-bundle.v1' AND r->'job'->'source_schema_version' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb) THEN
  expected_command:=jsonb_set(jsonb_set(expected_command,'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}',r->'job'->'source_schema_version');
 END IF;
 IF r->'command' IS DISTINCT FROM expected_command THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','operationId',operation,'recoveryEpoch',o.recovery_epoch,'receipt',r);
END $$;
CREATE OR REPLACE FUNCTION crest_private.source_export_request_reference_valid(v jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF v IS NULL OR jsonb_typeof(v)<>'object' OR jsonb_typeof(v->'reference') IS DISTINCT FROM 'object' THEN RETURN false;END IF;
 RETURN coalesce(v?&ARRAY['schemaVersion','businessId','commandType','reference'] AND v-ARRAY['schemaVersion','businessId','commandType','reference']='{}'::jsonb
 AND v->'schemaVersion'='1'::jsonb AND crest_private.original_operation_uuid(v->'businessId') AND v->>'commandType'='export.request'
 AND jsonb_typeof(v->'reference')='object'
 AND v->'reference'?&ARRAY['operationId','recoveryEpoch','exportJobId','appReleaseId','profile','sourceSchemaVersion']
 AND (v->'reference')-ARRAY['operationId','recoveryEpoch','exportJobId','appReleaseId','profile','sourceSchemaVersion']='{}'::jsonb
 AND crest_private.original_operation_uuid(v->'reference'->'operationId') AND crest_private.original_operation_uuid(v->'reference'->'recoveryEpoch') AND crest_private.original_operation_uuid(v->'reference'->'exportJobId')
 AND jsonb_typeof(v->'reference'->'appReleaseId')='string' AND v->'reference'->>'appReleaseId'~'^[a-f0-9]{40}$'
 AND ((v->'reference'->>'profile'='crest.business-source-journal-bundle.v1' AND v->'reference'->'sourceSchemaVersion'='43'::jsonb) OR (v->'reference'->>'profile'='crest.current-business-source-bundle.v1' AND v->'reference'->'sourceSchemaVersion' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb))),false);
END $$;
CREATE FUNCTION crest_commands.request_current_source_export_v9_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;digest text;claimed uuid;existing crest_private.operations;j crest_private.export_jobs;after_state jsonb;event uuid;receipt jsonb;result jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF requested_operation IS NULL OR requested_job IS NULL OR requested_release IS NULL OR requested_release!~'^[a-f0-9]{40}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_JOB_INPUT_REQUIRED';END IF;
 -- Actor/business/session-update precedes recovery and the original operation
 -- key. No lock spans provider, collection or object-store I/O.
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 context:=crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 PERFORM set_config('crest.business_id',context->>'businessId',true),set_config('crest.actor_id',context->>'actorId',true),set_config('crest.operation_id',requested_operation::text,true);
 -- Exactly the unchanged schema43 request writer's canonical payload hash.
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',143)::text,'UTF8')),'hex');
 BEGIN
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'export.request',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
   SELECT * INTO existing FROM crest_private.operations WHERE business_id=requested_business AND operation_id=requested_operation;
   PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
   IF existing.id IS NULL OR existing.actor_id IS DISTINCT FROM expected_actor OR existing.command_type IS DISTINCT FROM 'export.request' OR existing.recovery_epoch IS DISTINCT FROM expected_epoch OR existing.payload_hash IS DISTINCT FROM digest THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
   result:=crest_private.source_export_receipt(requested_business,expected_actor,requested_operation);
   PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
   RETURN jsonb_build_object('state','recorded','result',result);
  END IF;
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,143,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','143'::jsonb),'job',after_state,'auditEventId',event);
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
  result:=crest_private.source_export_receipt(requested_business,expected_actor,requested_operation);
  PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
  -- Keep the original verified scope through deferred audit checks at COMMIT.
  RETURN jsonb_build_object('state','created','result',result);
 EXCEPTION WHEN unique_violation THEN
  PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
  RETURN jsonb_build_object('state','conflict','reason','active_or_identity');
 END;
END $$;
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v9_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v9_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
ALTER FUNCTION crest_commands.request_current_source_export_v9_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) OWNER TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_source_export_original(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_job uuid,requested_generation uuid,requested_kind text,requested_attachment uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;original jsonb;original_index jsonb;matches jsonb;
BEGIN
 IF requested_attachment IS NULL OR requested_kind IS NULL OR requested_kind NOT IN('expense_receipt','supplier_document','condition_photo') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_ORIGINAL_FILE_REQUIRED';END IF;
 context:=crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF context->'header'->>'profile' IS DISTINCT FROM 'crest.current-business-source-bundle.v1'
 OR (context->'header'->>'sourceSchemaVersion')::integer NOT IN(136,137,138,140,141,142,143)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT request_text::jsonb->'plan'->'originals' INTO original_index FROM crest_private.export_job_snapshots WHERE business_id=requested_business AND export_job_id=requested_job AND generation_id=requested_generation;
 IF NOT FOUND OR original_index->>'profile' IS DISTINCT FROM 'crest.source-export-original-index.v1' OR jsonb_typeof(original_index->'files') IS DISTINCT FROM 'array'
 OR coalesce(original_index->>'inventorySha256','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT coalesce(jsonb_agg(value),'[]'::jsonb) INTO matches FROM jsonb_array_elements(original_index->'files') WHERE value->>'kind'=requested_kind AND value->>'attachmentId'=requested_attachment::text;
 IF jsonb_array_length(matches)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_OUTSIDE_SNAPSHOT';END IF;
 IF (context->'header'->>'sourceSchemaVersion')::integer IN(142,143) THEN
  original:=crest_private.current_source_export_original_v2(requested_business,requested_kind,requested_attachment);
 ELSE
  original:=crest_private.current_source_export_original(requested_business,requested_kind,requested_attachment);
 END IF;
 IF original->'file' IS DISTINCT FROM matches->0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 IF crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) IS DISTINCT FROM context
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 RETURN jsonb_build_object('profile','crest.source-export-original-permit.v1','header',context->'header','authority',context->'authority','indexSha256',original_index->'inventorySha256','file',original->'file','object',original->'object');
END $$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;

RESET ROLE;
-- END REVIEWED planning/proposals/20270227180000_opening_balance_details_workspace_jobs.sql
