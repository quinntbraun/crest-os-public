import assert from 'node:assert/strict';
import {test} from 'node:test';
import pg from 'pg';
import {recoveryCluster} from '../support/recovery-drill.mjs';
import {schemaMigrationLock} from '../../src/security/schema-migration-lock.ts';
import {withRecoveryCatalogSession,isLiveRecoveryCatalogSnapshot} from '../../src/tooling/recovery-catalog-session.ts';
import {isLiveRecoveryBackupSnapshot,recoveryBackupSnapshotMatches} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoveryRoutineCatalog} from '../../src/tooling/recovery-routine-catalog.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';

test('installer catalogs reuse real read-only checks without gaining business-backup authority',{timeout:90000},async t=>{
 const cluster=await recoveryCluster(),client=new pg.Client({connectionString:await cluster.database(),connectionTimeoutMillis:5000});client.on('error',()=>{});await client.connect();let snapshot;
 try{
  await client.query('CREATE SCHEMA crest; CREATE SCHEMA crest_private; CREATE SCHEMA crest_commands; CREATE TABLE crest.catalog_probe(id integer PRIMARY KEY); CREATE FUNCTION crest_commands.catalog_probe() RETURNS integer LANGUAGE sql IMMUTABLE AS $$SELECT 1$$');
  await t.test('refuses a snapshot without the installation lock',async()=>{await assert.rejects(withRecoveryCatalogSession(client,new AbortController().signal,async()=>assert.fail('unlocked callback')),{message:'RECOVERY_CATALOG_SESSION_REVIEW_REQUIRED'});});
  await client.query('SELECT pg_advisory_lock($1::integer,$2::integer)',[...schemaMigrationLock]);
  await t.test('runs both original catalogs and keeps the client and lock owned by the installer',async()=>{
   const result=await withRecoveryCatalogSession(client,new AbortController().signal,async(value,signal)=>{snapshot=value;assert(isLiveRecoveryCatalogSnapshot(value));assert.equal(isLiveRecoveryBackupSnapshot(value),false);assert.equal(recoveryBackupSnapshotMatches(value,{}),false);return{routines:await captureRecoveryRoutineCatalog(value,signal),schema:await captureRecoverySchemaCatalog(value,signal)};});
   assert.equal(result.routines.routineCount,1);assert(result.schema.objectCount>3);assert.equal(isLiveRecoveryCatalogSnapshot(snapshot),false);await assert.rejects(snapshot.query('SELECT 1'),{message:'RECOVERY_CATALOG_SESSION_REVIEW_REQUIRED'});assert.equal((await client.query('SELECT 1 AS alive')).rows[0].alive,1);assert.equal((await client.query("SELECT EXISTS(SELECT FROM pg_locks WHERE locktype='advisory' AND pid=pg_backend_pid() AND classid=$1::oid AND objid=$2::oid AND objsubid=2 AND mode='ExclusiveLock' AND granted) AS held",[...schemaMigrationLock])).rows[0].held,true);
  });
  await t.test('database rejects writes inside the catalog snapshot and rollback preserves the caller',async()=>{await assert.rejects(withRecoveryCatalogSession(client,new AbortController().signal,async value=>{await value.query('INSERT INTO crest.catalog_probe VALUES(1)');}),{message:'RECOVERY_CATALOG_SESSION_REVIEW_REQUIRED'});assert.equal((await client.query('SELECT count(*)::integer AS count FROM crest.catalog_probe')).rows[0].count,0);});
  await t.test('refuses a lost lock before another catalog query',async()=>{await assert.rejects(withRecoveryCatalogSession(client,new AbortController().signal,async value=>{await value.query('SELECT pg_advisory_unlock($1::integer,$2::integer)',[...schemaMigrationLock]);await value.query('SELECT 1');}),{message:'RECOVERY_CATALOG_SESSION_REVIEW_REQUIRED'});assert.equal((await client.query('SELECT 1 AS alive')).rows[0].alive,1);});
  await t.test('refuses cancelled and fabricated snapshots',async()=>{const controller=new AbortController();controller.abort();await assert.rejects(withRecoveryCatalogSession(client,controller.signal,async()=>assert.fail('cancelled callback')),{message:'RECOVERY_CATALOG_SESSION_REVIEW_REQUIRED'});assert.equal(isLiveRecoveryCatalogSnapshot({id:'fake'}),false);await assert.rejects(captureRecoveryRoutineCatalog(snapshot,new AbortController().signal),{message:'RECOVERY_ROUTINE_CATALOG_REVIEW_REQUIRED'});});
 }finally{await client.end().catch(()=>{});await cluster.close();}
});
