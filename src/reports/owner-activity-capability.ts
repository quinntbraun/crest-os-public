import {statementCsv184History} from '../tooling/statement-csv184-identity.ts';
import {settlementClose183History} from '../tooling/settlement-close183-identity.ts';
import {physicalMoney182History} from '../tooling/physical-money182-identity.ts';
import {reviewedBooks181History} from '../tooling/reviewed-books181-identity.ts';
import { fieldService180History } from '../tooling/field-service180-identity.ts';
import { checkedReports179History } from '../tooling/checked-reports179-identity.ts';
import { operations178History } from '../tooling/operations178-identity.ts';
import 'server-only';
import { unclassifiedReportsAvailable } from '../bookkeeping/unclassified-report-capability.ts';
import { ownerOperations177History } from '../tooling/owner-operations177-identity.ts';
import {
  ownerProcedureHashes,
  operationalProcedureHashes,
  checkedProcedureHashes,
  fieldProcedureHashes,
  bookProcedureHashes,
  physicalProcedureHashes,
  settlementProcedureHashes,
  csvProcedureHashes,
} from './owner-procedure-hashes.ts';

type Query = (sql: string, values: unknown[]) => Promise<unknown>;
const protectedProcedures = (hashes: Readonly<Record<string, string>>) =>
  Object.entries(hashes).filter(
    ([name]) =>
      name.startsWith('owner_') ||
      name.startsWith('read_owner_') ||
      name === 'save_owner_review177' ||
      name === 'read_unclassified_outflow_runtime_history',
  );

const csvRights = protectedProcedures(csvProcedureHashes);
const settlementRights = protectedProcedures(settlementProcedureHashes);
const physicalRights = protectedProcedures(physicalProcedureHashes);
const bookRights = protectedProcedures(bookProcedureHashes);
const fieldRights = protectedProcedures(fieldProcedureHashes);
const ownerRights = protectedProcedures(ownerProcedureHashes);
const checkedRights = protectedProcedures(checkedProcedureHashes);
const operationalRights = protectedProcedures(operationalProcedureHashes);
export async function ownerActivityAvailable(query: Query) {
  return (await ownerActivityEdition(query)) !== null;
}

export async function ownerActivityEdition(query: Query) {
  const history = await query(
    'SELECT crest_commands.read_unclassified_outflow_runtime_history() AS result',
    [],
  );
  if (!Array.isArray(history)) return null;
  const rights = statementCsv184History(history)?csvRights:settlementClose183History(history)?settlementRights:physicalMoney182History(history)?physicalRights:reviewedBooks181History(history)?bookRights:fieldService180History(history)
    ? fieldRights
    : checkedReports179History(history)
      ? checkedRights
      : operations178History(history)
        ? operationalRights
        : ownerOperations177History(history)
          ? ownerRights
          : null;
  if (!rights || !(await unclassifiedReportsAvailable(query))) return null;
  const allowed = await query(
    `
    SELECT current_user='crest_finance_preview' AND count(*)=$2::integer
      AND count(DISTINCT p.proname)=$2::integer AND bool_and(
        p.prokind='f' AND p.prosecdef=(n.nspname='crest_commands')
        AND p.provolatile=CASE WHEN (p.proname LIKE '%177' OR p.proname='read_owner_statement180') AND n.nspname='crest_commands' THEN 'v' ELSE 's' END
        AND p.proowner=CASE WHEN n.nspname='crest_private' THEN 'crest_schema_owner'::regrole
          WHEN (p.proname LIKE '%177' OR p.proname='read_owner_statement180') THEN 'crest_finance_account_owner'::regrole
          ELSE 'crest_auth_reader'::regrole END
        AND p.proconfig=CASE WHEN (p.proname LIKE '%177' OR p.proname='read_owner_statement180') AND n.nspname='crest_commands' THEN
          ARRAY['search_path=pg_catalog, pg_temp','row_security=on','TimeZone=UTC']
          ELSE ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] END
        AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=expected.value
        AND has_function_privilege(current_user,p.oid,'EXECUTE')=(n.nspname='crest_commands')
        AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
        AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')
        AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')
        AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) grants
                       WHERE grants.grantee=0 AND grants.privilege_type='EXECUTE')
      ) AS result
    FROM jsonb_each_text($1::jsonb) expected JOIN pg_proc p ON p.proname=expected.key
    JOIN pg_namespace n ON n.oid=p.pronamespace AND n.nspname IN ('crest_commands','crest_private')
  `,
    [JSON.stringify(Object.fromEntries(rights)), rights.length],
  );
  return allowed === true ? history.length : null;
}
