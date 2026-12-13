import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID,createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {installProviderSchema} from '../support/provider-schema.mjs';
test('pins current156 owner return source definitions before adding actual receipts',async()=>{
 let cluster,sandbox;const directory='.local/owner-actual-return157-inventory-'+randomUUID();await mkdir(directory);
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(0),true);await installProviderSchema(admin,target);await sandbox.apply(target,await sandbox.prefix(156));
  const signatures=['crest_private.verify_owner_funding_row()','crest_private.verify_owner_custody_sources(uuid)','crest_private.owner_return_review(uuid,uuid,date)','crest_private.verify_owner_return_restoration_ranges(uuid)','crest_private.verify_owner_capital_return_reversal(uuid,uuid)','crest_private.verify_finance_event_posting(uuid,uuid)','crest_private.embedded_fee_line(uuid,uuid,uuid)'];
  const routines=(await admin.query("SELECT p.oid::regprocedure::text AS signature,r.rolname AS owner,p.prosecdef AS definer,pg_get_functiondef(p.oid) AS definition,encode(sha256(convert_to(replace(p.prosrc,E'\\r\\n',E'\\n'),'UTF8')),'hex') AS sha256 FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner WHERE p.oid=ANY(ARRAY(SELECT to_regprocedure(v) FROM unnest($1::text[]) v)) ORDER BY 1",[signatures])).rows;assert.equal(routines.length,signatures.length);
  const constraints=(await admin.query("SELECT conrelid::regclass::text AS relation,conname AS name,pg_get_expr(conbin,conrelid) AS expression FROM pg_constraint WHERE contype='c' AND conrelid=ANY($1::regclass[]) ORDER BY 1,2",[['crest.owner_contribution_lots','crest.financial_events','crest.journal_lines']])).rows;
  await writeFile(directory+'/inventory.json',JSON.stringify({sourceSchemaVersion:156,registrySha256:createHash('sha256').update(await readFile('tests/support/registered156-migration-checksums.json')).digest('hex'),routines,constraints,businessRowsWritten:false},null,2)+'\n');console.log(JSON.stringify({directory}));
 }finally{await sandbox?.close();await cluster?.close();}
});
