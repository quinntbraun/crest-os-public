import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recoveryCluster,connect} from '../support/recovery-drill.mjs';
import {withRecoveryBackupLease} from '../../src/tooling/recovery-backup-lease.ts';
import {captureRecoverySchemaCatalog} from '../../src/tooling/recovery-schema-catalog.ts';
test('current catalog retains exact full constraint identity across PostgreSQL check rewriting',async()=>{
 const cluster=await recoveryCluster();let admin;
 try{
  const target=await cluster.database();admin=await connect(target);
  // Default capture inspects migration identity before choosing registered
  // normalization. This isolated fixture explicitly represents no registration.
  await admin.query('CREATE SCHEMA supabase_migrations;CREATE TABLE supabase_migrations.schema_migrations(version text,name text)');
  await admin.query("CREATE SCHEMA crest;CREATE TABLE crest.owner_capital_return_reversals(evidence jsonb CHECK((jsonb_typeof(evidence)='object' AND evidence ? 'reference') IS TRUE),reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'))");
  const capture=async candidate=>withRecoveryBackupLease(await connect(target),'10000000-0000-4000-8000-000000000001',new AbortController().signal,async lease=>(await lease.capture((snapshot,signal)=>captureRecoverySchemaCatalog(snapshot,signal,candidate))).value);
  const raw=await capture(),before=await capture('ownerOpening');assert.equal(raw.sha256,before.sha256);
  await admin.query("ALTER TABLE crest.owner_capital_return_reversals DROP CONSTRAINT owner_capital_return_reversals_reason_check;ALTER TABLE crest.owner_capital_return_reversals ADD CONSTRAINT owner_capital_return_reversals_reason_check CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]')");
  assert.notEqual((await capture()).sha256,raw.sha256);assert.deepEqual(await capture('ownerOpening'),before);
  await admin.query('ALTER TABLE crest.owner_capital_return_reversals RENAME CONSTRAINT owner_capital_return_reversals_reason_check TO owner_capital_return_reversals_reason_changed');
  await assert.rejects(capture('ownerOpening'));
  await admin.query("ALTER TABLE crest.owner_capital_return_reversals DROP CONSTRAINT owner_capital_return_reversals_reason_changed;ALTER TABLE crest.owner_capital_return_reversals ADD CONSTRAINT owner_capital_return_reversals_reason_check CHECK(char_length(reason)>=1 AND char_length(reason)<=1001 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]')");
  await assert.rejects(capture('ownerOpening'));
 }finally{await admin?.end();await cluster.close();}
});
