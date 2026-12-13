import assert from 'node:assert/strict';
import { ownerExportAdmission177 } from './owner-export-admission177.mjs';
import { reviseFunction } from './reviewed-function177.mjs';
import { backupRunSource } from '../src/bookkeeping/operational-source-columns.ts';

function change(sql, before, after) {
  assert.equal(sql.split(before).length, 2, 'OPERATIONAL_EXPORT_ANCHOR_REQUIRED: ' + before.slice(0, 48));
  return sql.replace(before, () => after);
}

function volumeSchema() {
  // The part index is derived by the original snapshot guard, never supplied
  // by the caller. Avoid re-parsing the entire original inventory twice per
  // part. Historical requests and receipts stay byte-for-byte unchanged.
  return `RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_job_snapshots
 ADD COLUMN volume_parts jsonb,
 ALTER COLUMN total_bytes TYPE bigint,
 DROP CONSTRAINT export_job_snapshots_total_bytes_check,
 ADD CONSTRAINT export_job_snapshots_total_bytes_check CHECK(
   total_bytes BETWEEN 2 AND CASE WHEN source_schema_version=178 THEN 8589934592 ELSE 67108864 END),
 ADD CONSTRAINT export_job_snapshots_volume_index CHECK(
   CASE WHEN source_schema_version=178
     THEN volume_parts IS NOT NULL AND jsonb_typeof(volume_parts)='array' AND jsonb_array_length(volume_parts)=file_count
     ELSE volume_parts IS NULL END);
ALTER TABLE crest_private.export_job_completions
 ALTER COLUMN total_bytes TYPE bigint,
 DROP CONSTRAINT export_job_completions_total_bytes_check,
 ADD CONSTRAINT export_job_completions_total_bytes_check CHECK(total_bytes BETWEEN 2 AND 8589934592);
RESET ROLE;
` +
  reviseFunction('crest_private.guard_source_export_snapshot()', [
    ["(p->>'totalBytes')::integer", "(p->>'totalBytes')::bigint"],
    ['NEW.created_at:=clock_timestamp();RETURN NEW;',
     "NEW.volume_parts:=CASE WHEN j.source_schema_version=178 THEN p->'parts' END;NEW.created_at:=clock_timestamp();RETURN NEW;"],
  ]) +
  reviseFunction('crest_commands.record_source_export_snapshot(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text)', [
    ['BETWEEN 1 AND 1048576', 'BETWEEN 1 AND 10485760'],
    ["(p->>'totalBytes')::integer", "(p->>'totalBytes')::bigint"],
    ['p:=crest_private.source_export_snapshot_plan(original,j);',
     "IF j.source_schema_version<>178 AND octet_length(original)>1048576 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;\n p:=crest_private.source_export_snapshot_plan(original,j);"],
  ]) +
  reviseFunction('crest_private.source_export_part_source(text,crest_private.export_jobs)', [
    ["jsonb_array_elements(s.request_text::jsonb->'plan'->'parts')",
     "jsonb_array_elements(CASE WHEN j.source_schema_version=178 THEN s.volume_parts ELSE s.request_text::jsonb->'plan'->'parts' END)"],
  ]);
}

function operationalDictionary() {
  const {columns} = backupRunSource;
  assert(columns.every(field => /^[a-z_0-9]+$/.test(field)));
  return reviseFunction('crest_private.business_source_dictionary_unclassified()', [
    ['CASE source_name', "CASE source_name\n WHEN 'crest_private.export_job_snapshots' THEN fields||ARRAY['volume_parts']"],
    ['UNION ALL SELECT * FROM(VALUES',
     `UNION ALL SELECT * FROM(VALUES
 ('crest.backup_runs',ARRAY['${columns.join("','")}'],'business_id'),`],
  ]) +
  reviseFunction('crest_commands.business_source_page_unclassified(uuid,text,text,pg_catalog._text,integer)', [
    ["'crest.business.rows/owner-v28'", "'crest.business.rows/operations-v29'"],
    ['d.source_name=ANY(ARRAY[', "d.source_name=ANY(ARRAY['crest.backup_runs','crest_private.export_job_snapshots',"],
    ["requested_source IN ('crest.accounting_period_closes'", "requested_source IN ('crest_private.export_job_snapshots','crest_private.export_job_completions','crest.accounting_period_closes'"],
  ]) +
  `RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $operational_export$
DECLARE d record; relation regclass;
BEGIN
 IF (SELECT count(*) FROM crest_private.business_source_dictionary_unclassified())<>233
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPERATIONAL_EXPORT_SCOPE_REQUIRED'; END IF;
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_unclassified()
    WHERE source_name IN ('crest.backup_runs','crest_private.export_job_snapshots')
 LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole
    AND relrowsecurity AND relforcerowsecurity)
   OR d.fields IS DISTINCT FROM (SELECT array_agg(attname::text ORDER BY attnum) FROM pg_attribute
     WHERE attrelid=relation AND attnum>0 AND NOT attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPERATIONAL_EXPORT_SCHEMA_REQUIRED',DETAIL=d.source_name; END IF;
 END LOOP;
END $operational_export$;
GRANT SELECT(${columns.join(',')}) ON crest.backup_runs TO crest_business_source_owner;
GRANT SELECT(volume_parts) ON crest_private.export_job_snapshots TO crest_business_source_owner;
CREATE POLICY owner_export_scope ON crest.backup_runs FOR SELECT TO crest_business_source_owner
 USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
RESET ROLE;
`;
}
export async function operationalExportAdmission(history) {
  assert.equal(history.length,178);
  const first=history.slice(0,177);
  let sql=await ownerExportAdmission177(first);
  const roster=rows=>JSON.stringify([rows.map(({version,name})=>[version,name])]);
  sql=change(sql,roster(first),roster(history));
  sql=change(sql,'ORDER BY version LIMIT 178) bounded_history','ORDER BY version LIMIT 179) bounded_history');
  const start=sql.indexOf('CREATE FUNCTION crest_commands.request_current_source_export_v20_for_execution(');
  const end=sql.indexOf('RESET ROLE;',start);
  assert(start>0 && end>start);
  const command=sql.slice(start,end);
  assert.equal(command.match(/\b177\b/g)?.length,3);
  sql=change(sql,command,command.replace(/\b177\b/g,'178'));
  assert(sql.split('175,176,177)').length>4 && sql.includes("'176'::jsonb,'177'::jsonb)"));
  sql=sql.replaceAll('request_current_source_export_v20_for_execution','request_current_source_export_v21_for_execution')
    .replaceAll('175,176,177)','175,176,177,178)')
    .replaceAll("'176'::jsonb,'177'::jsonb)", "'176'::jsonb,'177'::jsonb,'178'::jsonb)");
  sql=change(sql,"coalesce(p->>'totalBytes','')!~'^[1-9][0-9]{0,7}$'","coalesce(p->>'totalBytes','')!~'^[1-9][0-9]{0,9}$'");
  sql=change(sql,'OR n>67108864 THEN','OR n>(CASE WHEN j.source_schema_version=178 THEN 8589934592 ELSE 67108864 END) THEN');
  sql=change(sql,"coalesce(f->>'fileName','')!~'^[a-z][a-z0-9_]{0,79}\\.(csv|json|txt)$'",
    `(CASE WHEN j.source_schema_version=178 THEN
     f->>'fileName' IS DISTINCT FROM (CASE WHEN position=jsonb_array_length(p->'parts')
       THEN 'source_manifest.json' ELSE 'crest_'||lpad(position::text,4,'0')||'.zip' END)
   ELSE coalesce(f->>'fileName','')!~'^[a-z][a-z0-9_]{0,79}\\.(csv|json|txt)$' END)`);
  sql=change(sql,"WHEN right(f->>'fileName',4)='.csv'", "WHEN right(f->>'fileName',4)='.zip' THEN 'application/zip' WHEN right(f->>'fileName',4)='.csv'");
  return sql + volumeSchema() + operationalDictionary();
}
