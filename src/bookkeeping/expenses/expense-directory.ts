import 'server-only';
import { expensePageRequest, parseExpensePage } from './expense-register.ts';
import type { ExpensePageRequest } from './expense-register.ts';
import { sessionDatabase } from '../../security/session-database.ts';
import { sessionCredentialHash } from '../../security/session-credential.ts';
import { createSessionLifecycle } from '../../security/session-lifecycle.ts';
import type { SessionDatabaseConfiguration } from '../../security/session-database.ts';
import {
  expenseCheck as check,
  expenseId,
  expenseRevision,
  expenseExact,
  parseExpenseSave,
  parseExpenseOriginal,
  parseExpenseRevision,
  expenseHistory,
} from './expense-contract.ts';
import type { ExpenseSave, ExpenseRevision, ExpenseOriginal } from './expense-contract.ts';
export class ExpenseDirectoryError extends Error {
  constructor(
    code:
      | 'EXPENSE_NOT_SUBMITTED'
      | 'EXPENSE_OUTCOME_UNKNOWN'
      | 'EXPENSE_REQUEST_FAILED'
      | 'RECOVERY_REVIEW_REQUIRED',
  ) {
    super(code);
    this.name = 'ExpenseDirectoryError';
  }
}
export function createExpenseDirectory(
  config: SessionDatabaseConfiguration,
  provider: Parameters<typeof createSessionLifecycle>[1],
  tokens: Parameters<typeof createSessionLifecycle>[2],
) {
  const database = sessionDatabase(config),
    sessions = createSessionLifecycle(config, provider, tokens);
  async function authorized<T>(
    credential: string,
    businessId: string,
    signal: AbortSignal,
    work: (args: unknown[], signal: AbortSignal) => Promise<T>,
  ) {
    check(expenseId(businessId));
    let hash: Buffer | undefined;
    const bounded = AbortSignal.any([signal, AbortSignal.timeout(35000)]);
    try {
      hash = sessionCredentialHash(credential);
      const verified = await sessions.verify(credential, bounded, 'background');
      check(!bounded.aborted);
      return await work(
        [
          hash,
          verified.sessionId,
          verified.actorId,
          verified.provider.issuer,
          verified.provider.subject,
          verified.provider.sessionId,
          new Date(verified.provider.expiresAt),
          businessId,
        ],
        bounded,
      );
    } finally {
      hash?.fill(0);
    }
  }
  return Object.freeze({
    async registerAvailable(signal: AbortSignal) {
      // A real predecessor schema uses its historical read. A damaged grant or a
      // changed owner on a registered procedure must not silently select it.
      const state = await database(
        `WITH command AS (SELECT pg_catalog.to_regprocedure(
      'crest_commands.read_expense_register(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,text,uuid,uuid,text,text)') AS id)
      SELECT CASE WHEN command.id IS NULL THEN 'legacy' WHEN p.prosecdef AND p.proowner='crest_expense_owner'::regrole
        AND has_function_privilege(current_user,p.oid,'EXECUTE') AND NOT has_function_privilege('public',p.oid,'EXECUTE')
        THEN 'register' END AS result
      FROM command LEFT JOIN pg_catalog.pg_proc p ON p.oid=command.id`,
        [],
        signal,
      );
      check(state === 'legacy' || state === 'register');
      return state === 'register';
    },
    async register(credential: string, businessId: string, input: ExpensePageRequest, signal: AbortSignal) {
      const request = expensePageRequest(input);
      return authorized(credential, businessId, signal, async (args, bounded) => {
        const value = await database(
          `SELECT crest_commands.read_expense_register(
           $1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,
           $9::text,$10::text,$11::uuid,$12::uuid,$13::text,$14::text) AS result`,
          [
            ...args,
            request.search,
            request.afterDay,
            request.afterExpenseId,
            request.targetExpenseId,
            request.from,
            request.through,
          ],
          bounded,
        );
        check(!bounded.aborted);
        return parseExpensePage(value, businessId, request);
      });
    },
    async lookup(credential: string, businessId: string, input: ExpenseOriginal, signal: AbortSignal) {
      try {
        const r = parseExpenseOriginal(input);
        return await authorized(credential, businessId, signal, async (args, bounded) => {
          const result = await database(
            'SELECT crest_commands.lookup_expense_operation($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::bigint) AS result',
            [...args, r.recoveryEpoch, r.operationId, r.expenseId, r.expectedRevision],
            bounded,
          );
          check(!bounded.aborted);
          if (expenseExact(result, ['state']) && result.state === 'absent')
            return Object.freeze({ state: 'absent' as const });
          check(expenseExact(result, ['state', 'expense']) && result.state === 'committed');
          const expense = parseExpenseRevision(result.expense, businessId);
          check(
            expense.expenseId === r.expenseId &&
              expense.operationId === r.operationId &&
              BigInt(expense.revision) === BigInt(r.expectedRevision) + 1n,
          );
          return Object.freeze({ state: 'committed' as const, expense });
        });
      } catch {
        throw new ExpenseDirectoryError('EXPENSE_REQUEST_FAILED');
      }
    },
    async save(credential: string, input: ExpenseSave, signal: AbortSignal) {
      let submitted = false;
      try {
        const r = parseExpenseSave(input);
        return await authorized(credential, r.businessId, signal, (args, bounded) =>
          database.commandTransaction(async (query, current) => {
            check(!current.aborted);
            submitted = true;
            const result = await query(
              'SELECT crest_commands.save_expense($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::uuid,$11::uuid,$12::bigint,$13::jsonb) AS result',
              [...args, r.recoveryEpoch, r.operationId, r.expenseId, r.expectedRevision, r.payload],
            );
            check(!current.aborted);
            if (
              expenseExact(result, ['state', 'reason']) &&
              result.state === 'conflict' &&
              result.reason === 'operation'
            )
              return Object.freeze({ state: 'conflict' as const, reason: 'operation' as const });
            if (
              expenseExact(result, ['state', 'reason', 'currentRevision']) &&
              result.state === 'conflict' &&
              result.reason === 'version' &&
              expenseRevision(result.currentRevision, true)
            )
              return Object.freeze({
                state: 'conflict' as const,
                reason: 'version' as const,
                currentRevision: result.currentRevision,
              });
            check(
              expenseExact(result, ['state', 'operationId', 'recoveryEpoch', 'receipt']) &&
                result.state === 'committed' &&
                result.operationId === r.operationId &&
                result.recoveryEpoch === r.recoveryEpoch &&
                expenseExact(result.receipt, ['schemaVersion', 'expense']) &&
                result.receipt.schemaVersion === 1,
            );
            const expense = parseExpenseRevision(result.receipt.expense, r.businessId);
            check(
              expense.expenseId === r.expenseId &&
                expense.operationId === r.operationId &&
                BigInt(expense.revision) === BigInt(r.expectedRevision) + 1n,
            );
            return Object.freeze({ state: 'committed' as const, expense });
          }, bounded),
        );
      } catch (error) {
        if (error instanceof Error && error.message === 'RECOVERY_REVIEW_REQUIRED')
          throw new ExpenseDirectoryError('RECOVERY_REVIEW_REQUIRED');
        throw new ExpenseDirectoryError(submitted ? 'EXPENSE_OUTCOME_UNKNOWN' : 'EXPENSE_NOT_SUBMITTED');
      }
    },
    async history(
      credential: string,
      businessId: string,
      after: Readonly<{ expenseId: string; revision: string }> | null,
      signal: AbortSignal,
    ): Promise<readonly ExpenseRevision[]> {
      try {
        check(after === null);
        return await authorized(credential, businessId, signal, async (args, bounded) => {
          const result = await database(
            'SELECT crest_commands.read_expense_history($1::bytea,$2::uuid,$3::uuid,$4::text,$5::uuid,$6::uuid,$7::timestamptz,$8::uuid,$9::uuid,$10::bigint) AS result',
            [...args, null, '0'],
            bounded,
          );
          check(!bounded.aborted && Array.isArray(result) && result.length <= 1000);
          const rows = result.map((row) => parseExpenseRevision(row, businessId));
          for (let i = 0; i < rows.length; i++) {
            const prior = i > 0 ? rows[i - 1]! : after;
            if (prior)
              check(
                rows[i]!.expenseId > prior.expenseId ||
                  (rows[i]!.expenseId === prior.expenseId &&
                    BigInt(rows[i]!.revision) > BigInt(prior.revision)),
              );
          }
          return expenseHistory(rows, businessId).rows;
        });
      } catch {
        throw new ExpenseDirectoryError('EXPENSE_REQUEST_FAILED');
      }
    },
  });
}
