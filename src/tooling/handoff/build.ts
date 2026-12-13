import 'server-only';
import { verifyPortableVolumes } from '../verify-portable-volumes.ts';
import { financialOriginal } from './sources.ts';
import { newDelivery, json, sha256 } from './files.ts';
import { createHandoffStage } from './store.ts';
import type { Books } from './store.ts';
import { statements, statementTables } from './books.ts';
import { positions } from './subledgers.ts';
import { activityTables } from './activity.ts';
import { scheduleTables } from './schedules.ts';
import { selectedLedger } from './ledger.ts';
import { describeCoverage } from './coverage.ts';
import type { Coverage } from './coverage.ts';
import { writeAnalysis } from './excel.ts';
import { csvBlocks } from './csv.ts';
import type { Section } from './csv.ts';
import { printContext } from './pdf-page.ts';
import { printSummary } from './pdf-summary.ts';
import { printTables } from './pdf-detail.ts';
import type { Parameters, Dataset } from './model.ts';
import { checkDates, dataset, requireHandoff as check } from './model.ts';

function description(coverage: Coverage) {
  const text = (table: Dataset) => Array.from(table.rows, (r) => r.topic + '\n' + r.details).join('\n\n');
  return (
    [
      'CREST OS  /  ACCOUNTANT HANDOFF',
      text(coverage.readme),
      'REVIEW NOTES',
      text(coverage.warnings),
      'FILE GUIDE',
      'Open statements.pdf first. Analysis workbooks contain the selected reports. The reports directory contains matching exact CSV parts and detail PDFs. The evidence directory contains normalized financial history, including context outside the period for positions, approvals and corrections. Attachment paths are listed in the inventory.',
      'The file manifest lists columns, parts, row counts and SHA-256 checksums. Check the manifest against a digest obtained separately from the owner before relying on the files. File integrity does not certify that all business activity was entered.',
      'Join the GL by line_id to journal_lines.id, entry_id to journal_entries.id, event_id to financial_events.id and group_id to atomic_finance_groups.id. Use movement and source IDs to trace origins, ranges, applications, corrections, agreements and approvals. Reconciliation and reversal histories are retained. Account labels are current at the snapshot.',
      'Read CSV as UTF-8 with CRLF record boundaries, comma separators, double-quoted fields and doubled quotes. Import IDs, decimals and timestamps as text. Each companion escapes map lists a one-based data row within that part and the column name. Remove the first apostrophe for marked cells only. Decode a lone backslash followed by capital N as null, then reduce each doubled backslash to one. Empty strings are distinct. All cents are exact signed integers in USD. Dates are ISO calendar dates. Instants are UTC.',
      'Protected finance documents can be sensitive. Open only on a controlled device. Never use an incomplete directory or send an unreviewed folder.',
    ].join('\n\n') + '\n'
  );
}

function attachments(books: Books, included: boolean) {
  return dataset(
    'attachments',
    'Documents',
    'All finance uploads in this snapshot. A reservation alone supplies no original.',
    'source attachment_id status recorded_at media_type bytes sha256 path source_links original_filename_status',
    books.inventory.map((a) => ({
      source: a.sourceTable,
      attachment_id: a.attachmentId,
      status: a.original ? (included ? 'Included' : 'Records only') : 'Pending',
      recorded_at: a.recordedAt,
      media_type: a.mediaType,
      bytes: String(a.byteSize),
      sha256: a.original?.sha256 ?? null,
      path: included && a.original ? a.original.path : null,
      source_links: JSON.stringify(a.references),
      original_filename_status: a.originalFilenameStatus,
    })),
  );
}
function supportingRows(books: Books, name: string) {
  // Exclude unrelated contact details and unbilled commercial terms.
  if (name === 'customers')
    return books.query(`SELECT * FROM customers WHERE id IN (
 SELECT customer_id FROM invoices UNION SELECT customer_id FROM payments UNION SELECT customer_id FROM customer_fund_lots
 UNION SELECT customer_id FROM receivable_items UNION SELECT customer_id FROM opening_posted_components
 ) ORDER BY id`);
  if (name === 'jobs')
    return books.query(`SELECT * FROM jobs WHERE id IN (
 SELECT job_id FROM invoices UNION SELECT job_id FROM work_scope_outcomes UNION SELECT job_id FROM leg_job_allocations
 ) ORDER BY id`);
  if (name === 'agreements')
    return books.query(
      'SELECT * FROM agreements WHERE id IN (SELECT agreement_id FROM invoice_items) ORDER BY id',
    );
  return books.evidence(name);
}
async function evidence(out: Awaited<ReturnType<typeof newDelivery>>, books: Books) {
  const index: Section[] = [];
  const dictionary = [];
  for (const [name, source] of books.sources) {
    const data = dataset(
      name,
      name,
      'Financial source and linking evidence at snapshot',
      source.columns,
      supportingRows(books, name),
    );
    for await (const block of csvBlocks(out, data, 'evidence', index))
      check(block.data.length === block.portion.rows);
    dictionary.push({
      section: name,
      source: source.source,
      primaryKey: source.keys,
      types: Object.fromEntries(source.columns.map((key) => [key, source.types[key]])),
    });
  }
  const sources = new Set(dictionary.map((d) => d.source));
  const references = books.controls.foreignKeys.filter(
    ([left, , right]) => sources.has(left) && sources.has(right),
  );
  await out.write(
    'evidence/dictionary.json',
    json({
      dictionary,
      references,
      referenceOrder: ['from_source', 'from_columns', 'to_source', 'to_columns'],
      note: 'Selected dimensions and audit rows are limited to accounting context. Use the separate all-history business export for other records.',
    }),
  );
  return index;
}

export async function buildHandoff(options: Parameters, signal: AbortSignal) {
  const { records, manifestSha256, dates, output } = options;
  checkDates(dates);
  check(/^[0-9a-f]{64}$/.test(manifestSha256) && records && output);
  const include = 'originals' in options.evidence;
  check(include ? !!options.evidence.originals : options.evidence.recordsOnly === true);
  const out = await newDelivery(output, signal);
  let delivered = 0;
  const stage = await createHandoffStage(
    out.folder,
    dates,
    async (file, bytes) => {
      if (!financialOriginal(file.kind)) return;
      check(file.sha256 === sha256(bytes) && bytes.length === file.byteSize);
      await out.write(file.path, bytes);
      delivered++;
    },
    signal,
  );
  async function assemble() {
    const verified = await verifyPortableVolumes(
      {
        records,
        manifestSha256,
        stage: stage.receiver,
        ...('originals' in options.evidence ? { originals: options.evidence.originals } : {}),
      },
      signal,
    );
    const books = stage.committed();
    const report = statements(books);
    const positionsAtCutoff = positions(books, report);
    const generatedAt = new Date().toISOString();
    const info = describeCoverage(books, report, positionsAtCutoff, include, generatedAt);
    check(delivered === info.coverage.attachments);
    const analysis = [
      info.warnings,
      info.controls,
      ...statementTables(books, report),
      selectedLedger(books, report),
      ...positionsAtCutoff.lists,
      ...activityTables(books, report),
      ...scheduleTables(books),
      info.suspense,
      attachments(books, include),
    ];
    const reports: Section[] = [];
    const sheets = await writeAnalysis(out, info.readme, analysis, reports);
    const print = await printContext(books, info, generatedAt);
    const statementsPdf = await printSummary(out, print, report, positionsAtCutoff, info);
    const detailPdfs = await printTables(out, print, reports);
    const normalized = await evidence(out, books);
    await out.write('README.txt', description(info));
    const {
      businessId,
      appReleaseId,
      sourceSchemaVersion,
      exportJobId,
      generationId,
      snapshotToken,
      observedAt,
      timezone,
      validation,
    } = books.root;
    return {
      businessId,
      business: info.business,
      currency: 'USD',
      timezone,
      dates,
      generatedAt,
      source: {
        manifestSha256,
        appReleaseId,
        sourceSchemaVersion,
        exportJobId,
        generationId,
        snapshotToken,
        observedAt,
        validation,
        verified,
      },
      coverage: info.coverage,
      controlTotals: [...info.controls.rows],
      reports,
      sheets,
      statementsPdf,
      detailPdfs,
      evidence: normalized,
      originalsRequested: include,
      backup: false,
      taxReturn: false,
    };
  }
  // Close and remove the private working index even when an export fails.
  // A seal is written only after the index and all incomplete work are gone.
  const body = await assemble().finally(stage.close);
  const seal = await out.seal(body);
  return { ...seal, exportJobId: body.source.exportJobId, coverage: body.coverage };
}
