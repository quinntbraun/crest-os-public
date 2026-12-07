import assert from 'node:assert/strict';
import {readPeriodClosing168BarrierAssembly} from '../../scripts/check-period-closing168-barrier-assembly.mjs';
export async function closingMigrationCatalogFingerprint(admin){
 // Hash catalog observations in the database; never emit routine bodies or ACLs.
 return(await admin.query(`WITH namespaces AS(SELECT oid FROM pg_namespace WHERE nspname IN('crest','crest_private','crest_commands')),objects AS(
 SELECT 'namespace' AS kind,to_jsonb(n) AS value FROM pg_namespace n WHERE n.oid IN(SELECT oid FROM namespaces)
 -- VACUUM/ANALYZE change physical counters during an otherwise unchanged
 -- rollback check. Keep every structural, owner, ACL and RLS field compared.
 UNION ALL SELECT 'relation',to_jsonb(c)-ARRAY['relpages','reltuples','relallvisible','relallfrozen','relfrozenxid','relminmxid'] FROM pg_class c WHERE c.relnamespace IN(SELECT oid FROM namespaces)
 UNION ALL SELECT 'routine',to_jsonb(p) FROM pg_proc p WHERE p.pronamespace IN(SELECT oid FROM namespaces)
 UNION ALL SELECT 'column',to_jsonb(a) FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid WHERE c.relnamespace IN(SELECT oid FROM namespaces)
 UNION ALL SELECT 'constraint',to_jsonb(k) FROM pg_constraint k WHERE k.connamespace IN(SELECT oid FROM namespaces)
 UNION ALL SELECT 'trigger',to_jsonb(t) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace IN(SELECT oid FROM namespaces)
 UNION ALL SELECT 'policy',to_jsonb(p) FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid WHERE c.relnamespace IN(SELECT oid FROM namespaces)
 UNION ALL SELECT 'default_acl',to_jsonb(a) FROM pg_default_acl a
 UNION ALL SELECT 'role',to_jsonb(r) FROM pg_roles r WHERE r.rolname LIKE 'crest_%'
 UNION ALL SELECT 'membership',to_jsonb(m) FROM pg_auth_members m
 ) SELECT count(*)::text AS objects,encode(sha256(convert_to(string_agg(kind||':'||value::text,E'\n' ORDER BY kind COLLATE "C",value::text COLLATE "C"),'UTF8')),'hex') AS sha256 FROM objects`)).rows[0];
}
export async function installPeriodClosing168Assembly({sandbox,admin}){
 const assembly=await readPeriodClosing168BarrierAssembly(),fingerprint=()=>closingMigrationCatalogFingerprint(admin);
 const before=await fingerprint();
 await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql+"\nDO $held_abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='CANDIDATE168_ATOMIC_ROLLBACK_PROBE'; END $held_abort$;"),{code:'P0001',message:'CANDIDATE168_ATOMIC_ROLLBACK_PROBE'});
 assert.deepEqual(await fingerprint(),before);
 assert.equal((await admin.query("SELECT to_regclass('crest.accounting_period_closes') IS NULL AND (SELECT count(*) FROM supabase_migrations.schema_migrations)=167 AS intact")).rows[0].intact,true);
 await sandbox.applyHeldSql(admin,assembly.sql);
 assert.equal((await admin.query("SELECT to_regclass('crest.accounting_period_closes') IS NOT NULL AND (SELECT count(*) FROM supabase_migrations.schema_migrations)=167 AS held")).rows[0].held,true);
 return {assembledFragmentCount:assembly.partCount,assembledMigrationSha256:assembly.sha256,exactAcceptedBytesVerified:true,heldTransactionLateFailureRestoresSchemaAndPrivileges:true,assembledHeldMigrationInstalled:true,registered:false,normalMigrationCliVerified:false,productionActivation:false,realUseReady:false};
}
