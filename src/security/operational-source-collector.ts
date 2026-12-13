import 'server-only';
import pg from 'pg';
import { Socket } from 'node:net';
import {volumeSourceProfile} from '../tooling/volume-history.ts';
import { customerUuid } from '../customer/customer-contract.ts';
import { schemaMigrationLock } from './schema-migration-lock.ts';
import { sourceExportRoleSql } from './source-export-role.ts';
import { captureSourceVolumes } from './source-volume-capture.ts';
import type { SourceVolumeCapture } from './source-volume-capture.ts';
import type { OperationalSourceCollector } from './business-source-export-worker.ts';

type Config = Readonly<{
  environment: 'test' | 'production';
  businessId: string;
  connectionString: string;
  migrationIdentity: readonly Readonly<{ version: string; name: string }>[];
  appReleaseId: string;
}>;
function check(value: unknown): asserts value {
  if (!value) throw Error('SOURCE_CAPTURE_REVIEW_REQUIRED');
}

export function createOperationalSourceCollector(config: Config): OperationalSourceCollector {
  const { environment, businessId, appReleaseId } = config;
  const profile=volumeSourceProfile(config.migrationIdentity);
  check(
    profile &&
      customerUuid(businessId) &&
      /^[a-f0-9]{40}$/.test(appReleaseId),
  );
  let connectionString: string;
  try {
    const url = new URL(config.connectionString);
    check(
      ['postgres:', 'postgresql:'].includes(url.protocol) &&
        url.username &&
        url.password &&
        url.pathname.length > 1 &&
        !url.search &&
        !url.hash,
    );
    if (environment === 'test') {
      check(
        ['127.0.0.1', '[::1]'].includes(url.hostname) && /^\/crest_migrate_[a-f0-9]{16}$/.test(url.pathname),
      );
    } else check(environment === 'production' && profile.registered);
    connectionString = url.toString();
  } catch {
    throw Error('SOURCE_CAPTURE_CONFIGURATION_REQUIRED');
  }
  let active = false;
  return Object.freeze({
    async capture(exportJobId: string, external: AbortSignal) {
      check(!active && !external.aborted);
      const timeout = AbortSignal.timeout(900000);
      const socket = new Socket();
      const client = new pg.Client({
        connectionString,
        ssl: environment === 'production' ? { rejectUnauthorized: true } : false,
        stream: () => socket,
        options: '-c role=crest_export',
        application_name: 'crest_volume_capture',
        connectionTimeoutMillis: 3000,
        statement_timeout: 60000,
        query_timeout: 62000,
        lock_timeout: 2000,
        idle_in_transaction_session_timeout: 60000,
      });
      active = true;
      let capture: SourceVolumeCapture | undefined;
      const peer = new AbortController();
      const signal = AbortSignal.any([external, timeout, peer.signal]);
      const fail = () => peer.abort();
      client.on('error', fail);
      client.once('end', fail);
      const abort = () => socket.destroy();
      signal.addEventListener('abort', abort, { once: true });
      try {
        await client.connect();
        signal.throwIfAborted();
        const role = await client.query(sourceExportRoleSql, ['crest_export']);
        check(role.rows.length === 1 && role.rows[0]?.allowed === true);
        await client.query('SELECT pg_advisory_lock_shared($1::integer,$2::integer)', [
          ...schemaMigrationLock,
        ]);
        check((await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY')).command === 'BEGIN');
        const query = async (sql: string, params: unknown[]) => {
          signal.throwIfAborted();
          const { rows } = await client.query(sql, params);
          signal.throwIfAborted();
          return rows;
        };
        capture = await captureSourceVolumes(businessId, appReleaseId, exportJobId, query, signal, profile.sourceSchemaVersion);
        check((await client.query('COMMIT')).command === 'COMMIT');
        signal.throwIfAborted();
        return capture;
      } catch {
        await capture?.dispose();
        throw Error('SOURCE_CAPTURE_REVIEW_REQUIRED');
      } finally {
        signal.removeEventListener('abort', abort);
        socket.destroy();
        await client.end().catch(() => {});
        active = false;
      }
    },
  });
}
