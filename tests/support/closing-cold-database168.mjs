import {dirname} from 'node:path';
import assert from 'node:assert/strict';
import pg from 'pg';
import {readFile,writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {recoveryCluster,postgresTool} from './recovery-drill.mjs';
import {verifyPeriodClosing168RestoredDatabase,verifiedPeriodClosing168RestoredComparison} from '../../src/tooling/period-closing-restored-database.ts';
import {exerciseClosingTargetFence168} from './closing-target-fence168.mjs';
import {exerciseClosingSourceFence168} from './closing-source-fence168.mjs';

export async function exerciseColdClosingDatabase168({combined,verified,legacy,signal,destination,sourceRuntime,configuration}){
 let cluster,admin;const clients=[];
 try{
  const metadata=JSON.parse(await readFile(verified.metadataPath,'utf8')),inventory=metadata.databaseInventory,registrySource=await readFile(new URL('../../supabase/migration-checksums.json',import.meta.url),'utf8');
  if(!destination)cluster=await recoveryCluster();const target=destination??await cluster.database();admin=new pg.Client({connectionString:target});await admin.connect();
  assert.equal(new Set(inventory.roleCreationOrder).size,inventory.roles.length);
  for(const name of inventory.roleCreationOrder){assert.match(name,/^crest_[a-z_]+$/);const role=inventory.roles.find(r=>r.rolname===name);assert(role&&!role.rolsuper&&!role.rolinherit&&!role.rolcreaterole&&!role.rolcreatedb&&!role.rolcanlogin&&!role.rolreplication&&role.rolbypassrls===(name==='crest_backup_reader')&&role.rolconnlimit===-1&&role.rolconfig===null);await admin.query(`CREATE ROLE "${name}" NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION ${name==='crest_backup_reader'?'BYPASSRLS':'NOBYPASSRLS'}`);}
  const dump=await readFile(verified.databasePath);try{await postgresTool('pg_restore',target,['--exit-on-error','--single-transaction'],dump);}finally{dump.fill(0);}
  const role='cold_backup_'+randomBytes(8).toString('hex'),password=randomBytes(32).toString('hex');await admin.query(`CREATE ROLE "${role}" LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${password}'`);await admin.query(`GRANT crest_backup_reader TO "${role}" WITH INHERIT FALSE,SET TRUE`);
  assert(!inventory.membershipReferences.some(link=>link.member===role));const restoredMemberships=(await admin.query("SELECT a.rolname AS role,b.rolname AS member,m.admin_option,m.inherit_option,m.set_option FROM pg_auth_members m JOIN pg_roles a ON a.oid=m.roleid JOIN pg_roles b ON b.oid=m.member WHERE a.rolname ~ '^crest_[a-z_]+$' ORDER BY a.rolname,b.rolname")).rows;assert.deepEqual(restoredMemberships,[{role:'crest_backup_reader',member:role,admin_option:false,inherit_option:false,set_option:true}]);
  async function reader(){const url=new URL(target);url.username=role;url.password=password;const client=new pg.Client({connectionString:url.toString()});clients.push(client);await client.connect();await client.query('SET ROLE crest_backup_reader');return client;}
  await assert.rejects(verifyPeriodClosing168RestoredDatabase({prepared:combined.forRecoveryTools(),client:await reader(),registrySource},signal));
  await assert.rejects(verifyPeriodClosing168RestoredDatabase({prepared:combined,client:await reader(),registrySource:registrySource+' '},signal));
  // A changed recovered source file must refuse even when the DB is correct.
  const original=await readFile(verified.observationPath);try{await writeFile(verified.observationPath,Buffer.concat([original,Buffer.from(' ')]));await assert.rejects(verifyPeriodClosing168RestoredDatabase({prepared:combined,client:await reader(),registrySource},signal));}finally{await writeFile(verified.observationPath,original);original.fill(0);}
  const comparison=await verifyPeriodClosing168RestoredDatabase({prepared:combined,client:await reader(),registrySource},signal),proof=comparison.forRecoveryTools();assert.throws(()=>JSON.stringify(comparison));assert.equal(proof.applicationSourceCount,243);assert(BigInt(proof.retainedClosingCount)>=8n);assert.equal(proof.normalRecoveryAdmission,false);
  const binding=verifiedPeriodClosing168RestoredComparison(comparison),observation=JSON.parse(await readFile(verified.observationPath,'utf8'));assert.equal(binding.sourceDatabase,inventory.database);assert.equal(binding.sourceEndpoint,observation.sourceEndpoint);assert.match(binding.sourceEndpoint,/^[a-f0-9]{64}$/);assert.notEqual(binding.sourceEndpoint,binding.endpoint);
  const legacyComparison=await verifyPeriodClosing168RestoredDatabase({prepared:legacy,client:await reader(),registrySource},signal),legacyBinding=verifiedPeriodClosing168RestoredComparison(legacyComparison);assert.equal(legacyBinding.sourceEndpoint,null);assert.equal(legacyBinding.sourceDatabase,inventory.database);
  const sourceState=sourceRuntime?await exerciseClosingSourceFence168({sourceRuntime,binding,workspace:dirname(verified.databasePath),signal}):undefined;const targetFence=await exerciseClosingTargetFence168({comparison,target,admin,reader,workspace:dirname(verified.databasePath),inventory,signal,sourceState,configuration});
  return {freshProcessIndependentDatabaseRestored:true,savedDataComparisonPassed:true,originalSourceIdentityAuthenticated:true,legacySourceIdentityNotInvented:true,sourceAndTargetEndpointsDistinct:true,changedRecoveredFileAndRegistryRefused:true,rawCapabilityRefused:true,applicationSourceCount:proof.applicationSourceCount,retainedClosingCount:Number(proof.retainedClosingCount),targetFence,normalRecoveryAdmission:false,runtimeActivated:false};
 }finally{await Promise.allSettled(clients.map(client=>client.end()));await admin?.end().catch(()=>{});await cluster?.close();}
}
