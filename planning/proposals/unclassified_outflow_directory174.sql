-- Bounded owner directory; classification balances come from the existing
-- independently replayed resolution history when an item is opened.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_unclassified_outflow_directory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,after_item uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE results jsonb;more boolean;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 WITH candidates AS MATERIALIZED (
  SELECT i.* FROM crest.unclassified_money_items i
  WHERE i.business_id=business AND i.created_by=actor AND i.kind='outflow' AND(after_item IS NULL OR i.id>after_item)
  ORDER BY i.id LIMIT 26
 ), selected AS(SELECT * FROM candidates ORDER BY id LIMIT 25)
 SELECT coalesce((SELECT jsonb_agg(crest_private.unclassified_outflow_receipt(s::crest.unclassified_money_items) ORDER BY s.id) FROM selected s),'[]'::jsonb),
  (SELECT count(*)>25 FROM candidates) INTO results,more;
 IF octet_length(results::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_DIRECTORY_LIMIT';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'rows',results,'hasMore',more);
END $directory$;
REVOKE ALL ON FUNCTION crest_commands.read_unclassified_outflow_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
