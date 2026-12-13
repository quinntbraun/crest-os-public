-- Held167: preserve the existing matching rules; bind input names explicitly.
RESET ROLE;
DO $binding$
DECLARE routine regprocedure:='crest_private.find_supplier_payable_duplicates(uuid,uuid,text,text,text)'::regprocedure;source text;definition text;
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_DUPLICATE_BINDING_BASE_REQUIRED';END IF;
 SELECT replace(prosrc,E'\r\n',E'\n'),pg_get_functiondef(oid) INTO STRICT source,definition FROM pg_proc WHERE oid=routine AND proowner='crest_schema_owner'::regrole AND NOT prosecdef;
 IF encode(sha256(convert_to(source,'UTF8')),'hex')<>'e7ce8564a0081c19a50d694833343fa1907558e11e028154af7efadf76935716' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_DUPLICATE_BINDING_SOURCE_REQUIRED';END IF;
 definition:=replace(definition,'lower(document_reference)','lower($5)');
 definition:=replace(definition,'lower(vendor)','lower($4)');
 definition:=replace(definition,'original.file_sha256=source_hash','original.file_sha256=$3');
 definition:=replace(definition,'p.business_id=requested_business','p.business_id=$1');
 definition:=replace(definition,'p.bill_id<>requested_bill','p.bill_id<>$2');
 EXECUTE definition;
END $binding$;
