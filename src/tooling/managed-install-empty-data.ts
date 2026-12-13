// Exact registered migration seeds and their own audit trail only; no owner/customer/session.
import { createHash } from 'node:crypto';
import { postgresJsonb } from '../bookkeeping/postgres-jsonb.ts';
export class ManagedInstallEmptyDataError extends Error {
  constructor() {
    super('MANAGED_INSTALL_EMPTY_DATA_REVIEW_REQUIRED');
    this.name = 'ManagedInstallEmptyDataError';
  }
}
function require(value: unknown): asserts value {
  if (!value) throw new ManagedInstallEmptyDataError();
}
const uuid = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
const timestamp = (value: unknown) =>
  typeof value === 'string' &&
  /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?:\.\d{1,6})?\+00$/.test(value) &&
  Number.isFinite(Date.parse(value));
const actorColumns = [
  'id',
  'kind',
  'display_label',
  'system_key',
  'auth_provider_issuer',
  'auth_user_id',
  'current_security_epoch',
  'disabled_at',
  'version',
  'created_at',
  'updated_at',
  'created_by',
  'updated_by',
  'origin',
  'operation_id',
  'import_row_id',
];
const capabilityColumns = [
  'id',
  'role',
  'capability',
  'created_at',
  'created_by',
  'origin',
  'operation_id',
  'import_row_id',
];
const capabilities = ['identity.read', 'identity.manage', 'crm.manage', 'finance.post', 'export.bulk'];
const eventColumns = [
  'id',
  'business_id',
  'created_at',
  'created_by',
  'origin',
  'operation_id',
  'import_row_id',
  'entity_kind',
  'entity_id',
  'entity_version',
  'action',
  'database_principal',
  'payload',
  'event_hash',
];
const normalizeInstant = (value: unknown) =>
  typeof value === 'string' ? value.replace('T', ' ').replace(/\+00:00$/, '+00') : undefined;
export function verifyManagedInstall176EmptyData(sql: string, listing: string, version: 176 | 177 | 178 | 179 | 180 | 181 | 182 | 183 | 184 = 176) {
  try {
    require(
      typeof sql === 'string' &&
        Buffer.byteLength(sql) <= 67108864 &&
        typeof listing === 'string' &&
        Buffer.byteLength(listing) <= 4194304,
    );
    const tableNames = [
      ...listing.matchAll(
        /^\d+; \d+ \d+ TABLE DATA (crest(?:_private|_commands)?) ([a-z_][a-z0-9_]*) [a-z_][a-z0-9_]*$/gm,
      ),
    ].map((match) => match[1] + '.' + match[2]);
    require(tableNames.length > 0 && new Set(tableNames).size === tableNames.length);
    const blocks = new Map<string, { columns: string[]; rows: string[][] }>();
    for (const match of sql.matchAll(
      /^COPY (crest(?:_private|_commands)?\.[a-z_][a-z0-9_]*) \(([a-z0-9_, "]+)\) FROM stdin;\r?\n([\s\S]*?)^\\\.\r?$/gm,
    )) {
      const name = match[1]!,
        data = match[3]!,
        columns = match[2]!.split(',').map((value) => value.trim().replace(/^"([a-z_][a-z0-9_]*)"$/, '$1')),
        rows =
          data === ''
            ? []
            : data
                .replace(/\r?\n$/, '')
                .split(/\r?\n/)
                .map((row) => row.split('\t'));
      require(
        tableNames.includes(name) &&
          !blocks.has(name) &&
          columns.every((column) => /^[a-z_][a-z0-9_]*$/.test(column)) &&
          new Set(columns).size === columns.length &&
          rows.every((row) => row.length === columns.length),
      );
      blocks.set(name, { columns, rows });
    }
    require(blocks.size === tableNames.length && blocks.has('crest.businesses'));
    const seeds = new Set([
      'crest_private.actors',
      'crest_private.role_capabilities',
      'crest_private.google_calendar_request_budget',
      'crest_private.login_limit_state',
      'crest_private.identity_events',
    ]);
    for (const [name, block] of blocks) if (!seeds.has(name)) require(block.rows.length === 0);
    const actor = blocks.get('crest_private.actors');
    require(actor && actor.columns.join(',') === actorColumns.join(',') && actor.rows.length === 1);
    const a = Object.fromEntries(actor.columns.map((column, index) => [column, actor.rows[0]![index]]));
    require(
      uuid(a.id) &&
        a.kind === 'system' &&
        a.display_label === 'Crest security bootstrap' &&
        a.system_key === 'security_bootstrap' &&
        a.auth_provider_issuer === '\\N' &&
        a.auth_user_id === '\\N' &&
        uuid(a.current_security_epoch) &&
        a.disabled_at === '\\N' &&
        a.version === '1' &&
        timestamp(a.created_at) &&
        timestamp(a.updated_at) &&
        a.created_by === a.id &&
        a.updated_by === a.id &&
        a.origin === 'system' &&
        a.operation_id === '\\N' &&
        a.import_row_id === '\\N',
    );
    const capability = blocks.get('crest_private.role_capabilities');
    require(
      capability &&
        capability.columns.join(',') === capabilityColumns.join(',') &&
        capability.rows.length === capabilities.length,
    );
    const ids = new Set(),
      seen = new Set();
    const originals = new Map<string, { kind: string; row: Record<string, string | undefined> }>();
    originals.set('actors:' + a.id, { kind: 'actors', row: a });
    for (const row of capability.rows) {
      const value = Object.fromEntries(capability.columns.map((column, index) => [column, row[index]]));
      require(
        uuid(value.id) &&
          !ids.has(value.id) &&
          value.role === 'owner' &&
          capabilities.includes(value.capability!) &&
          !seen.has(value.capability) &&
          timestamp(value.created_at) &&
          value.created_by === a.id &&
          value.origin === 'system' &&
          value.operation_id === '\\N' &&
          value.import_row_id === '\\N',
      );
      ids.add(value.id);
      seen.add(value.capability);
      originals.set('role_capabilities:' + value.id, { kind: 'role_capabilities', row: value });
    }
    const budget = blocks.get('crest_private.google_calendar_request_budget');
    require(
      budget &&
        budget.columns.join(',') === 'singleton' &&
        budget.rows.length === 1 &&
        budget.rows[0]!.join(',') === 't',
    );
    const login = blocks.get('crest_private.login_limit_state');
    require(
      login &&
        login.columns.join(',') === 'singleton,key_fingerprint' &&
        login.rows.length === 1 &&
        login.rows[0]!.join(',') === 't,\\N',
    );
    const events = blocks.get('crest_private.identity_events');
    require(events && events.columns.join(',') === eventColumns.join(',') && events.rows.length === 6);
    const audited = new Set(),
      eventIds = new Set();
    for (const row of events.rows) {
      const event = Object.fromEntries(events.columns.map((column, index) => [column, row[index]]));
      require(
        uuid(event.id) &&
          !eventIds.has(event.id) &&
          event.business_id === '\\N' &&
          timestamp(event.created_at) &&
          event.created_by === a.id &&
          event.origin === 'system' &&
          event.operation_id === '\\N' &&
          event.import_row_id === '\\N' &&
          event.entity_version === '1' &&
          event.action === 'INSERT' &&
          event.database_principal === 'supabase_admin' &&
          typeof event.payload === 'string' &&
          !event.payload.includes('\\') &&
          /^[a-f0-9]{64}$/.test(event.event_hash!),
      );
      const key = event.entity_kind + ':' + event.entity_id,
        original = originals.get(key);
      require(original && event.entity_kind === original.kind && !audited.has(key));
      const body = JSON.parse(event.payload) as Record<string, unknown>;
      require(
        body &&
          typeof body === 'object' &&
          !Array.isArray(body) &&
          Object.keys(body).sort().join(',') ===
            'action,after,before,businessId,createdBy,databasePrincipal,entityId,entityKind,entityVersion,id,operationId,recordedAt,schemaVersion' &&
          body.schemaVersion === 1 &&
          body.id === event.id &&
          body.businessId === null &&
          body.createdBy === a.id &&
          normalizeInstant(body.recordedAt) === event.created_at &&
          body.operationId === null &&
          body.entityKind === event.entity_kind &&
          body.entityId === event.entity_id &&
          body.entityVersion === 1 &&
          body.action === 'INSERT' &&
          body.databasePrincipal === event.database_principal &&
          body.before === null,
      );
      const after = body.after;
      require(
        after &&
          typeof after === 'object' &&
          !Array.isArray(after) &&
          Object.keys(after).sort().join(',') === Object.keys(original.row).sort().join(','),
      );
      for (const [column, value] of Object.entries(original.row)) {
        const actual = (after as Record<string, unknown>)[column];
        require(
          value === '\\N'
            ? actual === null
            : column === 'version'
              ? actual === 1
              : column === 'created_at' || column === 'updated_at'
                ? normalizeInstant(actual) === value
                : actual === value,
        );
      }
      require(
        postgresJsonb(body) === event.payload &&
          createHash('sha256').update(event.payload).digest('hex') === event.event_hash,
      );
      audited.add(key);
      eventIds.add(event.id);
    }
    require(audited.size === 6);
    return Object.freeze({
      profile: `crest.empty-managed-baseline${version}-data.v1` as const,
      tableCount: blocks.size,
      bootstrapRows: 14 as const,
      businessRows: 0 as const,
      ownerRows: 0 as const,
      securityEventRows: 6 as const,
      sourceAccepted: false as const,
      executionAuthorized: false as const,
    });
  } catch {
    throw new ManagedInstallEmptyDataError();
  }
}
