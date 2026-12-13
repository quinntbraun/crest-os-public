import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import pg from 'pg';
import { operationalBackupAudit } from '../../scripts/operational-backup-audit178.mjs';
import { createRecoveryAudit } from '../../src/tooling/recovery-publication-audit.ts';
import { createRecoveryMonitorAttempt, signalVerifiedRecovery } from '../../src/tooling/recovery-monitor.ts';
import { reconcilePublishedPoint } from '../../src/tooling/recovery-publication.ts';
import { parseRecoveryStatus } from '../../src/operations/recovery-status-contract.ts';
import { localRecoveryVault } from './recovery-publication-vault.mjs';
import { acceptedSample, signedSamplePoint } from './recovery-publication-sample.mjs';
import { volumeIdentity } from './capacity-bookings.mjs';

export async function provisionAudit(f) {
  const { client, business } = f;
  const { host, port, database } = client.connectionParameters;
  assert.equal(process.env.CREST_ENV, 'test');
  assert.equal(host, '127.0.0.1');
  assert.match(database, /^crest_migrate_[0-9a-f]{16}$/);
  if (!(await client.query("SELECT to_regclass('crest.backup_runs') AS source")).rows[0].source) {
    await client.query('BEGIN;' + (await operationalBackupAudit()) + '\nCOMMIT;');
  }
  async function login(mode) {
    const user = 'fictional_audit_' + randomBytes(6).toString('hex');
    const password = randomBytes(24).toString('hex');
    const role = 'crest_backup_audit_' + mode;
    await client.query(
      'CREATE ROLE ' +
        user +
        " LOGIN NOINHERIT PASSWORD '" +
        password +
        "'; GRANT " +
        role +
        ' TO ' +
        user +
        ' WITH INHERIT FALSE, SET TRUE;',
    );
    return () =>
      new pg.Client({
        host,
        port,
        database,
        user,
        password,
        options: '-c role=' + role,
        connectionTimeoutMillis: 5000,
        query_timeout: 10000,
      });
  }
  const connections = { writer: await login('writer'), reader: await login('reader') };
  const sample = acceptedSample(business),
    audit = createRecoveryAudit(connections, sample.edition);
  return { audit, sample, connections };
}

export async function exerciseAudit(f, ready) {
  const { client, business } = f;
  const { audit, sample, connections } = ready;
  const vault = await localRecoveryVault(),
    identity = await volumeIdentity(f);
  const signal = AbortSignal.timeout(90000);
  async function status(scope = 'complete', businessId = business) {
    const args = identity.auth().slice(0, 7);
    await client.query('BEGIN;SET LOCAL ROLE crest_web');
    try {
      const { rows } = await client.query(
        'SELECT crest_commands.read_recovery_status($1,$2,$3,$4,$5,$6,$7,$8,$9) AS result',
        [...args, businessId, scope],
      );
      return parseRecoveryStatus(rows[0].result, businessId);
    } finally {
      await client.query('ROLLBACK');
    }
  }
  const stamp = () => new Date(Date.now() - 1000).toISOString();
  try {
    assert.equal((await status()).lastAttempt, null);
    await assert.rejects(status('all'));
    await assert.rejects(status('complete', randomUUID()));
    const created = await signedSamplePoint(vault, sample, signal);
    const { pointId, receipt, startedAt, selected, catalog } = created;
    const events = [];
    const monitor = createRecoveryMonitorAttempt(
      'https://hc-ping.com/' + randomUUID(),
      { runId: pointId, startedAt },
      async (url, init) => {
        events.push({ url: String(url), body: JSON.parse(init.body) });
        return new Response('OK');
      },
    );
    await monitor.start(signal);
    await assert.rejects(signalVerifiedRecovery(monitor, { ...selected, completeBackup: true }, signal));
    assert.equal(events.length, 1);
    const stale = await audit.failure({ startedAt, pointId }, 'OUTCOME_UNKNOWN', signal);
    assert.equal((await status()).unresolved, 1);
    assert.deepEqual(await audit.anchors(signal), []);
    await assert.rejects(
      audit.complete({ pointId, startedAt }, { ...selected }, catalog, sample.approval, signal),
    );
    await assert.rejects(
      audit.complete(
        { pointId, startedAt, previousResultId: stale.id },
        selected,
        catalog,
        sample.approval,
        signal,
      ),
    );
    const input = {
      reader: vault.reader,
      approval: sample.approval,
      verificationKey: sample.publisher.publicKey,
      audit,
      pointId,
      startedAt,
      expectedMarkerSha256: receipt.sha256,
    };
    await assert.rejects(reconcilePublishedPoint({ ...input, expectedMarkerSha256: '0'.repeat(64) }, signal));
    const confirmed = await reconcilePublishedPoint(input, signal);
    assert.equal(confirmed.completeBackup, true);
    assert.equal((await reconcilePublishedPoint(input, signal)).alreadyRecorded, true);
    const statusNow = await status();
    assert.equal(statusNow.unresolved, 0);
    assert.equal(statusNow.lastAttempt.state, 'success');
    assert.equal(statusNow.lastComplete.objects, '1');
    assert.equal(statusNow.lastComplete.intraday, 1);
    assert.equal(statusNow.lastComplete.snapshotAt, created.point.snapshotAt);
    assert.equal((await status('scheduling')).lastComplete, null);
    assert(!JSON.stringify(statusNow).includes(receipt.versionId));
    assert.equal((await audit.anchors(signal))[0].sha256, receipt.sha256);
    const success = await signalVerifiedRecovery(monitor, confirmed, signal);
    assert.equal(success.acknowledged, true);
    assert.deepEqual(events[1].body, { runId: pointId, at: confirmed.verifiedAt });
    assert(!events[1].url.includes('/start'));
    assert(!events[1].url.includes('/fail'));
    await assert.rejects(signalVerifiedRecovery(monitor, confirmed, signal));
    await assert.rejects(monitor.fail({ failedAt: new Date().toISOString(), category: 'capture' }, signal));
    assert.equal(events.length, 2);
    for (const [mode, sql] of [
      ['reader', 'DELETE FROM crest.backup_runs'],
      ['writer', 'SELECT * FROM crest.backup_runs'],
      ['writer', 'UPDATE crest.backup_runs SET state=state'],
      ['reader', 'TRUNCATE crest.backup_runs'],
      ['writer', 'INSERT INTO crest.backup_runs(recorded_by_role) VALUES (current_user)'],
    ]) {
      const db = connections[mode]();
      await db.connect();
      try {
        await assert.rejects(db.query(sql), (e) => e.code === '42501');
      } finally {
        await db.end();
      }
    }
    await assert.rejects(
      client.query('UPDATE crest.backup_runs SET state=state WHERE point_id=$1', [pointId]),
      (e) => e.code === '55000',
    );
    await audit.failure({ pointId: randomUUID(), startedAt: stamp() }, 'VAULT_FAILED', signal);
    const failed = await status();
    assert.equal(failed.lastAttempt.state, 'failed');
    assert.deepEqual(failed.lastComplete, statusNow.lastComplete);
    assert.equal(failed.failedWeek, 1);
  } finally {
    identity.destroy();
    await vault.close();
  }
}
