import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { feeSourceJsonb, feeSourceSqlRow } from './fee-source-hashes.ts';
import { unclassifiedBusinessSourceInventory } from './unclassified-source-columns.ts';

type Source = Parameters<typeof feeSourceSqlRow>[0];
type Row = Parameters<typeof feeSourceSqlRow>[1];
type Input = Readonly<{ source: Source; row: Row }>;
const names = [
  'crest.financial_events',
  'crest.journal_entries',
  'crest.journal_lines',
  'crest.account_mapping_versions',
] as const;
const omitted = [
  [
    'owner_settlement_id',
    'owner_funding_correction_id',
    'owner_capital_return_reversal_id',
    'owner_actual_capital_return_id',
  ],
  [],
  ['custody_movement_id', 'owner_opening_obligation_id'],
  [],
] as const;
const required = () => {
  throw Error('UNCLASSIFIED_EMBEDDED_FEE_HASH_REQUIRED');
};

// Fingerprint interpretation only; financial admission and posting proof remain separate.
export function verifyUnclassifiedEmbeddedFeeHash(inputs: readonly Input[], expected: string) {
  if (inputs.length !== names.length || !/^[a-f0-9]{64}$/.test(expected)) required();
  const rows = inputs.map(({ source, row }, index) => {
    const descriptor = unclassifiedBusinessSourceInventory.find((item) => item.source === names[index]);
    if (!descriptor) return required();
    const extended =
      names[index] === 'crest.journal_lines' && source.columns.at(-1) === 'clearing_decision_id';
    if (
      !isDeepStrictEqual(
        source.columns,
        extended ? [...descriptor.columns, 'clearing_decision_id'] : descriptor.columns,
      )
    )
      required();
    const value = feeSourceSqlRow(source, row);
    if (extended) {
      if (source.types.clearing_decision_id !== 'uuid' || value.clearing_decision_id !== null) required();
      delete value.clearing_decision_id;
    }
    for (const column of omitted[index]!) {
      if (value[column] !== null) required();
      delete value[column];
    }
    return value;
  });
  const digest = (value: unknown) => createHash('sha256').update(feeSourceJsonb(value), 'utf8').digest('hex');
  if (digest(rows) === expected) return 'current173' as const;
  // Additive nullable columns do not rewrite fingerprints retained before upgrade.
  if (rows[0]!.unclassified_money_item_id !== null || rows[2]!.unclassified_money_item_id !== null)
    required();
  delete rows[0]!.unclassified_money_item_id;
  delete rows[2]!.unclassified_money_item_id;
  if (digest(rows) !== expected) required();
  return 'predecessor' as const;
}
