import {statementCsv184History} from '../tooling/statement-csv184-identity.ts';
import {settlementClose183History} from '../tooling/settlement-close183-identity.ts';
import {physicalMoney182History} from '../tooling/physical-money182-identity.ts';
import {reviewedBooks181History} from '../tooling/reviewed-books181-identity.ts';
import {fieldService180History} from '../tooling/field-service180-identity.ts';
import {checkedReports179History} from '../tooling/checked-reports179-identity.ts';
import {operations178History} from '../tooling/operations178-identity.ts';
import 'server-only';
import {resolutionReference176History} from '../tooling/resolution-reference176-identity.ts';
import {ownerOperations177History} from '../tooling/owner-operations177-identity.ts';
import {unclassifiedResolutionReferenceRights} from './unclassified-resolution-reference-capability.ts';
import {unclassified174History} from '../tooling/unclassified174-identity.ts';
import {currentAccounting175History} from '../tooling/current-accounting175-identity.ts';

const auth='bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid';
export const unclassifiedOutflowSignatures=Object.freeze([
 'read_unclassified_outflow_runtime_history()',
 'read_unclassified_outflow_directory('+auth+',uuid)',
 'read_fictional_unclassified_money_context('+auth+',uuid,text,uuid,date)',
 'record_fictional_unclassified_outflow('+auth+',uuid,uuid,jsonb)',
 'lookup_fictional_unclassified_outflow_original('+auth+',uuid,uuid,uuid,uuid)',
 'retire_fictional_unclassified_outflow_original('+auth+',uuid,uuid,uuid,uuid,text)',
 'read_fictional_unclassified_outflow_resolution_history_v7('+auth+',uuid,uuid)',
 ...['owner_distribution','expense','capital','bank_return','payable_resolution','transfer_dispatch'].map(family=>'record_fictional_unclassified_'+family+'('+auth+',uuid,uuid,jsonb)'),
 'review_fictional_unclassified_resolution_attempt('+auth+',uuid,text,jsonb)',
 'retire_fictional_unclassified_resolution_attempt('+auth+',uuid,text,jsonb,text)',
 'read_fictional_unclassified_transfer_capacity('+auth+',uuid,uuid)',
 'record_fictional_capital_recognition('+auth+',uuid,uuid,jsonb)',
 'lookup_fictional_capital_recognition('+auth+',uuid,jsonb)'
].map(signature=>'crest_commands.'+signature));

export async function unclassifiedOutflowsAvailable(query:(sql:string,args:unknown[])=>Promise<unknown>){
 const available=await query(`SELECT current_user='crest_finance_preview' AND
  (SELECT count(*)=18 AND coalesce(bool_and(p.prokind='f' AND p.prosecdef AND p.proowner=
   (CASE WHEN signature='crest_commands.read_unclassified_outflow_runtime_history()' THEN 'crest_auth_reader' ELSE 'crest_finance_account_owner' END)::regrole
   AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND has_function_privilege(current_user,p.oid,'EXECUTE')
   AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE')
   AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')
   AND NOT EXISTS(SELECT FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE')),false)
   FROM unnest($1::text[]) signature JOIN pg_proc p ON p.oid=to_regprocedure(signature)) AS result`,[unclassifiedOutflowSignatures]);
 if(typeof available!=='boolean')throw Error('UNCLASSIFIED_OUTFLOW_CAPABILITY_REQUIRED');
 if(!available)return false;
 const history=await query('SELECT crest_commands.read_unclassified_outflow_runtime_history() AS result',[]);
 if(!Array.isArray(history))throw Error('UNCLASSIFIED_OUTFLOW_CAPABILITY_REQUIRED');
 return unclassified174History(history)||currentAccounting175History(history)||
   (resolutionReference176History(history)||ownerOperations177History(history)||operations178History(history)||checkedReports179History(history)||fieldService180History(history)||reviewedBooks181History(history)||physicalMoney182History(history)||settlementClose183History(history)||statementCsv184History(history))&&await unclassifiedResolutionReferenceRights(query);
}
