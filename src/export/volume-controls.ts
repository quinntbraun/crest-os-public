import { isVolumeEdition, type VolumeEdition } from './volume-edition.ts';
import { volumeFields } from './volume-tables.ts';
import { exactCustomerObject as exact, customerUuid } from '../customer/customer-contract.ts';
import type { BusinessStreamRow } from '../security/business-source-stream.ts';

export type VolumeAccount = Readonly<{
  accountId: string;
  code: string;
  name: string | null;
  type: string;
  role: string;
  normalSide: 'debit' | 'credit';
  lines: string;
  debitCents: string;
  creditCents: string;
}>;
export type VolumeControls = Readonly<{
  schemaVersion: 1;
  snapshotToken: string;
  business: { name: string | null; currency: 'USD'; timezone: string };
  entries: string;
  lines: string;
  debitCents: string;
  creditCents: string;
  accounts: readonly VolumeAccount[];
  foreignKeys: readonly [string, string[], string, string[]][];
}>;
const digits = (value: unknown): value is string =>
  typeof value === 'string' && /^(?:0|[1-9][0-9]{0,31})$/.test(value);
function check(value: unknown): asserts value {
  if (!value) throw Error('PORTABLE_CONTROLS_REQUIRED');
}
function keys(edition: VolumeEdition, name: unknown, columns: unknown): columns is string[] {
  const fields = typeof name === 'string' ? volumeFields(edition, name) : undefined;
  return (
    !!fields &&
    Array.isArray(columns) &&
    columns.length > 0 &&
    columns.length <= 32 &&
    new Set(columns).size === columns.length &&
    columns.every((column) => fields.includes(column))
  );
}
export function volumeControls(value: unknown, token: string, edition: VolumeEdition): VolumeControls {
  check(isVolumeEdition(edition));
  check(
    exact(value, [
      'schemaVersion',
      'snapshotToken',
      'business',
      'entries',
      'lines',
      'debitCents',
      'creditCents',
      'accounts',
      'foreignKeys',
    ]) &&
      value.schemaVersion === 1 &&
      value.snapshotToken === token &&
      /^[a-f0-9]{64}$/.test(token),
  );
  check(
    exact(value.business, ['name', 'currency', 'timezone']) &&
      (value.business.name === null || typeof value.business.name === 'string') &&
      value.business.currency === 'USD' &&
      typeof value.business.timezone === 'string',
  );
  check(
    digits(value.entries) &&
      digits(value.lines) &&
      digits(value.debitCents) &&
      value.debitCents === value.creditCents,
  );
  check(Array.isArray(value.accounts) && value.accounts.length <= 100000);
  const identities = new Set<string>();
  let lines = 0n,
    debit = 0n,
    credit = 0n;
  for (const account of value.accounts) {
    check(
      exact(account, [
        'accountId',
        'code',
        'name',
        'type',
        'role',
        'normalSide',
        'lines',
        'debitCents',
        'creditCents',
      ]),
    );
    check(
      customerUuid(account.accountId) &&
        !identities.has(account.accountId) &&
        typeof account.code === 'string' &&
        (account.name === null || typeof account.name === 'string') &&
        typeof account.type === 'string' &&
        typeof account.role === 'string' &&
        (account.normalSide === 'debit' || account.normalSide === 'credit'),
    );
    check(digits(account.lines) && digits(account.debitCents) && digits(account.creditCents));
    identities.add(account.accountId);
    lines += BigInt(account.lines);
    debit += BigInt(account.debitCents);
    credit += BigInt(account.creditCents);
  }
  check(lines === BigInt(value.lines) && debit === BigInt(value.debitCents) && credit === debit);
  check(
    Array.isArray(value.foreignKeys) && value.foreignKeys.length > 0 && value.foreignKeys.length <= 10000,
  );
  for (const relation of value.foreignKeys) {
    check(
      Array.isArray(relation) &&
        relation.length === 4 &&
        keys(edition, relation[0], relation[1]) &&
        keys(edition, relation[2], relation[3]) &&
        relation[1].length === relation[3].length,
    );
  }
  return value as VolumeControls;
}

// Compare the actual source rows with the separate restricted SQL aggregates.
// Use constant memory per account regardless of transaction count.
export function createVolumeLedger(controls: VolumeControls) {
  const balances = new Map(
    controls.accounts.map((account) => [
      account.accountId,
      { account, seen: false, lines: 0n, debit: 0n, credit: 0n },
    ]),
  );
  let entries = 0n,
    events = 0n,
    businesses = 0;
  return Object.freeze({
    batch(source: string, rows: readonly BusinessStreamRow[]) {
      switch (source) {
        case 'crest.businesses':
          for (const row of rows) {
            check(
              row.legal_name === controls.business.name &&
                row.currency === controls.business.currency &&
                row.timezone === controls.business.timezone,
            );
            businesses++;
          }
          break;
        case 'crest.accounts':
          for (const row of rows) {
            const account = balances.get(row.id ?? '');
            check(
              account &&
                !account.seen &&
                account.account.code === row.code &&
                account.account.type === row.account_type &&
                account.account.role === row.report_role &&
                account.account.normalSide === row.normal_side,
            );
            account.seen = true;
          }
          break;
        case 'crest.financial_events':
          for (const row of rows) if (row.zero_effect_reason === null) events++;
          break;
        case 'crest.journal_entries':
          entries += BigInt(rows.length);
          break;
        case 'crest.journal_lines':
          for (const row of rows) {
            const account = balances.get(row.account_id ?? '');
            check(
              account &&
                digits(row.debit_cents) &&
                digits(row.credit_cents) &&
                (row.debit_cents === '0') !== (row.credit_cents === '0'),
            );
            account.lines++;
            account.debit += BigInt(row.debit_cents);
            account.credit += BigInt(row.credit_cents);
          }
      }
    },
    verify() {
      check(businesses === 1 && entries === BigInt(controls.entries) && events === entries);
      for (const { account, seen, lines, debit, credit } of balances.values()) {
        check(
          seen &&
            lines === BigInt(account.lines) &&
            debit === BigInt(account.debitCents) &&
            credit === BigInt(account.creditCents),
        );
      }
    },
  });
}
