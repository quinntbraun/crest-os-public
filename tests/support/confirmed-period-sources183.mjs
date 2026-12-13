import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { verifyPeriodClosingCostHistory } from '../../src/bookkeeping/period-closing-cost-history.ts';
import { feeSourceSqlRow } from '../../src/bookkeeping/fee-source-hashes.ts';
import { postgresJsonb } from '../../src/bookkeeping/postgres-jsonb.ts';
import { closeProof, eventProofProfile } from '../../src/bookkeeping/period-close-proof.ts';

// Independently format the exact rows in the approved high-volume fixture.
// Use no SQL JSON or digest functions when reconstructing the event index.
export async function confirmedPeriodSources({ admin, business, source }) {
  const rows = async (sql, values = []) => (await admin.query(sql, values)).rows;
  const tables = [
    'financial_events',
    'journal_entries',
    'journal_lines',
    'expense_revisions',
    'posted_expenses',
    'expense_receipt_revisions',
    'supplier_payables',
    'supplier_bill_draft_revisions',
    'supplier_bill_originals',
  ];
  const sources = [];
  for (const table of tables) {
    const fields = await rows(
      'SELECT attname AS name,format_type(atttypid,NULL) AS type FROM pg_attribute WHERE attrelid=$1::regclass AND attnum>0 AND NOT attisdropped ORDER BY attnum',
      ['crest.' + table],
    );
    const columns = fields.map(({ name }) => name);
    assert(columns.length && columns.every((name) => /^[a-z0-9_]+$/.test(name)));
    const expressions = fields
      .map(({ name, type }) =>
        type === 'timestamp with time zone'
          ? `to_char("${name}" at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS "${name}"`
          : `"${name}"::text AS "${name}"`,
      )
      .join(',');
    const data = await rows(`SELECT ${expressions} FROM crest.${table} WHERE business_id=$1`, [business]);
    sources.push({
      source: 'crest.' + table,
      columns,
      types: Object.fromEntries(fields.map(({ name, type }) => [name, type])),
      rows: data,
    });
  }
  const operations = new Map(
    (
      await rows(
        `SELECT operation_id,state,command_type,business_id,to_char(committed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS committed_at FROM crest_private.operations WHERE business_id=$1`,
        [business],
      )
    ).map((r) => [r.operation_id, r]),
  );
  const capture = { businessId: business, sources },
    costs = source.snapshot.components.costs;
  const [{ at }] = await rows(
    `SELECT to_char(clock_timestamp() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS at`,
  );
  const verify = () => verifyPeriodClosingCostHistory(capture, costs, at, operations);
  const evidence = verify();
  const sample = sources[4].rows[0],
    original = sample.gross_cents;
  sample.gross_cents = String(BigInt(original) + 1n);
  assert.throws(verify);
  sample.gross_cents = original;
  const [events, entries, lines] = sources;
  const ordered = (a, b) => a.id.localeCompare(b.id);
  const journals = new Map(entries.rows.map((j) => [j.event_id, feeSourceSqlRow(entries, j)]));
  const postings = Map.groupBy(
    lines.rows.sort(ordered).map((l) => {
      const value = feeSourceSqlRow(lines, l);
      assert.equal(value.clearing_decision_id, null);
      delete value.clearing_decision_id;
      return value;
    }),
    (l) => l.entry_id,
  );
  function* fingerprints() {
    for (const e of events.rows.sort(
      (a, b) => a.effective_on.localeCompare(b.effective_on) || ordered(a, b),
    )) {
      const journal = journals.get(e.id);
      const material = [
        feeSourceSqlRow(events, e),
        journal ? [journal] : [],
        journal ? postings.get(journal.id) : [],
      ];
      const sha = createHash('sha256').update(postgresJsonb(material)).digest('hex');
      yield [e.effective_on, e.id, sha].join(':');
    }
  }
  const proof = closeProof(eventProofProfile, fingerprints());
  assert.deepEqual(proof, source.snapshot.postedEvents);
  return { costs: evidence.postedCostCount, events: proof.count, changedCentRefused: true };
}
