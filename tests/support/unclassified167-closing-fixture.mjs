import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readPeriodClosing168BarrierAssembly} from '../../scripts/check-period-closing168-barrier-assembly.mjs';
import {closingMigrationCatalogFingerprint} from './period-closing-assembly168.mjs';

// The historical scenario must verify its original registry, never today's.
export async function installUnclassified167ClosingFixture({sandbox,admin}){
 const assembly=await readPeriodClosing168BarrierAssembly(path=>readFile(new URL(path==='supabase/migration-checksums.json'?'./registered167-migration-checksums.json':'../../'+path,import.meta.url)));
 const before=await closingMigrationCatalogFingerprint(admin);
 await assert.rejects(sandbox.applyHeldSql(admin,assembly.sql+"\nDO $held_abort$ BEGIN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='CANDIDATE168_ATOMIC_ROLLBACK_PROBE'; END $held_abort$;"),{code:'P0001',message:'CANDIDATE168_ATOMIC_ROLLBACK_PROBE'});
 assert.deepEqual(await closingMigrationCatalogFingerprint(admin),before);
 assert.equal((await admin.query("SELECT to_regclass('crest.accounting_period_closes') IS NULL AND (SELECT count(*) FROM supabase_migrations.schema_migrations)=167 AS intact")).rows[0].intact,true);
 await sandbox.applyHeldSql(admin,assembly.sql);
 assert.equal((await admin.query("SELECT to_regclass('crest.accounting_period_closes') IS NOT NULL AND (SELECT count(*) FROM supabase_migrations.schema_migrations)=167 AS held")).rows[0].held,true);
}
