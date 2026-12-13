import type {financeAccounts} from './finance-accounts';
import type {IncomeReport} from './income-statement';

type Journal = Awaited<ReturnType<typeof financeAccounts.readOpeningJournal>>;
type Line = Pick<Journal['rows'][number], 'accountId' | 'lineId' | 'effectiveOn' | 'source'
  | 'debitCents' | 'creditCents' | 'runningBalanceCents'>;
type Page = Pick<Journal, 'businessId' | 'throughOn' | 'timeZone' | 'observedAt' | 'sourceSha256'
  | 'nextAfterLineId' | 'hasMore'> & {rows: readonly Line[]};
type Period = Pick<IncomeReport, 'businessId' | 'timeZone' | 'fromOn' | 'throughOn'>;
type Amounts = Pick<IncomeReport['rows'][number], 'accountId' | 'debitCents' | 'creditCents'>;
type Read = (after: string | null, hash: string | null) => Promise<Page>;

export class IncomePostingsChanged extends Error {}
export type IncomePostingPage = {lines: Line[]; more: boolean; observedAt: string};

// Each next() is one owner-requested page. The journal reader validates each
// page. Here we check continuity between pages and both sides of the account
// against the selected period, since equal net amounts can hide differences.
export async function* incomePostingPages(
  period: Period, account: Amounts, read: Read, signal: AbortSignal,
): AsyncGenerator<IncomePostingPage, void> {
  let after: string | null = null, hash: string | null = null;
  let previousDate = '', balance = 0n, debit = 0n, credit = 0n;
  const seen = new Set<string>();
  const expectedDebit = BigInt(account.debitCents), expectedCredit = BigInt(account.creditCents);
  do {
    signal.throwIfAborted();
    const page = await read(after, hash);
    signal.throwIfAborted();
    if (page.businessId !== period.businessId || page.throughOn !== period.throughOn
      || page.timeZone !== period.timeZone || (hash !== null && page.sourceSha256 !== hash)
      || page.hasMore !== (page.nextAfterLineId !== null)
      || (page.hasMore && page.nextAfterLineId !== page.rows.at(-1)?.lineId)) {
      throw new IncomePostingsChanged();
    }
    hash = page.sourceSha256;
    const lines: Line[] = [];
    for (const row of page.rows) {
      balance += BigInt(row.debitCents) - BigInt(row.creditCents);
      if (row.accountId !== account.accountId || seen.has(row.lineId) || row.effectiveOn < previousDate
        || row.effectiveOn > period.throughOn || balance !== BigInt(row.runningBalanceCents)) {
        throw new IncomePostingsChanged();
      }
      seen.add(row.lineId);
      previousDate = row.effectiveOn;
      if (row.effectiveOn < period.fromOn || row.source.kind === 'opening_cutover') continue;
      lines.push(row);
      debit += BigInt(row.debitCents);
      credit += BigInt(row.creditCents);
    }
    if (debit > expectedDebit || credit > expectedCredit
      || (!page.hasMore && (debit !== expectedDebit || credit !== expectedCredit))) {
      throw new IncomePostingsChanged();
    }
    after = page.nextAfterLineId;
    yield {lines, more: page.hasMore, observedAt: page.observedAt};
  } while (after !== null);
}
