import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {unclassified173RoutineIdentitySql} from './unclassified173-predecessor.mjs';
import {currentClosingExport173Identity,currentClosingExport173SourceProfile} from '../src/tooling/current-closing-export173-identity.ts';

export async function assembleNativeExportStorage173({writeNewProposal=false}={}){
 const root=new URL('../',import.meta.url),frozen=JSON.parse(await readFile(new URL('tests/support/registered172-migration-checksums.json',root)));
 const history=[...frozen.migrations.map(row=>({version:row.version,name:row.file.slice(15,-4)})),currentClosingExport173Identity];
 const identity=JSON.parse(await readFile(new URL('planning/CURRENT173_ROUTINE_SQL_IDENTITY.json',root)));
 assert.equal(identity.migrationRegistrySha256,currentClosingExport173SourceProfile.migrationRegistrySha256);assert.equal(identity.routineCount,1964);assert.match(identity.routineSqlSha256,/^[a-f0-9]{64}$/);
 const policy=await readFile(new URL('planning/proposals/native_export_storage_policy173.sql',root),'utf8');
 const expected=JSON.stringify(history);assert(!expected.includes('$native_expected$'));
 const sql=`-- Provider adapter for the exact current-closing export core173 only.
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $native_adapter_boundary$
DECLARE observed_count integer;observed_sha text;
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) FROM supabase_migrations.schema_migrations) IS DISTINCT FROM $native_expected$${expected}$native_expected$::jsonb THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='NATIVE_EXPORT_EXACT_CORE_REQUIRED';END IF;
 SELECT routine_count,sha256 INTO observed_count,observed_sha FROM (${unclassified173RoutineIdentitySql}) observed;
 IF observed_count<>${identity.routineCount} OR observed_sha<>'${identity.routineSqlSha256}' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='NATIVE_EXPORT_EXACT_CORE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_roles r WHERE rolname='crest_native_export_owner' AND NOT(rolcanlogin OR rolinherit OR rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole OR rolreplication) AND NOT EXISTS(SELECT FROM pg_auth_members WHERE roleid=r.oid OR member=r.oid))
 OR has_schema_privilege('crest_auth_reader','auth','USAGE') OR has_schema_privilege('crest_native_export_owner','auth','USAGE')
 OR has_column_privilege('crest_auth_reader','auth.mfa_factors','secret','SELECT') OR has_column_privilege('crest_native_export_owner','crest_private.app_sessions','token_hash','SELECT')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='NATIVE_EXPORT_CLOSED_AUTHORITY_REQUIRED';END IF;
 IF to_regprocedure('storage.allow_any_operation(text[])') IS NULL OR to_regprocedure('storage.allow_only_operation(text)') IS NULL
 OR NOT EXISTS(SELECT FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='storage' AND c.relname='objects' AND c.relrowsecurity)
 OR NOT EXISTS(SELECT FROM storage.buckets WHERE id='crest-os-private-exports' AND public IS FALSE AND file_size_limit=16777216 AND allowed_mime_types=ARRAY['application/jose+json']::text[])
 OR EXISTS(SELECT FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname IN('crest_native_export_quota_reader','crest_native_export_access','crest_native_export_gate'))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='NATIVE_EXPORT_PRIVATE_PROVIDER_REQUIRED';END IF;
END $native_adapter_boundary$;
`+policy;
 const proposal='planning/proposals/native_export_storage_adapter173.sql';
 if(writeNewProposal)await writeFile(new URL(proposal,root),sql,{flag:'wx'});else assert.equal(await readFile(new URL(proposal,root),'utf8'),sql);
 return{proposal,sha256:createHash('sha256').update(sql).digest('hex'),sourceSchemaVersion:173,registered:false,productionActivation:false};
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(await assembleNativeExportStorage173({writeNewProposal:process.argv.includes('--write-new-proposal')})));
