import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {ownerExternalEvidenceSourceAdditions as additions} from '../src/bookkeeping/owner-external-evidence-source-columns.ts';
const hash=value=>createHash('sha256').update(value).digest('hex'),literal=value=>"'"+value.replaceAll("'","''")+"'",array=values=>'ARRAY['+values.map(literal).join(',')+']::text[]';
const file='20270517185000_owner_actual_capital_return.sql',registry=JSON.parse(await readFile('supabase/migration-checksums.json')),pin=registry.migrations.find(row=>row.file===file),bytes=await readFile('supabase/migrations/'+file);
assert.equal(pin?.sha256,'78849e9f489e0b021150cab8b3f76bcadcdf75bb54d7a01c53de9b66ce142f6f');assert.equal(hash(bytes),pin.sha256);
const source=bytes.toString(),dictionary=/CREATE FUNCTION crest_private[.]business_source_dictionary_v15\(\)[\s\S]*?AS \$dictionary\$([\s\S]*?)\$dictionary\$;/.exec(source),page=/CREATE FUNCTION crest_commands[.]business_source_page_v15\([\s\S]*?END \$source\$;/.exec(source);
assert(dictionary&&page);
const sql=`-- Held external-evidence source vocabulary; generated from the pinned registered157 predecessor.
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.business_source_dictionary_v15()'::regprocedure AND proowner='crest_schema_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\\r\\n',E'\\n'),'UTF8')),'hex')=${literal(hash(dictionary[1].replaceAll('\r\n','\n')))})
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_EVIDENCE_SOURCE_BASELINE_REQUIRED';END IF;
END $baseline$;
CREATE FUNCTION crest_private.business_source_dictionary_v16()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v15()
 ${additions.map(row=>'UNION ALL SELECT '+literal(row.source)+','+array(row.columns)+",'business_id'::text").join('\n ')};
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v16() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v16() TO crest_business_source_owner;
${additions.map(row=>'CREATE POLICY current_business_source_scope ON '+row.source+" FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);").join('\n')}
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v16() WHERE source_name=ANY(${array(additions.map(row=>row.source))}) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_EVIDENCE_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
${page[0].replaceAll('business_source_page_v15','business_source_page_v16').replaceAll('business_source_dictionary_v15','business_source_dictionary_v16').replaceAll('crest.business.rows/owner-actual-return-sources-v1','crest.business.rows/owner-external-evidence-sources-v1').replaceAll("ARRAY['crest.owner_actual_capital_returns'","ARRAY['crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns'").replaceAll('OWNER_ACTUAL_RETURN_SOURCE_SCHEMA_REQUIRED','OWNER_EXTERNAL_EVIDENCE_SOURCE_SCHEMA_REQUIRED')}
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_v16(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v16(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
`;
await writeFile('planning/proposals/owner_external_evidence158_source.sql',sql);
console.log(JSON.stringify({sha256:hash(sql),predecessorSha256:pin.sha256}));
