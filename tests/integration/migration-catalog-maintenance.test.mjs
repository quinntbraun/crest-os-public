import assert from 'node:assert/strict';
import {test} from 'node:test';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {migrationSandbox} from '../support/migration-sandbox.mjs';
import {closingMigrationCatalogFingerprint} from '../support/period-closing-assembly168.mjs';

test('migration protection fingerprint survives PostgreSQL maintenance but detects constraints, policies, grants and RLS changes',{timeout:120000},async()=>{
 let cluster,sandbox;
 try{
  cluster=await recoveryCluster();sandbox=await migrationSandbox(cluster.testDatabaseUrl);const target=await sandbox.database(),admin=await sandbox.connect(target);
  await sandbox.apply(target,await sandbox.prefix(1),true);
  await admin.query('CREATE TABLE crest.catalog_maintenance_probe(id integer PRIMARY KEY,value integer NOT NULL CHECK(value>=0))');
  await admin.query('ALTER TABLE crest.catalog_maintenance_probe OWNER TO crest_schema_owner');
  await admin.query('ALTER TABLE crest.catalog_maintenance_probe ENABLE ROW LEVEL SECURITY');await admin.query('ALTER TABLE crest.catalog_maintenance_probe FORCE ROW LEVEL SECURITY');
  await admin.query('CREATE POLICY maintenance_read ON crest.catalog_maintenance_probe FOR SELECT TO crest_web USING(true)');
  await admin.query('REVOKE ALL ON crest.catalog_maintenance_probe FROM PUBLIC');await admin.query('GRANT SELECT ON crest.catalog_maintenance_probe TO crest_web');
  await admin.query('INSERT INTO crest.catalog_maintenance_probe SELECT n,n FROM generate_series(1,1000)n');
  const before=await closingMigrationCatalogFingerprint(admin),physicalSql="SELECT to_jsonb(c) AS value FROM pg_class c WHERE c.oid='crest.catalog_maintenance_probe'::regclass",physicalBefore=(await admin.query(physicalSql)).rows[0].value;
  await admin.query('VACUUM (ANALYZE) crest.catalog_maintenance_probe');
  const physicalAfter=(await admin.query(physicalSql)).rows[0].value,changed=Object.keys(physicalBefore).filter(key=>JSON.stringify(physicalBefore[key])!==JSON.stringify(physicalAfter[key]));
  const maintenanceFields=['relpages','reltuples','relallvisible','relallfrozen','relfrozenxid','relminmxid'];assert(changed.length>0);assert(changed.every(key=>maintenanceFields.includes(key)));
  console.log(JSON.stringify({maintenanceChangedFields:changed,ddlChanged:false}));
  assert.deepEqual(await closingMigrationCatalogFingerprint(admin),before,'Physical maintenance must not masquerade as failed DDL rollback');
  for(const [change,restore]of [
   ['ALTER TABLE crest.catalog_maintenance_probe ADD CONSTRAINT extra_guard CHECK(value<100000)','ALTER TABLE crest.catalog_maintenance_probe DROP CONSTRAINT extra_guard'],
   ['ALTER POLICY maintenance_read ON crest.catalog_maintenance_probe USING(false)','ALTER POLICY maintenance_read ON crest.catalog_maintenance_probe USING(true)'],
   ['GRANT UPDATE ON crest.catalog_maintenance_probe TO crest_web','REVOKE UPDATE ON crest.catalog_maintenance_probe FROM crest_web'],
   ['ALTER TABLE crest.catalog_maintenance_probe DISABLE ROW LEVEL SECURITY','ALTER TABLE crest.catalog_maintenance_probe ENABLE ROW LEVEL SECURITY']
  ]){
   await admin.query(change);assert.notDeepEqual(await closingMigrationCatalogFingerprint(admin),before);await admin.query(restore);assert.deepEqual(await closingMigrationCatalogFingerprint(admin),before);
  }
  console.log(JSON.stringify({physicalMaintenanceStable:true,constraintChangesDetected:true,policyChangesDetected:true,grantChangesDetected:true,rlsChangesDetected:true,securityChecksRemoved:false}));
 }finally{await sandbox?.close();await cluster?.close();}
});
