import {isDeepStrictEqual} from 'node:util';
import {isLiveRecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {isLiveRecoveryCatalogSnapshot} from './recovery-catalog-session.ts';
import type {RecoveryBackupSnapshot} from './recovery-backup-lease.ts';
import {createHash} from 'node:crypto';
import {normalizeOwnerOpeningReasonDefinition} from './owner-opening-reason-definition.ts';
import {normalizeOwnerExternalAliasAppendPolicy} from './owner-external-alias-policy-definition.ts';
import {unclassified173History} from './unclassified173-identity.ts';
import {unclassified174History} from './unclassified174-identity.ts';
import {currentAccounting175History} from './current-accounting175-identity.ts';
import {resolutionReference176History} from './resolution-reference176-identity.ts';
import {currentPeriodClosing172History} from './current-period-closing172-identity.ts';
import {normalizeUnclassified173Expression,unclassified173SchemaPresentationRules} from './unclassified173-schema-presentation-rules.ts';

type Row={kind:string;name:string;definition:Record<string,unknown>};
function require(value:unknown):asserts value{if(!value)throw Error('UNCLASSIFIED173_SCHEMA_PRESENTATION_REQUIRED');}

type Target=Readonly<{id:string;kind:'constraint'|'policy';schema:string;table:string;name:string;field:'definition'|'check'|'using';normalize:(value:unknown)=>string}>;
const targets:readonly Target[]=Object.freeze([
 ...unclassified173SchemaPresentationRules.map(rule=>({...rule,normalize:(value:unknown)=>normalizeUnclassified173Expression(rule.id,value)})),
 ...[['owner_capital_return_reversals','owner_capital_return_reversals_reason_check'],['owner_actual_capital_returns','owner_actual_capital_returns_reason_check'],['accounting_period_reopenings','accounting_period_reopenings_reason_check'],['accounting_period_closes','accounting_period_closes_reason_check']].map(([table,name])=>({id:'crest.'+table+'.'+name,kind:'constraint' as const,schema:'crest',table:table!,name:name!,field:'definition' as const,normalize:normalizeOwnerOpeningReasonDefinition})),
 {id:'crest.owner_external_alias_actions.external_alias_append',kind:'policy',schema:'crest',table:'owner_external_alias_actions',name:'external_alias_append',field:'check',normalize:normalizeOwnerExternalAliasAppendPolicy}
]);

export async function normalizeUnclassified173SchemaPresentation(snapshot:RecoveryBackupSnapshot,source:readonly Row[],signal:AbortSignal,heldExtension?:'unclassifiedInflowReturn'|'unclassified174'|'currentAccounting175'|'resolutionReference176'){
 const live=()=>isLiveRecoveryBackupSnapshot(snapshot)||isLiveRecoveryCatalogSnapshot(snapshot);
 require(live());signal.throwIfAborted();require(source.length===(heldExtension==='unclassified174'||heldExtension==='currentAccounting175'||heldExtension==='resolutionReference176'?20813:heldExtension==='unclassifiedInflowReturn'?20976:20803));
 const history=(await snapshot.query('SELECT version,name FROM supabase_migrations.schema_migrations ORDER BY version LIMIT 177')).rows;
 require(heldExtension==='resolutionReference176'?resolutionReference176History(history):heldExtension==='currentAccounting175'?currentAccounting175History(history):heldExtension==='unclassified174'?unclassified174History(history):heldExtension==='unclassifiedInflowReturn'?unclassified173History(history):currentPeriodClosing172History(history)||unclassified173History(history));
 const rows=structuredClone(source) as Row[],groups=new Set<string>();
 const selectedTargets:readonly Target[]=heldExtension==='unclassifiedInflowReturn'?[...targets,...unclassified173SchemaPresentationRules.filter(rule=>rule.id.includes('.unclassified_outflow_retire_audit_')).map(rule=>({id:rule.id.replaceAll('unclassified_outflow','unclassified_inflow'),kind:rule.kind,schema:rule.schema,table:rule.table,name:rule.name.replaceAll('unclassified_outflow','unclassified_inflow'),field:rule.field,normalize:(value:unknown)=>{const original=rule.original.replaceAll('unclassified_outflow','unclassified_inflow'),restored=rule.restored.replaceAll('unclassified_outflow','unclassified_inflow');require(value===original||value===restored);return original;}}))]:targets;
 for(const rule of selectedTargets){
  signal.throwIfAborted();require(live());
  // Resolve full identities in PostgreSQL; the historical catalog's truncated
  // name cannot distinguish all constraints or the two audit policies.
  const observed=rule.kind==='constraint'?(await snapshot.query(`SELECT format('%I.%I.%I',n.nspname,c.relname,k.conname) AS full_name,format('%I.%I.%I',n.nspname,c.relname,k.conname)::name::text AS catalog_name,jsonb_build_object('kind',k.contype,'definition',pg_get_constraintdef(k.oid,false),'validated',k.convalidated,'deferrable',k.condeferrable,'deferred',k.condeferred,'noInherit',k.connoinherit) AS definition FROM pg_constraint k JOIN pg_namespace n ON n.oid=k.connamespace JOIN pg_class c ON c.oid=k.conrelid WHERE n.nspname=$1 AND c.relname=$2 AND k.conname=$3`,[rule.schema,rule.table,rule.name])).rows:
   (await snapshot.query(`SELECT format('%I.%I.%I',n.nspname,c.relname,p.polname) AS full_name,format('%I.%I.%I',n.nspname,c.relname,p.polname)::name::text AS catalog_name,jsonb_build_object('command',p.polcmd,'permissive',p.polpermissive,'roles',(SELECT jsonb_agg(CASE WHEN id=0 THEN 'PUBLIC' ELSE r.rolname END ORDER BY CASE WHEN id=0 THEN 'PUBLIC' ELSE r.rolname END COLLATE "C") FROM unnest(p.polroles) id LEFT JOIN pg_roles r ON r.oid=id),'using',pg_get_expr(p.polqual,p.polrelid,false),'check',pg_get_expr(p.polwithcheck,p.polrelid,false)) AS definition FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=$1 AND c.relname=$2 AND p.polname=$3`,[rule.schema,rule.table,rule.name])).rows;
  require(observed.length===1&&observed[0].full_name===rule.id);
  const matches=rows.filter(row=>row.kind===rule.kind&&row.name===observed[0].catalog_name&&isDeepStrictEqual(row.definition,observed[0].definition));
  require(matches.length===1);matches[0]!.definition[rule.field]=rule.normalize(matches[0]!.definition[rule.field]);
  groups.add(rule.kind+'\0'+observed[0].catalog_name);
 }
 for(const identity of groups){
  signal.throwIfAborted();require(live());
  const [kind,name]=identity.split('\0'),indexes=rows.flatMap((row,index)=>row.kind===kind&&row.name===name?[index]:[]),group=indexes.map(index=>rows[index]!);
  require(group.length>0&&group.length<=256);const encoded=JSON.stringify(group.map(row=>row.definition));require(Buffer.byteLength(encoded)<=1048576);
  const order=(await snapshot.query('SELECT ordinality::integer AS position FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY ORDER BY value::text COLLATE "C",ordinality',[encoded])).rows.map(row=>row.position as number);
  require(order.length===group.length&&new Set(order).size===group.length&&order.every(position=>Number.isInteger(position)&&position>=1&&position<=group.length));
  indexes.forEach((index,position)=>{rows[index]=group[order[position]!-1]!;});
 }
 signal.throwIfAborted();require(live());const encoded=JSON.stringify(rows);require(Buffer.byteLength(encoded)<=16777216);
 return Object.freeze({profile:heldExtension==='resolutionReference176'?'crest.held-resolution-reference176-schema-presentation.v1' as const:heldExtension==='currentAccounting175'?'crest.held-current-accounting175-schema-presentation.v1' as const:heldExtension==='unclassified174'?'crest.held-unclassified174-schema-presentation.v1' as const:heldExtension==='unclassifiedInflowReturn'?'crest.held-unclassified-inflow-return-schema-presentation.v1' as const:'crest.held-unclassified173-schema-presentation.v1' as const,objectCount:rows.length,sha256:createHash('sha256').update(encoded).digest('hex'),registeredHistoryVersion:history.length as 172|173|174|175|176,heldTargetVersion:heldExtension==='resolutionReference176'?176 as const:heldExtension==='currentAccounting175'?175 as const:heldExtension==='unclassified174'?174 as const:173 as const,recognizedAdditionalPairs:heldExtension==='unclassifiedInflowReturn'?12 as const:10 as const,normalRecoveryAdmission:false as const,completeBackup:false as const});
}
