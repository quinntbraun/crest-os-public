import 'server-only';
import { createHash } from 'node:crypto';
import { customerUuid } from '../customer/customer-contract.ts';
import type { BusinessStreamRow as Row } from '../security/business-source-stream.ts';
import { parseCsvEvidence, csvBookRows } from './statement-csv-contract.ts';
import { postgresJsonb } from './postgres-jsonb.ts';

const digest = (value: unknown) => createHash('sha256').update(postgresJsonb(value)).digest('hex');
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('STATEMENT_SOURCE_PROOF_REQUIRED');
}
function id(value: unknown) {
  check(customerUuid(value));
  return value;
}
function integer(value: unknown) {
  check(typeof value === 'string' && /^(0|-?[1-9][0-9]*)$/.test(value));
  return BigInt(value);
}
function put<T>(m: Map<string, T>, k: string, v: T) {
  check(!m.has(k));
  m.set(k, v);
}

export const csvProofSources = [
  'crest.statement_csv_batches',
  'crest.statement_csv_entries',
  'crest.money_channel_versions',
  'crest_private.operations',
  'crest.statement_imports',
  'crest.statement_import_rows',
] as const;

// Use the original SQL scalar types and sort statement rows by UUID. Rebuild the
// operation hash as well as the row digest: deleting all CSV evidence must not
// turn a mapped import into an apparently valid manual transcription.
export function statementFileHistory(business: string) {
  const batches = new Map<string, Row>(),
    sources = new Map<string, Row[]>(),
    channels = new Map<string, Row>();
  const statements = new Map<string, Row>(),
    operations = new Map<string, Row>(),
    rows = new Map<string, Row[]>();
  const sourceIds = new Set<string>();
  function group(m: Map<string, Row[]>, key: string, v: Row) {
    const a = m.get(key);
    if (a) a.push(v);
    else m.set(key, [v]);
  }
  function batch(table: string, values: readonly Row[]) {
    if (!csvProofSources.some((s) => s === table)) return;
    for (const row of values) {
      if (table === 'crest_private.operations' && row.command_type !== 'finance.statement.stage') continue;
      check(row.business_id === business);
      const k = id(row.id);
      switch (table) {
        case 'crest.statement_csv_batches':
          put(batches, k, row);
          break;
        case 'crest.statement_csv_entries':
          check(!sourceIds.has(k));
          sourceIds.add(k);
          group(sources, id(row.statement_id), row);
          break;
        case 'crest.money_channel_versions':
          put(channels, k, row);
          break;
        case 'crest_private.operations':
          put(operations, id(row.operation_id), row);
          break;
        case 'crest.statement_imports':
          put(statements, k, row);
          break;
        case 'crest.statement_import_rows':
          group(rows, id(row.statement_id), row);
          break;
      }
    }
  }
  function verifyFile(s: Row, header: Row, booked: unknown, manual: string) {
    const statementId = id(s.id);
    check(
      header.account_id === s.account_id &&
        header.operation_id === s.operation_id &&
        typeof header.mapping === 'string',
    );
    const list = sources.get(statementId);
    check(list && list.length <= 250);
    const links: unknown[] = [];
    const entries = list
      .sort((a, b) => Number(a.source_row) - Number(b.source_row))
      .map((r, index) => {
        check(
          String(index + 2) === r.source_row &&
            r.account_id === s.account_id &&
            r.provider === header.provider,
        );
        const excluded = r.repeat_of !== null || r.entry_state === 'pending' || r.entry_state === 'metadata';
        check((r.decision === 'excluded') === excluded);
        if (r.decision === 'alias') {
          const prior = id(r.prior_statement_id),
            key = id(r.prior_id);
          const target = rows.get(prior)?.find((t) => t.id === key);
          check(
            prior !== statementId &&
              statements.get(prior)?.account_id === s.account_id &&
              target &&
              target.signed_cents === r.signed_cents &&
              target.statement_on === r.statement_on,
          );
          const original = sources.get(prior)?.find((e) => e.id === key);
          if (original) check(original.entry_state === r.entry_state && original.prior_id === null);
        } else
          check(
            r.prior_id === null &&
              r.prior_statement_id === null &&
              (excluded || r.decision === 'new' || r.decision === 'distinct'),
          );
        if (r.decision === 'alias' || r.decision === 'distinct')
          links.push({ record: index + 2, id: r.prior_id, statementId: r.prior_statement_id });
        return {
          id: r.id,
          externalId: r.external_id,
          state: r.entry_state,
          statementOn: r.statement_on,
          signedCents: r.signed_cents,
          repeatOf: r.repeat_of === null ? null : Number(integer(r.repeat_of)),
        };
      });
    const file = parseCsvEvidence({
      input: { provider: header.provider, mapping: JSON.parse(header.mapping), entries },
      reviewSha256: header.review_sha256,
      links,
    });
    const active = csvBookRows(file.input).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    check(postgresJsonb(active) === postgresJsonb(booked) && digest(file) === header.content_sha256);
    return digest([manual, file]);
  }
  function finish() {
    check(batches.size === sources.size && statements.size === operations.size);
    const identities = new Set<string>();
    for (const key of sources.keys()) check(batches.has(key) && statements.has(key));
    for (const key of rows.keys()) check(statements.has(key));
    for (const [key, s] of statements) {
      const channel = channels.get(id(s.channel_version_id)),
        op = operations.get(id(s.operation_id));
      check(
        channel &&
          op &&
          channel.account_id === s.account_id &&
          op.actor_id === s.created_by &&
          op.state === 'committed' &&
          channel.ownership_scope === 'dedicated_business' &&
          channel.active === 'true' &&
          typeof s.starts_on === 'string' &&
          typeof s.ends_on === 'string',
      );
      const ordered = (rows.get(key) ?? [])
        .map((r) => ({ id: id(r.id), statementOn: r.statement_on, signedCents: r.signed_cents }))
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      let total = 0n;
      for (const row of ordered) {
        check(
          typeof row.statementOn === 'string' &&
            row.statementOn >= s.starts_on &&
            row.statementOn <= s.ends_on &&
            row.signedCents !== '0',
        );
        total += integer(row.signedCents);
      }
      check(
        total === integer(s.signed_rows_cents) &&
          String(ordered.length) === s.row_count &&
          digest(ordered) === s.rows_sha256 &&
          new Set(ordered.map((r) => r.id)).size === ordered.length,
      );
      const manual = digest([
        'finance.statement.stage',
        1,
        business,
        id(s.created_by),
        id(op.recovery_epoch),
        key,
        id(channel.channel_id),
        integer(channel.version),
        s.starts_on,
        s.ends_on,
        integer(s.opening_cents),
        integer(s.closing_cents),
        s.file_sha256,
        s.date_convention,
        s.completeness_evidence,
        ordered,
      ]);
      const header = batches.get(key);
      check(op.payload_hash === (header ? verifyFile(s, header, ordered, manual) : manual));
      check(!identities.has(s.operation_id!));
      identities.add(s.operation_id!);
    }
    return { mapped: batches.size, sourceRows: sourceIds.size, statements: statements.size };
  }
  return { batch, finish };
}
