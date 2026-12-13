import 'server-only';
import { unclassifiedResolutionRelease } from './unclassified-resolution-reference-capability.ts';
import {
  ownerProcedureHashes,
  operationalProcedureHashes,
  checkedProcedureHashes,
  fieldProcedureHashes,
  bookProcedureHashes,
  physicalProcedureHashes,
  settlementProcedureHashes,
  csvProcedureHashes,
} from '../reports/owner-procedure-hashes.ts';
import { unclassifiedReportRoutineIdentities } from './unclassified-report-identity.ts';
type Query = (sql: string, args: unknown[]) => Promise<unknown>;

const base = 'bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
const checkedReportDependencies = (
  [
    ['analytical_scope179', base + ',boolean,boolean', 'crest_session_owner', true, true, false],
    [
      'verify_owner_actual_return_report_sources',
      'uuid,date',
      'crest_finance_integrity_owner',
      true,
      true,
      false,
    ],
    ['verify_report_expenses179', 'uuid,date', 'crest_finance_integrity_owner', false, false, false],
    ['read_fictional_receivable_aging_v157', base + ',date', 'crest_finance_account_owner', true, true, true],
    ['read_fictional_customer_funds_v157', base + ',date', 'crest_finance_account_owner', true, true, true],
  ] as const
).map(([name, parameters, owner, securityDefiner, executeAccount, executePreview]) => {
  const schema = executePreview ? 'crest_commands' : 'crest_private';
  return {
    signature: schema + '.' + name + '(' + parameters + ')',
    name,
    owner,
    securityDefiner,
    executeAccount,
    executePreview,
    returns: name.startsWith('verify_') ? 'void' : 'jsonb',
    volatility: 'v',
    settings: ['search_path=pg_catalog, pg_temp', 'row_security=on'],
    sourceSha256: checkedProcedureHashes[name],
    schema,
  };
});

export async function unclassifiedReportsAvailable(query: Query): Promise<boolean> {
  const release = await unclassifiedResolutionRelease(query);
  if (!release) return false;
  const checked = release === 179 || release === 180 || release === 181 || release === 182 || release === 183 || release === 184;
  const profile =
    release === 184 ? csvProcedureHashes : release === 183 ? settlementProcedureHashes : release === 182 ? physicalProcedureHashes : release === 181 ? bookProcedureHashes : release === 180
      ? fieldProcedureHashes
      : release === 179
        ? checkedProcedureHashes
        : release === 178
          ? operationalProcedureHashes
          : ownerProcedureHashes;
  const expectedRoutines = unclassifiedReportRoutineIdentities.map((identity) => {
    const name = identity.name;
    const sourceSha256 = (profile as Readonly<Record<string, string>>)[name];
    const edited =
      checked ||
      ((release === 177 || release === 178) &&
        (name === 'read_unclassified_report_history176' ||
          name === 'unclassified_report_context176' ||
          name === 'fictional_journal_body_v21'));
    return edited && sourceSha256 ? { ...identity, sourceSha256 } : identity;
  });
  const routines = checked ? [...expectedRoutines, ...checkedReportDependencies.map(item=>({
    ...item, sourceSha256:(profile as Readonly<Record<string,string>>)[item.name]??item.sourceSha256
  }))] : expectedRoutines;
  const result = await query(
    `SELECT current_user='crest_finance_preview' AND
 (SELECT count(*)=$2::integer AND coalesce(bool_and(p.prokind='f' AND p.prorettype=coalesce(expected."returns",'jsonb')::regtype
  AND n.nspname=expected.schema AND owner.rolname=expected.owner AND p.prosecdef=expected."securityDefiner"
  AND p.provolatile::text=expected.volatility
  AND p.proconfig=ARRAY(SELECT jsonb_array_elements_text(expected.settings))
  AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')=expected."sourceSha256"
  AND has_function_privilege('crest_finance_account_owner',p.oid,'EXECUTE')=coalesce(expected."executeAccount",true)
  AND has_function_privilege(current_user,p.oid,'EXECUTE')=expected."executePreview"
  AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE')
  AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')
  AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')
  AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')),false)
 FROM jsonb_to_recordset($1::jsonb) expected(signature text,name text,schema text,owner text,"securityDefiner" boolean,"executePreview" boolean,"executeAccount" boolean,"returns" text,volatility text,settings jsonb,"sourceSha256" text)
 JOIN pg_proc p ON p.proname=expected.name
  AND p.proargtypes::text=array_to_string(ARRAY(SELECT to_regtype(trim(arg))::oid FROM unnest(string_to_array(split_part(split_part(expected.signature,'(',2),')',1),',')) arg WHERE arg<>''),' ')
 JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles owner ON owner.oid=p.proowner) AS result`,
    [JSON.stringify(routines), routines.length],
  );
  if (typeof result !== 'boolean') throw Error('UNCLASSIFIED_REPORT_CAPABILITY_REQUIRED');
  return result;
}
