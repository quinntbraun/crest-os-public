import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const path='supabase/migrations/20270518185000_owner_external_evidence.sql',bytes=await readFile(path);
if(createHash('sha256').update(bytes).digest('hex')!=='007614decb0eac0588cac2fe8a7fa2a5fc6f7c5ee6000cdd2d2451f58f90b4c5')throw Error('MATCH_SOURCE_BASELINE_REQUIRED');
const sql=bytes.toString('utf8'),start=sql.indexOf('CREATE FUNCTION crest_commands.business_source_page_v16('),end=sql.indexOf('END $source$;',start)+'END $source$;'.length;
if(start<0||end<start)throw Error('MATCH_SOURCE_PAGE_REQUIRED');
const dictionaryStart=sql.indexOf('CREATE FUNCTION crest_private.business_source_dictionary_v16()'),bodyStart=sql.indexOf('AS $dictionary$',dictionaryStart)+'AS $dictionary$'.length,bodyEnd=sql.indexOf('$dictionary$;',bodyStart);
if(dictionaryStart<0||bodyStart<dictionaryStart||bodyEnd<bodyStart)throw Error('MATCH_SOURCE_DICTIONARY_REQUIRED');
const dictionaryHash=createHash('sha256').update(sql.slice(bodyStart,bodyEnd).replaceAll('\r\n','\n')).digest('hex');
const pager=sql.slice(start,end).replaceAll('business_source_page_v16','business_source_page_v17').replaceAll('business_source_dictionary_v16','business_source_dictionary_v17').replaceAll('owner-external-evidence-sources-v1','owner-external-match-sources-v1').replaceAll("ARRAY['crest.owner_external_envelopes'","ARRAY['crest.owner_external_match_actions','crest.owner_external_envelopes'").replaceAll('OWNER_EXTERNAL_EVIDENCE_SOURCE_SCHEMA_REQUIRED','OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED');
const output=`-- HELD matching source extension. No normal export/backup profile admission.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.business_source_dictionary_v16()'::regprocedure AND proowner='crest_schema_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\\r\\n',E'\\n'),'UTF8')),'hex')='${dictionaryHash}')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_BASELINE_REQUIRED';END IF;
END $baseline$;
CREATE FUNCTION crest_private.business_source_dictionary_v17()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v16()
 UNION ALL SELECT 'crest.owner_external_match_actions',ARRAY['id','business_id','action_kind','sequence','envelope_id','revision_id','target_match_id','body','operation_id','recovery_epoch','created_by','created_at']::text[],'business_id'::text;
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v17() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v17() TO crest_business_source_owner;
CREATE POLICY current_business_source_scope ON crest.owner_external_match_actions FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 SELECT * INTO STRICT d FROM crest_private.business_source_dictionary_v17() WHERE source_name='crest.owner_external_match_actions';
 relation:=to_regclass(d.source_name);
 IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
 OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
 SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
 EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
 EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
${pager}
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_v17(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v17(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
`;
await writeFile('planning/proposals/owner_external_match159_source.sql',output);console.log(JSON.stringify({sourceSha256:createHash('sha256').update(output).digest('hex')}));
