import {isVolumeEdition} from '../export/volume-edition.ts';
import { createHash } from 'node:crypto';
import type { RecoveryBackupSnapshot } from './recovery-backup-lease.ts';

const identifier = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const positive = /^[1-9][0-9]{0,79}$/;
type Entry = Readonly<{
  businessId: string;
  entryId: string;
  lineCount: string;
  debitCents: string;
  creditCents: string;
}>;

function ensure(condition: unknown): asserts condition {
  if (!condition) throw Error('RECOVERY_LEDGER_ENTRY_REQUIRED');
}

function posting(row: Record<string, unknown>): Entry {
  const {
    business_id: businessId,
    entry_id: entryId,
    line_count: lineCount,
    debit: debitCents,
    credit: creditCents,
  } = row;
  ensure(
    typeof businessId === 'string' &&
      identifier.test(businessId) &&
      typeof entryId === 'string' &&
      identifier.test(entryId),
  );
  ensure(
    typeof lineCount === 'string' &&
      positive.test(lineCount) &&
      typeof debitCents === 'string' &&
      positive.test(debitCents) &&
      debitCents === creditCents,
  );
  return Object.freeze({ businessId, entryId, lineCount, debitCents, creditCents });
}

// The pg_dump and row inventory retain every underlying entry and line. Large
// ledgers need a bounded independent control, without a second unbounded copy
// inside the encrypted manifest. The restore must reproduce its exact digest.
export async function recoveryLedgerEntries(query: RecoveryBackupSnapshot['query'], version: number) {
  const inlineLimit = isVolumeEdition(version) ? 4096 : 100000;
  const maxEntries = isVolumeEdition(version) ? 5000000 : inlineLimit;
  const retained: Entry[] = [];
  const digest = createHash('sha256');
  let entryCount = 0,
    lineCount = 0n,
    totalDebit = 0n,
    totalCredit = 0n;
  let previous = '';
  await query(`DECLARE crest_recovery_entries NO SCROLL CURSOR FOR
    SELECT e.business_id::text,e.id::text AS entry_id,count(l.id)::text AS line_count,
           coalesce(sum(l.debit_cents::numeric),0)::text AS debit,
           coalesce(sum(l.credit_cents::numeric),0)::text AS credit
    FROM crest.journal_entries e LEFT JOIN crest.journal_lines l
      ON l.business_id=e.business_id AND l.entry_id=e.id
    GROUP BY e.business_id,e.id ORDER BY e.business_id,e.id`);
  try {
    for (;;) {
      const { rows } = await query('FETCH FORWARD 2048 FROM crest_recovery_entries');
      if (!rows.length) break;
      for (const row of rows) {
        const entry = posting(row);
        const key = entry.businessId + entry.entryId;
        ensure(++entryCount <= maxEntries && key > previous);
        previous = key;
        totalDebit += BigInt(entry.debitCents);
        totalCredit += BigInt(entry.creditCents);
        lineCount += BigInt(entry.lineCount);
        digest.update(JSON.stringify(entry) + '\n');
        if (entryCount <= inlineLimit) retained.push(entry);
      }
    }
  } finally {
    await query('CLOSE crest_recovery_entries');
  }
  const entries =
    entryCount <= inlineLimit
      ? Object.freeze(retained)
      : Object.freeze({
          profile: 'crest.ordered-postings-sha256.v1' as const,
          entryCount: String(entryCount),
          lineCount: String(lineCount),
          sha256: digest.digest('hex'),
        });
  return { entries, totalDebit, totalCredit };
}
