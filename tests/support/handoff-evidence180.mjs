import { mkdtemp, readFile, writeFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { PDFiumLibrary } from '@hyzyla/pdfium';
import ExcelJS from 'exceljs';
import { buildHandoff } from '../../src/tooling/handoff/build.ts';
import { verifyHandoff } from '../../src/tooling/handoff/files.ts';
import { dateAt } from '../../src/tooling/handoff/model.ts';
import { readHandoffCsv } from '../../src/security/current-business-source-csv.ts';

export async function exerciseAccountantPackage(admin, records, manifestSha256) {
  const scratch = await mkdtemp(join(tmpdir(), 'crest-handoff-test-'));
  const read = async (name) => JSON.parse(await readFile(name, 'utf8'));
  const root = await read(join(records, 'source_manifest.json'));
  const asOf = dateAt(root.timezone)(root.observedAt);
  const from = root.sourceSchemaVersion >= 181 ? '1900-01-01' : asOf;
  const signal = AbortSignal.timeout(90000);
  try {
    const output = join(scratch, 'review');
    const args = {
      records,
      manifestSha256,
      dates: { from, through: asOf, asOf },
      output,
      evidence: { recordsOnly: true },
    };
    const result = await buildHandoff(args, signal);
    const manifest = await read(join(output, 'manifest.json'));
    assert.equal(manifest.source.snapshotToken, root.snapshotToken);
    assert.equal(manifest.source.manifestSha256, manifestSha256);
    assert.equal(manifest.source.observedAt, root.observedAt);
    assert.equal(manifest.source.generationId, root.generationId);
    assert.equal(manifest.coverage.attachments, 0);
    assert.equal(manifest.originalsRequested, false);
    assert(!manifest.files.some((f) => /session|credential|service_photo|\\.sqlite/.test(f.path)));
    await assert.rejects(access(join(output, 'private-index.sqlite')), { code: 'ENOENT' });
    const verified = await verifyHandoff(output, result.sha256, signal);
    assert.equal(verified.files, result.files);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(join(output, 'analysis_001.xlsx'));
    for (const name of [
      'Read Me',
      'Coverage',
      'Controls',
      'Chart',
      'Trial Balance',
      'GL',
      'P&L',
      'Balance Sheet',
      'AR Aging',
      'Customer Funds',
      'Payables',
      'Invoices',
      'Credits',
      'Receipts',
      'Allocations',
      'Tips',
      'Refunds',
      'Transfers',
      'Expenses',
      'Reconciliation',
      'Opening',
      'Mileage',
      'Assets',
      'Policies',
      'Corrections',
    ]) {
      const sheet = workbook.getWorksheet(name);
      assert(sheet, name);
      assert.equal(sheet.views[0].state, 'frozen');
    }
    const csv = async (key) => {
      const table = manifest.reports.find((r) => r.key === key),
        out = [];
      for (const part of table.parts) {
        assert.equal(part.firstRow, out.length + 1);
        out.push(
          ...readHandoffCsv(
            await readFile(join(output, part.csv), 'utf8'),
            table.columns.map((c) => c.key),
            part.escapeMap ? await read(join(output, part.escapeMap)) : [],
          ),
        );
      }
      assert.equal(table.rows, out.length);
      return out;
    };
    const lines = await csv('general_ledger');
    const expected = (
      await admin.query(
        `WITH posted AS (
    SELECT l.id line_id,l.debit_cents,l.credit_cents,e.effective_on,
    sum(l.debit_cents::numeric-l.credit_cents::numeric) OVER(PARTITION BY l.account_id ORDER BY e.effective_on,
     g.commit_sequence,e.event_sequence,j.entry_sequence,l.id ROWS UNBOUNDED PRECEDING) running
    FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
    JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
    JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id WHERE l.business_id=$1)
   SELECT line_id,debit_cents::text,credit_cents::text,running::text AS running_net_debit_cents
   FROM posted WHERE effective_on BETWEEN $3 AND $2 ORDER BY line_id`,
        [root.businessId, asOf, from],
      )
    ).rows;
    const actual = lines
      .map(({ line_id, debit_cents, credit_cents, running_net_debit_cents }) => ({
        line_id,
        debit_cents,
        credit_cents,
        running_net_debit_cents,
      }))
      .sort((a, b) => a.line_id.localeCompare(b.line_id, 'en'));
    assert.deepEqual(actual, expected);
    if (root.sourceSchemaVersion >= 183) {
      const prior = await csv('earlier_payments');
      const expectedPrior = await admin.query(
        'SELECT id,kind,cents::text amount_cents,source_sha256 FROM crest.legacy_settlements WHERE business_id=$1 AND effective_on BETWEEN $2 AND $3 ORDER BY id',
        [root.businessId, from, asOf],
      );
      assert.deepEqual(
        prior
          .map(({ id, kind, amount_cents, source_sha256 }) => ({ id, kind, amount_cents, source_sha256 }))
          .sort((a, b) => a.id.localeCompare(b.id, 'en')),
        expectedPrior.rows,
      );
      for (const r of prior) {
        assert(r.case_reference && r.original_date && r.receipt_reference && r.source_ledger);
        assert.equal(Boolean(r.event_id), r.kind !== 'register');
      }
    }
    if (root.sourceSchemaVersion >= 182) {
      const checks = await csv('check_deposits');
      const items = await admin.query(
        `SELECT d.leg_id, d.sequence::text, coalesce(d.payment_id,d.opening_component_id) item_id
       FROM crest.deposit_check_items d JOIN crest.business_transfer_legs l ON (l.business_id,l.id)=(d.business_id,d.leg_id)
       WHERE d.business_id=$1 AND l.actual_on<=$2 ORDER BY d.leg_id,d.sequence`,
        [root.businessId, asOf],
      );
      assert.deepEqual(
        checks
          .map(({ leg_id, sequence, item_id }) => ({ leg_id, sequence, item_id }))
          .sort((a, b) => a.leg_id.localeCompare(b.leg_id, 'en') || Number(a.sequence) - Number(b.sequence)),
        items.rows,
      );
      for (const item of checks) assert(item.payer && item.check_number && item.amount_cents);
      const vouchers = await csv('cash_vouchers');
      const cash = await admin.query(
        "SELECT id FROM crest.external_money_evidence WHERE business_id=$1 AND provider_namespace='physical_cash' AND id_namespace='cash_voucher' AND confirmed_on<=$2 ORDER BY id",
        [root.businessId, asOf],
      );
      assert.deepEqual(
        vouchers.map((x) => x.evidence_id).sort(),
        cash.rows.map((x) => x.id),
      );
    }
    if (root.sourceSchemaVersion >= 181) {
      const reviews = await csv('reviewed_entries');
      const sources = await admin.query(
        'SELECT id,kind,source_sha256 FROM crest.book_adjustments WHERE business_id=$1 AND effective_on<=$2 ORDER BY id',
        [root.businessId, asOf],
      );
      assert.deepEqual(
        reviews
          .map(({ id, kind, source_sha256 }) => ({ id, kind, source_sha256 }))
          .sort((a, b) => a.id.localeCompare(b.id, 'en')),
        sources.rows,
      );
      if (reviews.length) {
        assert.equal(
          new Set(lines.map((row) => row.book_adjustment_id).filter(Boolean)).size,
          reviews.length,
        );
        const assets = await csv('assets');
        for (const r of reviews.filter((r) => r.kind === 'asset_purchase' || r.kind === 'prepayment'))
          assert(assets.some((a) => a.asset_id && a.basis_cents && a.origin_id === r.id));
        const counts = await csv('suspense');
        const excess = reviews.find((r) => r.kind === 'excess_count');
        if (excess) assert(counts.some((row) => row.item_id === excess.id && row.balance_cents === '43'));
      }
    }
    assert.equal(workbook.getWorksheet('GL').rowCount, lines.length + 1);
    assert.equal(
      (await csv('controls')).find((c) => c.test === 'Accounting equation difference').amount_cents,
      '0',
    );
    const library = await PDFiumLibrary.init({
      wasmBinary: await readFile(new URL(import.meta.resolve('@hyzyla/pdfium/pdfium.wasm'))),
    });
    try {
      for (const item of [manifest.statementsPdf, ...manifest.detailPdfs]) {
        const pdf = await library.loadDocument(await readFile(join(output, item.path)));
        try {
          assert.equal(pdf.getPageCount(), item.pages);
          for (let i = 0; i < item.pages; i++) {
            const page = pdf.getPage(i);
            try {
              const text = page.getText();
              assert(text.includes(item.title));
              assert(text.includes(asOf));
              assert(text.includes('Page ' + (i + 1)));
            } finally {
              page.close();
            }
          }
        } finally {
          pdf.destroy();
        }
      }
    } finally {
      library.destroy();
    }
    const damaged = join(output, 'evidence', 'journal_lines_00001.csv');
    await writeFile(damaged, 'truncated');
    await assert.rejects(verifyHandoff(output, result.sha256, signal));
    const incomplete = join(scratch, 'partial');
    await assert.rejects(
      buildHandoff({ ...args, output: incomplete, manifestSha256: '0'.repeat(64) }, signal),
    );
    await assert.rejects(access(join(incomplete, 'manifest.json')), { code: 'ENOENT' });
    await assert.rejects(access(join(incomplete, 'private-index.sqlite')), { code: 'ENOENT' });
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}
