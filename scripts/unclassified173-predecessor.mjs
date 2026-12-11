import assert from 'node:assert/strict';
import {currentPeriodClosing172History} from '../src/tooling/current-period-closing172-identity.ts';

// Same complete routine/owner/effective-ACL fields as the accepted runtime catalog.
// PostgreSQL's jsonb representation is a separate, explicitly versioned digest.
export const unclassified173RoutineIdentitySql=`WITH routines AS (
 SELECT n.nspname AS schema,p.proname AS name,pg_get_function_identity_arguments(p.oid) AS arguments,
 owner.rolname AS owner,p.prokind AS kind,
 CASE WHEN p.prokind IN('f','p') THEN encode(sha256(convert_to(pg_get_functiondef(p.oid),'UTF8')),'hex') ELSE NULL END AS definition_sha256,
 (SELECT coalesce(jsonb_agg(jsonb_build_array(x.grantee=0,grantee.rolname,grantor.rolname,x.privilege_type,x.is_grantable)
 ORDER BY x.grantee=0,grantee.rolname COLLATE "C",grantor.rolname COLLATE "C",x.privilege_type COLLATE "C",x.is_grantable),'[]'::jsonb)
 FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) x LEFT JOIN pg_roles grantee ON grantee.oid=x.grantee LEFT JOIN pg_roles grantor ON grantor.oid=x.grantor) AS grants
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles owner ON owner.oid=p.proowner
 WHERE n.nspname IN('crest','crest_private','crest_commands')
 ORDER BY n.nspname COLLATE "C",p.proname COLLATE "C",pg_get_function_identity_arguments(p.oid) COLLATE "C" LIMIT 4097
) SELECT count(*)::integer AS routine_count,
 encode(sha256(convert_to(coalesce(jsonb_agg(to_jsonb(routines) ORDER BY schema COLLATE "C",name COLLATE "C",arguments COLLATE "C"),'[]'::jsonb)::text,'UTF8')),'hex') AS sha256 FROM routines`;

export function unclassified173PredecessorGuard({history,routineSha256}){
 assert(currentPeriodClosing172History(history),'UNCLASSIFIED173_EXACT172_HISTORY_REQUIRED');
 assert.equal(typeof routineSha256,'string');assert.match(routineSha256,/^[a-f0-9]{64}$/);
 const expected=JSON.stringify(history.map(row=>({version:row.version,name:row.name})));
 assert(!expected.includes('$expected_history$'));
 return `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $current172_predecessor$
DECLARE actual_count integer;actual_sha256 text;
BEGIN
 IF (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name) ORDER BY version) FROM supabase_migrations.schema_migrations)
 IS DISTINCT FROM $expected_history$${expected}$expected_history$::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_CURRENT172_PREDECESSOR_REQUIRED';
 END IF;
 SELECT routine_count,sha256 INTO actual_count,actual_sha256 FROM (${unclassified173RoutineIdentitySql}) AS observed;
 IF actual_count<>1960 OR actual_sha256<>'${routineSha256}' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_CURRENT172_PREDECESSOR_REQUIRED';
 END IF;
END $current172_predecessor$;
`;
}
