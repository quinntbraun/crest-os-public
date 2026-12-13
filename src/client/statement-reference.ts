import { parseStatementReference } from '../bookkeeping/statement-staging-contract';
import type { StatementReference } from '../bookkeeping/statement-staging-contract';
export const statementStorageKey = (businessId: string) => 'crest.statement-stage.original.v1.' + businessId;
export const displayStatementReference = (reference: StatementReference) =>
  [reference.operationId, reference.recoveryEpoch, reference.statementId].join('.');
export function readStatementPointer(key: string) {
  const stored = sessionStorage.getItem(key);
  if (stored === null) return null;
  if (
    stored.length > 512 ||
    (stored.match(/"(?:[^"\\]|\\.)*"|:/g) ?? []).filter((t) => t === ':').length !== 3
  )
    throw Error('STATEMENT_REFERENCE_UNREADABLE');
  return parseStatementReference(JSON.parse(stored));
}
export function reserveStatementPointer(key: string, reference: StatementReference) {
  const current = readStatementPointer(key);
  if (current && displayStatementReference(current) !== displayStatementReference(reference))
    throw Error('STATEMENT_REFERENCE_IN_USE');
  sessionStorage.setItem(key, JSON.stringify(parseStatementReference(reference)));
}
export function releaseStatementPointer(key: string, reference: StatementReference) {
  const current = readStatementPointer(key);
  if (current && displayStatementReference(current) === displayStatementReference(reference))
    sessionStorage.removeItem(key);
  return readStatementPointer(key);
}
