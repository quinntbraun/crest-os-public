// Disposable CI-only migration fixtures. Never reuse a cluster containing these roles.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { applyTestMigrations } from "../../src/tooling/migration-coordinator.ts";
import { testDatabaseConnection } from "../../src/tooling/test-database.ts";

export async function migrationSandbox(testConnection=process.env.CREST_TEST_DATABASE_URL) {
  const root = fileURLToPath(new URL("../../",import.meta.url));
  const base = testDatabaseConnection(process.env.CREST_ENV,testConnection);
  const admin = new pg.Client({ connectionString:base,connectionTimeoutMillis:5000,statement_timeout:5000 });
  await admin.connect();
  const roles = ["crest_schema_owner","crest_command_owner","crest_web","crest_worker","crest_recovery","crest_auth_reader","crest_session_owner","crest_login_owner","crest_integrity_owner","crest_inventory_owner","crest_inventory","crest_cleanup_owner","crest_cleanup","crest_export_owner","crest_export","crest_identity_export_owner","crest_session_export_owner","crest_customer_owner","crest_customer_integrity_owner","crest_address_owner","crest_address_integrity_owner","crest_vehicle_owner","crest_vehicle_integrity_owner","crest_lead_source_owner","crest_lead_source_integrity_owner","crest_lead_owner","crest_lead_integrity_owner"];
  roles.push("crest_catalog_integrity_owner","crest_catalog_owner","crest_quote_integrity_owner","crest_quote_owner","crest_hold_integrity_owner","crest_hold_owner","crest_expense_owner","crest_mode_integrity_owner","crest_mode_owner","crest_booking_integrity_owner","crest_booking_owner");
  roles.push("crest_custody_photo_dispatch","crest_finance_integrity_owner","crest_finance_account_owner","crest_finance_preview","crest_receipt_export_owner","crest_paid_expense_export_owner","crest_unapplication_export_owner","crest_fund_application_export_owner","crest_tip_export_owner","crest_invoice_credit_export_owner","crest_paired_credit_export_owner","crest_service_refund_export_owner","crest_excess_return_export_owner","crest_tip_return_export_owner");
  roles.push("crest_calendar_budget_owner","crest_business_source_owner","crest_provider_source_owner","crest_native_export_owner");
  roles.push("crest_calendar_intent_owner","crest_calendar_dispatch_owner","crest_calendar_dispatch","crest_calendar_oauth_owner","crest_calendar_oauth","crest_calendar_export_owner");
  roles.push("crest_collection_failure_export_owner");
  roles.push("crest_backup_reader","crest_backup_audit_writer","crest_backup_audit_reader");
  roles.push("crest_refund_transfer_export_owner");
  roles.push("crest_opening_worksheet_export_owner","crest_statement_export_owner","crest_supplier_bill_document_worker","crest_legacy_contact_export_owner","crest_legacy_contact_review_owner","crest_legacy_contact_decision_owner","crest_legacy_contact_apply_owner","crest_legacy_contact_dispatch");
  try { assert.equal((await admin.query("SELECT count(*)::int AS n FROM pg_roles WHERE rolname=ANY($1::text[])",[roles])).rows[0].n,0,"refuse to adopt/drop other operators' roles"); }
  catch (error) { await admin.end(); throw error; }
  const databases = new Set(); const ownedRoles = new Set(); const connections = new Set();
  await mkdir(join(root,".local/session-integration"),{recursive:true});
  const workspace = await mkdtemp(join(root,".local/session-integration/case-"));
  const sourceCommit = execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim();
  const cliPath = join(root,`.local/tools/supabase/supabase${process.platform==="win32"?".exe":""}`);
  async function rememberCreatedRoles() {
    for(const row of (await admin.query("SELECT rolname FROM pg_roles WHERE rolname=ANY($1::text[])",[roles])).rows) ownedRoles.add(row.rolname);
  }
  return {
    root,workspace,admin,
    async database() {
      const name = `crest_migrate_${randomBytes(8).toString("hex")}`;
      assert.match(name,/^crest_migrate_[a-f0-9]{16}$/);
      await admin.query(`CREATE DATABASE "${name}" TEMPLATE template0`); databases.add(name);
      const url = new URL(base); url.pathname=`/${name}`; return url.toString();
    },
    async connect(url) {
      const client = new pg.Client({connectionString:url,connectionTimeoutMillis:5000,statement_timeout:5000});
      await client.connect(); connections.add(client); return client;
    },
    async prefix(count) {
      assert(Number.isSafeInteger(count) && count>=0);
      const directory = join(workspace,`schema${count}`);
      await mkdir(join(directory,"supabase/migrations"),{recursive:true});
      const registry = JSON.parse(await readFile(join(root,"supabase/migration-checksums.json"),"utf8"));
      assert(count<=registry.migrations.length); registry.migrations=registry.migrations.slice(0,count);
      for(const m of registry.migrations) await writeFile(join(directory,"supabase/migrations",m.file),await readFile(join(root,"supabase/migrations",m.file)));

      const frozen=[68,69,70,71,72,78,80,81,82,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,114,115,116,117,118,119,121,138,139,140,141,144,162,163,164,166,168,169].includes(count);
      const preserveBytes=frozen||[176,177,178,179,180,181,182,183].includes(count);
      const registryBytes=preserveBytes?await readFile(join(root,`tests/support/registered${count}-migration-checksums.json`)):JSON.stringify(registry)+"\n";
      if(preserveBytes)assert.deepEqual(JSON.parse(registryBytes),registry);
      await writeFile(join(directory,"supabase/migration-checksums.json"),registryBytes);
      return directory;
    },
    async apply(url,source=root,bootstrapEmpty=false) {
      try { return await applyTestMigrations({environment:"test",connectionString:url,workspace:source,ledgerRoot:join(workspace,"ledger"),cliPath,sourceCommit,bootstrapEmpty}); }
      finally { await rememberCreatedRoles(); }
    },
    async applyHeldSql(client,sql) {
      assert(connections.has(client));
      assert(databases.has((await client.query("SELECT current_database() AS name")).rows[0].name));
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("COMMIT");
      } catch(error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        await rememberCreatedRoles();
      }
    },
    async close() {
      try {
        for(const client of connections) await client.end();
        // DROP DATABASE checkpoints can exceed the query-test budget on local
        // Docker disks. Only owned cleanup gets this bounded maintenance budget.
        await admin.query("SET statement_timeout = '30s'");
        for(const name of databases) { assert.match(name,/^crest_migrate_[a-f0-9]{16}$/); await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`); }
        for(const role of ownedRoles) { assert(roles.includes(role)); await admin.query(`DROP ROLE "${role}"`); }
      } finally {
        // A failed cleanup must still release the connection and fail the test,
        // rather than leaving Node alive until its outer watchdog expires.
        await admin.end();
      }
    }
  };
}
